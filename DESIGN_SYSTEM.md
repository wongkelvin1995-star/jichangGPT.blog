# 设计系统 · 机场 GPT

> 风格：**Obsidian Dark × Emerald Intelligence × Aurora Purple × Developer Bento Grid**（`src/styles/global.css` 第 1 行注释）。
> 唯一样式源：`src/styles/global.css`（222 行，由 `src/layouts/Base.astro` 全站引入，构建后为单个 `dist/_astro/Base.*.css`，14 095 字节）。没有使用 Tailwind 或 CSS-in-JS；组件内少量 `style=""` 行内样式。
> 下文所有数值均摘自该文件，括号内为行号。

---

## 1. 主题

- **默认暗色（曜石黑）**：`<html lang="zh-CN" data-theme="dark">`（`Base.astro` 第 33 行），`:root` 定义暗色变量并声明 `color-scheme: dark`（2–23）。
- **浅色（冰川白）**：`:root[data-theme="light"]` 覆盖变量（24–37）。
- **切换**：页头按钮 `#theme-toggle`（aria-label“切换浅色/深色主题”），点击后写入 `localStorage['agpt:theme']`；`<head>` 内联脚本在首屏渲染前读取该值，避免主题闪烁（`Base.astro` 58–60、100–104）。
- 不跟随系统 `prefers-color-scheme`——按规格“默认曜石黑暗色主题”，首次访问一律暗色。
- `<meta name="theme-color" content="#0C111B">` 固定为暗色值，切到浅色时不更新（见 §9 已知问题）。

---

## 2. 色彩令牌

### 2.1 暗色（默认）对照规格第十六章

| 变量 | 值 | 用途 | 规格值 |
|---|---|---|---|
| `--bg` | `#0C111B` | 主背景 | 主背景 #0C111B ✅ |
| `--bg-2` | `#121B29` | 次级背景、输入框、表头、页脚 | 次级背景 #121B29 ✅ |
| `--card` | `#182231` | 卡片背景 | 卡片背景 #182231 ✅ |
| `--card-2` | `#1d293b` | 结果卡（`.result-card`） | （扩展） |
| `--emerald` | `#65E6B5` | 智能翡翠：链接、焦点环、kicker、优惠码 | #65E6B5 ✅ |
| `--aurora` | `#8274F5` | AI 极光紫：`.tag.ai`、`.notice` 左边框、聊天引用 | #8274F5 ✅ |
| `--blue` | `#4389F5` | 科技蓝：渐变中段、用户气泡底色 | #4389F5 ✅ |
| `--text` | `#EAF0F8` | 主文字 | #EAF0F8 ✅ |
| `--muted` | `#9BADC3` | 辅助文字 | #9BADC3 ✅ |
| `--border` | `#2C3548` | 边框 | #2C3548 ✅ |
| `--warn` | `#F5B84A` | 警示（`.tag.warn`、`.notice.warn`） | （扩展） |
| `--danger` | `#F2727F` | 危险/错误 | （扩展） |
| `--grad` | `linear-gradient(135deg, emerald, blue 55%, aurora)` | 主按钮、标志文字、进度条、旗舰卡描边 | — |
| `--shadow` | `0 10px 30px rgba(0,0,0,.28)` | 卡片阴影 | — |

### 2.2 浅色覆盖（24–37）

| 变量 | 值 | 说明 |
|---|---|---|
| `--bg` | `#F7F9FC` | 规格“浅色模式背景 #F7F9FC” ✅ |
| `--bg-2` | `#EEF2F8` | |
| `--card` / `--card-2` | `#FFFFFF` / `#F3F6FB` | |
| `--text` / `--muted` | `#121A2A` / `#4E5D73` | |
| `--border` | `#D8DFEA` | |
| `--emerald` / `--aurora` / `--blue` | `#0E9F6E` / `#5B4BD8` / `#1F65D6` | 加深以适配白底 |
| `--shadow` | `0 8px 24px rgba(20,30,60,.08)` | |
| — | `--warn`、`--danger`、`--grad` 结构 **未覆盖** | 沿用暗色值（见 §9） |

### 2.3 其他颜色

- 页面背景装饰：`body` 叠加两层径向渐变（紫 14%、绿 10%，`background-attachment: fixed`，43–44），浅色模式下同样生效。
- 品牌徽标底色轮换：`BRAND_COLORS = ['#65E6B5','#8274F5','#4389F5','#F5B84A','#F2727F','#4FD1E8','#B48CF5','#7BE07A']`，按编辑序号取模（`src/lib/site.ts`）。品牌 LOGO 为原创文字标识（品牌名首字），不使用品牌官方 LOGO（`BrandCard.astro`）。
- 主按钮文字固定深色 `#07110d`（83），推广按钮 `#06121a`（87），Toast `#04120c`（220）。

