/**
 * 品牌 FAQ 生成器：每家 10 条，完全由结构化资料生成，资料不足时如实说明。
 * 本文件保持自包含（仅 type 导入），便于 Node 脚本与 Astro 共用。
 */
import type { Brand, Plan, Coupon, FaqItem } from '../types';

const LIMITED = /限时|节假日|活动/;
const STATUS: Record<string, string> = { mentioned: '公开资料提及', unclear: '资料不明确', unsupported: '资料称不支持', unknown: '未确认' };
const r2 = (n: number) => Math.round(n * 100) / 100;

export function brandFaqs(b: Brand, plans: Plan[], coupon: Coupon | undefined): FaqItem[] {
  const n = b.name;
  const out: FaqItem[] = [];
  const add = (q: string, a: string) => out.push({ id: `${b.id}-faq-${String(out.length + 1).padStart(2, '0')}`, q, a, brandId: b.id, category: n });

  add(
    `${n}是什么定位的机场？`,
    `${n}${b.nameEn && b.nameEn !== n ? `（${b.nameEn}）` : ''}在本站资料库中的定位为：${b.positioning || '公开资料未确认'}。它在本站编辑展示顺序中位列第 ${b.order}${b.flagship ? '，为本站第一编辑推荐品牌（存在运营关系，已在推广声明中披露）' : ''}；该顺序不是测速或市场排名。`,
  );

  if (b.minMonthly) {
    const lim = LIMITED.test(b.minMonthly.plan);
    add(
      `${n}最低月付多少钱？`,
      `已记录的最低常规月付为 ¥${b.minMonthly.value}（${b.minMonthly.plan}，${b.minMonthly.traffic}）${lim ? '，属于历史限时/活动价格，不保证仍在售' : ''}。价格为公开档案的未折扣标价，实际以结算页面为准。`,
    );
  } else add(`${n}最低月付多少钱？`, `本站资料库未记录${n}的月付价格，无法给出数字，请以品牌购买页为准。`);

  if (b.minYearly) {
    add(
      `${n}年付折合每月多少？`,
      `最低记录年付为 ¥${b.minYearly.value}/年（${b.minYearly.plan}，${b.minYearly.traffic}），按 年付÷12 计算约 ¥${b.minYearly.perMonth}/月，但需要一次性付清全年费用，不等于可以按月支付。`,
    );
  } else add(`${n}年付折合每月多少？`, `本站资料库未记录${n}的年付价格。`);

  const both = plans.filter((p) => p.prices.monthly && p.prices.yearly && !p.prices.monthly.from);
  if (both.length) {
    const p = both[0];
    const m = p.prices.monthly!.value, y = p.prices.yearly!.value;
    add(
      `${n}月付和年付应该怎么选？`,
      `以 ${p.name}（${p.trafficText}）为例：月付 ¥${m}，年付 ¥${y}，年付折合 ¥${r2(y / 12)}/月，相当于月付的 ${Math.round((y / 12 / m) * 100)}%。如果还不确定自身网络环境与用量，建议先用短周期验证，再考虑长周期。`,
    );
  } else {
    const yearOnly = plans.filter((p) => p.prices.yearly && !p.prices.monthly).map((p) => `${p.name}（${p.trafficText}，¥${p.prices.yearly!.value}/年）`);
    add(
      `${n}月付和年付应该怎么选？`,
      `${n}的资料中月付档与年付档是不同套餐${yearOnly.length ? `，年付档为 ${yearOnly.join('、')}` : ''}，流量额度不同，不能直接按价格比较；请先按每月流量需求挑档位，再比较周期成本。`,
    );
  }

  const onetime = plans.filter((p) => p.prices.onetime);
  add(
    `${n}的流量是按月重置还是一次性？`,
    `${b.trafficRules?.length ? `资料写明：${b.trafficRules.join('；')}。` : '周期套餐在资料中按每月额度列示（具体重置日以账户为准）。'}${onetime.length ? `另有一次性流量包：${onetime.map((p) => `${p.name} ${p.trafficText} ¥${p.prices.onetime!.value}`).join('；')}，为总量计费，不能视为每月流量。` : '资料中未记录一次性流量包。'}`,
  );

  add(`${n}支持哪些客户端和设备？`, b.clientText ? `公开资料记载：${b.clientText} 本站未独立验证全部平台的安装与使用。` : `公开资料未确认${n}的客户端与设备支持，请向品牌客服核实。`);

  const third = (['clash', 'shadowrocket', 'v2ray'] as const).map((k) => `${k === 'clash' ? 'Clash 类' : k === 'shadowrocket' ? 'Shadowrocket' : 'V2Ray 类'}：${STATUS[b.clients[k].status]}`);
  add(
    `${n}可以使用 Clash、Shadowrocket 等第三方订阅吗？`,
    `本站资料状态——${third.join('；')}。${b.subscription ? `资料原文（订阅链接）：${b.subscription}。` : ''}${b.thirdParty ? `资料原文（第三方客户端）：${b.thirdParty}。` : ''}资料源另收录一份 2026-11-06 的公告：多数品牌因安全原因暂停提供第三方订阅链接、推荐使用官网客户端。政策可能调整，以账户后台或客服为准；不要把订阅链接发给任何 AI 或他人。`,
  );

  add(
    `${n}有优惠码吗？`,
    coupon
      ? `优惠码为 ${coupon.code}，状态：${coupon.discount}。${coupon.terms ? `资料说明：${coupon.terms}` : ''} 是否适用于具体套餐以结算页为准。`
      : `本站资料库未记录${n}的优惠码。`,
  );

  add(
    `${n}能用 ChatGPT、Claude 等 AI 平台吗？`,
    `本站没有对${n}做过 AI 平台可用性测试，不能保证可以使用 ChatGPT、Claude 或 Gemini。${b.aiTools ? `品牌资料列出的 AI 工具为：${b.aiTools}，这是品牌说法；` : ''}资料中的连通性检测（如有）只代表当次能否连通，不等于能使用付费功能，也不代表持续可用。网络连接条件、AI 账号资格和服务地区政策是三件不同的事，请遵守 AI 服务商条款与当地法律法规，并先用短周期验证自身情况。`,
  );

  const t0 = b.testRecords?.[0];
  const tests = t0
    ? `资料中的测试记录（${t0.kind}${t0.date ? `，${t0.date}` : ''}）：${b.tests[0].slice(0, 140)}${b.tests[0].length > 140 ? '…' : ''}（由站长或品牌方提供，本站未独立复测，不代表当前表现）。`
    : `${n}暂无测试记录（资料状态：${b.testsPending ?? '待观察'}）。`;
  add(`${n}有哪些已知限制或注意事项？`, `${b.notes[0] ? b.notes[0].replace(/^注意：/, '') + ' ' : ''}${tests}`);

  return out;
}
