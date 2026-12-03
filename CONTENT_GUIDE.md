# 机场 GPT 内容编写规范（文章 / 平台页 / 指南 / 提示词 / FAQ）

站点：机场 GPT（Airport GPT），https://jichanggpt.blog/ ，简体中文，独立 AI 工具与机场资料博客。
本站**不是** OpenAI、Anthropic、Google 或任何 AI 服务商的官方平台，不得暗示合作关系。
当前日期：2026-12-02。所有发布日期写 `2026-12-02`。作者统一写 `机场GPT编辑部`。

## 唯一事实来源

- `src/data/brands.json`（20 家品牌结构化资料，含 minMonthly / minYearly / clients / tests / notes / fields）
- `src/data/pricing.json`（全部套餐，价格为未折扣标价）
- `src/data/coupons.json`（优惠码：多数 8 折；微风网络、唯兔云、Sogo云、星岛梦 9 折；隐形人、梯子云、光速云 8 折由站长 2026-12-03 确认；星岛梦 nmw888 **禁止**写成 8 折）
- `source-md/推荐机场资料库_19家_2026-12-03.md`（品牌资料）、`source-md/全时段宽带节点实测与购买人群指南.md`（时段实测，对应 src/data/node-tests.json）

品牌相关的价格、流量、优惠码、线路、客户端说法**只能**来自以上文件。没有的数据就写"公开资料未确认"，不得编造。

## 硬性禁止

- 不得虚构任何测速、实测、用户体验、评分、用户数量、AI 平台测试结果。
- 不得声称任何机场"解锁 ChatGPT/Claude/Gemini"、"100%可用"、"永不封号"、"AI专线最快"、"稳定率 99.99%"等。
- 网络连接条件 ≠ AI 账号资格 ≠ 服务地区政策，三者必须分开说明。
- 灵动云是本站**第一编辑推荐**（含运营关系披露），不是实测第一，不得称其 ChatGPT/Claude 性能第一。
- 不得写出推广链接 URL（推广按钮由页面组件从白名单生成）；正文可链接本站内部页面。
- 不复制其他网站文章、提示词库或 FAQ；全部原创。
- 不提及、不教授绕过 AI 服务商地区/账号限制的方法；可以说明"请遵守服务商条款及当地法律法规"。
- 不公开订阅链接、IP、令牌等敏感信息。

## 写作风格（GEO / AI 搜索友好）

- 开头 `summary` 用 1–2 句直接回答核心问题。
- 用 H2/H3 分节（正文不要写 H1，页面模板会输出 H1）。
- 段落可独立理解；术语首次出现给出定义；有表格时用 Markdown 表格。
- 末尾必须有 `## 资料来源与核查说明` 小节：写明数据来自本站品牌资料库（核实日期 2026-12-01）、公开历史档案、未经本站实测等限制。
- 适度加入站内链接（Markdown 链接，必须以 `/` 开头并以 `/` 结尾），只用下方 URL 表中的地址。

## 站内 URL 表（可用于内链）

/ 首页；/ai/ AI工具中心；/ai/chat/ 多模型对话；/ai/recommend/ AI推荐；/ai/brand-assistant/ 品牌问答；/ai/pricing-analysis/ 套餐分析；/ai/compare/ AI对比；/ai/budget-advisor/ 预算顾问；/ai/traffic-advisor/ 流量顾问；/ai/client-advisor/ 客户端顾问；/ai/network-assistant/ 网络知识助手；/ai/reports/ 选购报告；
/ranking/ 编辑推荐榜；/brands/ 品牌库；/brands/{brandId}/ 品牌页；/knowledge/ 知识库说明；/pricing/ 价格中心；/pricing/monthly/；/pricing/yearly/；/compare/；/clients/；/compatibility/；/coupons/；/tools/；/tools/calculator/；/prompts/；
/ai-platforms/ 及 /ai-platforms/{chatgpt|claude|gemini|deepseek|grok|perplexity|copilot|poe|midjourney|github-copilot}/；
/guides/ 及 /guides/{ai-work|ai-coding|ai-creation|security|2027|chatgpt-office|claude-research|gemini-multimodal|multi-device}/；
/articles/ 及 /articles/{slug}/；/faq/；/methodology/；/ai-policy/；/disclosure/；/privacy/。

