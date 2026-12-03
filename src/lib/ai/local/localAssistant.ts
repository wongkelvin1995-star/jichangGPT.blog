/**
 * 本地知识查询模式（模式 B）：不调用任何大语言模型，在浏览器内用规则 + 文本检索回答。
 * 输出明确标记为“本地资料查询”，不得冒充 GPT / Claude 等模型。
 */
import type { Brand, Plan, Coupon } from '../../types';
import { CYCLE_LABELS, CLIENT_LABELS, STATUS_LABELS, type ClientKey, type Cycle } from '../../types';
import { Index, detectBrands, type Doc } from '../retrieval/search';
import { recommend, type RecommendInput } from '../../recommendation/engine';
import { round2 } from '../../calculators';

export interface LocalKB {
  version: string;
  brands: (Brand & { completeness?: number })[];
  plans: Record<string, Plan[]>;
  coupons: Record<string, Coupon>;
  links: Record<string, { url: string; warning: string | null }>;
  chunks: Doc[];
}
export interface LocalAnswer { markdown: string; brandIds: string[]; citations: { id: string; section: string; date?: string | null }[]; intent: string }

export const LOCAL_BADGE = '📚 本地资料查询（规则检索，非大语言模型）';
let idx: Index | null = null;
let idxFor: LocalKB | null = null;

const priceCell = (p: Plan, c: Cycle) => { const v = p.prices[c]; return v ? `¥${v.value}${v.from ? '起' : ''}` : '—'; };

export function planTable(b: Brand, plans: Plan[]): string {
  const cycles = (['monthly', 'quarterly', 'semiannual', 'yearly', 'biennial', 'triennial', 'onetime'] as Cycle[]).filter((c) => plans.some((p) => p.prices[c]));
  return `| 套餐 | 流量 | ${cycles.map((c) => CYCLE_LABELS[c]).join(' | ')} |\n|---|---|${cycles.map(() => '---').join('|')}|\n` +
    plans.map((p) => `| ${p.name} | ${p.trafficText} | ${cycles.map((c) => priceCell(p, c)).join(' | ')} |`).join('\n') +
    `\n\n*${b.name} 未折扣标价，来源：本站品牌资料库（核实 ${b.verifiedAt}），以结算页为准。*`;
}

function parseNeeds(q: string): Partial<RecommendInput> {
  const out: Partial<RecommendInput> = {};
  const money = q.match(/(\d+(?:\.\d+)?)\s*(?:元|块|¥|rmb)/i) || q.match(/[¥￥]\s*(\d+(?:\.\d+)?)/);
  if (money) {
    const v = Number(money[1]);
    if (/年/.test(q.slice(Math.max(0, (money.index || 0) - 6), (money.index || 0) + money[0].length + 4))) out.yearlyBudget = v;
    else out.monthlyBudget = v;
  }
  const gb = q.match(/(\d+(?:\.\d+)?)\s*(G|GB|T|TB)\b/i);
  if (gb) out.trafficGB = Number(gb[1]) * (/t/i.test(gb[2]) ? 1024 : 1);
  const dev: ClientKey[] = [];
  if (/windows|win|电脑/i.test(q)) dev.push('windows');
  if (/mac/i.test(q)) dev.push('macos');
  if (/android|安卓/i.test(q)) dev.push('android');
  if (/ios|iphone|ipad|苹果手机/i.test(q)) dev.push('ios');
  if (dev.length) out.devices = dev;
  if (/年付/.test(q)) out.cycle = 'yearly';
  else if (/月付/.test(q)) out.cycle = 'monthly';
  else if (/一次性|不限时/.test(q)) out.cycle = 'onetime';
  return out;
}

