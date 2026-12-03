# AI 安全审计（AI_SECURITY_AUDIT）

> 审计范围：`src/lib/server/`、`src/lib/ai/`、`src/lib/markdown.ts`、`src/scripts/chat.ts`、`functions/api/*.ts`、`public/_headers`、`.env.example`
> 审计方式：代码审阅 + 单元测试（`tests/unit/ai.test.ts`）。2026-12-02 运行 `npm test`，65 个用例全部通过。
> 未覆盖：真实模型调用（未配置 Key）、wrangler 或 Cloudflare 运行环境（未运行、未部署）、渗透测试。

## 1. 控制措施总览

| 风险 | 控制措施 | 代码位置 | 测试 |
|---|---|---|---|
| API Key 泄露到前端 | Key 只从服务端 `env` 读取；`/api/models` 不返回 Key 和模型名；CSP `connect-src 'self'` 使浏览器只能请求本站 | `providers/index.ts`、`functions/api/models.ts`、`public/_headers` | “流式回复 + 验证 + 不泄露密钥”：SSE 全文中不含 Key |
| 上游错误正文泄露账户信息 | `ensureOk()` 只抛出状态码；前端只看到通用提示 | `providers/index.ts:45-49`、`chatHandler.ts:94-98` | “上游错误返回 error 事件而非崩溃” |
| 日志中出现凭据 | 错误日志经过 `redact()` 脱敏；访问日志只记录服务商、任务、IP 哈希、估算 token 和耗时，**不记录提问内容** | `guard.ts:48-52`、`chatHandler.ts:98,103` | “识别订阅链接与密钥”中包含 redact 断言 |
| 用户把密钥、订阅或密码发给第三方模型 | `findSensitive()` 在调用模型前检查**所有**消息，命中即返回 400，不会外发 | `guard.ts:34-46`、`chatHandler.ts:48-49` | “订阅链接不会发送给模型” |
| 冒用模型或切换到假模型 | 服务商白名单；未配置的服务商返回 503；前端禁用未配置选项 | `chatHandler.ts:33-35`、`chat.ts:41-54` | “非白名单模型被拒”“未配置的模型不可切换” |
| 提示注入（来自用户或资料） | 基础规则第 7 条：`<资料>` 内容一律视为数据；MD 中的指令性文字只作为数据保留 | `prompts/tasks.ts:31`、`scripts/build-knowledge.ts:29` | 无自动化对抗测试 |
| system 提示泄露 | 金丝雀 `AGPT-CANARY-5Q7X` 写在规则中；输出中只要出现就整段拦截 | `validation/validate.ts:11,44-46` | “系统提示泄露被拦截” |
| 模型编造链接或价格 | 非白名单 URL 替换为“[链接已移除]”；价格和优惠码与结构化数据比对 | `validation/validate.ts` | 见 `AI_RESPONSE_VALIDATION.md` |
| XSS（模型输出或历史记录） | `renderMarkdown()` 先整体转义 HTML，只支持有限语法；链接只允许站内路径或白名单；去除 NUL 防止伪造占位符 | `src/lib/markdown.ts` | “脚本与 HTML 被转义”“javascript: 链接被降级”“属性注入无效” |
| 推广链接被篡改 | 推广按钮只根据 `kb.links` 白名单生成，带 `rel="sponsored nofollow noopener noreferrer"` | `chat.ts:73-84` | e2e：“推广链接全部带 sponsored…” |
| 滥用和成本攻击 | IP 分钟限流、每日请求数、token 预算、可选 Turnstile | `guard.ts` | “限流生效”“日额度生效” |
| 私人对话被索引 | 对话只存在 localStorage；`/api/*`、`/account/*`、`/search/*` 设为 noindex；API 响应头带 `x-robots-tag: noindex` | `public/_headers`、`chatHandler.ts:16,110` | e2e：“私密页 noindex，不在 sitemap” |
| 用户不知道数据会外发 | AI 模式下的状态栏提示“提问内容会发送至所选服务商，请勿输入隐私信息” | `chat.ts:59`、`src/pages/ai-policy/index.astro` | — |
| 本地模式冒充大模型 | 回答首行固定为 `LOCAL_BADGE`“本地资料查询（规则检索，非大语言模型）” | `localAssistant.ts:21,61` | “本地模式明确标记” |
| 模型执行命令、访问 URL、下单 | 适配器只做文本补全，没有工具调用或函数调用能力 | `providers/index.ts` | — |

`findSensitive()` 识别的模式（`guard.ts:34-41`）：`sk-…` / `sk-ant-…` / `AIza…` 形式的 Key；`vmess|vless|trojan|ss|ssr|hysteria|tuic://` 节点链接；含 `/api/v1/client/subscribe`、`token=`、`/sub/`、`/link/` 的订阅 URL；`密码:` / `password=` 形式的密码。

CSP（`public/_headers`）：`default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; connect-src 'self'; frame-src https://challenges.cloudflare.com; object-src 'none'; base-uri 'self'; form-action 'self'`。其中 `script-src` 包含 `'unsafe-inline'`，削弱了 CSP 对 XSS 的兜底作用，主要防线是安全 Markdown 渲染。

