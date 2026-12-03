# 项目架构 · 机场 GPT

> 架构公式：**Astro SSG（可抓取的静态 SEO 内容）+ Cloudflare Pages Functions（动态 AI 接口）+ 结构化知识库 + 轻量 RAG + AIProviderAdapter**。
> 核心原则：静态内容与 AI 接口相互独立——即使 `/api/*` 全部不可用，品牌页、价格中心、文章仍可正常打开，聊天/工具自动回退本地模式（`astro.config.mjs` 注释、`src/scripts/chat.ts` `loadModels()` 失败时返回空列表）。

---

## 1. 总体数据流

```text
source-md/*.md（品牌原始资料）
   │  scripts/import-md.ts（按 src/data/brand-order.json 映射；缺依据字段 → null + status:"unknown"）
   ▼
src/data/ brands.json · pricing.json · coupons.json · brand-links.json · sources.json
   │  scripts/build-knowledge.ts（语义分块 + 品牌 FAQ）
   ├──► src/data/knowledge.json ──► 服务端 RAG（src/lib/ai/retrieval/context.ts）
   └──► public/data/kb.json ──────► 浏览器本地模式（src/scripts/kb.ts loadKB()，按需 fetch）
   │
   ▼  src/lib/data.ts（唯一数据入口：brands / plansByBrand / couponByBrand / linkByBrand / sourcesByBrand）
astro build ──► dist/（129 个 HTML + sitemap/rss/llms.txt/robots）──► scripts/postbuild.ts 校验
```

浏览器侧与服务端侧使用**同一份**推荐引擎、计算器、检索与 Markdown 渲染代码（`src/lib/**` 被 `src/scripts/*.ts` 与 `src/lib/server/*.ts` 共同引用），保证本地模式与 AI 模式的数据一致。

---

## 2. 目录结构（实际）

```text
astro.config.mjs          site / trailingSlash:'always' / output:'static' / compressHTML / prefetch:false
functions/api/            Cloudflare Pages Functions（薄包装）
  chat.ts                 onRequest → handleChat()（SSE 流式）
  models.ts               onRequestGet → providerStatus()（各模型启用状态，不返回密钥）
  recommend.ts            onRequestPost → validateInput() + recommend()（无需模型）
scripts/                  Node 原生运行的 TS 脚本
  import-md.ts  build-knowledge.ts  postbuild.ts  audit-data.ts  audit-seo.ts
  build-keyword-map.ts  indexnow.ts  make-og.ts
source-md/                品牌资料 MD（推荐机场资料库_19家_2026-12-03.md、全时段宽带节点实测与购买人群指南.md、官网客户端说明）
public/                   _headers · favicon.svg · og-default.png · data/kb.json（构建生成）
src/
  content.config.ts       内容集合：articles（≤50 编号）、platforms、guides（zod schema）
  content/                articles/(50) guides/(9) ai-platforms/(10) prompts/prompts.json
  data/                   统一数据源 JSON（见 §1）+ faq-brands.json / faq-general.json / seo-keyword-map.json
  lib/
    data.ts  site.ts  types.ts  markdown.ts（安全 Markdown 渲染）
    recommendation/engine.ts     四阶段推荐引擎
    calculators/index.ts         折合月成本、每 GB 成本、折后价、流量估算
    ai/providers/index.ts        AIProviderAdapter：openai / anthropic / gemini / deepseek
    ai/prompts/tasks.ts          10 个任务配置（不同指令、检索条数、输出格式）
    ai/retrieval/search.ts       CJK bigram BM25 索引 + 品牌别名识别
    ai/retrieval/context.ts      服务端上下文：结构化数据优先，文本检索补充，带引用编号
    ai/local/localAssistant.ts   本地资料查询模式（无模型）
    ai/validation/validate.ts    回答验证：URL 白名单、价格、优惠码、提示词泄露金丝雀
    faq/brandFaq.ts              品牌 FAQ 生成（构建期）
    seo/routes.ts                可索引 URL 注册表（sitemap / IndexNow / 审计共用）
    server/chatHandler.ts        /api/chat 平台无关处理器
    server/guard.ts              配置读取、限流、额度、敏感信息拦截、日志脱敏、Turnstile
  layouts/  Base.astro（全站 head/SEO/导航/页脚/主题）· InfoPage.astro · ToolPage.astro
  components/
    ai/ChatPanel.astro            统一对话组件（task 区分工具）
    brands/BrandCard.astro        AirportGPTBrandIntelligenceCard
    brands/AffiliateButton.astro  唯一推广按钮出口（白名单 + rel=sponsored…）
    pricing/PlanTable.astro  pricing/PriceCompare.astro
    seo/Breadcrumbs.astro
    tools/  Recommend/Budget/Traffic/Client/Compare/Pricing/Calculator/Search/PromptCenter/Workspace/BrandSelect
  pages/    50 个路由文件 → 129 个 HTML（含 20 品牌、50 文章、10 平台、9 指南动态路由）
  scripts/  客户端 JS：chat.ts（对话控制器）· kb.ts（按需加载知识库）· store.ts（localStorage）· global.ts（收藏/对比）
  styles/global.css   设计系统（见 DESIGN_SYSTEM.md）
tests/
  unit/ai.test.ts  unit/recommend.test.ts（vitest，65 个）
  e2e/site.spec.ts（playwright，16 个）
```

