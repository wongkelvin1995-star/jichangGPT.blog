# AI 服务商接入说明（AI_PROVIDER_SETUP）

> 适用站点：机场 GPT（https://jichanggpt.blog/）
> 文档依据：`src/lib/ai/providers/index.ts`、`src/lib/server/chatHandler.ts`、`functions/api/*.ts`、`.env.example`
> 文档日期：2026-12-02

## 1. 当前状态（如实说明）

| 服务商 | 适配器 id | 规划阶段 | 代码状态 | 线上状态 |
|---|---|---|---|---|
| OpenAI | `openai` | 第一阶段 | 适配器已实现 | **待配置**（未填写 API Key 与模型名） |
| Anthropic Claude | `anthropic` | 第一阶段 | 适配器已实现 | **待配置** |
| Google Gemini | `gemini` | 第二阶段 | 适配器已实现 | **待配置** |
| DeepSeek | `deepseek` | 第二阶段 | 适配器已实现 | **待配置** |
| 其他兼容模型 | — | 扩展阶段 | **未实现** | — |

- 目前**没有任何 API Key**，`AI_ENABLED` 在 `.env.example` 中为 `false`。没有任何模型处于上线状态。
- 适配器只通过单元测试验证：`tests/unit/ai.test.ts` 用伪造的 `fetch`（`fakeOpenAI`）调用 `handleChat()`，只覆盖了 OpenAI 兼容格式的流式解析。Anthropic、Gemini、DeepSeek 的真实请求和响应格式**没有经过任何实际调用验证**。
- Cloudflare Pages Functions（`functions/api/chat.ts`、`models.ts`、`recommend.ts`）**没有在 wrangler 下运行过，也没有部署过**。
- 未配置时，前端只提供“本地资料查询”模式（`src/lib/ai/local/localAssistant.ts`）。该模式不调用任何大模型，回答上会明确标出“本地资料查询（规则检索，非大语言模型）”。

## 2. 架构：统一的 `AIProviderAdapter`

定义位置：`src/lib/ai/providers/index.ts`

```ts
interface AIProviderAdapter {
  id: 'openai' | 'anthropic' | 'gemini' | 'deepseek';
  label: string; vendor: string; stage: 1 | 2;
  isConfigured(env): boolean;   // Key 与 *_MODEL 都非空才为 true
  model(env): string;           // 只从环境变量读取
  stream(req, env, fetchImpl?): AsyncGenerator<string>; // 逐段产出文本
}
```

- 白名单为 `PROVIDERS = [openai, anthropic, gemini, deepseek]`。`getProvider(id)` 找不到对应 id 时，`/api/chat` 返回 400“不支持的模型服务”（`chatHandler.ts:33-34`）。
- **启用条件**：`AI_ENABLED === 'true'`，并且该服务商的 `*_API_KEY` 与 `*_MODEL` 都非空（去掉首尾空白后判断）。缺任何一个，`providerStatus()` 都返回 `enabled:false`，`reason` 为“服务端未配置 API Key 或模型名称”。测试“未配置时模型显示未启用”覆盖了只有 Key、没有模型名的情况。
- **代码里不写任何模型名称**。模型名只从 `OPENAI_MODEL`、`ANTHROPIC_MODEL`、`GEMINI_MODEL`、`DEEPSEEK_MODEL` 读取。填写前请到各服务商**当前的官方文档**核实可用的模型 ID。本文档不推荐具体型号。
- 上游返回非 2xx 时，`ensureOk()` 只抛出“<厂商> 接口返回 <状态码>”。上游响应正文可能含账户信息，所以不会透传。上游返回 429 时保留 429 状态，其余一律映射为 502。

## 3. 各适配器的请求格式（代码现状，部署前须对照官方文档核实）

| 适配器 | 端点（代码中硬编码） | 鉴权头 | 输出上限参数 | 流式解析 |
|---|---|---|---|---|
| openai | `https://api.openai.com/v1/chat/completions` | `authorization: Bearer <key>` | `max_completion_tokens` | SSE `data:` 行；读取 `choices[0].delta.content`；遇到 `[DONE]` 结束 |
| deepseek | `https://api.deepseek.com/chat/completions` | `authorization: Bearer <key>` | `max_tokens` | 同 OpenAI 兼容格式 |
| anthropic | `https://api.anthropic.com/v1/messages` | `x-api-key: <key>`，`anthropic-version: 2023-06-01` | `max_tokens` | 读取 `content_block_delta` / `text_delta`；`error` 事件抛错；`message_stop` 结束 |
| gemini | `https://generativelanguage.googleapis.com/v1beta/models/<model>:streamGenerateContent?alt=sse` | `x-goog-api-key: <key>` | `generationConfig.maxOutputTokens` | 读取 `candidates[0].content.parts[].text` |

