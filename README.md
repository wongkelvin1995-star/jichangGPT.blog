# 机场 GPT（Airport GPT）· jichanggpt.blog

> 独立的 AI 工具与机场资料博客：20 家机场品牌知识库、7 个时段的节点实测、规则式智能推荐、套餐价格分析、品牌对比、预算/流量计算、AI 平台知识中心与提示词工具。
> 站点：<https://jichanggpt.blog/> · 语言：简体中文 · 本站不属于 OpenAI、Anthropic、Google 等任何 AI 服务商，也不是机场品牌官方。

本文件是项目入口说明。所有结论均可在仓库中找到对应代码（文中标注了路径）。

---

## 1. 这是什么

| 项目 | 说明 | 依据 |
|---|---|---|
| 框架 | Astro 7（静态输出 SSG）+ TypeScript | `package.json`、`astro.config.mjs`（`output: 'static'`、`trailingSlash: 'always'`） |
| 动态接口 | Cloudflare Pages Functions：`/api/chat`（SSE 流式）、`/api/models`、`/api/recommend` | `functions/api/*.ts`，薄包装 `src/lib/server/` 中的平台无关处理器 |
| 数据源 | `source-md/` 品牌 MD → `scripts/import-md.ts` → `src/data/*.json` 统一数据源 | `src/lib/data.ts` |
| 知识库 | `scripts/build-knowledge.ts` 输出 `src/data/knowledge.json`（服务端 RAG）与 `public/data/kb.json`（浏览器本地模式，按需加载） | `src/lib/ai/retrieval/`、`src/scripts/kb.ts` |
| 双运行模式 | **本地资料查询模式**（默认，无需 API、浏览器内运行）/ **AI 模型模式**（服务端配置 API Key 后可用） | `src/lib/ai/local/localAssistant.ts`、`src/lib/ai/providers/index.ts` |
| 页面 | 构建产物 129 个 HTML（含 404） | `npm run build` 末尾 `scripts/postbuild.ts` 输出 |
| 内容 | 50 篇原创文章、9 篇指南、10 个 AI 平台页、80 条提示词（`src/content/prompts/prompts.json`）、品牌 FAQ + 通用 FAQ | `src/content/`、`src/data/faq-*.json` |

架构细节见 [PROJECT_ARCHITECTURE.md](./PROJECT_ARCHITECTURE.md)，视觉规范见 [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)。

---

## 2. 快速开始

### 环境要求

- **Node.js ≥ 23.6**（`scripts/*.ts` 由 Node 原生剥离 TS 类型直接运行，见 `scripts/import-md.ts` 文件头注释）。本地开发与测试使用的是 **Node v26.13.0**。
  `package.json` 中已声明 `"engines": { "node": ">=23.6" }`。在 Cloudflare Pages 构建时，请设置环境变量 `NODE_VERSION`，例如 `26`。
- npm（仓库包含 `package-lock.json`）。

### 命令

```bash
npm install          # 安装依赖
npm run dev          # 先生成数据（import:md + build:knowledge），再启动 astro dev
npm run build        # 生成数据 → astro build → postbuild 检查，产物在 dist/
npm run preview      # 预览 dist/（端口 4400）
```

> 注意：`astro preview` / `astro dev` **不运行** `functions/`，因此本地预览时 `/api/*` 返回 404，前端会自动回退为本地资料查询模式（见 `playwright.config.ts` 注释与 `src/scripts/chat.ts` 的 `loadModels()`）。

### 全部 npm 脚本（`package.json`）

| 脚本 | 实际命令 | 作用 |
|---|---|---|
| `import:md` | `node scripts/import-md.ts` | 读取 `source-md/` 品牌 MD，按 `src/data/brand-order.json` 映射，生成 `brands.json / pricing.json / coupons.json / brand-links.json / sources.json`；缺依据字段保留 `null + status:"unknown"` |
| `build:knowledge` | `node scripts/build-knowledge.ts` | 语义分块、生成 `src/data/knowledge.json` 与 `public/data/kb.json` |
| `data` | `import:md && build:knowledge` | 数据流水线（`dev` 与 `build` 都会先执行） |
| `dev` | `npm run data && astro dev` | 开发服务器 |
| `build` | `npm run data && astro build && node scripts/postbuild.ts` | 生产构建；postbuild 校验关键文件存在、统计 HTML 数、扫描疑似密钥泄露，失败非零退出 |
| `preview` | `astro preview --port 4400` | 预览构建产物 |
| `typecheck` | `astro check && tsc -p tsconfig.functions.json --noEmit` | 站点 + Functions 两套类型检查 |
| `lint` | `eslint .` | ESLint（`eslint.config.js`） |
| `test` | `vitest run` | 单元测试：`tests/unit/ai.test.ts`、`tests/unit/recommend.test.ts`，共 65 个（含 30 组推荐场景） |
| `test:e2e` | `playwright test` | 端到端测试 `tests/e2e/site.spec.ts`，共 16 个；需先 `npm run build` |
| `audit:data` | `node scripts/audit-data.ts` | 品牌数据审计（20 家白名单、大佬云第 5 位且 7 折、顺序、链接/优惠码一致、星岛梦 9 折不得为 8 折、节点实测、40 字段等） |
| `audit:seo` | `node scripts/audit-seo.ts` | 构建产物 SEO 审计（需先 build） |
| `seo:keywords` | `node scripts/build-keyword-map.ts` | 生成 400 条候选关键词：`SEO_KEYWORD_MAP.md`、`seo-keyword-map.csv`、`src/data/seo-keyword-map.json` |
| `indexnow` | `node scripts/indexnow.ts` | IndexNow 提交，默认 dry-run，加 `--submit` 才真正发送 |