### 2.4 对比度（WCAG 相对亮度公式计算，非工具扫描）

| 前景 / 背景 | 比值 | 结论 |
|---|---|---|
| `--text` / `--bg`（暗） | 16.48 | AAA |
| `--muted` / `--card`（暗） | 6.98 | AA |
| `--emerald` / `--card`（暗） | 10.32 | AAA |
| `--aurora-text #A59BF8` / `--card`（暗，`.tag.ai`；修复前用 `--aurora` 为 4.39） | ≈6.6 | AA |
| `#07110d` / 主按钮渐变（暗：绿/蓝/紫） | 12.36 / 5.60 / 5.27 | AA |
| `--text` / `#FFF`（浅） | 17.40 | AAA |
| `--muted` / `#FFF`（浅） | 6.69 | AA |
| `--emerald #0B7A55` / `#FFF`（浅，全站链接色；修复前 `#0E9F6E` 为 3.39） | ≈5.4 | AA |
| `#FFF` / 主按钮、推广按钮渐变绿/蓝/紫段（浅，修复后白字；修复前深色字 3.1–3.6） | ≈5.4 / 5.4 / 6.1 | AA |
| `--warn #9A5800` / `#FFF`（浅，`.tag.warn`；修复前 1.77） | ≈5.6 | AA |
| `--danger #B42335` / `#FFF`（浅） | ≈6.3 | AA |

> 上述修复后的数值为按公式手算，没有用工具扫描。

---

## 3. 字体与排版

### 3.1 字体栈（19–20）

```css
--font: "Noto Sans SC", "PingFang SC", "Microsoft YaHei", "Hiragino Sans GB",
        "Source Han Sans SC", "WenQuanYi Micro Hei", system-ui, sans-serif;
--mono: "JetBrains Mono", "SFMono-Regular", Consolas, monospace;
```

与规格第二十八章字体栈逐项一致 ✅。`--mono` 用于 `code/pre/.mono`、价格数字 `.price`、表格数字列 `td.num`、品牌编号 `.order`、优惠码 `.coupon`。

**未加载任何 Web 字体**：全仓库没有 `@font-face`、Google Fonts 或字体文件，因此 Noto Sans SC / JetBrains Mono 仅在用户系统已安装时生效，其余设备按栈回退到 PingFang SC / 微软雅黑 / 系统字体。规格要求的 `font-display: swap` 因此不适用（没有需要 swap 的字体）。这样做零字体请求、无 FOIT，但各平台字形不统一。

### 3.2 字号

| 元素 | 实际值 | 规格 | 符合 |
|---|---|---|---|
| H1 | `clamp(28px, 5vw, 52px)`（51） | 42–56px，移动端 28–34px | ✅（≥ 840px 宽时 ≥ 42px；320px 宽时 28px） |
| H2 | `clamp(24px, 3.2vw, 30px)`（52） | 26–32px | ⚠️ 下限 24px 低于 26px（< 813px 宽时） |
| H3 | `clamp(19px, 2.2vw, 22px)`（53） | 20–24px | ⚠️ 下限 19px 低于 20px（< 910px 宽时） |
| 正文 | 16px / 行高 1.75（42） | 行高 1.7–1.85 | ✅ |
| 长文 `.prose` | 17px / 行高 1.82（155） | | ✅ |
| AI 聊天正文 `.msg` | 16.5px / 1.78（183） | 16–17px | ✅ |
| AI 输入框 | 16px（145、195）；首页大输入框 17px（202） | 16px | ✅（16px 可避免 iOS 聚焦缩放） |
| 品牌卡标题 | `clamp(18px, 1.8vw, 21px)`（126） | 18–22px | ✅ |
| 价格数字 `.price` | `clamp(22px, 2.4vw, 28px)`（128） | 22–30px | ✅ |
| 表格 | 15px，表头 14.5px（136、138） | 14–16px | ✅ |
| 辅助文字 `.small` | 13.5px（57）；`.tag` 12.5px | 13–14px | ✅ / `.tag` 略小 |
| 标题 | 行高 1.3、字重 700、`word-break: break-word`（50） | | |

---

## 4. 尺寸令牌

