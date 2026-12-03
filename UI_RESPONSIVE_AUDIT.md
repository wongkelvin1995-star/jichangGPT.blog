# UI 与响应式审计 · 机场 GPT

> 审计日期：2026-12-02 · 测试对象：`astro preview` 在 `http://localhost:4401` 提供的当前 `dist/`（`dist/index.html` 生成于 2026-12-02 18:46，晚于最后一次 `global.css` 修改 18:37）
> 浏览器：Playwright Chromium（`playwright.config.ts` 中唯一的 project：`devices['Desktop Chrome']`，通过 `setViewportSize` 改变宽度）
> 规格依据：原始需求第三十四章“UI 测试”与第十六、二十八章

---

## 1. 自动化 E2E 结果（`tests/e2e/site.spec.ts`）

命令：

```powershell
$env:E2E_BASE_URL='http://localhost:4401'; npx playwright test
```

> **更新（修复后复测）**：§2 的表格裁切缺陷与 DESIGN_SYSTEM.md §9 的对比度问题均已修复。E2E 新增第 16 个用例：320px 下逐页检查 sitemap 中全部页面。溢出判定也改为同时检查“超出视口、且不在横向滚动容器内”的元素，因为 `body { overflow-x: hidden }` 会让 `scrollWidth` 看不到被裁切的内容。修复后复测结果为 **16 passed（1.7m），0 failed**；单元测试为 69 passed。下表是修复前的首次运行记录。

结果（首次运行）：**15 passed（46.6s），0 failed**，1 worker，retries 0。

| # | 用例 | 结果 | 耗时 |
|---|---|---|---|
| 1 | 响应式：320px 无横向溢出（9 页） | ✅ | 4.0s |
| 2 | 375px | ✅ | 3.3s |
| 3 | 390px | ✅ | 3.0s |
| 4 | 768px | ✅ | 2.5s |
| 5 | 1024px | ✅ | 2.5s |
| 6 | 1280px | ✅ | 2.5s |
| 7 | 1440px | ✅ | 3.0s |
| 8 | 1920px | ✅ | 3.2s |
| 9 | 首页：单个 H1、title 含“机场 GPT”、含“灵动云”与运营/披露文字 | ✅ | 1.1s |
| 10 | `/brands/` 所有推广链接 rel 含 `sponsored nofollow noopener noreferrer` | ✅ | 0.9s |
| 11 | `/ai/chat/?q=…` 只预填输入框、800ms 内无 `/api/chat` 请求；回车后本地模式回答含“本地”标记且仍无 API 调用 | ✅ | 1.7s |
| 12 | `/ai/recommend/` 填写预算 30、流量 150GB 后输出白名单品牌与 ¥ 价格 | ✅ | 1.5s |
| 13 | `/account/`、`/search/` 为 `noindex`，且不在 `sitemap-pages.xml` | ✅ | 1.0s |
| 14 | 375px 下主题切换生效、汉堡菜单打开后“品牌库”链接可见 | ✅ | 1.5s |
| 15 | 不存在的 URL 返回 HTTP 404 | ✅ | 0.6s |

响应式用例的判定：`document.documentElement.scrollWidth - clientWidth ≤ 1`，视口高度 900px。覆盖的 9 个关键页面：
`/`、`/ai/chat/`、`/ai/recommend/`、`/brands/lingdongyun/`、`/pricing/`、`/compare/`、`/articles/`、`/faq/`、`/account/`。

同日单元测试：`npx vitest run` → 65 passed（`ai.test.ts` 32、`recommend.test.ts` 33）。

---

## 2. 补充检查：全站逐页横向溢出（本次审计额外执行）

E2E 只覆盖 9 个页面，因此本次用同一判定方法对 `dist/` 中**全部 128 个 `index.html` 页面**（不含 `404.html`）在 320px / 375px 下逐页检查（只读脚本，未加入仓库）。

