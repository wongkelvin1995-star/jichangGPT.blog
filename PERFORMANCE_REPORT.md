# 性能报告 · 机场 GPT

> 测量日期：2026-12-02 · 对象：本地 `dist/`（`npm run build` 产物，`dist/index.html` 生成于 2026-12-02 18:46）
> 方法：PowerShell `Get-ChildItem` 统计文件大小；Node `zlib` 计算 gzip（level 9）与 brotli（默认参数）体积，用于估算传输大小。
> **本报告中没有任何 Lighthouse / Core Web Vitals 实测分数**——Lighthouse 与 WebPageTest 均**未运行**（运行方法见 §6）。

规格第三十二章目标：LCP ≤ 2.5s、INP ≤ 200ms、CLS ≤ 0.1、Lighthouse 移动端 Performance ≥ 90、SEO ≥ 95、Accessibility ≥ 95。以下只能从构建产物的结构推断是否“有利于”达标，不能代替实测。

---

## 1. 构建产物总览

| 指标 | 数值 |
|---|---|
| `dist/` 文件总数 | 168 |
| `dist/` 总大小 | **3 578 028 字节（≈ 3.41 MiB）** |
| HTML 页面 | **129 个**，合计 2 874 292 字节（平均 22 281，中位数 17 137） |
| JavaScript | 23 个，合计 55 408 字节（gzip 28 902） |
| CSS | 1 个，14 095 字节（gzip 3 945） |
| JSON | 2 个：`data/kb.json` 292 491、`data/pages.json` 23 394 |
| XML | 8 个（sitemap ×7 + rss），40 708 字节 |
| TXT | 2 个（`robots.txt`、`llms.txt`），25 827 字节 |
| 图片 | `og-default.png` 250 451（仅社交分享用，页面不引用）、`favicon.svg` 625 |
| Web 字体 | **0**（未使用 `@font-face`，见 [DESIGN_SYSTEM.md §3](./DESIGN_SYSTEM.md)） |

按 `scripts/postbuild.ts` 输出的 HTML 计数也为 129。

---

## 2. 最大文件

| 文件 | 原始 | gzip | brotli | 说明 |
|---|---:|---:|---:|---|
| `data/kb.json` | 292 491 | 42 856 | 26 586 | 浏览器本地知识库，**按需加载**（见 §4） |
| `og-default.png` | 250 451 | — | — | 仅 `og:image`，不在页面中渲染 |
| `prompts/index.html` | 179 005 | 28 460 | 21 496 | 80 条提示词全部静态输出 |
| `faq/index.html` | 119 448 | 18 132 | 13 968 | 240 条 FAQ 全部静态输出（2026-12-03 后为 190 + 50 条） |
| `index.html`（首页） | **84 464** | **17 834** | **13 475** | 36 模块 |
| `pricing/index.html` | 61 253 | — | — | |
| `brands/index.html` | 49 665 | — | — | |
| `articles/index.html` | 41 002 | — | — | |
| `brands/lingdongyun/index.html` | 33 221 | 8 638 | 6 827 | 品牌页约 32–33 KB |
| `ai/chat/index.html` | 14 380 | 5 115 | 3 889 | |
| `404.html`（最小 HTML） | 7 195 | — | — | |

### JS 分块（`dist/_astro/`，前 6）

| 文件 | 字节 |
|---|---:|
| `chat.BYFZBGXH.js`（对话控制器 + 本地问答） | 15 676（gzip 7 140） |
| `RecommendTool…js` | 8 594 |
| `engine.hVIwZzkl.js`（推荐引擎） | 4 494 |
| `CompareTool…js` | 3 028 |
| `Workspace…js` | 2 945 |
| `markdown.DGu8imX0.js` | 2 350 |

### CSS

`Base.J1c1F4Wl.css` 14 095 字节（gzip 3 945、brotli 3 428），全站唯一样式表，外链（`astro.config.mjs` `inlineStylesheets: 'auto'` 判定其超过内联阈值）。

---

## 3. 首页首屏负载（`dist/index.html` 引用分析）

| 资源 | 原始 | gzip |
|---|---:|---:|
| HTML | 84 464 | 17 834 |
| CSS（1 个） | 14 095 | 3 945 |
| JS（11 个 ES module：页面脚本 + `chat` + `kb/store/types/search/engine/calculators/markdown` 等共享块） | 29 029 | 14 384 |
| 图片 `<img>` | 0 | 0 |
| Web 字体 | 0 | 0 |
| **合计** | **127 588** | **≈ 36 163** |

另外：
- 首页脚本加载后会发起一次 `GET /api/models`（`src/pages/index.astro:201–203` → `src/scripts/chat.ts` `loadModels()`），仅读取模型启用状态，**不调用任何付费模型**；响应 `cache-control: public, max-age=60`（`functions/api/models.ts`）。静态预览下为 404，前端静默回退。
- 首页**不加载** `kb.json`（HTML 中无引用，聊天组件仅在用户提问时 `loadKB()`）。
- 首屏背景“科技网络线条”是内联 SVG（`.hero-net`），没有图片请求；无 `<img>` 意味着没有图片导致的 CLS 来源。
- 首页 HTML 中无 `modulepreload`：11 个 JS 模块按 import 链逐级发现，存在 2–3 级请求瀑布（页面脚本 → `chat.js` → 共享块）。脚本是 `type="module"`（默认 defer），不阻塞首次渲染。

