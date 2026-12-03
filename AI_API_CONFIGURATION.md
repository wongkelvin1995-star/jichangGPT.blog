# AI 接口与环境变量配置（AI_API_CONFIGURATION）

> 依据：`.env.example`、`src/lib/server/guard.ts`（`readConfig`）、`src/lib/server/chatHandler.ts`、`functions/api/chat.ts`、`functions/api/models.ts`、`functions/api/recommend.ts`、`src/scripts/chat.ts`
> 状态：接口代码已完成，并通过单元测试（`tests/unit/ai.test.ts`）；**尚未在 wrangler 下运行或部署**，也**没有配置任何 API Key**。

## 1. 环境变量

本地调试时，把 `.env.example` 复制为 `.dev.vars`；线上在 Cloudflare Pages → Settings → Variables and Secrets 中配置。前端代码不会读取任何 `*_API_KEY`。

| 变量 | 默认值（代码内） | 取值范围（超出时的处理） | 作用 | 类型 |
|---|---|---|---|---|
| `AI_ENABLED` | `false` | 只有字符串 `true` 视为开启 | 总开关；关闭时 `/api/chat` 返回 503 + `mode:"local"` | 普通变量 |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | 空 | 两者都非空才启用 | OpenAI 适配器 | Key 用 **Secret** |
| `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL` | 空 | 同上 | Anthropic 适配器 | Key 用 **Secret** |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | 空 | 同上 | Gemini 适配器 | Key 用 **Secret** |
| `DEEPSEEK_API_KEY` / `DEEPSEEK_MODEL` | 空 | 同上 | DeepSeek 适配器 | Key 用 **Secret** |
| `AI_DAILY_TOKEN_LIMIT` | 200000 | 1000–50,000,000 | 全站每日估算 token 预算 | 普通变量 |
| `AI_MAX_OUTPUT_TOKENS` | 900 | 64–4000 | 传给模型的输出上限；服务端在输出超过该值 ×4 个字符时截断 | 普通变量 |
| `AI_REQUEST_TIMEOUT_MS` | 30000 | 3000–120000 | 整个请求（含流式过程）的超时 | 普通变量 |
| `AI_RATE_LIMIT_PER_MINUTE` | 6 | 1–120 | 每个 IP（哈希后）每分钟的请求数 | 普通变量 |
| `AI_MAX_INPUT_CHARS` | 2000 | 100–8000 | 最后一条用户消息的最大字数 | 普通变量 |
| `AI_DAILY_REQUEST_LIMIT` | 500 | 1–1,000,000 | 全站每日请求总数（所有访客合计） | 普通变量 |
| `TURNSTILE_SECRET_KEY` | 空 | 非空即开启校验 | 配置后 `/api/chat` 强制校验 Turnstile（**见下方“已知问题”**） | **Secret** |
| `PUBLIC_TURNSTILE_SITE_KEY` | 空 | — | 由 `/api/models` 原样返回给前端 | 普通变量 |
| `INDEXNOW_KEY` | 空 | — | 与 AI 无关，供 `scripts/indexnow.ts` 使用 | 普通变量 |

数值解析规则见 `guard.ts:15-18`：值不是数字或小于下限时，使用默认值；大于上限时取上限。

**KV 绑定**：变量名 `AI_KV`，兼容 Cloudflare KV 的 `get`/`put(expirationTtl)` 接口（`functions/api/chat.ts`）。未绑定时，使用模块级 `MemoryKV`（`chatHandler.ts:14`），计数只在单个运行实例内有效。

示例（占位符，切勿填入真实密钥后提交）：

```env
AI_ENABLED=true
ANTHROPIC_API_KEY=<your-key>
ANTHROPIC_MODEL=<按官方文档核实的模型 ID>
AI_DAILY_TOKEN_LIMIT=200000
AI_RATE_LIMIT_PER_MINUTE=6
```

## 2. 接口一览

| 路径 | 方法 | 文件 | 是否调用大模型 | 说明 |
|---|---|---|---|---|
| `/api/models` | GET | `functions/api/models.ts` | 否 | 返回各服务商启用状态，`cache-control: public, max-age=60` |
| `/api/chat` | POST（其他方法返回 405） | `functions/api/chat.ts` → `src/lib/server/chatHandler.ts` | 是 | SSE 流式回答 |
| `/api/recommend` | POST | `functions/api/recommend.ts` | 否 | 规则推荐引擎，无需 Key |

### 2.1 `GET /api/models` 响应

```json
{
  "aiEnabled": false,
  "providers": [
    { "id": "openai", "label": "OpenAI", "vendor": "OpenAI", "stage": 1, "enabled": false, "reason": "AI_ENABLED 未开启" }
  ],
  "turnstileSiteKey": null
}
```

