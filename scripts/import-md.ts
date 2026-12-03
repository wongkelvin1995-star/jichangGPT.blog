/**
 * 读取 source-md/ 下的机场品牌资料库（2026-12-03 起为“推荐机场资料库（20 家）”格式），
 * 按 brand-order.json 的中文名 / 别名映射，生成统一数据源：
 *   brands.json / pricing.json / coupons.json / brand-links.json / sources.json / node-tests.json
 *
 * MD 格式：每家品牌以「<名称> 品牌资料」+「=====」开头，下分「一、基本信息」…「十、节点测速与实测」十个章节，
 * 章节内为「键：值」行；套餐、地区等子项以两个空格缩进。
 *
 * 数据优先级：站长确认资料（brand-order.json）＞ 最新品牌 MD ＞ 历史资料。
 * 缺少依据的字段保留 null + status:"unknown"，绝不虚构。
 * 运行：node scripts/import-md.ts   （Node ≥ 23.6 原生剥离 TS 类型）
 */
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, mkdirSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.cwd();
const MD_DIR = join(ROOT, 'source-md');
const OUT = join(ROOT, 'src', 'data');
const order = JSON.parse(readFileSync(join(OUT, 'brand-order.json'), 'utf8'));
export const BRAND_COUNT = 20;

type Price = { value: number; from: boolean } | null;
type PlanKind = 'cycle' | 'annual-mini' | 'onetime' | 'dedicated';
type Plan = {
  name: string;
  kind: PlanKind;
  trafficText: string;
  trafficGB: number | null;
  trafficType: 'monthly' | 'total' | 'custom';
  prices: Record<string, Price>;
  note: string | null;
};

export const CYCLE_MONTHS: Record<string, number> = { monthly: 1, quarterly: 3, semiannual: 6, yearly: 12, biennial: 24, triennial: 36 };
const CYCLE_WORDS: [RegExp, string][] = [
  [/^月付/, 'monthly'], [/^季付/, 'quarterly'], [/^半年付/, 'semiannual'], [/^年付/, 'yearly'], [/^(两|二)年付/, 'biennial'], [/^三年付/, 'triennial'],
];

function listMd(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) out.push(...listMd(p));
    else if (f.endsWith('.md')) out.push(p);
  }
  return out.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
}

const num = (s: string) => Number(s.replace(/,/g, ''));

function parseTraffic(t: string): { gb: number | null; type: Plan['trafficType'] } {
  const m = t.match(/(\d+(?:\.\d+)?)\s*(TB|GB|G)\b/i);
  if (!m) return { gb: null, type: 'custom' };
  let gb = Number(m[1]);
  if (/TB/i.test(m[2])) gb = Math.round(gb * 1024);
  return { gb, type: /\/月|每月/.test(t) ? 'monthly' : 'total' };
}

/** 解析套餐行：「名称：150 GB/月，月付 ¥25｜季付 ¥67…」「名称：150 GB，¥199」「名称：¥999/月，细节…」 */
function parsePlanLine(raw: string, kind: PlanKind): Plan | null {
  const m = raw.trim().match(/^(.+?)[：:]\s*(.+)$/);
  if (!m) return null;
  const name = m[1].trim();
  let body = m[2].trim();
  let note: string | null = null;
  const paren = body.match(/（([^（）]+)）\s*$/);
  if (paren) { note = paren[1]; body = body.slice(0, paren.index).trim(); }
  const parts = body.split(/[，,]/).map((s) => s.trim());
  const trafficPart = parts.find((p) => /\d\s*(GB|TB|G)\b/i.test(p)) || (parts[0].includes('¥') ? '' : parts[0]);
  const priceText = parts.filter((p) => p.includes('¥')).join('｜');
  const extra = parts.filter((p) => p !== trafficPart && !p.includes('¥')).join('，');
  if (extra) note = [extra, note].filter(Boolean).join('；');
  const tr = parseTraffic(trafficPart || '');
  const prices: Record<string, Price> = {};
  for (const seg of priceText.split('｜').map((s) => s.trim()).filter(Boolean)) {
    const v = seg.match(/¥\s*(\d+(?:,\d{3})*(?:\.\d+)?)/);
    if (!v) continue;
    const value = num(v[1]);
    const cyc = CYCLE_WORDS.find(([re]) => re.test(seg));
    if (cyc) prices[cyc[1]] = { value, from: /起/.test(seg) };
    else if (/\/月/.test(seg)) prices.monthly = { value, from: /起/.test(seg) };
    else if (/\/年/.test(seg)) prices.yearly = { value, from: /起/.test(seg) };
    else prices.onetime = { value, from: /起/.test(seg) };
  }
  if (!Object.keys(prices).length) return null;
  return {
    name,
    kind,
    trafficText: trafficPart ? trafficPart.replace(/\s+/g, ' ') : '流量按需定制',
    trafficGB: tr.gb,
    trafficType: kind === 'onetime' ? 'total' : tr.gb == null ? 'custom' : tr.type,
    prices,
    note,
  };
}