---

## 4. `kb.json` 按需加载情况

`src/scripts/kb.ts` 的 `loadKB()` 用模块级 Promise 缓存、`fetch('/data/kb.json', { cache: 'force-cache' })`，`public/_headers` 为 `/data/*` 设置 `max-age=3600`。实际触发时机（`src/components/tools/*.astro`、`src/scripts/chat.ts`）：

| 触发 | 页面 |
|---|---|
| 用户交互后才加载（提问 / 提交表单 / 输入搜索） | 所有对话组件（含首页）、`/ai/recommend/`、`/ai/budget-advisor/`、`/ai/traffic-advisor/`、`/search/` |
| 页面初始化即加载（用于填充下拉框或渲染列表） | `/tools/calculator/`（`CalculatorTool.astro:21`）、`/ai/pricing-analysis/`（`PricingTool.astro:21`）、`/account/`（`Workspace.astro:28`）；`/compare/` 仅当已选 ≥ 2 家品牌（来自 `?brands=` 或本机对比列表）时在初始化渲染中加载（`CompareTool.astro:27–30`） |

传输体积约 26.6 KB（brotli）/ 42.9 KB（gzip），解析为 292 KB JSON。对品牌页、文章页、价格中心等 SEO 页面没有影响。

---

## 5. 与性能目标相关的结构性判断（推断，非实测）

有利因素：
- 全站 SSG，HTML 直接包含内容，无客户端渲染框架运行时（`output: 'static'`，无 React/Vue 依赖，见 `package.json`）。
- `compressHTML: true`、`prefetch: false`（`astro.config.mjs`）。
- `/_astro/*` 带哈希文件名，`max-age=31536000, immutable`（`public/_headers`）。
- 无 Web 字体、无首屏图片 → 减少 LCP 依赖与字体引起的布局偏移。
- AI 组件与静态内容分离：首页不自动发起付费 AI 请求（E2E #11 验证 `/ai/chat/?q=` 不自动发送）。
- `prefers-reduced-motion` 时关闭动画。

风险点：
- `/prompts/`（179 KB）与 `/faq/`（119 KB）HTML 较大，DOM 节点多，可能影响移动端解析时间与 INP；可考虑分页或折叠后延迟渲染。
- 首页 HTML 84 KB（gzip 17.8 KB）偏大，36 个模块全部静态输出。
- `body { background-attachment: fixed }` 叠加径向渐变（`global.css:43–44`）在部分移动浏览器滚动时会触发重绘。
- `.site-header` 使用 `backdrop-filter: blur(14px)`（`global.css:64`），低端 Android 上滚动成本较高。
- JS 模块无 `modulepreload`，存在小型请求瀑布。
- 文章/指南页的表格移动端截断问题属于可用性缺陷而非性能问题，见 [UI_RESPONSIVE_AUDIT.md §2](./UI_RESPONSIVE_AUDIT.md)。

---

## 6. 未执行的测量与执行方法

| 项目 | 状态 |
|---|---|
| Lighthouse（Performance / SEO / Accessibility / Best Practices） | **未运行** |
| Core Web Vitals 实测（LCP / INP / CLS） | **未测量**；站点未上线，无 CrUX 现场数据 |
| WebPageTest / 真实网络节流 | 未运行 |
| Cloudflare 边缘实际压缩与 TTFB | 未部署，未测 |

运行 Lighthouse（项目未安装 lighthouse 依赖，以下命令会临时下载）：

```powershell
npm run build
npm run preview                         # http://localhost:4400
npx lighthouse http://localhost:4400/ --preset=perf --form-factor=mobile --screenEmulation.mobile --output=html --output-path=./lighthouse-home.html
npx lighthouse http://localhost:4400/ --only-categories=seo,accessibility --output=html --output-path=./lighthouse-seo-a11y.html
```

也可在 Chrome DevTools → Lighthouse 面板选择“Mobile”运行。建议至少覆盖：`/`、`/ai/chat/`、`/brands/lingdongyun/`、`/prompts/`、`/faq/`、`/articles/brand-dalaoyun/`。注意本地 `astro preview` 不做 brotli 压缩、无 CDN，分数会与 Cloudflare 上线后不同；上线后应以 PageSpeed Insights 与 Bing/Google 的现场数据为准。

---

## 7. 复现本报告数字

```powershell
cd dist
$all = Get-ChildItem -Recurse -File
$all.Count; ($all | Measure-Object Length -Sum).Sum
($all | Where-Object Extension -eq '.html').Count
$all | Sort-Object Length -Descending | Select-Object -First 15 FullName, Length
node -e "const z=require('zlib'),fs=require('fs');for(const f of ['data/kb.json','index.html']){const b=fs.readFileSync(f);console.log(f,b.length,z.gzipSync(b,{level:9}).length,z.brotliCompressSync(b).length)}"
```