| 宽度 | 检查页数 | 有溢出 | 结论 |
|---|---|---|---|
| 320px | 128 | **58** | ❌ |
| 375px | 128 | **58** | ❌ |
| 390px（仅文章+指南 59 页） | 59 | **58** | ❌ |
| 640 / 768 / 1024px（仅文章+指南） | 59 | 0 | ✅ |
| 320px 浅色主题（`/`、`/ai/chat/`、品牌页、`/pricing/`、`/prompts/`、`/faq/`） | 6 | 0 | ✅ |

**58 个出问题的页面 = 49 篇文章详情页 `/articles/<slug>/` + 全部 9 个指南页 `/guides/<slug>/`**。其余页面（首页、品牌页、AI 平台页、工具页、价格页等）均无溢出。

### ✅ 已修复：文章 / 指南正文中的 Markdown 表格在移动端被截断

> **修复**：`global.css` 将 `.prose table` 与 `.msg.bot .md table` 都改为 `display:block; min-width:0; max-width:100%; overflow-x:auto`，表格自身横向滚动。全局 `table { min-width: 520px }` 只对 `.table-wrap` 内的表格生效。修复后 E2E 在 320px 下逐页检查 sitemap 全部页面，结果为 0 处裁切，浅色主题下的截图也已人工确认。以下是修复前的记录。

- **现象**：320px 下多数页面溢出 +174px，品牌文章更宽（如 `/articles/brand-dalaoyun/` +283px，表格宽 589px）。
- **根因**：Markdown 渲染出的 `<table>` 直接是 `article.prose` 的子元素，没有横向滚动容器；同时 `.prose table { min-width: 480px; }` 强制最小宽度。
  - `src/styles/global.css:158` — `.prose table { min-width: 480px; }`
  - `src/pages/articles/[slug].astro:29–34`、`src/pages/guides/[slug].astro:18–22` — `<article class="prose"><Content /></article>`，表格未包 `.table-wrap`
- **后果比“出现横向滚动条”更严重**：`body { overflow-x: hidden }`（`global.css:42`）被传播到视口，实测 `window.scrollTo(500, y)` 后 `scrollX` 仍为 0——表格右侧列**被裁掉且无法滚动查看**（例如套餐表的年付、两年、三年价格列）。
- **为何 E2E 没发现**：响应式用例只检查 `/articles/` 列表页，未检查文章详情页与指南页。
- **建议修复**（未修改代码）：在 `.prose` 中让表格自身可滚动，例如 `.prose table { display: block; overflow-x: auto; min-width: 0; }`，或用 rehype 插件把表格包进 `.table-wrap`；并把一篇文章详情页与一篇指南页加入 `site.spec.ts` 的 `PAGES`。
- `/ai-platforms/<id>/` 页面同样使用 `.prose`，目前没有表格，因此未触发；`src/pages/brands/[id].astro:67` 的 `.prose` 内表格已有包裹，未溢出。

---

## 3. 已完成的修复（本轮开发中）

| 问题 | 发现宽度 | 修复 | 位置 |
|---|---|---|---|
| 品牌页“公开参考”中的长源 URL 无断点，撑破 320px 视口 | 320px | 对 URL 所在 `<span class="mono">` 加 `overflow-wrap: anywhere` | `src/pages/brands/[id].astro:111` |
| 首页大输入框旁“提问”按钮在窄屏被 flex 挤压，中文两字竖排换行 | 320–390px | `.btn` 增加 `white-space: nowrap; flex: none`（全站按钮生效） | `src/styles/global.css:81`；按钮位于 `src/pages/index.astro:45` |

修复后重新构建，E2E 8 个宽度全部通过（见 §1）。

---

## 4. 逐项对照规格第三十四章“UI 测试”重点

