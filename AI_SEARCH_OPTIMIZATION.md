# AI_SEARCH_OPTIMIZATION · AI 搜索可读性（GEO）说明

> 编写日期：2026-12-02
> 本文说明站点为“被 AI 搜索 / 生成式搜索正确理解和引用”所做的**内容与结构**工作，以及仍存在的缺口。
> **任何措施都不能保证被 Bing Copilot、ChatGPT 搜索、Perplexity 等引用或推荐；站点尚未部署，也没有任何被 AI 搜索引用的记录。** `llms.txt` 不是 Bing 排名因素。

## 1. 基本原则（已在代码与内容规范中落实）

1. **同一内容**：站点为纯静态 HTML（`astro.config.mjs`：`output: 'static'`），没有按 User-Agent 区分内容的逻辑；AI 爬虫、搜索引擎与普通用户看到的是同一份 HTML。
2. **事实可追溯**：品牌价格、优惠码、链接只来自 `src/data/*.json`（由 `source-md/` 生成），文章规范要求每篇写明来源与核查日期（`CONTENT_GUIDE.md`）。
3. **不夸大**：不写“解锁 ChatGPT”“100% 可用”“AI 专线最快”等；网络连接条件、AI 账号资格、服务地区政策三者分开说明。
4. **区分三种“推荐”**：编辑推荐顺序（灵动云第一，有运营关系）、AI/规则匹配结果、第三方测试记录相互独立，并在 `/methodology/`、`/disclosure/`、页脚中说明。

## 2. 原始需求第三十章要求逐项对照

| 要求 | 实现情况 | 位置 |
|---|---|---|
| 开头直接回答核心问题的摘要 | 已实现：文章“要点”框、品牌页“摘要”框、工具页“一句话说明”、指南与平台页 summary；首页用 lead 段落 | `articles/[slug].astro:33`、`brands/[id].astro:52-55`、`layouts/ToolPage.astro:18`、`index.astro:40`；构建产物中除首页外所有 HTML 页面都含 `summary-box` |
| 清晰的品牌及技术术语定义 | 已实现（内容层）：文章规范要求术语首次出现给出定义；品牌页列出别名与英文名，JSON-LD `Brand.alternateName` | `CONTENT_GUIDE.md`、`brands/[id].astro:39` |
| 可独立理解的事实段落 | 已实现（内容层）：规范要求段落可独立理解 | `CONTENT_GUIDE.md`“写作风格” |
| 结构化套餐表格 | 已实现：品牌页完整套餐表（HTML `<table>`，带来源 caption）；`/pricing/`、`/pricing/monthly/`、`/pricing/yearly/` | `brands/[id].astro:68-70`（`PlanTable`） |
| 明确资料来源 | 已实现：品牌页 caption 写明源文件与核实日期；50/50 篇文章含“资料来源与核查说明” | `src/data/sources.json`、文章末节 |
| 真实核查日期 | 已实现：品牌 `verifiedAt` 2026-12-01、页脚“品牌资料核实”日期、平台页 `checkedAt`、文章 `updatedAt` | `src/lib/site.ts`、`Base.astro:87` |
| 可引用的 FAQ | 已实现：200 条品牌 FAQ + 50 条通用 FAQ（`src/data/faq-brands.json`、`faq-general.json`），平台页与指南另有 frontmatter FAQ；均输出 `FAQPage` JSON-LD | `/faq/`、品牌页、平台页、指南、工具页 |
| 推荐方法及计算规则 | 已实现：`/methodology/` 说明四阶段推荐与默认权重（预算 25%、流量 25%、设备 20%、客户端 15%、计费周期 10%、资料完整度 5%）；计算器页面写出计算式 | `src/pages/methodology/index.astro`、`src/components/tools/PricingTool.astro:37` |
| 已知限制及适用条件 | 已实现：40 字段中的“未确认”原样显示；入口存疑时的 `linkWarning` 提示机制；星岛梦 9 折（不得写 8 折）；时段实测注明“延迟 ≠ 速度、本站未复测”；所有价格注明“未折扣标价、以结算为准、未经实测” | 品牌页字段表、`BRAND_DATA_AUDIT.md` |
| 可选 `/llms.txt` | 已实现 | `src/pages/llms.txt.ts`，见第 3 节 |

