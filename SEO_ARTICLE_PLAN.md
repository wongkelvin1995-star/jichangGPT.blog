# SEO_ARTICLE_PLAN · 原创文章规划

> 更新日期：2026-12-03（20 家品牌专题按新资料库重写；第 15 号改为《七个时段的节点实测怎么看》；大佬云重新收录后其专题为第 51 号 brand-dalaoyun；新增主题支柱页 /ai-airport/ 与 /ai-platforms/ai-browser/）
> 现有 50 篇文章位于 `src/content/articles/*.md`，schema 见 `src/content.config.ts`（`title ≤ 40 字`、`number 1–50`、`group A–D`、`keywords`、`related`、`summary`）；写作规范见 `CONTENT_GUIDE.md`。
> 关键词与目标 URL 的对应关系见 `SEO_KEYWORD_MAP.md` / `seo-keyword-map.csv`（400 条**候选**关键词，不等于 400 个页面）。
> 本文中的“目标关键词”是文章 frontmatter `keywords` 字段的原文，**不代表已经获得任何搜索排名或流量**。

## 1. 现有 50 篇文章的统计

本地统计（正文按汉字计数，不含 frontmatter）：

| 指标 | 结果 |
|---|---|
| 篇数 | 50（A/B/C/D 各 10/20/10/10），与原始需求第二十四章标题一一对应 |
| 正文汉字数 | 最少 1002（`verify-ai-price-answers`）、最多 1209（`brand-lingdongyun`）、平均约 1079；均在 1000–1800 范围内 |
| 站内链接 | 每篇 3–19 个，平均约 6 个（`](/` 形式的 Markdown 链接） |
| 资料来源小节 | 50/50 篇含 `## 资料来源与核查说明` |
| 作者 / 日期 | 全部 `机场GPT编辑部`，`publishedAt` 与 `updatedAt` 均为 `2026-12-02` |
| 结构化数据 | C 组输出 `TechArticle`，其余 `BlogPosting`（`src/pages/articles/[slug].astro:20`） |
| Sitemap / RSS | 50 篇全部在 `sitemap-articles.xml` 和 `rss.xml` 中 |

## 2. 50 篇文章清单

URL 统一为 `/articles/{slug}/`。

### A 组：AI 机场推荐专题

| # | slug | 标题 | 目标关键词（frontmatter） |
|---|---|---|---|
| 01 | 2027-ai-airport-guide | 2027 AI机场推荐：预算、设备与使用需求指南 | AI机场推荐、2027机场选购、机场套餐预算、AI工具网络 |
| 02 | what-is-ai-airport | AI机场是什么？与普通机场有什么区别 | AI机场是什么、AI机场与普通机场区别、AI工具网络服务 |
| 03 | choose-plan-with-ai | 如何利用AI选择适合自己的机场套餐 | AI选机场套餐、机场套餐选择、AI推荐套餐、套餐核对 |
| 04 | how-airport-gpt-recommends | 机场GPT如何根据品牌资料生成选购建议 | 机场GPT推荐原理、推荐引擎权重、品牌资料库、选购建议生成 |
| 05 | ai-office-traffic-planning | AI办公用户应该如何规划网络流量 | AI办公流量、流量规划、机场流量估算、办公网络套餐 |
| 06 | chatgpt-network-guide | ChatGPT使用需求与网络服务选择指南 | ChatGPT网络、ChatGPT机场、ChatGPT使用需求、网络服务选择 |
| 07 | claude-network-checklist | Claude用户选购网络服务前需要确认什么 | Claude网络、Claude机场、Claude用户选购、网络服务检查清单 |
| 08 | gemini-network-conditions | Gemini用户如何了解网络连接条件 | Gemini网络、Gemini连接条件、Gemini机场、多模态AI网络 |
| 09 | multi-ai-tool-environment | 多元化AI工具使用环境如何规划 | 多AI工具、AI使用环境规划、多设备网络、AI工具组合 |
| 10 | ai-coding-network-plan | AI编程用户如何选择合适的网络套餐 | AI编程网络、AI编程机场、开发者流量规划、编程助手网络套餐 |