| 重点 | 现状 | 依据 |
|---|---|---|
| AI 聊天框 | 输入区 `position: sticky; bottom: 0`，textarea 16px（防 iOS 缩放）、`enterkeyhint="send"`、`maxlength=2000`；消息区 `max-height: 64vh` 内部滚动、`overscroll-behavior: contain`；≤860px 侧栏折叠为按钮展开 | `global.css:178–195`、`ChatPanel.astro` |
| 移动端键盘遮挡 | **仅代码层面处理**（sticky 输入区 + `viewport-fit=cover`），**未在真机验证** | `Base.astro:36` |
| 品牌卡片 | 4 → 3 → 2 → 1 列（1100/860/560px）；卡片 `min-width: 0`；操作按钮区 `flex-wrap` | `global.css:90、98–103、130` |
| 聊天正文 | 用户气泡 `pre-wrap` + `word-break: break-word`；机器人回答 `.md` `break-word` | `global.css:184–186` |
| Markdown 表格（聊天内） | 渲染器包裹 `.md-table` 滚动容器，表格 `min-width: 420px` 在容器内滚动 | `global.css:187–188`、`src/lib/markdown.ts` |
| Markdown 表格（文章/指南） | ❌ 见 §2 缺陷 | |
| 代码块 | `pre` 横向滚动（聊天与 `.prose`） | `global.css:161、189` |
| 导航菜单 | ≤1080px 汉堡菜单，`aria-expanded` 同步；E2E #14 通过 | `global.css:74–78`、`Base.astro:105–109` |
| 价格表 | `.table-wrap` 横向滚动、表格 `min-width: 520px` | `global.css:135–136` |
| 主题 | 暗色默认 / 浅色切换，E2E #14 通过；浅色 320px 抽检 6 页无溢出 | |
| 减少动态效果 | `prefers-reduced-motion` 关闭全部动画 | `global.css:221` |

---

## 5. 未测试 / 不在本次范围

以下事项**没有做**，不能视为已通过：

1. **真实 iOS / Android 设备**：所有宽度测试均为桌面 Chromium 改变视口，未使用真机，也未使用 Playwright 的移动设备模拟（触控、`isMobile`、DPR）。
2. **真机屏幕键盘遮挡**：iOS Safari 软键盘弹出时 sticky 输入区、`64vh` 消息区与 `visualViewport` 的交互未验证。
3. **Safari（WebKit）与 Firefox**：`playwright.config.ts` 仅配置 chromium。`color-mix()`、`backdrop-filter`、`background-clip: text` 在旧版 Safari/Firefox 的表现未验证。
4. **视觉回归 / 截图比对**：未做；“无横向溢出”不等于无文字重叠、无裁切。
5. **可访问性扫描**（axe / Lighthouse Accessibility）：未运行。按公式计算出的对比度问题（浅色链接色 3.39、浅色 `.tag.warn` 1.77、浅色主按钮 3.1–3.6）已修复，详见 [DESIGN_SYSTEM.md §9](./DESIGN_SYSTEM.md)。
6. **AI 模型模式下的流式渲染 UI**：没有 API Key，SSE 流式光标、错误提示、验证替换文本只能通过单元测试验证处理器，未在浏览器中看到真实流式输出。
7. **横屏、折叠屏、200% 系统缩放、Windows 高对比度模式**：未测试。
8. **E2E 首页用例强度有限**：用例标题提及“20 家品牌、灵动云编辑第 1 位”，但断言只检查 HTML 中包含“灵动云”和“运营|披露”，未验证顺序与数量（`tests/e2e/site.spec.ts:22–29`）。

---

## 6. 复现方法

```powershell
npm run build
npx playwright test                                    # 自动启动 4410 预览
$env:E2E_BASE_URL='http://localhost:4401'; npx playwright test   # 复用已运行的预览
```

真机检查建议：部署到 Cloudflare Pages 预览分支后，用 iPhone Safari 与 Android Chrome 打开 `/ai/chat/`、`/articles/brand-dalaoyun/`、`/brands/lingdongyun/`、`/pricing/`，重点看软键盘弹出时输入框是否可见、表格能否横向滑动。