品牌 ID（brandId）：lingdongyun 灵动云、twilight 暮光加速、breezenet 微风网络、flycat 飞猫云、invisible 隐形人、laddercloud 梯子云、flyv FLYV、wavenet 浪网、worryfree 无忧连接、firefly Firefly、globalcloud 全球云、civet 灵猫网络、flashleap 闪跃、kuajie 跨界云、sogo Sogo云、v2yun 唯兔云、u1s1 U1S1、lightspeed 光速云、stardream 星岛梦。

## 50 篇文章 slug 表（文件：`src/content/articles/{slug}.md`）

A 组：01 `2027-ai-airport-guide`｜02 `what-is-ai-airport`｜03 `choose-plan-with-ai`｜04 `how-airport-gpt-recommends`｜05 `ai-office-traffic-planning`｜06 `chatgpt-network-guide`｜07 `claude-network-checklist`｜08 `gemini-network-conditions`｜09 `multi-ai-tool-environment`｜10 `ai-coding-network-plan`
B 组（11–30，按品牌顺序）：`brand-lingdongyun`、`brand-twilight`、`brand-breezenet`、`brand-flycat`、`brand-dalaoyun`、`brand-flyv`、`brand-wavenet`、`brand-invisible`、`brand-laddercloud`、`brand-worryfree`、`brand-firefly`、`brand-globalcloud`、`brand-civet`、`brand-flashleap`、`brand-kuajie`、`brand-sogo`、`brand-v2yun`、`brand-u1s1`、`brand-lightspeed`、`brand-stardream`
C 组：31 `chatgpt-vs-claude`｜32 `gemini-vs-deepseek-scenarios`｜33 `what-is-multi-model-platform`｜34 `rag-brand-qa-accuracy`｜35 `ai-reading-markdown-data`｜36 `why-ai-recommendation-needs-sources`｜37 `verify-ai-price-answers`｜38 `ai-vs-editorial-recommendation`｜39 `prompts-for-plan-analysis`｜40 `ai-vs-local-rule-query`
D 组：41 `ai-office-monthly-budget`｜42 `heavy-traffic-ai-creators`｜43 `ai-coding-vs-ai-art-network`｜44 `latency-vs-ai-response`｜45 `network-ok-account-not-eligible`｜46 `api-key-security`｜47 `ai-privacy-protection`｜48 `never-share-subscription-with-ai`｜49 `avoid-wrong-plan-purchase`｜50 `2027-ai-network-checklist`

### 文章 frontmatter（严格 YAML，字符串用双引号）

```yaml
---
title: "标题（≤ 32 字）"
description: "Meta 描述，60–110 个汉字，独立原创"
number: 1
group: "A"
publishedAt: "2026-12-02"
updatedAt: "2026-12-02"
author: "机场GPT编辑部"
brand: "lingdongyun"        # 仅 B 组填写，其余省略此行
keywords: ["关键词1", "关键词2", "关键词3"]
related: ["其他文章slug", "其他文章slug"]
summary: "开头直接回答核心问题的 1–2 句话。"
---
```

正文 1000–1800 个中文字符，实际解决用户问题。

## 本站功能事实（写到本站时必须准确）

- 本地知识查询模式：无需 API 即可运行，在浏览器内对 20 家品牌结构化数据做搜索、筛选、预算计算、对比和规则式推荐，明确标记为"本地资料查询"，不是大模型。
- AI 模型模式：服务端接入 OpenAI / Anthropic Claude / Google Gemini / DeepSeek 的官方 API（由站长配置密钥后启用，未配置时界面显示"未启用"）。回答基于检索到的品牌资料，价格/优惠码/链接会经过白名单校验。
- 推荐引擎：先硬性过滤（预算、流量、设备、计费周期、客户端），再按默认权重排序：预算 25%、流量 25%、设备兼容 20%、客户端 15%、计费周期 10%、资料完整度 5%；权重是本站需求匹配规则，不是网络质量测试。兼容性没有资料证据时不视为满足。
- 编辑推荐顺序（灵动云第一）与 AI 匹配结果、第三方测试记录三者独立。