与原始需求目录（spec 第七章）的差异：
- 规格中的 `src/content/brands/` 未创建：品牌数据走 `src/data/brands.json` 结构化 JSON，而非内容集合。
- 规格中的 `src/utils/` 未创建：工具函数分布在 `src/lib/*` 与 `src/scripts/kb.ts`。
- 新增 `src/lib/server/`：使 Functions 只做薄包装，处理逻辑可在 vitest 中直接测试。
- 新增 `src/data/brand-order.json`：全局唯一 `brandOrder` 配置（20 家固定顺序、推广链接、优惠码、折扣与来源、已下线品牌 retired）。

---

## 3. 页面与路由

| 类型 | 路由文件 | 生成方式 |
|---|---|---|
| 首页 | `src/pages/index.astro` | 静态，36 模块 |
| 核心栏目 | `src/pages/{ranking,brands,knowledge,pricing,compare,clients,compatibility,coupons,tools,prompts,guides,articles,faq,updates,methodology,ai-policy,about,contact,disclosure,privacy,terms}/index.astro` 等 | 静态 |
| AI 工具 | `src/pages/ai/**/index.astro`（11 个） | 静态外壳 + 客户端脚本 |
| 品牌 | `src/pages/brands/[id].astro` | `getStaticPaths()` 来自 `brands`（20 个） |
| 文章 / 平台 / 指南 | `articles/[slug].astro`、`ai-platforms/[id].astro`、`guides/[slug].astro` | 内容集合 |
| 私人/动态 | `/account/`、`/search/` | `noindex, nofollow`，不进 sitemap（`src/lib/seo/routes.ts` `NOINDEX_PATHS`；`public/_headers` 同时发 `X-Robots-Tag`） |
| 机器可读 | `sitemap.xml.ts`、`sitemap-[group].xml.ts`（pages/brands/articles/ai-platforms/tools/guides）、`rss.xml.ts`、`robots.txt.ts`、`llms.txt.ts`、`data/pages.json.ts` | 构建期端点 |
| 404 | `src/pages/404.astro` | E2E 验证返回 404 状态 |

全部页面经 `src/layouts/Base.astro` 输出：独立 title（自动追加“ - 机场 GPT”）、description、自引用 canonical、OG、JSON-LD（含面包屑 `BreadcrumbList`）、可选 `msvalidate.01`。

---

## 4. AI 子系统

### 4.1 双模式

| | 本地资料查询模式 | AI 模型模式 |
|---|---|---|
| 运行位置 | 浏览器（`answerLocal()`） | 服务端 `/api/chat` |
| 数据 | `public/data/kb.json`（首次提问时才 fetch） | `src/data/knowledge.json` + 结构化数据 |
| 费用 | 0 | 按服务商计费，受额度控制 |
| 标记 | 回答带“本地资料查询”标签（E2E 校验） | 工具栏显示“AI 模型模式 · <服务商>”，提示内容会发送至服务商 |
| 何时可用 | 始终 | `AI_ENABLED=true` 且该服务商 Key+Model 均已配置；否则下拉选项 `disabled`（`chat.ts` 第 44–52 行） |

### 4.2 `/api/chat` 处理流程（`src/lib/server/chatHandler.ts`）

1. 仅 POST；`AI_ENABLED` 未开启 → 503 `mode:'local'`
2. `content-length` > 64 000 → 413；JSON 解析失败 → 400
3. 服务商白名单（`getProvider`）+ 是否已配置
4. 任务白名单（`TASKS`）；消息过滤为 user/assistant、保留最近 10 条、单条截断
5. 输入长度上限 `AI_MAX_INPUT_CHARS`；敏感内容拦截（API Key、节点/订阅链接、密码，`guard.ts` `SENSITIVE`）
6. 可选 Turnstile 校验
7. 限流：每 IP（SHA-256 截断哈希）每分钟、全站每日请求数、每日 Token 预算（`checkRate`）
8. 构建 RAG 上下文；推荐/报告任务先跑本地推荐引擎，把结果注入 `<推荐结果>`，模型只负责解释、不得改变排序
9. SSE 输出 `meta`（服务商、引用）→ `delta` → `done`（附 `validateAnswer` 结果与清洗后文本）或 `error`
10. 超时 `AbortController`；日志经 `redact()` 脱敏；Token 估算累加到 KV