各适配器对 system 提示的放法不同：OpenAI 和 DeepSeek 把它作为 `role: system` 的首条消息；Anthropic 放在顶层 `system` 字段；Gemini 放在 `systemInstruction`，并把 `assistant` 角色映射为 `model`。

**部署前必须逐项核实**：端点路径、鉴权头、`anthropic-version` 取值、输出上限参数名（OpenAI 的 `max_completion_tokens` 与其他家的 `max_tokens` 不同）、Gemini 的 API 版本路径，以及 SSE 事件格式。这些都以各家当前的官方 API 文档为准。如有变化，只需修改 `src/lib/ai/providers/index.ts` 一个文件。

## 4. 接入步骤

### 4.1 本地调试（未在本项目验证）

```powershell
Copy-Item .env.example .dev.vars
# 编辑 .dev.vars：AI_ENABLED=true，并为至少一家填写：
#   OPENAI_API_KEY=<your-key>
#   OPENAI_MODEL=<按官方文档核实的模型 ID>
npm run build
# wrangler 不在本项目依赖中，需自行安装后运行（尚未验证）：
npx wrangler pages dev dist
```

> 项目根目录的 `.gitignore` 已忽略 `.dev.vars` 与 `.env*`（保留 `.env.example`）。提交前仍请用 `git status` 确认没有密钥文件。

### 4.2 Cloudflare Pages 线上配置

1. 在 Pages 项目 → Settings → Variables and Secrets 中，把 `*_API_KEY` 添加为 **Secret**（加密），模型名与限额参数添加为普通变量。
2. 设置 `AI_ENABLED=true`。
3. （强烈建议）绑定一个 KV 命名空间，变量名为 `AI_KV`（`functions/api/chat.ts:5,9`）。未绑定时，限流和额度计数会退化为单个实例内的内存计数，详见 `AI_COST_CONTROL.md`。
4. 重新部署后，访问 `GET /api/models`，确认目标服务商返回 `enabled:true`。
5. 在 `/ai/chat/` 的模型下拉框中选择该服务商并发起一次真实请求。确认能流式输出、回答下方显示“资料校验通过”或问题标记，并且 SSE 响应中不含 Key。
6. 完成以上验证之前，**不得**在任何页面或文档中宣称该模型“已上线”。

## 5. 前端如何决定可选模型

`src/scripts/chat.ts` 会读取 `/api/models`。`enabled:false` 的服务商在下拉框中显示为“（未启用）”，并且处于 `disabled` 状态，不能被选中（`chat.ts:41-54`）。默认选项始终是“本地资料查询（无需 API）”。

如果 AI 请求失败，或者 SSE 返回 `error` 事件，界面会显示“切换到本地资料查询模式”按钮（`chat.ts:190-196`）。

## 6. 新增服务商（扩展阶段，未实现）

1. 在 `src/lib/ai/providers/index.ts` 中新增一个适配器。如果对方兼容 OpenAI 格式，可复用 `openAICompatible()`。
2. 把 `id` 加入 `AIProviderAdapter['id']` 联合类型和 `PROVIDERS`。
3. 在 `.env.example` 中增加 `<NAME>_API_KEY` 和 `<NAME>_MODEL`。
4. 在 `src/scripts/chat.ts` 的 `ALL_PROVIDERS` 中加入显示名。
5. 在 `tests/unit/ai.test.ts` 中补充伪造 `fetch` 的流式解析测试，然后运行 `npm test`、`npm run typecheck`。

## 7. 与规格的差异

- 规格要求“设置超时及有限次数重试”。当前只实现了超时（`AI_REQUEST_TIMEOUT_MS`，见 `chatHandler.ts:75-76`），**没有实现重试**。
- 规格中的“其他合法兼容模型（扩展阶段）”尚未实现。
- 规格要求“已配置 API 时真实调用正常、模型切换有效”。因为没有 Key，这两项**无法验证**，状态为待配置。
