/**
 * Airport GPT Intelligent Recommendation Engine
 * 阶段一：收集需求（RecommendInput）
 * 阶段二：硬性条件过滤（预算 / 流量 / 设备 / 计费周期 / 客户端）——证据不足不视为满足
 * 阶段三：需求匹配排序（默认权重 25/25/20/15/10/5，可调整；不代表网络质量实测）
 * 阶段四：输出可解释结果（匹配理由、不满足条件、限制、来源），供 AI 或本地模板生成解释
 * 编辑推荐顺序不参与打分，灵动云不会被强制置顶。
 */
import type { Brand, Plan, Cycle, ClientKey, Coupon } from '../types';
import { CYCLE_MONTHS, CYCLE_LABELS, CLIENT_LABELS } from '../types';
import { round2 } from '../calculators';

export interface Weights { budget: number; traffic: number; device: number; client: number; cycle: number; completeness: number }
export const DEFAULT_WEIGHTS: Weights = { budget: 25, traffic: 25, device: 20, client: 15, cycle: 10, completeness: 5 };

export type CyclePref = 'monthly' | 'yearly' | 'onetime' | 'any';
export const OS_KEYS: ClientKey[] = ['windows', 'macos', 'android', 'ios'];
export const APP_KEYS: ClientKey[] = ['clash', 'shadowrocket', 'v2ray'];

export interface RecommendInput {
  monthlyBudget?: number | null;
  yearlyBudget?: number | null;
  trafficGB: number;
  devices: ClientKey[];
  clients: ClientKey[];
  cycle: CyclePref;
  allowUnconfirmed?: boolean;
  uses?: string[];
  weights?: Partial<Weights>;
  limit?: number;
}

export interface Dataset {
  brands: Brand[];
  plans: Record<string, Plan[]>;
  coupons: Record<string, Coupon>;
}

export interface Candidate {
  brandId: string;
  brandName: string;
  editorialOrder: number;
  plan: Plan;
  cycle: Cycle;
  price: number;
  perMonth: number | null;
  score: number;
  breakdown: Record<keyof Weights, number>;
  reasons: string[];
  unmet: string[];
  limits: string[];
  source: { file: string; verifiedAt: string | null };
  coupon: { code: string; discount: string } | null;
}

export interface RecommendResult {
  input: Required<Pick<RecommendInput, 'trafficGB' | 'cycle'>> & RecommendInput;
  weights: Weights;
  results: Candidate[];
  alternatives: Candidate[];
  rejected: { brandId: string; brandName: string; reasons: string[] }[];
  totalCandidates: number;
  notice: string;
}

const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));

export function validateInput(raw: unknown): { ok: true; value: RecommendInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: '请求格式错误' };
  const r = raw as Record<string, unknown>;
  const num = (v: unknown, max: number) => (v == null || v === '' ? null : Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= max ? Number(v) : NaN);
  const mb = num(r.monthlyBudget, 100000);
  const yb = num(r.yearlyBudget, 1000000);
  const tg = num(r.trafficGB, 100000);
  if (Number.isNaN(mb) || Number.isNaN(yb) || Number.isNaN(tg)) return { ok: false, error: '预算或流量数值无效' };
  if (mb == null && yb == null) return { ok: false, error: '请至少填写月预算或年预算' };
  const keys = (v: unknown, allowed: ClientKey[]) => (Array.isArray(v) ? v.filter((x): x is ClientKey => allowed.includes(x as ClientKey)) : []);
  const cycle = (['monthly', 'yearly', 'onetime', 'any'] as const).includes(r.cycle as CyclePref) ? (r.cycle as CyclePref) : 'any';
  const w = (r.weights && typeof r.weights === 'object' ? r.weights : {}) as Record<string, unknown>;
  const weights: Partial<Weights> = {};
  for (const k of Object.keys(DEFAULT_WEIGHTS) as (keyof Weights)[]) {
    const v = Number(w[k]);
    if (Number.isFinite(v) && v >= 0 && v <= 100) weights[k] = v;
  }
  return {
    ok: true,
    value: {
      monthlyBudget: mb,
      yearlyBudget: yb,
      trafficGB: tg ?? 0,
      devices: keys(r.devices, OS_KEYS),
      clients: keys(r.clients, APP_KEYS),
      cycle,
      allowUnconfirmed: r.allowUnconfirmed === true,
      uses: Array.isArray(r.uses) ? r.uses.filter((x) => typeof x === 'string').slice(0, 8) as string[] : [],
      weights,
      limit: Math.min(10, Math.max(1, Number(r.limit) || 5)),
    },
  };
}