### 4.3 推荐引擎（`src/lib/recommendation/engine.ts`）

四阶段：收集需求 → 硬性过滤（预算/流量/设备/周期/客户端，证据不足不视为满足）→ 加权排序（默认 25/25/20/15/10/5，可调）→ 输出可解释结果（理由、未满足条件、限制、来源）。编辑推荐顺序不参与打分。浏览器（`RecommendTool.astro`）、`/api/recommend` 与 `/api/chat` 共用同一实现。

### 4.4 回答验证（`src/lib/ai/validation/validate.ts`）

非白名单 URL 移除；与品牌同句出现但不在该品牌已知价格集合（含年付折月、8 折后价）中的金额标记为未验证；不存在的优惠码标记；系统提示词金丝雀 `PROMPT_CANARY` 出现则整段拦截。推广按钮只由 `kb.links` 白名单生成（`chat.ts` `brandButtons()`），不信任模型输出的 URL。

---

## 5. 客户端状态

`src/scripts/store.ts` 仅使用 `localStorage`（键前缀 `agpt:`）：对话（≤50）、收藏（≤200）、对比（≤4）、对比历史（≤20）、报告（≤30）、偏好。无服务器同步、无登录；`/account/` 可一键清除。主题偏好键 `agpt:theme` 由 `Base.astro` 内联脚本在首屏前读取，避免闪烁。

---

## 6. 安全与缓存（`public/_headers`）

- 全站：`X-Content-Type-Options: nosniff`、`Referrer-Policy`、`X-Frame-Options: SAMEORIGIN`、`Permissions-Policy`、CSP（`default-src 'self'`；`script-src` 含 `'unsafe-inline'` 与 Turnstile 域）
- `/api/*`：`noindex` + `no-store`；`/account/*`、`/search/*`、`/data/*`：`noindex`
- `/_astro/*`：`max-age=31536000, immutable`；`/data/*`：`max-age=3600`
- `scripts/postbuild.ts` 扫描 dist 中 `.html/.js/.json/.txt/.xml` 的密钥特征（`sk-…`、`AIza…`、`OPENAI_API_KEY=` 等），命中即构建失败

---

## 7. 测试

| 层 | 文件 | 数量 | 覆盖 |
|---|---|---|---|
| 单元 | `tests/unit/ai.test.ts` | 32 | 回答验证、安全 Markdown、服务端防护、`/api/chat` 处理器（模拟 fetch）、RAG 与本地模式、品牌 FAQ |
| 单元 | `tests/unit/recommend.test.ts` | 33 | 推荐引擎 30 组模拟需求（含无合适套餐场景）+ 场景数量断言 + “灵动云不会被强制置顶” + 输入校验，共 33 |
| E2E | `tests/e2e/site.spec.ts` | 15 | 8 宽度×9 页无横向溢出、首页、推广 rel、对话 `?q=` 预填不自动发送、推荐、noindex、主题与移动菜单、404 |

2026-12-02 实测：vitest 65/65 通过；playwright 15/15 通过（详见 [UI_RESPONSIVE_AUDIT.md](./UI_RESPONSIVE_AUDIT.md)）。

---

## 8. 已知架构限制

1. **Functions 未在 Cloudflare 运行时验证**：仓库无 `wrangler.toml`，未执行 `wrangler pages dev`，也未部署；Functions 直接 `import` `src/lib/**` 与 JSON 数据，打包行为未实测。
2. **限流依赖 KV 绑定**：未绑定 `AI_KV` 时使用进程内 `MemoryKV`（`guard.ts` 第 60 行），在多个 isolate 间不共享，每日额度/限流不是全局的。上线开放 AI 模式前必须绑定 KV。
3. **AI 模型模式未接真实 API**：只有模拟 fetch 的单元测试。
4. **向量检索未启用**：`build-knowledge.ts` 文件头注明“向量索引（可选，未启用）”，当前为 BM25 文本检索。
5. **无账号系统**：工作台仅本机存储，未提供云同步（符合规格“未完成认证前不得展示假登录”）。
