# BRAND_LINK_AUDIT · 20 家推广链接审计

> 审计日期：2026-12-03（资料源：`source-md/推荐机场资料库_19家_2026-12-03.md` + `source-md/05_大佬云.md`）
> **重要声明：本审计只核对仓库内的配置一致性与 HTML 输出属性。本站没有访问任何推广链接，链接能否打开、跳转后是否为对应品牌、推广码是否有效，都未经在线验证。** 上线前须由站长逐条人工核实（见第 5 节清单）。

## 1. 链接来源与生成方式

| 环节 | 文件 | 说明 |
|---|---|---|
| 白名单源头 | `src/data/brand-order.json` | 每家品牌的 `link`、`coupon`、`discount`、`discountRate`、`discountSource`、可选 `linkWarning`；大佬云记录在 `retired` |
| 导入校验 | `scripts/import-md.ts` | MD 中的推广链接、优惠码、折扣与 brandOrder 不一致时直接报错，不会静默覆盖 |
| 生成数据 | `src/data/brand-links.json` | `url`、`host`、`rel`、`warning` |
| 静态页面按钮 | `src/components/brands/AffiliateButton.astro` | URL 只取自白名单，固定 `rel="sponsored nofollow noopener noreferrer"`、`target="_blank"`，按钮文字带“推广” |
| AI 对话按钮 | `src/scripts/chat.ts` | 品牌按钮从知识库 `kb.links` 生成，不使用模型输出的 URL |
| AI 回答清洗 | `src/lib/ai/validation/validate.ts` | 回答中的 URL 必须与白名单完全一致或属于本站域名，否则替换为“[链接已移除]” |
| AI Markdown 渲染 | `src/lib/markdown.ts` | 外链仅在 `allowUrl` 通过时渲染，并带 sponsored rel |
| 披露页 | `src/pages/disclosure/index.astro` | 列出 20 家入口 host 与核验提示 |

按钮出现位置：品牌卡片、品牌页、B 组品牌文章、优惠码页、首页灵动云旗舰区、`/speedtest/` 各时段卡片、AI 对话结果。

## 2. 自动检查结果

- `npm run audit:data`：20 条链接与 `brand-order.json` 一致、rel 正确、全部 https；无 `linkWarning`；大佬云为第 5 位、7 折。
- `npm run audit:seo`（扫描 `dist/` 133 个 HTML）：所有白名单链接的 `<a>` 均含 `sponsored nofollow noopener noreferrer`；未发现白名单之外的 sponsored 链接。
- `dist/` 中不再含旧推广码（2026-12-01 版）；大佬云使用新推广码 9xplPtHj。

## 3. 20 家链接明细

完整 URL 见 `brand-order.json`。“配置一致” = 通过 `audit:data`；“在线可达 / 目的品牌”一列对全部 20 家均为 **未验证**。

| # | 品牌 | 链接 host | 推广码 | 优惠码 | 折扣 | 折扣来源 | 在线可达 / 目的品牌 | 备注 |
|---|---|---|---|---|---|---|---|---|
| 01 | 灵动云 | varnexa.lingdongaff.com | kvkETGFJ | ld888 | 8折 | 资料库 | 未验证 | 编辑第 1 位，与本站存在运营关系（已披露） |
| 02 | 暮光加速 | varnexa.twilightaff.com | 8zm4oNsw | mm88 | 8折 | 资料库 | 未验证 | |
| 03 | 微风网络 | edp01.breezenetaff.com | x2GbcDWz | weifeng90 | 9折 | 资料库 | 未验证 | 原 8 折改为 9 折 |
| 04 | 飞猫云 | flycat1.flycatvipaff.cc | N50J15HY | flycat888 | 8折 | 资料库 | 未验证 | |
| 05 | 大佬云 | a01vipaff.dalaoyunaff.com | 9xplPtHj | dly888 | **7折** | 资料 MD | 未验证 | 2026-12-03 重新收录；资料写明适用所有套餐、限用一次 |
| 06 | FLYV | varnexa.flyvaff.com | l8EXSlJz | fly20 | 8折 | 资料库 | 未验证 | |
| 07 | 浪网 | varnexa.wavenetaff.com | FYTbyfNp | lw888 | 8折 | 资料库 | 未验证 | |
| 08 | 隐形人 | varnexa.invisibleaff.com | ZpUDThgK | yxr888 | 8折 | 站长确认 | 未验证 | 见 4.2 |
| 09 | 梯子云 | tiziy01.ladderaff.com | LGBPYVFE | tzy888 | 8折 | 站长确认 | 未验证 | 见 4.2 |
| 10 | 无忧连接 | wep01.worryfreeaff.com | PQKobbDW | wuyou666 | 8折 | 资料库 | 未验证 | 优惠码由 woyou666 更正为 wuyou666 |
| 11 | Firefly | vip02.fireflyaff.com | xoDD1QBg | firefly | 8折 | 资料库 | 未验证 | |
| 12 | 全球云 | n3oplhjnm.quanqiugttt1.club | DY5IJGU0 | qq88 | 8折 | 资料库 | 未验证 | host 不含品牌直观名，建议重点核对 |
| 13 | 唯兔云 | fast.v2yunvipaff.com | 5K47xDoS | rabbit | 9折 | 资料库 | 未验证 | 原 8 折改为 9 折 |
| 14 | 灵猫网络 | vip02.civetaff.com | hYsychWj | lingmao | 8折 | 资料库 | 未验证 | |
| 15 | 跨界云 | vip02.kuajieaff.com | RRYaGiux | kuajie | 8折 | 资料库 | 未验证 | |
| 16 | 闪跃 | vip02.flashleapaff.com | lD8lLXqy | shanyue | 8折 | 资料库 | 未验证 | |
| 17 | Sogo云 | wzjc.sogoyunaff.cc | NVvbkIIM | SOGO10000 | 9折 | 资料库 | 未验证 | 2026-12-03 换新域名；原 8 折改为 9 折 |
| 18 | 星岛梦 | vip05.xdmaffvip.com | hwCvKvoe | nmw888 | **9折** | 资料库 | 未验证 | 不得写成 8 折，见 4.3 |
| 19 | 光速云 | eszqd.guangzssytt.cyou | nnRRD56A | AMM | 8折 | 站长确认 | 未验证 | 2026-12-03 换新域名；折扣见 4.2 |
| 20 | U1S1 | pkdj7.vipaff.cc | YChFoeTg | U1S1 | 8折 | 资料库 | 未验证 | host 不含品牌标识，建议重点核对 |

