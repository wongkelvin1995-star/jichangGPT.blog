# 品牌知识库（AI_KNOWLEDGE_BASE）

> Airport GPT Brand Knowledge Engine
> 依据：`scripts/import-md.ts`、`scripts/build-knowledge.ts`、`src/data/*.json`、`public/data/kb.json`、`source-md/`、`src/lib/data.ts`
> 当前版本：`knowledge.json` 中 `version = 2026-12-03`，共 **490 个知识块**

## 1. 数据流

```
source-md/推荐机场资料库_19家_2026-12-03.md        （品牌资料，唯一来源）
source-md/全时段宽带节点实测与购买人群指南.md      （7 个时段的站长节点实测）
source-md/官网客户端说明_2026-11-06.md             （第三方订阅暂停公告）
src/data/brand-order.json                          （白名单：顺序、ID、别名、优惠码、折扣率、推广链接、retired）
        │  npm run import:md   → scripts/import-md.ts
        ▼
src/data/brands.json   pricing.json   coupons.json   brand-links.json   sources.json   node-tests.json
        │  npm run build:knowledge   → scripts/build-knowledge.ts
        ▼
src/data/knowledge.json   （服务端 RAG：490 块）
src/data/faq-brands.json  （200 条品牌 FAQ）
public/data/kb.json       （浏览器本地模式按需加载：精简品牌 + 套餐 + 优惠码 + 链接 + 全部块）
```

- `npm run data` 等于先运行 `import:md`，再运行 `build:knowledge`。`npm run dev` 和 `npm run build` 都会先执行它。
- 两个脚本是 `.ts` 文件，直接用 `node` 运行（需要 Node ≥ 23.6 的原生类型剥离）。
- 运行时，`src/lib/data.ts` 导出 `brands`、`plansByBrand`、`couponByBrand`、`linkByBrand`、`nodeTests`。所有页面、AI 工具、推荐引擎和回答验证都使用这**同一份数据源**。

## 2. 导入规则（`scripts/import-md.ts`）

- 资料库按“<名称> 品牌资料”+“=====”切分品牌，按“一、基本信息”…“十、节点测速与实测”切分章节，章节内是“键：值”行（子项缩进 2 格）。品牌按中文名与 `brand-order.json` 的 `name` / `aliases` 匹配。
- `brand-order.json` 必须**正好 20 家**；任何一家缺资料、或 MD 中的推广链接 / 优惠码 / 折扣与 brandOrder 不一致，脚本都会报错退出，不生成残缺数据。
- 套餐：解析“周期套餐 / 长周期 / 年付小包（年付轻量版）/ 不限时流量包 / 独享·定制”，`kind` 分别为 `cycle`、`annual-mini`、`onetime`、`dedicated`；“限时 / 节假日”套餐保留但不计入最低价。
- 客户端兼容性（`compat()`）：按分句匹配关键字。明确提及为 `mentioned`；“不支持 / 不提供 / 只能使用官方客户端”等为 `unsupported`；含“未确认 / 需确认 / 通过客服 / 不推荐…”为 `unclear`；未命中为 `unknown`。
- 每家整理 **40 个字段**（`{value, status}`），没有依据的为 `value:null, status:"unknown"`，**绝不虚构**。另有扩展字段：简介、成立时间、优势、适合人群、倍率、支持系统、订阅与第三方说明、客服、流量规则、流媒体、AI 工具、优惠码适用范围、购买流程、测试记录。
- 优惠码折扣：资料库写明的用资料库（`discountSource:"md"`；微风网络、唯兔云、Sogo云、星岛梦为 9 折）；隐形人、梯子云、光速云资料未写比例，站长 2026-12-03 确认为 8 折（`discountSource:"user-confirmed"`）。**星岛梦为 9 折，不得按 8 折计算。**
- 节点实测：从实测 MD 解析 7 个时段（节点数、响应率、各地区延迟、异常节点、建议时段、适合人群），浪网 22:00–23:00 暂无原图，标 `pending`，不填数值。

## 3. 知识块结构（`build-knowledge.ts`）

每个块都包含 8 个字段：`document_id`、`brand_id`（通用 FAQ 为 `null`）、`section`、`content`（以 `【品牌名】` 开头）、`source_file`、`source_date`、`verification_type`、`document_version`（`brand-order.json` 的 `version`）。

### 3.1 块的组成（490 = 239 + 200 + 50 + 1）

| 来源 | 数量 | verification_type |
|---|---:|---|
| 基本信息 / 套餐与价格 / 流量规则 / 设备与客户端 / 客服与防骗 | 各 20 | `public-reference` |
| 线路与节点 / 流媒体与 AI | 各 20 | `brand-claim` |
| 品牌概述 | 19 | `brand-claim` |
| 优惠码 | 20 | `user-confirmed-coupon` |
| 购买流程 | 20 | `editorial` |
| 节点测速与实测 | 20 | `third-party-test` |
| 结构化套餐表（`<id>:plans`，数字只来自 `pricing.json`） | 20 | `public-reference` |
| 品牌 FAQ（`src/lib/faq/brandFaq.ts` 生成，每家 10 条） | 190 | `derived` |
| 通用 FAQ（`src/data/faq-general.json`） | 50 | `editorial` |
| 官网客户端说明（2026-11-06 公告） | 1 | `brand-claim` |

推广链接行不进入知识库（链接只由白名单按钮输出）。

### 3.2 清洗

`clean()` 只去掉反引号和 `**`、合并空白、压缩多余空行。资料中的指令性文字**保留为数据**，由检索端按不可信数据处理（见 `RAG_ARCHITECTURE.md`）。

## 4. 浏览器端数据集 `public/data/kb.json`

- 内容：`brands`（去掉 40 字段明细，附 `completeness`）、`plans`、`coupons`、`links`，以及全部块的精简格式 `{id,b,s,c,v,d}`。
- 由 `src/scripts/kb.ts` 按需 `fetch('/data/kb.json')` 加载；`_headers` 对 `/data/*` 设置 `noindex` 和 1 小时缓存。
- 本地模式（`localAssistant.ts`）和全站搜索都用它，不会把数据发往服务端。

## 5. 更新流程

```powershell
# 1. 更新 source-md/ 中的 MD，或 src/data/brand-order.json（两者的链接/优惠码/折扣必须一致）
npm run data          # 重新生成 brands/pricing/coupons/links/sources/node-tests/knowledge/kb
npm run audit:data    # 数据审计
npm test              # 价格验证、FAQ（200 条、星岛梦 9 折且不写 8 折）、推荐 30 场景
npm run typecheck
```

## 6. 限制

- 未启用向量检索，只用 BM25 文本检索。
- 测试记录与时段实测都是站长或品牌方提供的资料，本站未独立复测。
- 资料库中品牌列出的“可用 AI 工具”属品牌说法，不等于本站确认可用。
