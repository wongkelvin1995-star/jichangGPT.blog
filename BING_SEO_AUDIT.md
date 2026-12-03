# BING_SEO_AUDIT · Bing 技术 SEO 审计

> 审计日期：2026-12-02 · 对象：本地构建产物 `dist/`（Astro SSG，`output: 'static'`）
> **当前状态：站点尚未部署。未在 Bing Webmaster Tools 验证，未提交 Sitemap，未提交 IndexNow，没有任何收录或排名数据。** 本文只审计代码与构建产物；所有“部署后”事项见 `BING_SUBMISSION_GUIDE.md` 与 `INDEXNOW_GUIDE.md`。

## 1. 自动审计结果

脚本：`scripts/audit-seo.ts`（`npm run audit:seo`，需先 `npm run build`）。检查内容：

- 每页有 title、description；除 404 外每页恰好 1 个 H1、有 canonical；可索引页 canonical 必须等于 `https://jichanggpt.blog{路径}`；
- 可索引页 title 不得重复（错误），description 重复 / title > 70 字 / description 不在 40–160 字之间（提示）；
- JSON-LD 必须能被 `JSON.parse` 解析；
- 白名单推广链接必须带 `sponsored nofollow noopener noreferrer`，且不允许出现白名单外的 `sponsored` 链接；
- sitemap 中每个 URL 都有对应页面，且不含 noindex 页；
- 所有站内链接（含 `.xml/.txt/.json` 等资源）在 `dist/` 中存在；
- `robots.txt` 含 `Sitemap: https://jichanggpt.blog/sitemap.xml`。

本次实际输出：

```text
> jichanggpt-blog@1.0.0 audit:seo
> node scripts/audit-seo.ts

页面 129 · sitemap URL 126 · noindex 3 · 内部链接 129
✓ SEO 审计通过
```

无任何错误，也无提示（重复 description、长度提示均为 0）。129 个 HTML = 126 个 sitemap URL + 3 个 noindex 页（`/account/`、`/search/`、`/404/`）。

Sitemap 分组（统计 `dist/sitemap-*.xml` 中的 `<loc>`）：

| 文件 | URL 数 | 内容 |
|---|---:|---|
| sitemap-pages.xml | 24 | 首页与核心栏目（`src/lib/seo/routes.ts` 的 `CORE`，除 `/guides/`） |
| sitemap-brands.xml | 20 | `/brands/{id}/` |
| sitemap-articles.xml | 50 | `/articles/{slug}/` |
| sitemap-ai-platforms.xml | 10 | `/ai-platforms/{id}/` |
| sitemap-tools.xml | 12 | `/ai/` 及 10 个 AI 工具页、`/tools/calculator/` |
| sitemap-guides.xml | 10 | `/guides/` 及 9 个指南 |
| **合计** | **126** | `sitemap.xml` 为索引文件，引用以上 6 个 |

## 2. 原始需求第二十九章 25 项逐项核对

状态说明：**已实现** = 代码与构建产物中可见；**部分** = 有实现但有缺口；**部署后** = 只能在上线后完成或验证。