### B 组：20 家品牌独立专题 + 时段实测解读

| # | slug | 标题 | 目标关键词（frontmatter） |
|---|---|---|---|
| 11 | brand-lingdongyun | 灵动云AI办公需求与套餐选择分析 | 灵动云套餐、灵动云AI办公、灵动云优惠码、灵动云客户端 |
| 12 | brand-twilight | 暮光加速价格结构与AI使用需求指南 | 暮光加速价格、暮光加速套餐、暮光加速优惠码、暮光加速年付 |
| 13 | brand-breezenet | 微风网络流量配置与日常办公预算 | 微风网络套餐、微风网络办公预算、微风网络优惠码、微风网络半年付 |
| 14 | brand-flycat | 飞猫云月付年付套餐选购研究 | 飞猫云月付、飞猫云年付、飞猫云学生版、飞猫云优惠码 |
| 15 | node-test-timeslots | 七个时段的节点实测怎么看：延迟、响应率与选购 | 节点测速、机场延迟、时段实测、响应率 |
| 16 | brand-flyv | FLYV套餐容量及设备兼容性分析 | FLYV套餐、FLYV设备兼容、FLYV客户端、FLYV优惠码 |
| 17 | brand-wavenet | 浪网大流量套餐与AI创作需求 | 浪网大流量、浪网AI创作、浪网套餐、浪网优惠码 |
| 18 | brand-invisible | 隐形人客户端政策与选购指南 | 隐形人客户端、隐形人订阅、隐形人套餐、隐形人优惠码 |
| 19 | brand-laddercloud | 梯子云年付套餐成本研究 | 梯子云年付、梯子云套餐成本、梯子云优惠码、梯子云价格 |
| 20 | brand-worryfree | 无忧连接轻量网络使用方案 | 无忧连接轻量、无忧连接年付、无忧连接套餐、无忧连接优惠码 |
| 21 | brand-firefly | Firefly套餐档位及预算分析 | Firefly套餐价格、Firefly预算、Firefly年付、Firefly优惠码 |
| 22 | brand-globalcloud | 全球云服务资料与设备选择 | 全球云客户端、全球云设备、全球云套餐、全球云订阅 |
| 23 | brand-civet | 灵猫网络客户端及套餐指南 | 灵猫网络客户端、灵猫网络套餐、灵猫订阅、灵猫网络优惠码 |
| 24 | brand-flashleap | 闪跃不同套餐版本比较 | 闪跃套餐、闪跃FlashLeap、闪跃套餐比较、闪跃优惠码 |
| 25 | brand-kuajie | 跨界云网络服务及使用需求 | 跨界云、跨界云套餐、跨界云客户端、跨界云使用需求 |
| 26 | brand-sogo | Sogo云月付年付成本对比 | Sogo云月付、Sogo云年付、Sogo云套餐、Sogo云优惠码 |
| 27 | brand-v2yun | 唯兔云流量价格及优惠条件 | 唯兔云、唯兔云流量价格、唯兔云优惠码、V2云 |
| 28 | brand-u1s1 | U1S1日常使用与预算规划 | U1S1、有一说一机场、U1S1套餐、U1S1预算 |
| 29 | brand-lightspeed | 光速云套餐及兼容性资料分析 | 光速云、光速云LightSpeed、光速云套餐、光速云客户端 |
| 30 | brand-stardream | 星岛梦品牌服务及购买注意事项 | 星岛梦、星岛梦StarDream、星岛梦优惠码、星岛梦购买注意 |

> 第 19 篇（梯子云）已在 2026-12-02 链接更正后删除“入口目的品牌未确认”的相关表述。第 30 篇（星岛梦）按新资料写 nmw888 为 9 折，不得写 8 折。

### C 组：AI 技术与工具专题