| 令牌 | 值 | 位置 |
|---|---|---|
| `--radius` | 16px（卡片） | 15 |
| `--radius-sm` | 10px（定义但组件多直接写 10px） | 16 |
| 按钮圆角 | 12px；`.btn-sm` 9px | 81、85 |
| 对话外壳圆角 | 18px（`.ai-shell`、`.hero-chat`） | 174、201 |
| 胶囊 | 999px（`.tag`、`.chip`） | 108、197 |
| `--maxw` | 1240px 内容最大宽度 | 21 |
| 容器内边距 | 20px；≤ 480px 时 14px | 55、222 |
| 栅格间距 | 16px（`.bento`、`.grid`） | 92、97 |
| 卡片内边距 | 22px；≤ 480px 时 16px | 90、222 |
| 区块间距 `.section` | 46px；≤ 480px 时 32px | 104、222 |
| 页头高度 | 64px，sticky + `backdrop-filter: blur(14px)` | 64–65 |
| 触控尺寸 | `.btn` min-height 42px；`.btn-sm` 34px；`.icon-btn` 40×40；输入框 min-height 44px | 81、85、72、145 |

---

## 5. 断点

全站无统一断点变量，以下是 `global.css` 中实际出现的全部 `max-width` 断点：

| 断点 | 作用 |
|---|---|
| 1100px | `.grid-4` → 3 列（101） |
| 1080px | 主导航收起为汉堡菜单 `.menu-btn`（74–78） |
| 1024px | `.bento` 子项 → 6/12 列（95） |
| 980px | `.layout-2`（正文 + 300px 侧栏）→ 单列（165） |
| 860px | `.grid-4/.grid-3` → 2 列；AI 对话侧边栏隐藏、改为可展开；页脚 5 列 → 2 列（102、178、208） |
| 640px | `.bento` 全部 → 通栏（96） |
| 560px | 所有 `.grid-*` → 1 列（103） |
| 480px | 容器/卡片/区块收紧（222） |

另有 `@media (prefers-reduced-motion: reduce)` 关闭全部动画与过渡（221）。

---

## 6. 布局：Bento Grid 与栅格

```css
.bento { display: grid; gap: 16px; grid-template-columns: repeat(12, 1fr); }
.bento > *  { grid-column: span 4; }          /* 默认 1/3 */
.bento .w-3 / .w-6 / .w-8 / .w-12              /* 1/4、1/2、2/3、通栏 */
```

| 宽度 | 默认子项 | `.w-3` | `.w-6` | `.w-8` | `.w-12` |
|---|---|---|---|---|---|
| > 1024px | 4/12 | 3/12 | 6/12 | 8/12 | 12/12 |
| 641–1024px | 6/12 | 6/12 | 6/12 | 12/12 | 12/12 |
| ≤ 640px | 12/12 | 12/12 | 12/12 | 12/12 | 12/12 |

等分栅格 `.grid-2/.grid-3/.grid-4` 使用 `minmax(0, 1fr)` 防止长内容撑破。品牌卡片（`.grid-4`）：桌面 4 列 → ≤1100px 3 列 → ≤860px 2 列 → ≤560px 1 列，符合规格第十九章“桌面 4 列、平板 2–3 列、移动 1–2 列”。首页 TOP 5 区改用行内 `repeat(auto-fit, minmax(220px, 1fr))`（`src/pages/index.astro` 第 104 行）。

`.layout-2`：正文 + 300px 侧栏，≤ 980px 单列。

---

## 7. 组件