| # | 项目 | 状态 | 实现位置 / 说明 |
|---|---|---|---|
| 01 | 独立 Title | 已实现 | `src/layouts/Base.astro:22,37`（非首页自动追加“ - 机场 GPT”）；`audit:seo` 检查唯一性 |
| 02 | 独立 Meta Description | 已实现 | `Base.astro:38`；审计重复数 0 |
| 03 | H1/H2/H3 层级 | 部分 | H1 恰好 1 个由审计强制；H2/H3 由模板与 Markdown 正文提供（`CONTENT_GUIDE.md` 规定正文不写 H1），**审计未检查 H2/H3 顺序** |
| 04 | 自引用 Canonical | 已实现 | `Base.astro:20-21,39`，由路径生成，不含查询参数 |
| 05 | Sitemap.xml | 已实现 | `src/pages/sitemap.xml.ts`（索引）+ `src/pages/sitemap-[group].xml.ts`；URL 来自 `src/lib/seo/routes.ts` 的 `allRoutes()` |
| 06 | Robots.txt | 已实现 | `src/pages/robots.txt.ts`：`Allow: /`、`Disallow: /api/`、Sitemap 声明，与需求文本一致 |
| 07 | IndexNow | 部分 | `scripts/indexnow.ts`（默认 dry-run）+ `scripts/postbuild.ts`（有 `INDEXNOW_KEY` 时写出 key 文件）。**未配置密钥、未提交过**，见 `INDEXNOW_GUIDE.md` |
| 08 | Bing 站长验证 | 部分 | 仅支持 Meta：`Base.astro:30,54` 在构建时设置 `PUBLIC_BING_SITE_VERIFICATION` 才输出 `<meta name="msvalidate.01">`；当前 `dist/index.html` **不含**该标签。BingSiteAuth.xml 无自动生成（可手动放入 `public/`），DNS 验证在域名服务商处操作。**未验证** |
| 09 | Open Graph | 已实现 | `Base.astro:43-53`（og:title/description/url/image/type/locale、twitter:card、article 时间） |
| 10 | 社交分享图片 | 部分 | 全站共用 `/og-default.png`（`scripts/make-og.ts` 生成），无逐页分享图 |
| 11 | 图片 ALT | 已实现（无内容图） | 模板中没有 `<img>`；品牌标识为文字块，带 `role="img"` 与 `aria-label`（`brands/[id].astro:46`）；`og:image:alt` 已设置 |
| 12 | 面包屑 | 已实现 | `src/components/seo/Breadcrumbs.astro` + `Base.astro:25-27` 输出 `BreadcrumbList` JSON-LD |
| 13 | 可抓取内链 | 已实现 | 全部为普通 `<a href>`；审计确认 129 个站内链接目标均存在 |
| 14 | 语义化 HTML | 已实现 | `header/nav/main/article/footer`、`lang="zh-CN"`、跳转正文链接（`Base.astro:64`） |
| 15 | 移动端适配 | 已实现（代码层） | viewport meta（`Base.astro:36`）、响应式 CSS、菜单按钮；多宽度截图验证不在本文范围 |
| 16 | HTTPS | 部署后 | `astro.config.mjs` 的 `site` 为 https；证书与 HTTP→HTTPS 跳转取决于 Cloudflare Pages 配置 |
| 17 | 正确 HTTP 状态码 | 部署后 | 静态站点；`dist/404.html` 由 Cloudflare Pages 以 404 返回。需上线后用 Bing URL 检查 / 命令行确认 |
| 18 | 自定义 404 | 已实现 | `src/pages/404.astro`，noindex，不进 sitemap |
| 19 | RSS | 已实现 | `src/pages/rss.xml.ts`，50 篇文章；`Base.astro:56` 有 alternate 链接 |
| 20 | 参数 URL 治理 | 已实现 | canonical 只取路径（如 `/tools/calculator/?brand=x` 的 canonical 为 `/tools/calculator/`）；`/search/` noindex；`trailingSlash: 'always'` 统一斜杠 |
| 21 | 重复内容治理 | 已实现 | title 唯一性为硬错误，description 重复为提示（当前 0）；所有路径统一结尾斜杠 |
| 22 | 真实内容更新时间 | 部分 | 文章用 `updatedAt`、品牌页用 `verifiedAt`、平台页用 `checkedAt`、指南用 `updatedAt`；**核心栏目页与 sitemap 索引统一使用 `SITE.updated`（`src/lib/site.ts`），需人工维护** |
| 23 | 结构化数据 | 已实现 | 见第 3 节；无虚构评分、评论数、用户数 |
| 24 | AI 动态内容索引治理 | 已实现 | `/api/` 在 robots 中 Disallow 且 `_headers` 加 `X-Robots-Tag: noindex`；`/account/`、`/search/` 页面 noindex + `X-Robots-Tag`；聊天记录与报告只存浏览器本地，不生成 URL |
| 25 | 全站 SEO 自动检查 | 已实现 | `npm run audit:seo`；构建后另有 `scripts/postbuild.ts` 检查关键文件与前端密钥泄露 |

