# AI 回答验证（AI_RESPONSE_VALIDATION）

> 依据：`src/lib/ai/validation/validate.ts`、`src/lib/ai/retrieval/context.ts`（`validationData`）、`src/lib/markdown.ts`、`src/lib/server/chatHandler.ts`、`src/scripts/chat.ts`、`tests/unit/ai.test.ts`
> 状态：验证逻辑已通过单元测试；因为未配置 Key，**没有用真实模型输出验证过**。

## 1. 位置与时机

```
provider.stream() ──delta──▶ 前端实时显示（安全 Markdown，尚未验证）
        │ 流结束
        ▼
validateAnswer(full, validationData())   （chatHandler.ts:92）
        │
        ▼ SSE done { validation:{ok,issues,brands}, text }
前端用 done.text 替换整段内容，并显示“资料校验通过”或“⚠ N 处未通过资料校验”标签
```

验证数据 `validationData()` 包括：20 家 `brands`、`plansByBrand`、`couponByBrand`、`linkByBrand`，与站内其他功能使用同一份数据源。

## 2. 验证步骤（按执行顺序）

### 2.1 system 提示泄露（金丝雀）

如果输出中包含 `PROMPT_CANARY = 'AGPT-CANARY-5Q7X'`，直接返回 `ok:false`，正文替换为“该回答因安全原因已被拦截。”，后续步骤不再执行。

### 2.2 链接

- 匹配 `https?://…` 形式的 URL。只有两种情况保留：URL 与 `brand-links.json` 中的推广链接**完全一致**，或者主机名为 `jichanggpt.blog`（可通过 `extraAllowedHosts` 扩展）。
- 其余 URL 替换为 `[链接已移除]`，并记录一条 `url` 类型的问题。

### 2.3 优惠码

- 匹配 `优惠码` 后 0–6 个非字母数字字符，再接 3–20 位字母数字的串，与 `coupons.json` 中的码做比较（不区分大小写）。
- 不在资料库中的码记录为 `coupon` 问题，**正文不删除**。

### 2.4 价格

- 先按空行切分段落，再按 `。\n！？；` 切分句子。
- 品牌归属规则：句中**只有一个**品牌时，价格归属该品牌；句中**没有**品牌时，沿用同段上一句的品牌；句中有**多个**品牌时，该句跳过，并清除沿用的品牌。
- 匹配的金额格式为 `¥N`、`￥N`、`N 元`。
- 每个品牌的已知价格集合（`knownPrices`）包括：
  - 每个套餐每个周期的标价；
  - 标价 ÷ 周期月数（折合月成本）；
  - 如果该品牌优惠码的 `discountRate` 已确认（前 20 家为 0.8），再加上折后总价和折后月成本。
  - **星岛梦的 `discountRate` 为空**，因此 8 折价格不在集合中（测试“星岛梦不自动套 8 折”）。
- 金额与集合中任一值相差不超过 0.02 时视为通过，否则记录为 `price` 问题。

### 2.5 结果

只要存在 `price` 或 `coupon` 问题，就在正文末尾追加一段提示：“⚠️ 本回答包含无法与本站资料核对的价格或优惠码，已标记为未验证；请以品牌页面与结算页为准。”

返回值为 `{ ok, issues[], text, brands }`，其中 `brands` 用于前端从白名单生成品牌资料按钮和推广按钮。

## 3. 安全 Markdown（`src/lib/markdown.ts`）

- 先去掉 NUL 字符，再对全文做 HTML 转义（`& < > " '`），然后只解析有限语法：标题（降两级，最多到 h4）、加粗、斜体、行内代码、代码块、表格、有序和无序列表、引用。
- 链接 `[text](url)` 只有两种情况会生成 `<a>`：站内路径（`/` 开头、不以 `//` 开头、只含安全字符），或者 `allowUrl()` 返回 true 的 http(s) 地址（带 `rel="sponsored nofollow noopener noreferrer"`）。其他链接降级为纯文本。
- `src/scripts/chat.ts` 调用 `renderMarkdown(text)` 时**没有传入 `allowUrl`**，所以聊天中所有外部 URL 都不会变成可点击链接。推广入口只来自 `kb.links` 白名单生成的按钮。
- 不支持原始 HTML、图片和 iframe。

## 4. 测试用例（`tests/unit/ai.test.ts`）

| 用例 | 断言 |
|---|---|
| 真实价格通过 | “灵动云拂风月付 ¥20，年付穿云 ¥99”没有价格问题 |
| 虚构价格被标记 | “灵动云月付只要 ¥3”被标记，并追加“未验证”提示 |
| 8 折折后价可通过，星岛梦不自动套 8 折 | 灵动云 ¥16 通过；星岛梦的折后 ¥20 被标记 |
| 虚构优惠码被标记 | `FAKE999` 被标记；`ld888` 不被标记 |
| 非白名单链接被移除，白名单保留 | `evil.example.com` 被移除；灵动云推广链接保留 |
| 系统提示泄露被拦截 | `ok:false`，正文中不含金丝雀 |
| 安全 Markdown 4 例 | script/img 被转义；`javascript:` 降级为文本；属性注入无效；表格和代码块正常渲染 |
| 处理器端到端（伪造 fetch） | `done` 中包含价格问题，`evil.test` 被移除 |

```powershell
npm test
npm run typecheck
```

## 5. 局限与规格差异

- 规格要求“模型生成不存在的套餐或品牌时，拒绝展示对应字段”。目前**价格和优惠码只做标记，不删除**；也**没有检测**非白名单的品牌名或虚构的套餐名（`ValidationIssue` 中的 `'brand'` 类型已定义，但从未产生）。
- **多品牌对比表**：表头一行含有多个品牌，会清除沿用的品牌，后续数据行如果不含品牌名就不会被检查。因此 `compare` 任务表格中的价格基本**不在验证范围内**。
- **派生数值可能被误报**：`pricing-analysis` 要求的“每 GB 成本”、自行换算的季付月均价等，只要写成 `¥x` 或 `x 元`，就会因为不在已知集合中而被标记。
- 只能识别“优惠码 XXX”这种写法；其他写法中出现的码不检查。
- 金丝雀只能发现原文复述，翻译或改写后的泄露无法拦截。
- 正文中 `[n]` 形式的资料编号**不做核对**。
- 流式过程中显示的 `delta` 文本是**未经验证**的，只有在 `done` 事件到达后才会被替换。如果中途出错，前端会丢弃未经验证的部分文本，只显示错误提示（`src/scripts/chat.ts`）。
- 输出达到 `AI_MAX_OUTPUT_TOKENS × 4` 字符时会被截断，截断后的文本同样会经过验证并发送 `done`。