function normalizeWeights(w?: Partial<Weights>): Weights {
  const merged = { ...DEFAULT_WEIGHTS, ...(w || {}) };
  const sum = Object.values(merged).reduce((s, n) => s + n, 0) || 1;
  return Object.fromEntries(Object.entries(merged).map(([k, v]) => [k, (v / sum) * 100])) as unknown as Weights;
}

function completeness(b: Brand): number {
  if (!b.fields) return 0.5;
  const vals = Object.values(b.fields);
  return vals.filter((f) => f.status !== 'unknown').length / vals.length;
}

function cyclesFor(pref: CyclePref): Cycle[] {
  if (pref === 'monthly') return ['monthly'];
  if (pref === 'yearly') return ['yearly'];
  if (pref === 'onetime') return ['onetime'];
  return ['monthly', 'quarterly', 'semiannual', 'yearly', 'biennial', 'triennial'];
}

export function recommend(ds: Dataset, input: RecommendInput): RecommendResult {
  const weights = normalizeWeights(input.weights);
  const need = Math.max(0, input.trafficGB || 0);
  const monthlyBudget = input.monthlyBudget ?? (input.yearlyBudget != null ? input.yearlyBudget / 12 : null);
  const all: Candidate[] = [];
  const rejected: RecommendResult['rejected'] = [];
  let total = 0;

  for (const b of ds.brands) {
    const brandReasons = new Set<string>();
    const plans = ds.plans[b.id] || [];
    // 设备与客户端（品牌级）
    const reqDevices = input.devices || [];
    const reqClients = input.clients || [];
    const devOk = reqDevices.filter((d) => b.clients[d]?.status === 'mentioned');
    const cliOk = reqClients.filter((c) => b.clients[c]?.status === 'mentioned');
    const devMissing = reqDevices.filter((d) => !devOk.includes(d));
    const cliMissing = reqClients.filter((c) => !cliOk.includes(c));
    if (!input.allowUnconfirmed && (devMissing.length || cliMissing.length)) {
      if (devMissing.length) brandReasons.add(`公开资料未确认支持：${devMissing.map((d) => CLIENT_LABELS[d]).join('、')}`);
      if (cliMissing.length) brandReasons.add(`公开资料未确认兼容：${cliMissing.map((d) => CLIENT_LABELS[d]).join('、')}`);
      rejected.push({ brandId: b.id, brandName: b.name, reasons: [...brandReasons] });
      continue;
    }

    let brandHasCandidate = false;
    for (const plan of plans) {
      for (const cycle of cyclesFor(input.cycle)) {
        const p = plan.prices[cycle];
        if (!p) continue;
        total++;
        if (p.from) { brandReasons.add('部分档位为“起价/客服约定”，无法确认价格'); continue; }
        if (plan.trafficGB == null) { brandReasons.add('部分档位流量为客服约定，资料不足'); continue; }
        if (cycle !== 'onetime' && plan.trafficType !== 'monthly') continue;
        if (cycle === 'onetime' && plan.trafficType !== 'total') continue;
        const pm = cycle === 'onetime' ? null : round2(p.value / CYCLE_MONTHS[cycle as Exclude<Cycle, 'onetime'>]);
        // 预算过滤
        let budgetRatio: number;
        if (cycle === 'onetime') {
          const cap = input.yearlyBudget ?? (monthlyBudget != null ? monthlyBudget * 12 : null);
          if (cap == null || p.value > cap) { brandReasons.add('一次性包总价超出预算'); continue; }
          budgetRatio = p.value / cap;
        } else if (cycle === 'yearly' && input.yearlyBudget != null) {
          if (p.value > input.yearlyBudget) { brandReasons.add('年付总价超出年度预算'); continue; }
          budgetRatio = p.value / input.yearlyBudget;
        } else {
          if (monthlyBudget == null || pm! > monthlyBudget) { brandReasons.add(`${CYCLE_LABELS[cycle]}折合月成本超出预算`); continue; }
          // 长周期需一次付清：单次付款上限 = 年度预算（未填时按月预算×12）
          const upfrontCap = input.yearlyBudget ?? monthlyBudget * 12;
          if (cycle !== 'monthly' && p.value > upfrontCap) { brandReasons.add(`${CYCLE_LABELS[cycle]}一次付清金额超出年度预算`); continue; }
          budgetRatio = pm! / monthlyBudget;
        }
        // 流量过滤
        if (plan.trafficGB < need) { brandReasons.add(`流量不足（需要约 ${need}GB${cycle === 'onetime' ? '' : '/月'}）`); continue; }

        const over = need > 0 ? plan.trafficGB / need : 1;
        const breakdown = {
          budget: clamp(1 - budgetRatio * 0.6 + 0.1),
          traffic: need === 0 ? 0.8 : over <= 2 ? 1 : clamp(2 / over, 0.35, 1),
          device: reqDevices.length ? devOk.length / reqDevices.length : 1,
          client: reqClients.length ? cliOk.length / reqClients.length : 1,
          cycle: input.cycle === 'any' ? (cycle === 'monthly' ? 1 : cycle === 'yearly' ? 0.95 : 0.85) : 1,
          completeness: completeness(b),
        };
        const score = round2(
          (Object.keys(weights) as (keyof Weights)[]).reduce((s, k) => s + breakdown[k] * weights[k], 0),
        );
        const reasons: string[] = [];
        const unmet: string[] = [];
        const limits: string[] = [];
        reasons.push(cycle === 'onetime' ? `一次性 ¥${p.value}，${plan.trafficText}，在预算内` : `${CYCLE_LABELS[cycle]} ¥${p.value}（折合约 ¥${pm}/月），在预算内`);
        reasons.push(need > 0 ? `${plan.trafficText} 覆盖约 ${need}GB 需求（${over >= 1 ? '约 ' + round2(over) + ' 倍' : ''}）` : `${plan.trafficText}`);
        if (devOk.length) reasons.push(`公开资料提及 ${devOk.map((d) => CLIENT_LABELS[d]).join('、')}`);
        if (cliOk.length) reasons.push(`公开资料提及 ${cliOk.map((d) => CLIENT_LABELS[d]).join('、')}`);
        if (devMissing.length) unmet.push(`未确认支持：${devMissing.map((d) => CLIENT_LABELS[d]).join('、')}`);
        if (cliMissing.length) unmet.push(`未确认兼容：${cliMissing.map((d) => CLIENT_LABELS[d]).join('、')}`);
        if (cycle === 'onetime') limits.push('一次性包为总量，不可视为每月流量');
        if (cycle !== 'monthly' && cycle !== 'onetime') limits.push(`${CYCLE_LABELS[cycle]}需一次付清 ¥${p.value}`);
        if (over > 4) limits.push('流量远超需求，可考虑更小档位');
        limits.push(...b.notes.slice(0, 1).map((n) => n.replace(/^注意：/, '').replace(/[。；;]+$/, '')));
        limits.push('价格为历史公开档案标价，以结算页为准；未经本站实测');
        const c = ds.coupons[b.id];
        all.push({
          brandId: b.id, brandName: b.name, editorialOrder: b.order, plan, cycle, price: p.value, perMonth: pm, score, breakdown, reasons, unmet, limits,
          source: { file: b.sourceFile, verifiedAt: b.verifiedAt },
          coupon: c ? { code: c.code, discount: c.discount } : null,
        });
        brandHasCandidate = true;
      }
    }
    if (!brandHasCandidate) rejected.push({ brandId: b.id, brandName: b.name, reasons: [...brandReasons].slice(0, 3) });
  }

  all.sort((a, b) => b.score - a.score || a.price - b.price);
  const limit = input.limit ?? 5;
  const seen = new Set<string>();
  const results: Candidate[] = [];
  const alternatives: Candidate[] = [];
  for (const c of all) {
    if (!seen.has(c.brandId) && results.length < limit) { results.push(c); seen.add(c.brandId); }
    else if (alternatives.length < 6 && !results.includes(c)) alternatives.push(c);
  }
  return {
    input: { ...input, trafficGB: need, cycle: input.cycle },
    weights,
    results,
    alternatives,
    rejected,
    totalCandidates: total,
    notice: results.length
      ? '结果依据本站需求匹配规则与公开资料计算，不代表网络质量实测，也与编辑推荐顺序相互独立。'
      : '没有同时满足全部硬性条件的套餐。本站不会强行推荐，可尝试提高预算、降低流量需求或允许“资料未确认”的设备。',
  };
}