type KV = { key: string; value: string; children: string[] };
type Section = { title: string; lines: string[]; kv: KV[] };

/** 把章节行解析为「键：值」列表；以「：」结尾的键收集后续两空格缩进子行 */
function parseKV(lines: string[]): KV[] {
  const out: KV[] = [];
  for (const l of lines) {
    if (!l.trim()) continue;
    if (/^\s{2,}/.test(l) && out.length) { out[out.length - 1].children.push(l.trim()); continue; }
    const m = l.trim().match(/^([^：:]{1,24}?)[：:]\s*(.*)$/);
    if (m && !/^https?$/i.test(m[1])) out.push({ key: m[1].trim(), value: m[2].trim(), children: [] });
    else out.push({ key: '', value: l.trim(), children: [] });
  }
  return out;
}

function parseBrandBlock(block: string) {
  const lines = block.split(/\r?\n/);
  const heading = lines[0].replace(/品牌资料\s*$/, '').trim();
  const sections: Record<string, Section> = {};
  const intro: string[] = [];
  let cur: Section | null = null;
  for (let i = 2; i < lines.length; i++) {
    const l = lines[i];
    const h = l.match(/^([一二三四五六七八九十])、\s*(.+)$/);
    if (h && /^-{6,}/.test(lines[i + 1] || '')) {
      cur = { title: h[2].trim(), lines: [], kv: [] };
      sections[h[1]] = cur;
      i++;
      continue;
    }
    if (cur) cur.lines.push(l);
    else if (l.trim()) intro.push(l.trim());
  }
  for (const s of Object.values(sections)) s.kv = parseKV(s.lines);
  const get = (sec: string, ...keys: string[]): string | null => {
    for (const k of keys) {
      const hit = sections[sec]?.kv.find((x) => x.key === k);
      if (hit) {
        const v = [hit.value, ...hit.children].filter(Boolean).join('；');
        return v || null;
      }
    }
    return null;
  };
  return { heading, intro, sections, get, block };
}

/** 三、套餐与价格：按小标题分组 */
function parsePlans(sec: Section | undefined) {
  const plans: Plan[] = [];
  const longCycle: string[] = [];
  if (!sec) return { plans, longCycle };
  let group: PlanKind | 'long' | null = null;
  for (const l of sec.lines) {
    if (!l.trim()) continue;
    if (!/^\s/.test(l)) {
      const t = l.trim();
      group = /周期套餐/.test(t) ? 'cycle' : /长周期/.test(t) ? 'long' : /年付/.test(t) ? 'annual-mini' : /不限时|流量包/.test(t) ? 'onetime' : /独享|定制|专线/.test(t) ? 'dedicated' : null;
      continue;
    }
    if (!group) continue;
    if (group === 'long') { longCycle.push(l.trim()); continue; }
    const p = parsePlanLine(l, group);
    if (p) plans.push(p);
  }
  return { plans, longCycle };
}

type RegionStat = { region: string; nodes: number | null; responded: number | null; avg: number | null; min: number | null; max: number | null; timeout: boolean; text: string };
type SpeedRegion = { region: string; nodes: number | null; medianMBs: number | null; mbps: number | null; tlsMs: number | null; text: string };
type TestRecord = {
  kind: string;
  header: string;
  date: string | null;
  lines: { key: string; value: string }[];
  latencyRegions: RegionStat[];
  speedRegions: SpeedRegion[];
};