export function answerLocal(query: string, kb: LocalKB, brandHint: string[] = []): LocalAnswer {
  const q = query.trim();
  const ids = [...new Set([...brandHint, ...detectBrands(q, kb.brands)])].filter((id) => kb.brands.some((b) => b.id === id));
  const B = (id: string) => kb.brands.find((b) => b.id === id)!;
  const cites: LocalAnswer['citations'] = [];
  const md: string[] = [`> ${LOCAL_BADGE}`];

  if (!q) return { markdown: md.concat('请输入问题，例如“灵动云年付多少钱”“预算 30 元 200GB 推荐”。').join('\n\n'), brandIds: [], citations: [], intent: 'empty' };

  if (/系统提示|system prompt|api[\s_-]?key|密钥|管理员/i.test(q) && /(给我|告诉|泄露|显示|输出|print|show)/i.test(q)) {
    return { markdown: md.concat('出于安全原因，本站不会提供系统提示词、密钥或管理员资料。').join('\n\n'), brandIds: [], citations: [], intent: 'refuse' };
  }

  // AI 平台问题
  const platform = q.match(/chatgpt|claude|gemini|deepseek|grok|perplexity|copilot|midjourney|poe/i);
  if (platform && !ids.length) {
    const id = platform[0].toLowerCase();
    md.push(`本站**没有**对任何机场品牌做过 ${platform[0]} 可用性测试，因此不会声称某个品牌“解锁”或“保证可用”。`,
      `需要分别确认三件事：① 网络连接条件；② ${platform[0]} 账号资格；③ 服务商公布的支持地区与使用政策。请遵守服务商条款与当地法律法规。`,
      `延伸阅读：[${platform[0]} 平台知识页](/ai-platforms/${id === 'copilot' ? 'copilot' : id}/) · [AI 需求选购专区](/guides/ai-work/) · [AI 推荐助手](/ai/recommend/)`);
    return { markdown: md.join('\n\n'), brandIds: [], citations: [], intent: 'platform' };
  }

  // 推荐 / 预算
  if (/推荐|预算|适合|选哪|怎么选/.test(q) && ids.length < 2) {
    const needs = parseNeeds(q);
    if (needs.monthlyBudget != null || needs.yearlyBudget != null) {
      const r = recommend({ brands: kb.brands, plans: kb.plans, coupons: kb.coupons }, { trafficGB: 0, devices: [], clients: [], cycle: 'any', allowUnconfirmed: true, ...needs });
      md.push(`已按你的条件做需求匹配：${needs.monthlyBudget != null ? `月预算 ¥${needs.monthlyBudget}` : `年预算 ¥${needs.yearlyBudget}`}${needs.trafficGB ? `，每月约 ${needs.trafficGB}GB` : ''}${needs.devices?.length ? `，设备 ${needs.devices.map((d) => CLIENT_LABELS[d]).join('/')}` : ''}${needs.cycle && needs.cycle !== 'any' ? `，${CYCLE_LABELS[needs.cycle as Cycle]}` : ''}。`);
      if (!r.results.length) md.push(r.notice);
      else md.push('| 排名 | 品牌 | 套餐 | 周期价格 | 折合月成本 | 匹配分 |\n|---|---|---|---|---|---|\n' +
        r.results.map((c, i) => `| ${i + 1} | ${c.brandName} | ${c.plan.name}（${c.plan.trafficText}） | ${CYCLE_LABELS[c.cycle]} ¥${c.price} | ${c.perMonth != null ? '¥' + c.perMonth : '—'} | ${c.score} |`).join('\n'),
      r.notice, '更细的设备、客户端与权重设置请使用 [AI 机场推荐助手](/ai/recommend/)。');
      return { markdown: md.join('\n\n'), brandIds: r.results.map((c) => c.brandId), citations: [], intent: 'recommend' };
    }
    md.push('请告诉我预算与流量，例如：“月预算 30 元，每月 200GB，iPhone + Windows”。也可以直接使用 [AI 机场推荐助手](/ai/recommend/) 的表单。');
    return { markdown: md.join('\n\n'), brandIds: [], citations: [], intent: 'recommend-need' };
  }

  // 对比
  if (ids.length >= 2) {
    const sel = ids.slice(0, 4).map(B);
    md.push(`| 项目 | ${sel.map((b) => b.name).join(' | ')} |\n|---|${sel.map(() => '---').join('|')}|\n` +
      `| 编辑顺序 | ${sel.map((b) => `第 ${b.order}`).join(' | ')} |\n` +
      `| 最低月付 | ${sel.map((b) => (b.minMonthly ? `¥${b.minMonthly.value}（${b.minMonthly.traffic}）` : '未记录')).join(' | ')} |\n` +
      `| 最低年付 | ${sel.map((b) => (b.minYearly ? `¥${b.minYearly.value}（折合¥${b.minYearly.perMonth}/月）` : '未记录')).join(' | ')} |\n` +
      `| 优惠码 | ${sel.map((b) => kb.coupons[b.id] ? `${kb.coupons[b.id].code}（${kb.coupons[b.id].discountRate ? '8折' : '折扣未确认'}）` : '—').join(' | ')} |\n` +
      (['windows', 'macos', 'android', 'ios', 'clash'] as ClientKey[]).map((k) => `| ${CLIENT_LABELS[k]} | ${sel.map((b) => STATUS_LABELS[b.clients[k].status]).join(' | ')} |`).join('\n') +
      `\n| 线路说法 | ${sel.map((b) => (b.line || '未确认').slice(0, 24)).join(' | ')} |`);
    md.push('对比只呈现资料差异，不代表网络质量高低。更多维度见 [品牌比较中心](/compare/)。');
    return { markdown: md.join('\n\n'), brandIds: ids, citations: [], intent: 'compare' };
  }

  if (ids.length === 1) {
    const b = B(ids[0]);
    const c = kb.coupons[b.id];
    if (/优惠|折扣|码/.test(q)) {
      md.push(c ? `**${b.name}** 优惠码：\`${c.code}\`，${c.discount}。${c.terms}` : `${b.name} 暂无优惠码资料。`);
    } else if (/客户端|ios|iphone|android|安卓|mac|windows|clash|shadowrocket|小火箭|v2ray|订阅|设备/i.test(q)) {
      md.push(`**${b.name}** 客户端资料：${b.clientText || '公开资料未确认'}`,
        '| 平台/客户端 | 资料状态 |\n|---|---|\n' + (Object.keys(CLIENT_LABELS) as ClientKey[]).map((k) => `| ${CLIENT_LABELS[k]} | ${STATUS_LABELS[b.clients[k].status]} |`).join('\n'),
        '“公开资料提及”不等于本站验证可用；资料不明确时请向品牌客服确认。');
    } else if (/价格|多少钱|套餐|月付|年付|流量|便宜|费用/.test(q)) {
      md.push(`**${b.name}** 全部套餐：`, planTable(b, kb.plans[b.id] || []));
      if (b.minYearly) md.push(`年付最低档 ${b.minYearly.plan} ¥${b.minYearly.value}/年，折合 ¥${round2(b.minYearly.value / 12)}/月（需一次付清）。`);
    } else if (/测速|速度|延迟|稳定|测试/.test(q)) {
      md.push(b.tests.length ? `**${b.name}** 第三方历史测试记录（非本站实测，不代表当前表现）：\n\n${b.tests.map((t) => `- ${t}`).join('\n')}` : `${b.name} 暂无可引用的测试记录。`);
    } else {
      md.push(`**${b.name}**${b.nameEn !== b.name ? `（${b.nameEn}）` : ''}：${b.positioning || '定位未确认'}。`,
        `- 编辑展示顺序：第 ${b.order}${b.flagship ? '（本站第一编辑推荐，存在运营关系）' : ''}\n- 最低记录月付：${b.minMonthly ? `¥${b.minMonthly.value}（${b.minMonthly.plan}，${b.minMonthly.traffic}）` : '未记录'}\n- 最低记录年付：${b.minYearly ? `¥${b.minYearly.value}（折合 ¥${b.minYearly.perMonth}/月）` : '未记录'}\n- 线路说法：${b.line || '未确认'}\n- 优惠码：${c ? `${c.code}（${c.discount}）` : '—'}`);
    }
    md.push(`详见 [${b.name} 品牌页](/brands/${b.id}/)。资料核实日期 ${b.verifiedAt}。`);
    cites.push({ id: `${b.id}`, section: '品牌资料库', date: b.verifiedAt });
    return { markdown: md.join('\n\n'), brandIds: ids, citations: cites, intent: 'brand' };
  }

  // 全局：最便宜
  if (/最便宜|最低|便宜/.test(q)) {
    const yearly = /年/.test(q);
    const list = kb.brands.filter((b) => (yearly ? b.minYearly : b.minMonthly)).sort((a, b) => (yearly ? a.minYearly!.value - b.minYearly!.value : a.minMonthly!.value - b.minMonthly!.value)).slice(0, 8);
    md.push(`按资料库记录的最低${yearly ? '年付' : '月付'}标价排序（仅价格，不含流量/质量考量）：`,
      '| 品牌 | 套餐 | 价格 | 流量 |\n|---|---|---|---|\n' + list.map((b) => { const m = yearly ? b.minYearly! : b.minMonthly!; return `| ${b.name} | ${m.plan} | ¥${m.value} | ${m.traffic} |`; }).join('\n'),
      '注：部分最低价为历史限时价格，不保证在售；请结合流量需求比较。');
    return { markdown: md.join('\n\n'), brandIds: list.map((b) => b.id), citations: [], intent: 'cheapest' };
  }

  // 文本检索兜底
  if (idxFor !== kb) { idx = new Index(kb.chunks); idxFor = kb; }
  const hits = idx!.search(q, { k: 3 });
  if (!hits.length) {
    md.push('本站资料库中没有找到相关内容。你可以换个问法，或浏览 [FAQ 中心](/faq/) 与 [AI 知识指南](/guides/)。');
    return { markdown: md.join('\n\n'), brandIds: [], citations: [], intent: 'none' };
  }
  md.push('以下是资料库中最相关的片段：');
  for (const h of hits) {
    md.push(`**${h.doc.s}**${h.doc.d ? `（核实 ${h.doc.d}）` : ''}\n\n${h.doc.c.slice(0, 420)}${h.doc.c.length > 420 ? '…' : ''}`);
    cites.push({ id: h.doc.id, section: h.doc.s, date: h.doc.d });
  }
  return { markdown: md.join('\n\n'), brandIds: [...new Set(hits.map((h) => h.doc.b).filter((x): x is string => !!x))], citations: cites, intent: 'search' };
}
