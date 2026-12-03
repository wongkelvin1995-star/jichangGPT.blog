# BING_SUBMISSION_GUIDE · Bing 站长操作指南

> 适用对象：站长（拥有 jichanggpt.blog 域名与部署平台权限的人）
> 编写日期：2026-12-02
> **当前状态：站点尚未部署；没有在 Bing Webmaster Tools 添加或验证站点；没有提交 Sitemap 或 IndexNow；没有任何收录、展示、点击或排名数据。** 下列步骤全部需要站长在部署后亲自完成。完成任何一步后，请如实记录日期与结果，不要提前在页面或报告中写“已收录 / 已验证”。

Bing Webmaster Tools 的菜单名称可能随版本调整，以实际界面为准。

## 0. 前置检查（部署前，本地）

```powershell
npm run build          # 含 npm run data、astro build、postbuild 检查
npm run audit:data     # 期望：✓ 数据审计通过，且无“待人工核实”警告
npm run audit:seo      # 期望：✓ SEO 审计通过
```

上线前还必须完成 `BRAND_LINK_AUDIT.md` 第 5 节的推广链接人工核验。

## 1. 部署到 Cloudflare Pages

项目为 Astro 静态站点 + `functions/api/*`（Cloudflare Pages Functions）。

- 构建命令：`npm run build`；输出目录：`dist`。
- 在 Pages 项目的环境变量（Variables and Secrets）中配置：
  - **构建时变量**（会被写入静态 HTML，必须在构建前设置，修改后需重新部署）：
    - `PUBLIC_BING_SITE_VERIFICATION` —— 仅在选择 Meta 验证方式时需要（第 2 步获得）；
    - `INDEXNOW_KEY` —— 见 `INDEXNOW_GUIDE.md`。
  - AI 相关服务端变量见 `.env.example`（与 Bing 无关）。
- 绑定自定义域名 `jichanggpt.blog`，确认 HTTPS 证书生效，并确认 `http://` 访问会跳转到 `https://`。

部署后快速自检（PowerShell）：

```powershell
(Invoke-WebRequest https://jichanggpt.blog/robots.txt -UseBasicParsing).Content
(Invoke-WebRequest https://jichanggpt.blog/sitemap.xml -UseBasicParsing).StatusCode      # 期望 200
try { Invoke-WebRequest https://jichanggpt.blog/not-exist-page/ -UseBasicParsing } catch { $_.Exception.Response.StatusCode.value__ }   # 期望 404
```

## 2. 在 Bing Webmaster Tools 添加并验证站点

1. 登录 Bing Webmaster Tools（https://www.bing.com/webmasters），选择添加站点，输入 `https://jichanggpt.blog/`。
2. 选择一种验证方式（任选其一）：

| 方式 | 本项目支持情况 | 操作 |
|---|---|---|
| **Meta 标签** | 已内置 | 复制 Bing 给出的 `msvalidate.01` 的 content 值 → 在 Cloudflare Pages 设置构建变量 `PUBLIC_BING_SITE_VERIFICATION=<该值>` → 重新部署 → 确认首页源码出现 `<meta name="msvalidate.01" ...>`（输出逻辑见 `src/layouts/Base.astro:30,54`，未设置时不输出）→ 回到 Bing 点击验证 |
| **XML 文件** | 需手动放文件 | 下载 Bing 提供的 `BingSiteAuth.xml`，原样放到 `public/BingSiteAuth.xml` → 构建部署 → 确认 `https://jichanggpt.blog/BingSiteAuth.xml` 可访问 → 点击验证 |
| **DNS CNAME** | 与代码无关 | 在域名 DNS（如 Cloudflare DNS）按 Bing 提示添加 CNAME 记录 → 等待生效 → 点击验证 |
| 从 Google Search Console 导入 | 与代码无关 | 若已在 GSC 验证过该站，可按 Bing 引导导入 |

自检 Meta 是否输出：

```powershell
(Invoke-WebRequest https://jichanggpt.blog/ -UseBasicParsing).Content -match 'msvalidate\.01'   # 期望 True
```

3. 验证成功后，记录：验证日期、验证方式、操作人。验证码属于站点配置，请勿删除对应的 Meta/文件/DNS 记录，否则验证可能失效。

## 3. 提交 Sitemap

- 在 Bing Webmaster Tools 的 Sitemaps 功能中提交：`https://jichanggpt.blog/sitemap.xml`（索引文件，引用 6 个分组 sitemap，共 126 个 URL）。
- `robots.txt` 已声明该 Sitemap，Bing 也可能自行发现，但仍建议手动提交一次。
- 提交后状态显示“成功”只表示 Bing 读取了 sitemap，**不等于这些 URL 已被收录**。

## 4. IndexNow（可选但推荐）

按 `INDEXNOW_GUIDE.md` 配置密钥。首次上线可提交全部 sitemap URL 一次；之后只提交新增或实质修改的 URL。Bing Webmaster Tools 中通常可以看到经 IndexNow 收到的 URL 记录，可据此确认通知是否送达。

## 5. 上线后 1–4 周内的检查

| 检查 | 工具 | 关注点 |
|---|---|---|
| URL 检查 | Bing Webmaster Tools 的 URL 检查 | 首页、1 个品牌页、1 篇文章、1 个平台页：能否抓取、canonical 是否被采纳 |
| Site Scan（站点扫描） | Bing Webmaster Tools | 是否报告缺失 title/description、重复内容、4xx/5xx |
| 抓取错误 | Bing Webmaster Tools | `/api/`、`/account/`、`/search/` 不应出现在“已编入索引”中 |
| robots.txt 测试 | Bing Webmaster Tools | `/api/` 被阻止，其他公开页面允许 |
| 搜索表现 | Bing Webmaster Tools 的 Search Performance | 展示、点击、平均位置（有数据后再记录） |

## 6. 数据回填

每条关键词都带一个 `bing` 字段（`impressions / clicks / avgPosition / lastChecked`），当前为空。建议每月一次：

1. 从 Bing Webmaster Tools 导出关键词报告；
2. 在 **`src/data/seo-keyword-map.json`**（唯一数据源）中，只回填**实际出现在报告中的**关键词的 `bing` 字段，并写明 `lastChecked` 日期；
3. 未出现在报告中的关键词保持 `null`，不要填推测值；
4. 运行 `npm run seo:keywords`，重新生成 `seo-keyword-map.csv` 与 `SEO_KEYWORD_MAP.md`。

`scripts/build-keyword-map.ts` 重新生成时会按关键词保留 JSON 里已回填的 Bing 数据。不要直接改 CSV 或 MD，它们会被覆盖。

## 7. 不要做的事

- 不要在站内任何位置写“已被 Bing 收录”“Bing 排名第 X”等，除非 Bing Webmaster Tools 有对应数据且注明日期。
- 不要为 400 个候选关键词批量生成页面来“占位”。
- 不要给 Bingbot 和普通用户提供不同内容。
- 不要高频重复提交未变化的 URL（IndexNow 与手动 URL 提交都一样）。

## 8. 操作记录模板

| 日期 | 操作 | 结果 | 操作人 |
|---|---|---|---|
| | 部署到 Cloudflare Pages | | |
| | Bing 站点验证（方式：） | | |
| | 提交 sitemap.xml | | |
| | IndexNow 首次提交（URL 数：） | HTTP 状态： | |
| | 首次查看 URL 检查 / Site Scan | | |
