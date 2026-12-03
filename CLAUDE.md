# CLAUDE.md · 机场 GPT（jichanggpt.blog）长期开发约束

本文件是本项目的长期约束，每次开发前先读。仅针对 https://jichanggpt.blog/ 。

## 1. 品牌白名单（固定 20 家，2026-12-03 起；禁止增加未经站长资料收录的品牌）

- 唯一配置：`src/data/brand-order.json`。顺序即**编辑展示顺序**，不是测速、销量或市场排名。
- 顺序（站长 2026-12-03 指定前 12 位，其余沿用此前顺序）：灵动云、暮光加速、微风网络、飞猫云、大佬云、FLYV、浪网、隐形人、梯子云、无忧连接、Firefly、全球云、唯兔云、灵猫网络、跨界云、闪跃、Sogo云、星岛梦、光速云、U1S1。
- **大佬云**：2026-12-03 先按资料库列入“暂不推荐”，同日按站长要求重新收录为编辑第 5 位，资料来自 `source-md/05_大佬云.md`；优惠码 dly888 为 **7 折**（资料写明适用所有套餐、限用一次）。`brand-order.json` 的 `retired` 字段保留给以后下线的品牌（audit:data 会检查它们不再出现）。
- **灵动云是编辑第 1 位**，且必须在 `/disclosure/` 与品牌页披露本站与灵动云的运营关系。
- 三套顺序互相独立，不得混用：编辑顺序（brandOrder）、AI/规则匹配结果（`src/lib/recommendation/engine.ts`，**禁止强制置顶灵动云**）、测试记录（MD 中的公开测试，未经本站实测）。
- 推广链接与优惠码只能来自 brandOrder；外链必须 `rel="sponsored nofollow noopener noreferrer"`，统一用 `src/components/brands/AffiliateButton.astro`。
- 折扣：资料库写明的折扣（`discountSource: "md"`）直接使用；微风网络、唯兔云、Sogo云、星岛梦为 9 折。隐形人、梯子云、光速云资料库未写比例，站长 2026-12-03 确认为 8 折（`discountSource: "user-confirmed"`）。
- 星岛梦为 **9 折**，**任何地方不得写 8 折**、不得按 8 折计算价格。
- 梯子云链接已于 2026-12-02 由站长更正为 `https://tiziy01.ladderaff.com/#/?code=LGBPYVFE`（旧的 lingdongaff.com 入口作废，不得再用）。如果以后有品牌入口存疑，在 brandOrder 中加 `linkWarning`，全站按钮会自动显示“⚠ 待核实”。
- 修改链接/优惠码后：同步 BRAND_LINK_AUDIT.md，运行 `npm run audit:data`。

## 2. 品牌 MD 读取规则

- 源文件（2026-12-03 起）：
  - `source-md/推荐机场资料库_19家_2026-12-03.md`：唯一品牌资料源。每个品牌以“<名称> 品牌资料”+“=====”开头，分“一、基本信息”至“十、节点测速与实测”，内容为“键：值”行。
  - `source-md/全时段宽带节点实测与购买人群指南.md`：7 个北京时间时段的站长节点实测，生成 `src/data/node-tests.json`，展示在 `/speedtest/` 与品牌页时段实测卡片；原图在 `src/assets/node-tests/<brandId>.png`。
  - `source-md/05_大佬云.md`：大佬云单独资料（与资料库同一格式），导入脚本会读取 source-md/ 下所有 MD。
  - `source-md/官网客户端说明_2026-11-06.md`：第三方订阅链接暂停公告。
  - 旧版 20 家 MD 归档在 `archive/source-md-2026-12-01/`，不再读取。
- `npm run data` = `scripts/import-md.ts`（生成 brands/pricing/coupons/brand-links/sources/node-tests.json，40 字段带状态）+ `scripts/build-knowledge.ts`（knowledge.json、faq-brands.json、public/data/kb.json）。生成文件不要手改，改 MD 后重新生成。
- 品牌按中文名与 brandOrder 的 name/aliases 匹配；MD 中的推广链接、优惠码、折扣与 brandOrder 不一致时导入直接报错（先改 brandOrder 再导入）。
- 套餐 `kind`：cycle / annual-mini（年付小包）/ onetime（不限时流量包）/ dedicated（独享·定制）；“限时/节假日”套餐不计入最低月付/年付。
- 兼容性：只有资料“明确提及”才标 `mentioned`；“资料称不支持”标 `unsupported`；含“未确认/未核实/冲突/需确认/暂停/未开放/以客服/不推荐…”的子句一律 `unclear`。客户端提及 ≠ 实测可用。
- 节点实测：只展示站长提供的图与数据（延迟 ≠ 下载速度，不同时段不能横向比较，本站未独立复测）。尚无原图的时段标 `pending`，不得编造数值。
- 价格是历史公开资料，标注“以官网结算为准”；不得编造价格、套餐、优惠码、测速或解锁结论。

## 3. AI 回答验证