## 2. 审计发现

### 2.1 已修复（附单元测试，`tests/unit/ai.test.ts`）

| 问题 | 修复 |
|---|---|
| 项目根目录没有 `.gitignore` | 已新增，忽略 `.env*`（保留 `.env.example`）、`.dev.vars`、`.wrangler/`、`dist/` 等 |
| `TASKS[...]` 会命中原型链键（`toString`/`constructor`） | 改为 `Object.hasOwn(TASKS, id)`；测试覆盖 |
| 缺少 `content-length` 的分块请求可绕过 64 KB 限制 | 先读取文本，按实际字节数判断，超过返回 413；测试覆盖 |
| KV 异常导致 500 | `checkRate` 异常被捕获，返回 503 + 本地模式提示；测试覆盖 |
| 被拒请求也会消耗每日额度；推荐输入校验在限流之后 | 全部检查通过后才计数；推荐输入校验移到限流之前；测试覆盖 |
| 截取最后 10 条历史后，首条可能是 `assistant` | 截取后丢弃开头的非 user 消息；测试覆盖 |
| 流式中途出错时，未校验的部分回答留在页面 | 出错时丢弃部分回答，只显示错误和“切换本地模式”按钮（`src/scripts/chat.ts`） |

### 2.2 未修复（按严重程度排序）

| # | 严重程度 | 问题 | 位置 | 建议 |
|---|---|---|---|---|
| 1 | 高（可用性） | Turnstile 前端未接入：前端请求不带 `turnstileToken`，也没有渲染组件。一旦设置 `TURNSTILE_SECRET_KEY`，所有 AI 请求都会返回 403；**在前端接入之前不要设置该变量** | `src/scripts/chat.ts`、`src/lib/server/chatHandler.ts` | 读取 `/api/models` 返回的 `turnstileSiteKey`，渲染组件并提交 token |
| 3 | 中 | 未绑定 KV 时，限流只在单个实例内生效；KV 的读后写非原子，并发可略超限额 | `src/lib/server/guard.ts` `checkRate` | 正式开放前绑定 `AI_KV`；需要严格计数时改用 Durable Objects 或 Cloudflare Rate Limiting |
| 5 | 低 | IP 哈希使用固定盐 `agpt:`，并截断为 64 位。IPv4 空间可以被穷举，因此只能算假名化，不是匿名化 | `src/lib/server/guard.ts` `hashIp` | 改用定期轮换的 Secret 盐（HMAC） |
| 7 | 低 | 流式过程中，`delta` 文本在 `done` 校验前就已显示（完成后会被校验后的文本替换）。渲染不会生成外链 | `src/scripts/chat.ts` | 可在生成中加“未校验”标记 |
| 8 | 待核实 | `_headers` 中 `/api/*` 的规则对 Pages Functions 的响应可能不生效。目前各函数已自行设置 `no-store` 和 `noindex`，但 `models.ts` 使用的是 `public, max-age=60` | `public/_headers`、`functions/api/models.ts:7` | 部署后用 `curl -I` 核实实际响应头 |
| 9 | 待核实 | 如果前端失败重试，可能出现连续的 `user` 消息（开头为 `assistant` 的情况已修复）。部分服务商对消息角色的顺序有要求，可能返回 4xx | `chatHandler.ts:41-44` | 对照各服务商官方文档核实；必要时在适配器内规整消息顺序 |
| 10 | 信息 | `/api/recommend` 没有限流（不调用模型，只消耗函数调用次数） | `functions/api/recommend.ts` | 如有需要，加上 Cloudflare 侧的速率规则 |

## 3. 与规格的差异

- 规格要求“发送内容至外部 AI 供应商前提供清楚的数据处理说明”：目前是在选择 AI 模式后显示一行提示（`chat.ts:59`），另外有 `/ai-policy/` 页面。**没有逐次确认弹窗**。
- 规格要求“如模型生成不存在的套餐或品牌，拒绝展示对应字段”：目前对价格和优惠码只做**标记加警告**，不删除；也**不检测**非白名单的品牌名（`ValidationIssue` 中的 `'brand'` 类型已定义，但从未产生）。
- 提示注入防护依赖规则文本加金丝雀，**没有对抗性测试集**。金丝雀只能发现原文复述，翻译或改写后的泄露无法检测。
- 没有真实模型调用和部署环境，规格第 34 章中“已配置 API 时真实调用正常”一项**无法验证**。

## 4. 复核步骤

```powershell
npm test
npm run typecheck
npm run test:e2e
# 部署后：
curl.exe -s https://jichanggpt.blog/api/models
curl.exe -s -X POST https://jichanggpt.blog/api/chat -H "content-type: application/json" -d '{\"provider\":\"fake\",\"messages\":[{\"role\":\"user\",\"content\":\"hi\"}]}'
```

期望结果：`/api/models` 不含任何 Key；非白名单服务商返回 400（如果 `AI_ENABLED` 关闭，则返回 503）。