| 类 | 说明 | 行 |
|---|---|---|
| `.btn` | 行内 flex、min-height 42px、圆角 12px、15px/600；**`white-space: nowrap; flex: none`**（防止“提问”等短按钮在窄屏被挤压换行）；hover 上移 1px + 翡翠描边 | 81–82 |
| `.btn-primary` | `--grad` 底、深色字、无边框 | 83 |
| `.btn-ghost` / `.btn-sm` / `.btn[disabled]` | 透明底 / 小号 / 50% 不透明且不可点 | 84–86 |
| `.btn-sponsored` | 推广按钮（翡翠→蓝渐变），仅由 `AffiliateButton.astro` 输出 | 87 |
| `.icon-btn` | 40×40 图标按钮（搜索、主题、菜单） | 72 |
| `.card` | 卡片底、1px 边框、16px 圆角、22px 内边距、阴影、`min-width: 0` | 90 |
| `.flagship` | 渐变描边卡（`padding-box`/`border-box` 双背景），用于灵动云旗舰 | 132 |
| `.brand-card` | 品牌卡：右上角等宽字编号 `.order`、46px 文字徽标 `.brand-logo`、`.price-row`、`.actions` | 122–131 |
| `.tag`（`.ok/.warn/.ai/.off`） | 胶囊标签，`white-space: nowrap` | 108–112 |
| `.notice`（`.warn`） | 左侧 3px 色条提示框 | 113–114 |
| `.kicker` | 区块英文小标题（翡翠色、字距 .08em） | 107 |
| `.section` / `.section-head` | 区块与标题行（flex、可换行） | 104–106 |
| `.hero` / `.hero-net` / `.lead` | 首屏；`.hero-net` 为科技网络线条 SVG 背景（35% 不透明、不可交互） | 117–119 |
| `.hero-chat` | 首页大型 AI 输入框（4px 翡翠光晕 + 阴影） | 201–203 |
| `.table-wrap` + `table` | 横向滚动容器；表格 `min-width: 520px`，数字列 `td.num` 右对齐等宽 | 135–140 |
| 表单 | `input/select/textarea` 16px、min-height 44px；`.checks` 胶囊复选；`.form-grid` `auto-fit minmax(200px,1fr)` | 143–152 |
| `.prose` | 长文排版（820px、17px/1.82、表格 `display:block; overflow-x:auto` 自身横向滚动、代码块横向滚动） | 155–162 |
| `.summary-box` | 文章开头摘要（GEO“开头直接回答”） | 163 |
| `.crumbs` | 面包屑（`›` 分隔、可换行） | 168–171 |
| `.ai-shell` / `.ai-side` / `.ai-main` | AI 工作台：260px 可折叠侧栏 + 主区；≤860px 侧栏默认隐藏、`.open` 时展开在上方 | 174–179 |
| `.ai-toolbar` / `.ai-log` / `.ai-input` | 模型选择栏；消息区（`max-height: 64vh`、`overscroll-behavior: contain`）；输入区 `position: sticky; bottom: 0` | 180–195 |
| `.msg.user` / `.msg.bot` / `.md-table` | 用户气泡（蓝调、最大 88%、`pre-wrap`）；机器人回答（Markdown 表格最小 420px 置于滚动容器） | 183–190 |
| `.cursor::after` | 流式回复闪烁光标 `▍`（`@keyframes blink`） | 192–193 |
| `.chip` / `.chips` | 快捷问题胶囊 | 196–198 |
| `.hist-item` | 对话历史条目 | 199–200 |
| `.result-card` / `.score` / `.bar` | 推荐结果卡、匹配分、渐变进度条 | 212–215 |
| `.faq-item` | FAQ 折叠项（`details/summary`） | 217–219 |
| `.toast` | 底部居中提示（复制、收藏） | 220 |
| `.skip` | “跳到正文”键盘可达链接 | 59–60 |
| 焦点 | `:focus-visible` 2px 翡翠描边 | 61 |

组件文件：`src/components/brands/BrandCard.astro`（规格中的 `AirportGPTBrandIntelligenceCard`）、`src/components/ai/ChatPanel.astro`、`src/components/pricing/*`、`src/components/tools/*`、`src/components/Logo.astro`（原创站点 LOGO）。

---

## 8. 动效

仅三处：按钮 hover 位移/描边过渡（.15s）、流式光标闪烁、`html { scroll-behavior: smooth }`。均被 `prefers-reduced-motion: reduce` 关闭。没有入场动画或视差。

---

## 9. 与规格的差距 / 已知问题

| # | 问题 | 位置 |
|---|---|---|
| 1–4 | （已修复）浅色链接色、浅色 `--warn`/`--danger`、浅色按钮文字、暗色 `.tag.ai` 的对比度，见 §2.4 | `global.css` |
| 5 | `theme-color` meta 不随主题切换 | `Base.astro` 41 |
| 6 | H2/H3 移动端下限（24/19px）略低于规格（26/20px） | `global.css` 52–53 |
| 7 | 不加载 Web 字体，跨平台字形不完全一致（规格未强制加载，但写了 `font-display: swap`） | `global.css` 19–20 |
| 8 | `--radius-sm` 已定义但多数组件硬编码 10px；断点无统一变量 | 全文件 |
| 9 | 可折叠 AI 工作台侧边栏：已实现（`.ai-side.collapsed` / `.open`）；规格中的“流式聊天回复动画”仅为光标闪烁 | 176–178、192 |

第 1–4 项已修复，第 5–9 项仍未处理。