## 3. 结构化数据清单

| 页面类型 | JSON-LD 类型 | 位置 |
|---|---|---|
| 首页 | WebSite（含 SearchAction → `/search/?q=`）、Organization、ItemList（编辑推荐 TOP 5） | `src/pages/index.astro:28-32` |
| 品牌页 | WebPage（about: Brand）、FAQPage | `src/pages/brands/[id].astro:38-41` |
| 品牌库 / 推荐榜 / 平台目录 | ItemList | `brands/index.astro`、`ranking/index.astro`、`ai-platforms/index.astro` |
| 文章 | BlogPosting（C 组为 TechArticle），isPartOf Blog | `src/pages/articles/[slug].astro:19-24` |
| 文章列表 | Blog + BlogPosting | `src/pages/articles/index.astro` |
| AI 平台页 | TechArticle（about: SoftwareApplication）、FAQPage | `src/pages/ai-platforms/[id].astro` |
| 指南 | Article、FAQPage | `src/pages/guides/[slug].astro` |
| 工具页 | WebApplication（免费，`price: '0'`）、FAQPage | `src/layouts/ToolPage.astro:11-12`（`app={false}` 的页面不输出 WebApplication） |
| FAQ 中心 | FAQPage | `src/pages/faq/index.astro` |
| 所有带面包屑的页面 | BreadcrumbList | `Base.astro:25-27` |

注意：Bing 对 FAQ 富结果的展示策略可能变化，结构化数据只用于帮助理解页面，不保证出现富结果。

## 4. HTTP 头（`public/_headers`，Cloudflare Pages）

- 全站：`X-Content-Type-Options`、`Referrer-Policy`、`X-Frame-Options`、`Permissions-Policy`、CSP。
- `/api/*`：`X-Robots-Tag: noindex`、`Cache-Control: no-store`。
- `/account/*`、`/search/*`、`/data/*`：`X-Robots-Tag: noindex`。
- `/_astro/*`：一年 immutable 缓存。

## 5. 已知缺口与建议

| # | 缺口 | 位置 | 建议 |
|---|---|---|---|
| 1 | （已修复）`.env.example` 现已列出 `PUBLIC_BING_SITE_VERIFICATION` | `.env.example` | 在部署平台的**构建**环境变量中设置（见 `BING_SUBMISSION_GUIDE.md`） |
| 2 | 不支持自动生成 `BingSiteAuth.xml` | — | 如选择 XML 文件验证，把 Bing 提供的文件原样放入 `public/BingSiteAuth.xml` 后重新构建 |
| 3 | 核心栏目页 `lastmod` 统一为 `SITE.updated` | `src/lib/seo/routes.ts:15`、`src/lib/site.ts` | 栏目内容实质变化时手动更新 `SITE.updated`，避免“每次都更新”或“永不更新” |
| 4 | 全站共用一张 OG 图 | `Base.astro:23` | 可选：为品牌页 / 文章生成独立分享图 |
| 5 | 审计不检查 H2/H3 层级、图片体积、Core Web Vitals | `scripts/audit-seo.ts` | 上线后用 Bing Webmaster Tools 的 Site Scan 与 Lighthouse 补充 |
| 6 | HTTPS、状态码、真实抓取情况无法本地验证 | — | 上线后按 `BING_SUBMISSION_GUIDE.md` 第 5 节检查 |
| 7 | 50 篇文章同一天（2026-12-02）发布 | `src/content/articles/*.md` | 见 `SEO_ARTICLE_PLAN.md` 第 6 节关于发布日期的说明 |

## 6. 复查命令

```powershell
npm run build        # 包含 npm run data 与 postbuild 检查
npm run audit:seo
```

本审计结论仅说明“页面具备被抓取和理解的技术条件”。是否被 Bing 收录、排名高低，取决于 Bing 的抓取与排序，本站无法保证，也**不得**在任何页面或报告中声称已收录或已获得排名。