响应中不含 API Key，也不含模型名称。

### 2.2 `POST /api/chat` 请求体

```json
{
  "provider": "openai | anthropic | gemini | deepseek",
  "task": "chat | recommend | brand-assistant | pricing-analysis | compare | budget-advisor | traffic-advisor | client-advisor | network-assistant | reports",
  "messages": [{ "role": "user", "content": "灵动云年付多少钱" }],
  "brandIds": ["lingdongyun"],
  "recommendInput": { "monthlyBudget": 30, "trafficGB": 200 },
  "turnstileToken": "<仅在配置 TURNSTILE_SECRET_KEY 后需要>"
}
```

- `task` 省略时为 `chat`。`recommend` 和 `reports` 必须带合法的 `recommendInput`（格式同 `/api/recommend`）。
- `messages` 只保留合法的 `user`/`assistant` 条目，取最后 10 条，每条截断到 `AI_MAX_INPUT_CHARS × 2` 个字符。最后一条必须是非空的 `user` 消息。
- `brandIds` 最多取 4 个，只接受白名单内的品牌 ID（`context.ts:15-16`）。

### 2.3 处理顺序与错误码（`chatHandler.ts:20-72`）

| 顺序 | 检查 | 失败响应 |
|---|---|---|
| 1 | 方法必须是 POST | 405 |
| 2 | `AI_ENABLED` | 503，`mode:"local"` |
| 3 | 请求体不超过 64,000 字节（`content-length` 头与实际读取字节数都检查） | 413 |
| 4 | JSON 可解析 | 400“请求格式错误” |
| 5 | `provider` 在白名单内 | 400“不支持的模型服务” |
| 6 | 该服务商已配置 Key 和模型名 | 503，`mode:"local"` |
| 7 | `task` 已知 | 400“未知的 AI 工具” |
| 8 | 最后一条是非空的 user 消息 | 400“请输入问题” |
| 9 | 长度不超过 `AI_MAX_INPUT_CHARS` | 400“问题过长” |
| 10 | 所有消息中无疑似密钥、订阅链接或密码 | 400（不会发送给模型） |
| 11 | Turnstile（仅在配置 secret 后） | 403 |
| 12 | 每分钟限流、每日请求数、每日 token 预算 | 429，`mode:"local"` |
| 13 | `recommend`/`reports` 的 `recommendInput` 校验 | 400 |

全部通过后，返回 `content-type: text/event-stream`。

### 2.4 SSE 事件

| 事件 | data | 说明 |
|---|---|---|
| `meta` | `{provider,label,citations,brandIds,task}` | 第一条事件；`citations` 是 RAG 资料编号列表 |
| `delta` | `{t}` | 模型输出片段（**尚未经过验证**） |
| `done` | `{validation:{ok,issues,brands},text}` | `text` 是经 `validateAnswer()` 处理后的最终文本，前端会用它替换流式文本 |
| `error` | `{error,mode:"local"}` | 超时、上游错误等；前端提示切换到本地模式 |

所有响应都带 `cache-control: no-store` 和 `x-robots-tag: noindex`。

### 2.5 `POST /api/recommend`

- 请求体格式见 `AI_RECOMMENDATION_RULES.md`。`content-length` 超过 16,000 时返回 413。
- 返回 `recommend()` 的完整结果（`results`、`alternatives`、`rejected`、`weights`、`notice`）。
- 该接口**没有限流**。它不调用大模型，成本仅为函数调用本身。

## 3. 验证命令

```powershell
npm test            # vitest：tests/unit/ai.test.ts、tests/unit/recommend.test.ts
npm run typecheck   # astro check + tsc -p tsconfig.functions.json
npm run test:e2e    # Playwright：断言打开 /ai/chat/?q= 不会自动请求 /api/chat
```

## 4. 已知问题与限制

- **Turnstile 前端未接入**：服务端在配置 `TURNSTILE_SECRET_KEY` 后会要求请求体带 `turnstileToken`（`chatHandler.ts:51-54`）。但 `src/scripts/chat.ts:145` 的请求体不带该字段，站内也没有渲染 Turnstile 组件。因此**一旦配置这个 secret，所有 AI 请求都会返回 403**。在补齐前端之前，请不要设置 `TURNSTILE_SECRET_KEY`。
- 前端把输入上限写死为 2000 字（`chat.ts:203`），不会读取 `AI_MAX_INPUT_CHARS`。如果把服务端上限调小，用户会先收到服务端返回的 400。
- `public/_headers` 中 `/api/*` 的规则只作用于静态资源。Pages Functions 的响应头由各函数自行设置，部署后请用实际请求核实。
- 规格要求的“有限次数重试”**没有实现**。
