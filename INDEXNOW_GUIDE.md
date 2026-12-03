# INDEXNOW_GUIDE · IndexNow 配置与提交指南

> 编写日期：2026-12-02
> **当前状态：尚未生成或配置 IndexNow 密钥，`dist/` 中没有 key 文件，从未向 IndexNow 提交过任何 URL。** 本地运行 `npm run indexnow` 的实际输出为：
>
> ```text
> INDEXNOW_KEY 未设置或格式不合法（8–128 位字母数字或 -）
> ```
>
> （脚本以退出码 1 结束，这是未配置密钥时的预期行为。）

IndexNow 是一种“内容有变化时主动通知搜索引擎”的协议，Bing 支持。提交成功（HTTP 200/202）只表示通知被接收，**不代表已收录，更不代表排名**。

## 1. 项目中的实现

| 文件 | 作用 |
|---|---|
| `scripts/postbuild.ts:5-12` | `npm run build` 结束时，若环境变量 `INDEXNOW_KEY` 存在且格式合法（`^[A-Za-z0-9-]{8,128}$`），写出 `dist/<key>.txt`，内容为 key 本身（keyLocation 文件）；格式不合法则构建失败 |
| `scripts/indexnow.ts` | 读取 `dist/sitemap-*.xml` 中的全部 `<loc>`，去重，可用 `--only=` 按路径前缀筛选，最多 10000 条；**默认 dry-run**（只打印前 20 条），加 `--submit` 才 POST 到 `https://api.indexnow.org/indexnow`，请求体含 `host: jichanggpt.blog`、`key`、`keyLocation: https://jichanggpt.blog/<key>.txt`、`urlList` |
| `package.json` | `"indexnow": "node scripts/indexnow.ts"` |

提交范围天然受控：URL 只来自 sitemap，而 sitemap 只包含公开可索引页面（`src/lib/seo/routes.ts`），因此 `/api/`、`/account/`、`/search/`、AI 对话与个人报告不会被提交。

## 2. 生成密钥

密钥按协议是公开的（会以 `/<key>.txt` 形式放在站点根目录），但仍不要与其他用途的密钥混用。PowerShell 生成 32 位十六进制密钥：

```powershell
[guid]::NewGuid().ToString('N')
```

把结果记录在站长自己的配置记录中（不要提交到公开仓库的文档里）。

## 3. 部署配置

1. 在 Cloudflare Pages 项目中添加**构建**环境变量 `INDEXNOW_KEY=<你的密钥>`，重新部署。
2. 部署完成后确认 key 文件可以访问且内容正确：

```powershell
$key = '<你的密钥>'
(Invoke-WebRequest "https://jichanggpt.blog/$key.txt" -UseBasicParsing).Content   # 期望输出与 $key 完全相同
```

> 说明：key 文件由 `scripts/postbuild.ts` 在构建时写入 `dist/`，**不需要**手动放进 `public/`（`.env.example` 的注释已同步）。

## 4. 本地执行提交

`scripts/indexnow.ts` 会检查**本地** `dist/<key>.txt` 是否存在，因此提交前需要在本地用同一个密钥构建一次：

```powershell
$env:INDEXNOW_KEY = '<你的密钥>'
npm run build                      # 本地 dist 中生成 <key>.txt，并与线上内容一致

# 1) dry-run：查看将提交的 URL（不发送）
npm run indexnow

# 2) 首次上线：提交全部 sitemap URL（当前 126 个）
npm run indexnow -- --submit

# 3) 之后：只提交变化的页面（--only 为路径前缀，可逗号分隔）
npm run indexnow -- --only=/articles/new-article-slug/,/brands/stardream/
npm run indexnow -- --submit --only=/articles/new-article-slug/,/brands/stardream/
```

提交前务必确认：

- 线上已部署包含这些变化的版本；
- `https://jichanggpt.blog/<key>.txt` 线上可访问（脚本**不会**检查线上 key 文件，只检查本地）。

## 5. 何时提交 / 不提交

| 场景 | 是否提交 | 方式 |
|---|---|---|
| 首次上线 | 提交一次全部 URL | `--submit` |
| 新增文章 / 指南 / 平台页 | 是 | `--submit --only=/articles/{slug}/` |
| 品牌资料实质变化（价格、优惠码、入口核实结果） | 是 | `--submit --only=/brands/{id}/`，必要时加 `/pricing/`、`/coupons/` |
| 只改样式、修错别字、重新构建但内容没变 | 否 | — |
| AI 对话、个人报告、搜索结果 | 否（也无法提交，不在 sitemap 中） | — |
| 删除页面 | 应通知，但**当前脚本不支持**（见第 7 节） | 暂用 Bing Webmaster Tools 手动处理 |

不要在 CI 中每次构建都自动 `--submit` 全量 URL。

## 6. 响应码含义

脚本打印 `IndexNow 响应：HTTP <状态码>`；状态码 ≥ 400 时以退出码 1 结束。

| 状态码 | 一般含义 | 处理 |
|---|---|---|
| 200 / 202 | 已接收通知 | 记录日期与 URL 数；这**不是**收录确认 |
| 400 | 请求格式有误 | 检查参数 |
| 403 | 密钥无效（如 key 文件不可访问或内容不符） | 检查第 3 步 |
| 422 | URL 与 host 不匹配或与 key 不符 | 确认 URL 均为 `https://jichanggpt.blog/...` |
| 429 | 请求过多 | 降低频率，稍后再试 |

## 7. 已知限制（代码缺口）

1. **无法提交已删除的 URL**：`indexnow.ts` 只从当前 `dist/sitemap-*.xml` 取 URL，被删除的页面已不在 sitemap 中，`--only` 也筛不出来。原始需求要求“删除时提交变化 URL”，目前需要在 Bing Webmaster Tools 中手动处理，或由开发者给脚本增加 `--url=` 直接传入 URL 的参数。
2. **没有自动差异检测**：脚本不知道哪些页面变了，“只提交变化 URL”依赖站长用 `--only` 手动指定。
3. **不检查线上 key 文件**：只检查本地 `dist/`，线上 key 未部署时提交会被拒绝（通常为 403）。
4. **`.env.example` 注释不准确**：见第 3 节说明。

## 8. 提交记录模板

| 日期 | 命令 | URL 数 | HTTP 状态 | 备注 |
|---|---|---:|---|---|
| | `npm run indexnow -- --submit` | | | 首次上线 |