| # | slug | 标题 | 目标关键词（frontmatter） |
|---|---|---|---|
| 31 | chatgpt-vs-claude | ChatGPT与Claude的功能及使用条件比较 | ChatGPT与Claude比较、AI对话工具选择、AI使用条件 |
| 32 | gemini-vs-deepseek-scenarios | Gemini与DeepSeek的常见使用场景 | Gemini使用场景、DeepSeek使用场景、AI模型选择 |
| 33 | what-is-multi-model-platform | 什么是多模型AI工具平台 | 多模型AI平台、AI聚合工具、官方API接入 |
| 34 | rag-brand-qa-accuracy | RAG知识库如何提高品牌问答准确性 | RAG知识库、品牌问答准确性、检索增强生成 |
| 35 | ai-reading-markdown-data | AI如何读取Markdown品牌资料 | Markdown品牌资料、AI读取文档、结构化数据 |
| 36 | why-ai-recommendation-needs-sources | AI推荐为什么需要真实数据来源 | AI推荐数据来源、AI幻觉、可信推荐 |
| 37 | verify-ai-price-answers | 如何判断AI回答中的价格信息是否可靠 | AI价格核对、套餐价格判断、折扣价与标价 |
| 38 | ai-vs-editorial-recommendation | AI推荐系统与普通编辑推荐有什么区别 | AI推荐系统、编辑推荐、推荐透明度 |
| 39 | prompts-for-plan-analysis | AI提示词如何帮助用户进行套餐分析 | AI提示词、套餐分析、提示词模板 |
| 40 | ai-vs-local-rule-query | AI工具与本地规则查询系统的区别 | 本地规则查询、AI工具区别、本地知识查询模式 |

### D 组：安全及实用选购专题

| # | slug | 标题 | 目标关键词（frontmatter） |
|---|---|---|---|
| 41 | ai-office-monthly-budget | AI办公用户如何计算每月网络预算 | AI办公预算、每月网络预算、流量规划 |
| 42 | heavy-traffic-ai-creators | 大流量AI创作用户需要注意什么 | AI创作流量、大流量套餐、AI视频生成 |
| 43 | ai-coding-vs-ai-art-network | AI编程与AI绘图的网络需求区别 | AI编程网络需求、AI绘图网络需求、网络套餐选择 |
| 44 | latency-vs-ai-response | 网络延迟与AI平台响应速度的关系 | 网络延迟、AI响应速度、首字等待时间 |
| 45 | network-ok-account-not-eligible | 为什么网络连接正常不代表AI账号具备使用资格 | AI账号资格、服务地区政策、网络连接条件 |
| 46 | api-key-security | AI API密钥应该如何安全管理 | API密钥安全、AI API管理、密钥泄露处理 |
| 47 | ai-privacy-protection | 使用AI工具时如何保护个人隐私 | AI隐私保护、AI数据安全、敏感信息脱敏 |
| 48 | never-share-subscription-with-ai | 机场订阅链接为什么不能随意交给AI | 订阅链接安全、机场订阅泄露、AI隐私 |
| 49 | avoid-wrong-plan-purchase | 如何利用品牌资料避免错误购买网络套餐 | 网络套餐购买、品牌资料核对、避免错误购买 |
| 50 | 2027-ai-network-checklist | 2027 AI网络服务选购完整准备清单 | 2027 AI网络服务、选购清单、网络套餐准备 |

## 3. 与关键词地图的关系

- 400 条候选词中，品牌词（201–400）每家 10 条：8 条指向品牌页 `/brands/{id}/`，2 条（“AI使用指南”“机场选购指南”）指向对应 B 组文章 `/articles/brand-{id}/`（见 `src/data/seo-keyword-map.json`）。
- 主题词（001–200）主要指向首页、工具页、AI 平台页、指南页、`/pricing/` 等；文章主要承接长尾信息意图。
- 品牌 × AI 平台组合词（如“灵动云ChatGPT使用条件”）只映射到已有品牌页与平台页的交叉说明，备注“不得宣称解锁”。**不为组合词单独建页。**
- Bing 数据列目前为空，需在接入 Bing Webmaster Tools 后回填到 `src/data/seo-keyword-map.json`，再运行 `npm run seo:keywords` 重新生成 CSV/MD（已回填的数据会保留）。

## 4. 未来文章规划原则