- 所有 AI 回答经过 `src/lib/ai/validation/validate.ts`：未知 URL 删除；价格必须属于该品牌已知价格集合（含按该品牌折扣率计算的折后价）；未知优惠码标记；系统提示 canary 泄露拦截。
- 前端只用 `src/lib/markdown.ts` 渲染（先转义再解析有限语法，链接仅站内路径或白名单）。
- 本地模式（`src/lib/ai/local/localAssistant.ts`）必须带“本地资料查询 · 不调用大模型”标识，**不得伪装成大模型**。
- 不得宣称任何机场“解锁/保证可用” ChatGPT、Claude、Gemini 等平台；账号与地区政策以平台官方为准。
- 品牌卡片“AI 使用”：编辑顺序前 12 位（`AI_RECOMMENDED_MAX_ORDER`，`src/lib/site.ts`）显示“✅ 支持 AI 使用 · 站长推荐 / 可用于 <品牌资料列出的 AI 工具> 等主流 AI 工具（AI 账号与地区以官方为准）”（站长 2026-12-03 要求加强说法）；其余显示“⚠ 未确认 · 购买前请向客服确认”。这是站长推荐 + 品牌说法，仍不得写成“解锁 / 保证可用 / 所有 AI 都能用”。

## 4. API 与安全

- API 密钥只放在服务端环境变量（Cloudflare Pages 环境变量 / `.dev.vars`），**绝不进入前端、仓库或构建产物**；`scripts/postbuild.ts` 会扫描 dist 中的密钥特征。
- 模型名只从 env 读取（`OPENAI_MODEL` 等），代码中不写死模型版本；provider 需同时有 KEY 与 MODEL 才启用。
- 服务端：输入长度上限、敏感信息检测与脱敏、IP 哈希限流（KV，回退内存）、每日 token/请求预算、可选 Turnstile。
- 页面加载不得自动发起付费 AI 调用；`?q=` 只预填输入框。
- 没有真实 API 密钥时，不得把任何模型标记为“已上线”。
- 无登录系统；个人工作台只用 localStorage。私密页（/account/、/search/、对话与报告）noindex。

## 5. 中文字体与 UI

- 字体栈：`"Noto Sans SC", "PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", "Source Han Sans SC", "WenQuanYi Micro Hei", system-ui, sans-serif`（`src/styles/global.css` 的 `--font`），不加载远程字体。
- 默认深色主题 + 浅色主题；Bento 网格；配色与组件见 DESIGN_SYSTEM.md。
- 必须在 320/375/390/768/1024/1280/1440/1920 宽度下无横向溢出（e2e 覆盖）。长 URL/代码使用 `overflow-wrap:anywhere` 或横向滚动容器。

## 6. SEO

- 站点核心搜索意图：用户搜索“用 ChatGPT / Claude / Gemini / AI 浏览器 用什么机场、需要什么条件”。首页 title/H1 与主题支柱页 `/ai-airport/`（条件清单 + 各品牌 AI 相关资料对照）、`/ai-platforms/ai-browser/` 承接这一意图；不得为排名而宣称任何机场“解锁/保证可用”。

- **防关键词打架（2026-12-03）**：`src/data/seo-primary.json` 为每个可索引 URL 指定唯一主关键词；品牌页默认拥有“<品牌名>机场”，文章默认以标题为主关键词。规则：主关键词全站唯一；拥有页的 title 必须包含它；其他页面的 title/H1 不得包含它；400 条候选词中包含某主关键词的，`targetUrl` 必须指向其拥有页。`npm run audit:seo` 与 `npm run seo:keywords` 会自动检查，新增页面或改标题时先在 seo-primary.json 登记。
- 每页唯一 title、description、单个 H1、canonical（`trailingSlash: 'always'`）；JSON-LD 必须可解析。
- noindex 页面不得进入 sitemap；sitemap 按组拆分（`src/lib/seo/routes.ts`）。
- 400 条关键词是**候选词**（`npm run seo:keywords` 生成 SEO_KEYWORD_MAP.md / seo-keyword-map.csv / src/data/seo-keyword-map.json），不等于 400 个页面，禁止批量薄内容页。
- Bing 验证 meta 仅在设置 `PUBLIC_BING_SITE_VERIFICATION` 时输出；IndexNow 用 `npm run indexnow`（默认 dry-run）。
- 不得宣称已被 Bing 收录、已验证或已有排名。

## 7. 每次开发后的自动检查（全部通过才算完成）

```powershell
npm run lint
npm run typecheck
npm test
npm run build          # 含 data 生成与 postbuild 密钥扫描
npm run audit:data
npm run audit:seo
npx playwright test    # 已有 preview 运行时：$env:E2E_BASE_URL='http://localhost:4400'
```

发现可自动修复的问题立即修复，再完整构建一次。

## 8. 内容规则

- 内容写作规则与 slug 表见 `CONTENT_GUIDE.md`。文章、FAQ、提示词必须原创，引用价格时链接到品牌页而非写死数字。
- `src/content/ai-platforms/claude-platform.md` 刻意不叫 `claude.md`（避免与 CLAUDE.md 冲突），通过 frontmatter `slug: "claude"` 输出 `/ai-platforms/claude/`。