function parseTests(sec: Section | undefined): { records: TestRecord[]; pendingNote: string | null } {
  if (!sec) return { records: [], pendingNote: null };
  const records: TestRecord[] = [];
  let cur: TestRecord | null = null;
  let pendingNote: string | null = null;
  for (const l of sec.lines) {
    if (!l.trim()) continue;
    const h = l.trim().match(/^【(.+?)】\s*(.*)$/);
    if (h) {
      const date = (h[2].match(/\d{4}-\d{2}-\d{2}/) || [])[0] || null;
      cur = { kind: h[1], header: h[2], date, lines: [], latencyRegions: [], speedRegions: [] };
      records.push(cur);
      continue;
    }
    if (!cur) { pendingNote = [pendingNote, l.trim()].filter(Boolean).join(' '); continue; }
    const t = l.trim();
    if (/^\s{2,}/.test(l)) {
      const lat = t.match(/^(.+?)（(\d+)\s*个(?:，(\d+)\s*个响应)?）[：:]\s*(.+)$/);
      const spd = t.match(/^(.+?)（(\d+)\s*个节点）[：:]\s*平均速度中位数\s*([\d.,]+)\s*MB\/s（约\s*([\d,]+)\s*Mbps）[，,]\s*TLS 延迟中位数\s*(\d+)\s*ms/);
      if (spd) {
        cur.speedRegions.push({ region: spd[1], nodes: num(spd[2]), medianMBs: num(spd[3]), mbps: num(spd[4]), tlsMs: num(spd[5]), text: t });
      } else if (lat) {
        const body = lat[4];
        const avg = body.match(/([\d.]+)\s*ms/);
        const range = body.match(/（(\d+)[–-](\d+)\s*ms）/);
        const nodes = num(lat[2]);
        const responded = lat[3] != null ? num(lat[3]) : /超时/.test(body) ? 0 : nodes;
        cur.latencyRegions.push({
          region: lat[1], nodes, responded,
          avg: avg && !/超时/.test(body) ? Number(avg[1]) : null,
          min: range ? Number(range[1]) : avg && !/超时/.test(body) ? Number(avg[1]) : null,
          max: range ? Number(range[2]) : avg && !/超时/.test(body) ? Number(avg[1]) : null,
          timeout: /超时/.test(body), text: t,
        });
      } else if (cur.lines.length) {
        cur.lines[cur.lines.length - 1].value += `；${t}`;
      }
      continue;
    }
    const m = t.match(/^([^：:]{1,20}?)[：:]\s*(.+)$/);
    cur.lines.push(m ? { key: m[1].trim(), value: m[2].trim() } : { key: '', value: t });
  }
  return { records, pendingNote };
}

/** 把「宽带节点实测图」整理为结构化时段记录 */
function toNodeTest(brandId: string, r: TestRecord) {
  const val = (k: string) => r.lines.find((x) => x.key === k)?.value ?? null;
  const slot = r.header.match(/(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})/);
  const summary = val('节点');
  const pick = (re: RegExp) => { const m = summary?.match(re); return m ? Number(m[1]) : null; };
  const rate = summary ? (summary.match(/响应率\s*([\d.]+)%/) || summary.match(/（(100)%）/)) : null;
  const pending = /待补充/.test(val('实测数据') || '');
  return {
    brandId,
    date: r.date,
    dateText: (r.header.match(/^(.*?)[，,]\s*北京时间/) || [])[1]?.trim() || null,
    slotStart: slot ? slot[1] : null,
    slotEnd: slot ? slot[2] : null,
    location: (r.header.match(/（(.+?)）\s*$/) || [])[1] || '中国测试',
    period: val('网络时段'),
    source: val('数据来源'),
    protocol: val('协议'),
    summary,
    totalNodes: pick(/(?:可识别|共|^)\s*(\d+)\s*个/),
    responded: pick(/响应\s*(\d+)\s*个/) ?? (summary && /全部/.test(summary) ? pick(/(\d+)\s*个/) : null),
    responseRate: rate ? Number(rate[1]) : null,
    avgMs: pick(/平均延迟\s*([\d.]+)\s*ms/),
    minMs: pick(/最低\s*(\d+)\s*ms/),
    maxMs: pick(/最高\s*(\d+)\s*ms/),
    helpers: val('辅助策略（不计入统计）'),
    regions: r.latencyRegions,
    lowNodes: val('低延迟节点'),
    highNodes: val('高延迟节点'),
    abnormal: val('异常节点'),
    nodeNote: val('节点说明'),
    method: val('统计口径'),
    hours: val('推荐主力时段'),
    audience: val('适合人群'),
    advice: val('使用建议'),
    disclaimer: val('说明'),
    pending,
    image: existsSync(join(ROOT, 'src', 'assets', 'node-tests', `${brandId}.png`)) ? `${brandId}.png` : null,
  };
}

