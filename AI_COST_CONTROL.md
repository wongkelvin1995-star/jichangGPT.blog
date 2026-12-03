# AI 成本控制（AI_COST_CONTROL）

> 依据：`src/lib/server/guard.ts`、`src/lib/server/chatHandler.ts`、`functions/api/chat.ts`、`src/scripts/chat.ts`、`.env.example`
> 状态：没有配置任何 API Key，因此目前**不产生任何模型费用**。以下机制只经过单元测试，没有在 Cloudflare 上运行过。

## 1. 默认即省钱

| 措施 | 实现位置 |
|---|---|
| 总开关 `AI_ENABLED` 默认为 `false`；关闭时 `/api/chat` 直接返回 503 | `.env.example:5`、`chatHandler.ts:26` |
| 只有同时配置 Key 和模型名的服务商才可选，前端会禁用未配置的选项 | `providers/index.ts:56,138-148`、`src/scripts/chat.ts:41-54` |
| 默认模式是本地资料查询，完全在浏览器内运行，不调用 API | `src/lib/ai/local/localAssistant.ts` |
| 打开页面不会自动发起 AI 请求：`?q=` 参数只预填输入框 | `src/scripts/chat.ts:227-229`；e2e 用例“?q= 只预填不自动发送” |
| `/api/recommend` 只运行规则引擎，不调用模型 | `functions/api/recommend.ts` |

## 2. 服务端限额（每次 `/api/chat` 请求）

| 控制项 | 环境变量 | 默认值 | 行为 |
|---|---|---|---|
| 单条输入长度 | `AI_MAX_INPUT_CHARS` | 2000 字 | 超出返回 400；历史消息每条截断到 2 倍上限，最多 10 条 |
| 请求体大小 | — | 64,000 字节 | 超出返回 413（先看 `content-length` 头，再按实际读取字节数检查） |
| 最大输出 | `AI_MAX_OUTPUT_TOKENS` | 900 | 传给模型的输出上限；另外在累计输出超过该值 ×4 个字符时主动停止读取 |
| 超时 | `AI_REQUEST_TIMEOUT_MS` | 30000 ms | `AbortController` 中止上游请求，返回 `error` 事件 |
| 每 IP 每分钟 | `AI_RATE_LIMIT_PER_MINUTE` | 6 | 超出返回 429“请求过于频繁” |
| 全站每日请求数 | `AI_DAILY_REQUEST_LIMIT` | 500 | 超出返回 429，提示切换到本地模式 |
| 全站每日 token 预算 | `AI_DAILY_TOKEN_LIMIT` | 200000 | 当日累计估算值达到预算后返回 429 |
| 机器人验证 | `TURNSTILE_SECRET_KEY` | 关闭 | 前端尚未接入，见第 5 节 |

## 3. 计数实现（`guard.ts`）

### 3.1 KV 键

| 键 | 含义 | TTL |
|---|---|---|
| `rl:<ipHash>:<分钟序号>` | 该 IP 在当前分钟的请求数 | 120 s |
| `req:<YYYY-MM-DD>` | 全站当日请求数 | 172800 s |
| `tok:<YYYY-MM-DD>` | 全站当日估算 token 数 | 172800 s |

- 日期按 UTC 计算（`new Date().toISOString()`），因此每日额度在北京时间 08:00 重置。
- `ipHash` 是对 `'agpt:' + IP` 做 SHA-256 后取前 8 字节的十六进制值（`guard.ts:75-78`）。
- `checkRate()` 的检查顺序是：分钟计数 → 每日请求数 → 每日 token 预算。前两项检查通过后会立刻把计数加 1。

### 3.2 token 估算

```
estimateTokens(s) = 中文字符数 + 非中文字符数 / 4   （向上取整）
本次用量 ≈ est(system 提示) + est(全部消息) + est(模型输出)
```

每次请求结束时（无论成功还是失败），在 `finally` 中写入 `tok:<日期>`（`chatHandler.ts:101-102`）。这是**粗略估算**，不是服务商的计费 token 数。对账请以服务商控制台为准。

## 4. 单次请求成本的上限估计

成本主要来自 system 提示。它由基础规则、任务说明和 RAG 资料组成。每条资料截断到 1400 字，最多 4 个品牌的套餐表和优惠码，再加上 `retrievalK` 条检索块（3–8 条，见 `RAG_ARCHITECTURE.md`）。当前代码**没有对整体上下文长度设上限**。

可以用以下方式估算日费用上限：

```
日费用上限 ≈ AI_DAILY_TOKEN_LIMIT × 服务商单价（输入与输出单价不同）
```

各服务商的单价请查阅其**当前官方价格页**。本文档不写具体价格。

## 5. 已知局限（上线前必须了解）

1. **未绑定 `AI_KV` 时**，计数存放在模块级 `MemoryKV` 中，只在单个 Workers 实例内有效。多个实例之间不共享，实例回收后计数清零，所以全站额度并不可靠。**正式开放前必须绑定 KV。**
2. **KV 不是原子计数器**：`get` 后再 `put` 存在竞态，并发请求可能超出限额。Cloudflare KV 是最终一致的，跨地域的分钟级限流可能不准确。另外，同一键的写入频率和每日写入次数受 KV 配额限制：每次请求会写 3 次（`rl`、`req`、`tok`），`AI_DAILY_REQUEST_LIMIT=500` 意味着每天约 1500 次写入。请对照 Cloudflare 当前的 KV 配额核实。KV 读写异常会被捕获，请求返回 503 并提示切换本地模式。需要严格计数时，可以考虑改用 Durable Objects 或 Cloudflare Rate Limiting 规则（**未实现**）。
3. token 预算是在请求**之前**检查的，所以单次请求可能让当日用量超出预算，超出量最多为一次请求的用量；并发时还会更多。
4. 分钟限流、每日请求数和 token 预算全部检查通过后才计数；`recommend`/`reports` 的输入校验在限流之前。因此被拒绝或非法的请求不消耗额度（有单元测试覆盖）。
5. **Turnstile 前端未接入**（`src/scripts/chat.ts` 不发送 `turnstileToken`）。如果设置 `TURNSTILE_SECRET_KEY`，所有请求都会被 403 拒绝，所以目前无法启用机器人验证。
6. **没有重试**，也就不会因为重试产生额外费用。但规格要求的“有限次数重试”尚未实现。
7. 规格中的“服务器全局预算上限”目前以“每日 token 估算预算 + 每日请求数”来近似实现。**没有按金额计算的预算**。

## 6. 上线前检查清单

- [ ] 绑定 `AI_KV`，并在 KV 中确认能看到 `req:`、`tok:` 键在增长
- [ ] 在服务商控制台设置硬性消费上限或预算告警（服务商侧的保护，本站代码无法替代）
- [ ] 根据预算调低 `AI_DAILY_TOKEN_LIMIT` 和 `AI_DAILY_REQUEST_LIMIT`
- [ ] 在补齐 Turnstile 前端之前，不要设置 `TURNSTILE_SECRET_KEY`
- [ ] 部署后，用脚本连续请求 7 次，确认第 7 次返回 429
- [ ] 运行 `npm test`（含“限流生效”“日额度生效”用例）和 `npm run typecheck`