> “host 不含品牌名”只是对域名字符串的观察，不代表链接有问题；“host 含品牌名”也不代表链接一定正确。

## 4. 重点事项

### 4.1 大佬云（2026-12-03 重新收录）

站长资料库 2026-12-03 版曾把大佬云列入“暂不推荐”，同日站长提供新的《大佬云品牌资料》并要求放在第 5 位。已恢复品牌页与专题文章，移除旧的 301 跳转；推广码为新的 9xplPtHj（旧的 dly88 / 旧推广码作废），优惠码 dly888 为 7 折。

### 4.2 三家折扣由站长确认（2026-12-03）

隐形人、梯子云、光速云在资料库中写了优惠码，但没写折扣比例。站长于 2026-12-03 确认三家继续按 8 折，`discountSource: "user-confirmed"`。以后折扣变化时改 `brand-order.json` 的 `discount` / `discountRate` / `discountSource` 并重新导入。

### 4.3 星岛梦折扣

新资料库写明 nmw888 为 9 折，`discountRate: 0.9`。**任何地方不得写 8 折或按 8 折计算**；`audit-data.ts` 会拦截星岛梦 `discountRate === 0.8`。

### 4.4 梯子云链接

沿用 2026-12-02 站长更正后的 `tiziy01.ladderaff.com` 入口（推广码 LGBPYVFE），新资料库与之一致。旧的 lingdongaff.com 入口作废。

### 4.5 灵动云运营关系披露

灵动云是第 1 位编辑推荐，与本站存在运营关系。披露位置：全站页脚、灵动云品牌页摘要、`/disclosure/`、`llms.txt`。编辑顺序不是测速或市场排名；`/speedtest/` 的时段实测也不构成排名。

## 5. 上线前人工核验清单（站长执行）

对 20 条链接逐条记录（建议另存一份带日期的核验记录）：

- [ ] 链接能正常打开（记录日期、网络环境）。
- [ ] 跳转后的页面确属对应品牌（品牌名、Logo、官网说明一致）。
- [ ] URL 中的推广码（`code=`）在注册页被正确识别。
- [ ] 优惠码在结算页可用，记录实际折扣与适用套餐；记录实际折扣是否与配置一致。
- [ ] 全球云、U1S1、光速云（新域名）、Sogo云（新域名）、大佬云（新推广码）额外确认目的品牌。
- [ ] 核验后：更新 `brand-order.json`（如需）与 MD → `npm run data` → `npm run audit:data` → `npm run build` → `npm run audit:seo`，并更新本文第 3 节。

## 6. 规则摘要

- 白名单固定 20 家；链接、优惠码只能来自 `brand-order.json`，并须与资料库 MD 一致。
- 所有推广链接必须带 `rel="sponsored nofollow noopener noreferrer"`（组件统一输出，`audit:seo` 校验）。
- AI 生成的 URL 一律不可信，只保留与白名单完全一致的链接。
- 文章正文不得手写推广 URL（`CONTENT_GUIDE.md`“硬性禁止”）。