另有未挂到 npm 脚本的 `scripts/make-og.ts`（用 Playwright Chromium 生成 `public/og-default.png`），按需 `node scripts/make-og.ts`。

### 运行 E2E

```powershell
npm run build
npx playwright test                 # 自动在 4410 端口启动 astro preview
# 若已有 preview 进程在运行（Astro 同一项目只允许一个预览进程），复用它：
$env:E2E_BASE_URL='http://localhost:4401'; npx playwright test
```

---

## 3. 环境变量概览

完整示例见 [`.env.example`](./.env.example)；各服务商接入步骤见 [AI_PROVIDER_SETUP.md](./AI_PROVIDER_SETUP.md) 与 [AI_API_CONFIGURATION.md](./AI_API_CONFIGURATION.md)。

| 变量 | 作用 | 读取位置 |
|---|---|---|
| `AI_ENABLED` | 总开关，非 `true` 时 `/api/chat` 返回 503 + `mode:'local'` | `src/lib/server/guard.ts` `readConfig()` |
| `OPENAI_API_KEY` / `OPENAI_MODEL` 等 4 组 | OpenAI、Anthropic、Gemini、DeepSeek 的密钥与模型名；**代码不硬编码模型版本**，Key 与 Model 都配置后该模型才显示“已启用” | `src/lib/ai/providers/index.ts` |
| `AI_DAILY_TOKEN_LIMIT` / `AI_MAX_OUTPUT_TOKENS` / `AI_REQUEST_TIMEOUT_MS` / `AI_RATE_LIMIT_PER_MINUTE` / `AI_MAX_INPUT_CHARS` / `AI_DAILY_REQUEST_LIMIT` | 成本控制，留空使用代码默认值（200000 / 900 / 30000 / 6 / 2000 / 500） | `guard.ts` `readConfig()` |
| `TURNSTILE_SECRET_KEY` / `PUBLIC_TURNSTILE_SITE_KEY` | 可选机器人验证；配置 Secret 后 `/api/chat` 强制校验 | `chatHandler.ts`、`functions/api/models.ts` |
| `INDEXNOW_KEY` | 构建时设置则 postbuild 写出 `dist/<key>.txt`；`npm run indexnow` 也读取它 | `scripts/postbuild.ts`、`scripts/indexnow.ts` |
| `PUBLIC_BING_SITE_VERIFICATION` | 构建时注入 `<meta name="msvalidate.01">`，未配置则不输出 | `src/layouts/Base.astro` |
| KV 绑定 `AI_KV`（非变量，是绑定） | 限流与每日额度计数。**未绑定时退化为单实例内存计数（`MemoryKV`），在多实例环境下不是全局限额** | `functions/api/chat.ts`、`guard.ts` |

成本控制与安全说明另见 [AI_COST_CONTROL.md](./AI_COST_CONTROL.md)、[AI_SECURITY_AUDIT.md](./AI_SECURITY_AUDIT.md)。

---

## 4. 部署到 Cloudflare Pages

| 设置项 | 值 |
|---|---|
| Framework preset | 无（或 Astro） |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Functions 目录 | 仓库根目录 `functions/`（Pages 自动识别 `functions/api/*.ts` → `/api/*`） |
| 构建环境变量 | `NODE_VERSION` 设为 ≥ 23.6 的版本（以 Cloudflare 构建镜像实际支持为准）；如需 Bing 验证/IndexNow，在构建环境设置 `PUBLIC_BING_SITE_VERIFICATION`、`INDEXNOW_KEY` |
| 运行时变量/Secret | Settings → Variables and Secrets：`AI_ENABLED`、各 `*_API_KEY`（用 Secret）、`*_MODEL`、成本控制参数、`TURNSTILE_SECRET_KEY` |
| KV 绑定（建议） | Settings → Bindings → KV namespace，变量名 `AI_KV` |

- 安全响应头与缓存策略来自 `public/_headers`（CSP、`X-Frame-Options`、`/api/*` `no-store` + `noindex`、`/_astro/*` 一年 immutable 等）。
- 仓库中**没有 `wrangler.toml`**；Pages 项目的 KV 绑定与变量需在控制台配置。
- 本地联调 Functions 可尝试 `npx wrangler pages dev dist`（配合 `.dev.vars`，`.env.example` 头注释已说明）；`wrangler` 未列入依赖，**该流程尚未在本项目中实际运行过**。