1. **不做批量薄页**：不为 400 个关键词逐个建页；不把 AI 聊天回答直接发布为文章；不按“品牌 × 平台 × 年份”排列组合生成页面。
2. **有数据才写**：每篇必须能引用 `brands.json` / `pricing.json` / `coupons.json` 中的具体字段，或有新的、可复核的公开资料；资料不足时宁可不写。
3. **沿用现有规范**：`CONTENT_GUIDE.md` 的硬性禁止（不虚构实测、不宣称解锁、网络条件 ≠ 账号资格 ≠ 地区政策、灵动云披露、正文不写推广 URL）。
4. **篇幅与结构**：正文 1000–1800 汉字；开头 `summary` 直接回答；H2/H3 分节；结尾 `## 资料来源与核查说明`；至少 3 个站内链接。
5. **编号**：`number` 只要求是正整数（`src/content.config.ts`），新增文章从 51 开始顺延。

## 5. 后续选题池（候选，未写）

按“能用现有数据回答真实问题”的程度排序。每个选题写之前先确认数据仍有效。

| 优先级 | 暂定标题 | 承接关键词（来自关键词地图） | 数据依据 | 备注 |
|---|---|---|---|---|
| P1 | 20 家机场年付最低档横向对比：月均成本与流量 | AI机场年付、AI机场月均成本 | `pricing.json` 年付价格、`minYearly.perMonth` | 与 `/pricing/yearly/` 互补，文章侧重解读而非重复表格 |
| P1 | 每 GB 成本怎么算：同价位套餐为何差距很大 | AI机场流量套餐、高性价比AI机场 | `pricing.json` trafficGB + 价格 | 结合 `/tools/calculator/` |
| P1 | 优惠码适用范围为什么常常“以结算为准” | AI机场价格及优惠码类品牌词 | `coupons.json` terms（灵动云、微风、光速云的排除记录） | 星岛梦必须写 9 折，不得写 8 折 |
| P2 | 客户端资料状态汇总：哪些品牌写明了哪些平台 | AI机场客户端、AI客户端选择 | `brands.json` clients / clientText 及字段 status | 只写“资料提及”，不写“实测可用” |
| P2 | 第三方测速记录怎么读：样本、时间、环境与局限 | AI机场网络质量判断、AI机场稳定性 | `brands.json` tests（均为第三方） | 不评分、不排名 |
| P2 | 一次性流量包适合谁 | AI机场流量 | `pricing.json` onetime 价格 | 仅限有一次性档的品牌 |
| P3 | 季度资料更新说明（2027 Q1 …） | — | 资料变更记录 | 与 `/updates/` 联动，仅在资料确有变动时发布 |
| P3 | 两品牌对比（如光速云 vs 星岛梦） | 品牌对比 | 两家的结构化资料 | 只在两家资料完整度都足够时写；不做 190 组全排列 |

建议节奏：上线后每月 2–4 篇，优先 P1；每篇发布后再按第 6 节提交。

## 6. 发布与维护流程

```powershell
# 新文章：新增 src/content/articles/{slug}.md（frontmatter 见 CONTENT_GUIDE.md）
npm run build
npm run audit:seo                                   # 必须 “✓ SEO 审计通过”
# 部署后（INDEXNOW_KEY 已配置时）只提交变化的 URL：
npm run indexnow -- --only=/articles/{slug}/        # 先 dry-run 确认列表
npm run indexnow -- --submit --only=/articles/{slug}/
```

- **修订现有文章**：资料变动（价格、优惠码、推广入口、星岛梦折扣）时修改正文并更新 `updatedAt`，`dateModified`、sitemap `lastmod` 会随之更新。
- **发布日期**：50 篇的 `publishedAt` 均为 `2026-12-02`（编写日）。原始需求要求“实际发布时间”，若正式上线晚于该日期，站长应决定是否统一改为实际上线日期，避免页面日期与实际可访问时间不符。
- 文章是否被 Bing 收录、排名如何，只能在部署并接入 Bing Webmaster Tools 后观察（见 `BING_SUBMISSION_GUIDE.md`）。