type Status = 'mentioned' | 'unclear' | 'unsupported' | 'unknown';
/** 兼容性：资料“明确提及”才标 mentioned；否定词 → unsupported；含未确认/以客服/不推荐等 → unclear */
function compat(text: string, re: RegExp): { status: Status; note: string | null } {
  if (!text) return { status: 'unknown', note: null };
  const clauses = text.split(/[；;。\n]/);
  const hit = clauses.find((c) => re.test(c));
  if (!hit) return { status: 'unknown', note: null };
  if (/不支持|不提供|不对外发放|不再提供|只能使用官方客户端|只能使用自研/.test(hit)) return { status: 'unsupported', note: hit.trim() };
  const unclear = /未确认|未核实|冲突|需确认|需.*核实|暂停|未开放|须确认|以客服|通过客服|以账户为准|需向|不推荐|请先咨询/.test(hit);
  return { status: unclear ? 'unclear' : 'mentioned', note: hit.trim() };
}

function main() {
  const files = listMd(MD_DIR);
  if (!files.length) throw new Error('source-md/ 中没有找到品牌 MD 资料');
  type Parsed = ReturnType<typeof parseBrandBlock> & { file: string; mtime: string; updated: string | null };
  const blocks: Parsed[] = [];
  const indexLinks: Record<string, string> = {};
  for (const file of files) {
    const text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    const mtime = statSync(file).mtime.toISOString().slice(0, 10);
    const updated = (text.match(/更新日期[：:]\s*(\d{4}-\d{2}-\d{2})/) || [])[1] || null;
    for (const r of text.split('\n').filter((l) => /^\|\s*\d{2}\s*\|/.test(l))) {
      const c = r.replace(/^\||\|$/g, '').split('|').map((s) => s.trim());
      const url = c.find((x) => /^https?:\/\//.test(x));
      if (url && !indexLinks[c[1]]) indexLinks[c[1]] = url;
    }
    const parts = text.split(/\n(?=[^\n]+品牌资料\n=+\n)/);
    for (const p of parts) {
      const t = p.trim();
      if (!/^[^\n]+品牌资料\n=+/.test(t)) continue;
      blocks.push({ ...parseBrandBlock(t), file: relative(ROOT, file).replace(/\\/g, '/'), mtime, updated });
    }
  }

  const brands: unknown[] = [];
  const pricing: unknown[] = [];
  const coupons: unknown[] = [];
  const links: unknown[] = [];
  const sources: unknown[] = [];
  const nodeTests: unknown[] = [];
  const problems: string[] = [];
  const warnings: string[] = [];

  if (order.brands.length !== BRAND_COUNT) throw new Error(`brand-order.json 必须正好 ${BRAND_COUNT} 家`);

  for (const cfg of order.brands) {
    const names = [cfg.name, ...cfg.aliases];
    const b = blocks.find((x) => {
      const cn = x.get('一', '中文名') || x.heading;
      return names.some((n: string) => cn === n || cn.startsWith(n + '（') || x.heading.startsWith(n));
    });
    if (!b) { problems.push(`缺少 MD：${cfg.name}`); continue; }
    const g = (sec: string, ...k: string[]) => b.get(sec, ...k);

    // 推广链接以 brand-order.json 为准，MD 不一致时报错
    const mdLink = g('一', '推广链接');
    if (mdLink && mdLink !== cfg.link) problems.push(`${cfg.name} 推广链接与 MD 不一致：${mdLink} ≠ ${cfg.link}`);
    const mdCoupon = g('七', '优惠码');
    if (mdCoupon && mdCoupon !== cfg.coupon) problems.push(`${cfg.name} 优惠码与 MD 不一致：${mdCoupon} ≠ ${cfg.coupon}`);
    const mdDiscount = g('七', '折扣');
    const mdRate = mdDiscount ? (mdDiscount.match(/(\d(?:\.\d)?)\s*折/) || [])[1] : null;
    if (mdRate && cfg.discountRate !== Number(mdRate) / 10) problems.push(`${cfg.name} 折扣与 MD 不一致：${mdDiscount} ≠ ${cfg.discountRate}`);
    if (!mdDiscount && cfg.discountSource === 'md') problems.push(`${cfg.name} MD 未写折扣，discountSource 不能为 md`);

    const { plans: rawPlans, longCycle } = parsePlans(b.sections['三']);
    const { records, pendingNote } = parseTests(b.sections['十']);
    const plans = rawPlans.map((p, i) => ({ id: `${cfg.id}-${i + 1}`, ...p }));

    const regionsText = [g('二', '节点地区'), g('二', '各地区节点数') && `各地区：${g('二', '各地区节点数')}`].filter(Boolean).join('；') || null;
    const lineText = g('二', '线路类型', '线路类型（按套餐档位）', '各地区线路类型');
    const systems = g('五', '支持系统') || (b.intro.join(' ').match(/支持\s*(Windows[^，。；]*)/) || [])[1] || null;
    const usage = g('五', '使用方式');
    const sub = g('五', '订阅链接');
    const third = g('五', '第三方客户端');
    const clientText = [systems && `支持系统：${systems}`, usage && `使用方式：${usage}`, sub && `订阅链接：${sub}`, third && `第三方客户端：${third}`].filter(Boolean).join('；');
    const thirdText = [third, sub].filter(Boolean).join('；');
    const clients = {
      windows: compat(systems || '', /Windows/),
      macos: compat(systems || '', /macOS/),
      android: compat(systems || '', /Android/),
      ios: compat(systems || '', /iOS/),
      clash: compat(thirdText, /Clash/),
      shadowrocket: compat(thirdText, /Shadowrocket|小火箭/),
      v2ray: compat(thirdText, /v2ray/i),
    };
    // 订阅/第三方整体被否定时，三个第三方客户端统一为不支持 / 不明确
    const thirdOverall = compat(third || '', /./);
    for (const k of ['clash', 'shadowrocket', 'v2ray'] as const) {
      if (clients[k].status === 'unknown' && thirdOverall.status !== 'unknown' && thirdOverall.status !== 'mentioned') clients[k] = thirdOverall;
    }

    const cycle = plans.filter((p) => p.kind === 'cycle');
    // 限时 / 节假日档不作为“最低记录价”，避免把限时价当常规价
    const regular = (p: Plan) => !/限时|节假日/.test(`${p.name} ${p.note ?? ''}`);
    const minMonthly = cycle.filter((p) => regular(p) && p.prices.monthly && p.trafficType === 'monthly').sort((x, y) => x.prices.monthly!.value - y.prices.monthly!.value)[0] || null;
    const minYearly = plans.filter((p) => regular(p) && (p.kind === 'cycle' || p.kind === 'annual-mini') && p.prices.yearly && p.trafficType === 'monthly').sort((x, y) => x.prices.yearly!.value - y.prices.yearly!.value)[0] || null;

    const trafficRules = (b.sections['四']?.kv || []).map((x) => (x.key ? `${x.key}：${x.value}` : x.value));
    const mediaKV = b.sections['六']?.kv || [];
    const streaming = g('六', '流媒体');
    const aiTools = g('六', 'AI 工具');
    const mediaNotes = mediaKV.filter((x) => !['流媒体', 'AI 工具'].includes(x.key)).map((x) => [x.key ? `${x.key}：${x.value}` : x.value, ...x.children].filter(Boolean).join('；'));
    const couponInfo = {
      code: cfg.coupon,
      discountText: mdDiscount,
      applies: g('七', '适用套餐'),
      excludes: g('七', '不适用'),
      limits: g('七', '使用限制'),
      howTo: g('七', '使用方法'),
    };
    const support = {
      channels: g('八', '客服渠道'),
      hours: g('八', '客服时间'),
      refund: g('八', '退款'),
      trial: g('八', '试用'),
      payment: g('八', '付款方式'),
      antiScam: g('八', '防骗提醒'),
      other: (b.sections['八']?.kv || []).filter((x) => !x.key).map((x) => x.value),
    };
    const purchaseSteps = (b.sections['九']?.lines || []).map((l) => l.trim()).filter((l) => /^\d+\./.test(l)).map((l) => l.replace(/^\d+\.\s*/, ''));
    const tests = records.map((r) => `【${r.kind}】${r.header}：${[...r.lines.map((x) => (x.key ? `${x.key}：${x.value}` : x.value)), ...r.latencyRegions.map((x) => x.text), ...r.speedRegions.map((x) => x.text)].join('；')}`);
    const nt = records.filter((r) => r.kind === '宽带节点实测图').map((r) => toNodeTest(cfg.id, r));
    nodeTests.push(...nt);

    const positioning = g('一', '品牌定位');
    const advantage = g('一', '最大优势');
    const audience = g('一', '适合人群');
    const founded = g('一', '成立时间');
    const official = g('一', '官网');
    const multiplier = g('二', '倍率');
    const nodeCount = (g('二', '节点地区') || '').match(/(\d+\+?)\s*个节点/)?.[1] ?? null;
    const intro = b.intro.filter((l) => !/^(品牌使命|品牌愿景|品牌(核心)?价值观?|品牌口号)[：:]/.test(l)).join('\n') || null;
    const supportText = [support.channels && `渠道：${support.channels}`, support.hours && `时间：${support.hours}`, support.refund && `退款：${support.refund}`, support.trial && `试用：${support.trial}`].filter(Boolean).join('；') || null;
    const notes = [
      ...longCycle.map((x) => `长周期：${x}`),
      ...plans.filter((p) => p.note && /限|需|以客服|细节|开放/.test(p.note)).map((p) => `${p.name}：${p.note}`),
    ];
    const couponTerms = [couponInfo.discountText ? `折扣：${couponInfo.discountText}` : `折扣：${cfg.discount}`, couponInfo.applies && `适用：${couponInfo.applies}`, couponInfo.excludes && `不适用：${couponInfo.excludes}`, couponInfo.limits && `限制：${couponInfo.limits}`].filter(Boolean).join('；');
    const verifiedAt = b.updated || b.mtime;

    const st = (v: unknown, status: string) => ({ value: v ?? null, status: v == null || v === '' ? 'unknown' : status });
    const cs = (c: { status: Status; note: string | null }) => st(c.note, c.status === 'mentioned' ? 'public-reference' : 'unclear');
    const fields = {
      f01_name: st(cfg.name, 'user-confirmed'),
      f02_nameEn: st(cfg.nameEn, 'user-confirmed'),
      f03_aliases: st(cfg.aliases.join(' / ') || null, 'user-confirmed'),
      f04_intro: st(intro, 'brand-claim'),
      f05_positioning: st(positioning, 'public-reference'),
      f06_history: st(founded ? `成立时间：${founded}` : null, 'brand-claim'),
      f07_official: st(official, 'public-reference'),
      f08_affiliate: st(cfg.link, 'user-confirmed'),
      f09_minMonthly: st(minMonthly ? minMonthly.prices.monthly!.value : null, 'public-reference'),
      f10_minYearly: st(minYearly ? minYearly.prices.yearly!.value : null, 'public-reference'),
      f11_plans: st(plans.length ? `${plans.length} 个套餐档位（周期 ${cycle.length}、年付小包 ${plans.filter((p) => p.kind === 'annual-mini').length}、不限时 ${plans.filter((p) => p.kind === 'onetime').length}、独享/定制 ${plans.filter((p) => p.kind === 'dedicated').length}）` : null, 'public-reference'),
      f12_yearlyMonthlyAvg: st(minYearly ? Math.round((minYearly.prices.yearly!.value / 12) * 100) / 100 : null, 'computed'),
      f13_onetime: st(plans.filter((p) => p.prices.onetime).map((p) => `${p.name} ${p.trafficText} ¥${p.prices.onetime!.value}`).join('；') || null, 'public-reference'),
      f14_traffic: st(plans.map((p) => p.trafficText).join(' / '), 'public-reference'),
      f15_resetCycle: st(trafficRules.find((x) => /重置|刷新|按月|每月|自然月/.test(x)) ?? null, 'public-reference'),
      f16_validity: st(plans.some((p) => p.kind === 'onetime') ? '不限时流量包：流量不过期，用完为止（资料说明）' : null, 'public-reference'),
      f17_lineType: st(lineText, 'brand-claim'),
      f18_nodeCount: st(nodeCount ? `${nodeCount} 个节点` : null, 'public-reference'),
      f19_nodeRegions: st(regionsText, 'brand-claim'),
      f20_nodeMultiplier: st(multiplier, 'brand-claim'),
      f21_protocols: st(g('二', '协议'), 'public-reference'),
      f22_windows: cs(clients.windows),
      f23_macos: cs(clients.macos),
      f24_android: cs(clients.android),
      f25_ios: cs(clients.ios),
      f26_clash: cs(clients.clash),
      f27_shadowrocket: cs(clients.shadowrocket),
      f28_v2ray: cs(clients.v2ray),
      f29_thirdPartySub: st(thirdText || null, 'public-reference'),
      f30_deviceLimit: st(g('五', '设备数'), 'brand-claim'),
      f31_payment: st(support.payment, 'public-reference'),
      f32_support: st(supportText, 'public-reference'),
      f33_coupon: st(cfg.coupon, 'user-confirmed'),
      f34_couponTerms: st(couponTerms, 'user-confirmed'),
      f35_audience: st(audience, 'brand-claim'),
      f36_aiScenario: st(aiTools ? `品牌资料列出的 AI 工具：${aiTools}（品牌说法，本站未做 AI 平台可用性测试，账号资格与地区政策以平台官方为准）` : null, 'brand-claim'),
      f37_tests: st(tests.length ? tests.join(' || ') : null, 'third-party-test'),
      f38_strengths: st(advantage, 'brand-claim'),
      f39_limits: st([...notes, ...trafficRules.filter((x) => /未说明|限|不/.test(x))].join('；') || null, 'public-reference'),
      f40_sourceMeta: st(`${b.file}｜资料库更新 ${verifiedAt}｜文件日期 ${b.mtime}`, 'meta'),
    };

    brands.push({
      order: cfg.order,
      id: cfg.id,
      mdId: cfg.mdId,
      name: cfg.name,
      nameEn: cfg.nameEn,
      aliases: cfg.aliases,
      flagship: cfg.id === order.flagship,
      positioning,
      intro,
      advantage,
      audience,
      founded,
      official,
      line: lineText,
      regions: regionsText,
      protocols: g('二', '协议'),
      multiplier,
      clientText,
      systems,
      subscription: sub,
      thirdParty: third,
      deviceText: g('五', '设备数'),
      supportText,
      support,
      clients,
      scenario: audience || '',
      notes,
      trafficRules,
      streaming,
      aiTools,
      mediaNotes,
      couponInfo,
      purchaseSteps,
      tests,
      testRecords: records,
      testsPending: !records.length ? pendingNote || '待观察实测中' : null,
      minMonthly: minMonthly ? { value: minMonthly.prices.monthly!.value, plan: minMonthly.name, traffic: minMonthly.trafficText } : null,
      minYearly: minYearly ? { value: minYearly.prices.yearly!.value, plan: minYearly.name, traffic: minYearly.trafficText, perMonth: Math.round((minYearly.prices.yearly!.value / 12) * 100) / 100 } : null,
      verifiedAt,
      sourceFile: b.file,
      fields,
    });
    pricing.push({ brandId: cfg.id, plans });
    coupons.push({ brandId: cfg.id, code: cfg.coupon, discount: cfg.discount, discountRate: cfg.discountRate, terms: couponTerms, verified: 'user-confirmed' });
    links.push({ brandId: cfg.id, url: cfg.link, host: new URL(cfg.link).host, rel: 'sponsored nofollow noopener noreferrer', warning: cfg.linkWarning || null });
    sources.push({ brandId: cfg.id, file: b.file, verifiedAt, fileDate: b.mtime, urls: [...new Set([official, ...tests.join(' ').match(/https?:\/\/[^\s)）\]，,；]+/g) || []].filter(Boolean))] });
    if (indexLinks[cfg.name] && indexLinks[cfg.name] !== cfg.link) warnings.push(`${cfg.name} 目录表链接与 brand-order 不一致`);
  }

  if (problems.length) throw new Error(problems.join('\n'));
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
  const meta = { generatedFrom: 'source-md', generatedAt: new Date().toISOString().slice(0, 10), brandCount: brands.length };
  const w = (n: string, d: unknown) => writeFileSync(join(OUT, n), JSON.stringify(d, null, 2) + '\n', 'utf8');
  w('brands.json', { meta, brands });
  w('pricing.json', { meta, cycles: CYCLE_MONTHS, brands: pricing });
  w('coupons.json', { meta, coupons });
  w('brand-links.json', { meta, links });
  w('sources.json', { meta, sources });
  w('node-tests.json', { meta, note: '来自站长提供的原套餐节点测试图整理（中国测试，北京时间 UTC+8）；客户端延迟不等于下载速度或长期在线率，本站未独立复测。', tests: nodeTests });
  for (const x of warnings) console.warn('⚠ ' + x);
  console.log(`✓ 导入 ${brands.length} 家品牌，${(pricing as { plans: unknown[] }[]).reduce((n, p) => n + p.plans.length, 0)} 个套餐，${nodeTests.length} 份时段节点实测`);
}

main();