上线后的 Bing / IndexNow 流程见 [BING_SUBMISSION_GUIDE.md](./BING_SUBMISSION_GUIDE.md)、[INDEXNOW_GUIDE.md](./INDEXNOW_GUIDE.md)。

---

## 5. 项目状态（如实说明）

| 事项 | 状态 |
|---|---|
| 静态站点构建 | ✅ `npm run build` 产出 129 个 HTML，postbuild 通过 |
| 单元测试 | ✅ 65/65 通过（2026-12-02 本地 `npx vitest run`） |
| E2E 测试 | ✅ 15/15 通过（2026-12-02，Chromium，对 `astro preview` 产物运行），详见 [UI_RESPONSIVE_AUDIT.md](./UI_RESPONSIVE_AUDIT.md) |
| **AI 模型模式** | ⏳ **待配置**：尚未取得任何服务商 API Key，`AI_ENABLED` 默认为 `false`。目前全站只有本地资料查询模式在工作；模型调用逻辑仅通过单元测试中的模拟 `fetch` 验证过，**未对真实服务商发起过调用**。不得宣称 AI 模型已上线。 |
| **Pages Functions** | ⏳ **未在 wrangler 下运行、也未部署**。`/api/chat`、`/api/models`、`/api/recommend` 的处理逻辑有单元测试，但 Cloudflare 运行时打包（含 JSON 导入）与 KV 绑定均未实测。 |
| **推广链接** | 2026-12-03 按新资料库更新推广码，Sogo云、光速云换新域名。19 条链接均未做在线可达性检查，上线前建议逐条点击确认，见 [BRAND_LINK_AUDIT.md](./BRAND_LINK_AUDIT.md)。 |
| **Bing 收录** | ❌ 尚未提交 Bing Webmaster Tools，未做站点验证，**无任何收录或排名数据**。见 [BING_SEO_AUDIT.md](./BING_SEO_AUDIT.md)。 |
| Lighthouse | 未运行，见 [PERFORMANCE_REPORT.md](./PERFORMANCE_REPORT.md) |
| 真机测试 | 未在真实 iOS/Android 设备与 Safari/Firefox 上测试 |

---

## 6. 文档索引

| 类别 | 文档 |
|---|---|
| 项目 | [CLAUDE.md](./CLAUDE.md)（长期开发约束）、[PROJECT_ARCHITECTURE.md](./PROJECT_ARCHITECTURE.md)、[DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)、[CONTENT_GUIDE.md](./CONTENT_GUIDE.md) |
| AI | [AI_PROVIDER_SETUP.md](./AI_PROVIDER_SETUP.md)、[AI_API_CONFIGURATION.md](./AI_API_CONFIGURATION.md)、[AI_COST_CONTROL.md](./AI_COST_CONTROL.md)、[AI_SECURITY_AUDIT.md](./AI_SECURITY_AUDIT.md)、[AI_KNOWLEDGE_BASE.md](./AI_KNOWLEDGE_BASE.md)、[RAG_ARCHITECTURE.md](./RAG_ARCHITECTURE.md)、[AI_RECOMMENDATION_RULES.md](./AI_RECOMMENDATION_RULES.md)、[AI_RESPONSE_VALIDATION.md](./AI_RESPONSE_VALIDATION.md) |
| 品牌数据 | [BRAND_DATA_AUDIT.md](./BRAND_DATA_AUDIT.md)、[BRAND_LINK_AUDIT.md](./BRAND_LINK_AUDIT.md) |
| SEO | [SEO_KEYWORD_MAP.md](./SEO_KEYWORD_MAP.md)、[seo-keyword-map.csv](./seo-keyword-map.csv)、[SEO_ARTICLE_PLAN.md](./SEO_ARTICLE_PLAN.md)、[BING_SEO_AUDIT.md](./BING_SEO_AUDIT.md)、[BING_SUBMISSION_GUIDE.md](./BING_SUBMISSION_GUIDE.md)、[INDEXNOW_GUIDE.md](./INDEXNOW_GUIDE.md)、[AI_SEARCH_OPTIMIZATION.md](./AI_SEARCH_OPTIMIZATION.md) |
| 质量 | [UI_RESPONSIVE_AUDIT.md](./UI_RESPONSIVE_AUDIT.md)、[PERFORMANCE_REPORT.md](./PERFORMANCE_REPORT.md)、[FINAL_ACCEPTANCE_REPORT.md](./FINAL_ACCEPTANCE_REPORT.md) |

---

## 7. 推广与合规声明

站内“注册入口”为推广链接，统一带 `rel="sponsored nofollow noopener noreferrer"`（`src/components/brands/AffiliateButton.astro`，E2E 已校验）；灵动云为本站第一编辑推荐品牌，与本站存在运营关系。编辑推荐顺序不是测速或市场排名，AI 推荐引擎不使用编辑顺序打分（`src/lib/recommendation/engine.ts` 文件头）。请遵守当地法律法规与各服务商条款。