## 3. llms.txt

- 地址：`https://jichanggpt.blog/llms.txt`（部署后），构建产物 `dist/llms.txt` 约 13 KB。
- 内容：站点一句话说明（独立站、非官方、价格为历史标价、未做 AI 平台可用性测试、灵动云运营关系披露）→ 核心页面 → 20 家品牌（最低记录月付/年付）→ AI 平台知识 → 指南 → 文章，链接全部来自 `allRoutes()`，与 sitemap 同源。
- 代码注释已写明：“不是排名因素，也不保证被 AI 搜索引用”（`src/pages/llms.txt.ts:5`）。
- 维护：内容随构建自动更新，无需手改。

## 4. 结构化数据（帮助机器理解，不保证引用）

见 `BING_SEO_AUDIT.md` 第 3 节。要点：WebSite、Organization、BreadcrumbList、ItemList、BlogPosting/TechArticle、Article、FAQPage、WebApplication；**没有**虚构评分（无 `AggregateRating`/`Review`）、评论数、用户数或官方认证。

## 5. 爬虫访问策略

- `robots.txt`（`src/pages/robots.txt.ts`）对所有 User-agent 一视同仁：`Allow: /`，仅 `Disallow: /api/`。没有针对 GPTBot、ClaudeBot、PerplexityBot 等的单独规则。
- 是否允许 AI 训练类爬虫属于站长的业务决定，代码中未作区分。如需调整，在 `robots.txt.ts` 中增加对应 User-agent 规则即可。
- 部署在 Cloudflare 时，请留意 Cloudflare 面板中与“AI 爬虫拦截 / 托管 robots.txt”相关的设置，它们可能覆盖或追加站点自身的 robots 规则，导致与本文描述不一致。上线后请访问线上 `robots.txt` 确认实际内容。
- Bing Copilot 等基于 Bing 索引的产品依赖 Bing 的正常抓取与收录，先完成 `BING_SUBMISSION_GUIDE.md` 的步骤。

## 6. 私有与动态内容不进入 AI 搜索

| 内容 | 处理 |
|---|---|
| `/api/*` | robots Disallow + `X-Robots-Tag: noindex`（`public/_headers`） |
| `/account/`（个人工作台）、`/search/` | 页面 noindex + `X-Robots-Tag: noindex`，不在 sitemap / llms.txt 中 |
| AI 对话历史、个人选购报告 | 只保存在用户浏览器本地存储，不生成公开 URL |
| `/data/*`（如 `/data/kb.json` 知识库、`/data/pages.json` 搜索索引） | 可公开访问（前端本地模式需要），`X-Robots-Tag: noindex`；内容与公开页面相同，无私人数据 |

## 7. 建议的上线后观察方式（不承诺结果）

- 在 Bing Webmaster Tools 中观察品牌页、FAQ、方法论页的展示与点击（有数据后再记录）。
- 定期在各 AI 搜索产品中以“机场GPT”“品牌名 + 优惠码”等查询，检查是否出现**错误引用**（如把星岛梦写成 8 折、把编辑推荐说成实测第一、引用已作废的旧推广链接）。发现错误时，优先修正本站对应页面的表述使其更明确，而不是追加关键词。
- 记录观察日期与截图，不要把个别观察结果写成“已被 AI 搜索推荐”。

## 8. 已知缺口

| # | 缺口 | 建议 |
|---|---|---|
| 1 | 首页没有 `summary-box` 形式的摘要框（有 lead 段落） | 可选：在首页 Hero 下增加一段“机场 GPT 是什么、数据从哪里来、推荐如何生成”的直接回答 |
| 2 | 平台页 `checkedAt` 均为 2026-12-02（编写日），平台政策（账号、地区、价格）变化快 | 上线前与每季度核对各平台官方资料，更新 `checkedAt` |
| 3 | 价格为 2026-12-01 前的历史标价 | 资料更新后同步 `SITE.dataVerified`，llms.txt 与页脚日期会自动更新 |
| 4 | 星岛梦折扣为 9 折 | 最容易被 AI 搜索错误转述为 8 折，全站保持“9 折、不得按 8 折计算”的明确表述 |
| 5 | 没有针对 AI 搜索引用情况的自动化监测 | 按第 7 节人工抽查 |
