/**
 * Airport GPT Brand Knowledge Engine —— 构建知识库
 * 1 读取清洗 MD → 2 品牌别名映射 → 3–5 结构化套餐/客户端/FAQ → 6 保存来源与版本
 * 7 语义章节分块 → 8 本地文本检索索引（运行时 CJK bigram BM25）→ 9 向量索引（可选，未启用）
 * 输出：src/data/knowledge.json（服务端）与 public/data/kb.json（浏览器本地模式，按需加载）
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { brandFaqs } from '../src/lib/faq/brandFaq.ts';

const ROOT = process.cwd();
const D = (f: string) => join(ROOT, 'src', 'data', f);
const read = (f: string) => JSON.parse(readFileSync(D(f), 'utf8'));
const brandsJ = read('brands.json');
const pricingJ = read('pricing.json');
const couponsJ = read('coupons.json');
const linksJ = read('brand-links.json');
const order = read('brand-order.json');
const VERSION = order.version;

type Chunk = { document_id: string; brand_id: string | null; section: string; content: string; source_file: string; source_date: string | null; verification_type: string; document_version: string };
const chunks: Chunk[] = [];

// 资料库章节 → 资料类型（2026-12-03 起的“十章节”格式）
const SECTION_TYPE: Record<string, string> = {
  一: 'public-reference', 二: 'brand-claim', 三: 'public-reference', 四: 'public-reference', 五: 'public-reference',
  六: 'brand-claim', 七: 'user-confirmed-coupon', 八: 'public-reference', 九: 'editorial', 十: 'third-party-test',
};

// 清洗：去除反引号、粗体与多余空白；指令性文字仍保留为数据（检索端按不可信数据处理）
const clean = (s: string) => s.replace(/`/g, '').replace(/\*\*/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

const mdCache = new Map<string, string>();
const readMd = (f: string) => { if (!mdCache.has(f)) mdCache.set(f, readFileSync(join(ROOT, f), 'utf8').replace(/\r\n/g, '\n')); return mdCache.get(f)!; };
for (const b of brandsJ.brands) {
  const md = readMd(b.sourceFile);
  const blocks = md.split(/\n(?=[^\n]+品牌资料\n=+\n)/);
  const block = blocks.find((x) => {
    const cn = (x.match(/中文名[：:]\s*(.+)/) || [])[1]?.trim() || '';
    return [b.name, ...b.aliases].some((n: string) => cn === n || cn.startsWith(n + '（'));
  });
  if (!block) continue;
  const lines = block.trim().split('\n');
  let title = '品牌概述', key = '概述', buf: string[] = [];
  const flush = () => {
    const body = clean(buf.join('\n'));
    if (body) chunks.push({
      document_id: `${b.id}:${title}`, brand_id: b.id, section: title, content: `【${b.name}】${title}\n${body}`,
      source_file: b.sourceFile, source_date: b.verifiedAt, verification_type: key === '概述' ? 'brand-claim' : SECTION_TYPE[key] || 'public-reference', document_version: VERSION,
    });
    buf = [];
  };
  for (let i = 2; i < lines.length; i++) {
    const h = lines[i].match(/^([一二三四五六七八九十])、\s*(.+)$/);
    if (h && /^-{6,}/.test(lines[i + 1] || '')) { flush(); key = h[1]; title = h[2].trim(); i++; continue; }
    // 推广链接只来自 brand-links.json，不进入检索文本
    if (/^推广链接[：:]/.test(lines[i])) continue;
    buf.push(lines[i]);
  }
  flush();
}

// 资料库附带的通用说明（官网客户端公告）：只取前两节作为背景，品牌无关
const noticePath = join(ROOT, 'source-md', '官网客户端说明_2026-11-06.md');
if (existsSync(noticePath)) {
  const t = readFileSync(noticePath, 'utf8').replace(/\r\n/g, '\n');
  const head = t.split(/\n## 三、/)[0];
  chunks.push({
    document_id: 'notice:official-client', brand_id: null, section: '官网客户端说明（资料源公告）',
    content: `资料源收录的公告（2026-11-06）：多数品牌因安全原因暂停提供第三方客户端订阅链接，推荐通过官网下载官方客户端；已购套餐不会仅因此失效。摘录：\n${clean(head.replace(/^#.+\n/, '')).slice(0, 1200)}`,
    source_file: 'source-md/官网客户端说明_2026-11-06.md', source_date: '2026-11-06', verification_type: 'brand-claim', document_version: VERSION,
  });
}

// 结构化套餐块（数字只来自 pricing.json）
const LBL: Record<string, string> = { monthly: '月付', quarterly: '季付', semiannual: '半年', yearly: '年付', biennial: '两年', triennial: '三年', onetime: '一次性' };
for (const p of pricingJ.brands) {
  const b = brandsJ.brands.find((x: { id: string }) => x.id === p.brandId);
  const lines = p.plans.map((pl: { name: string; trafficText: string; prices: Record<string, { value: number; from: boolean } | null> }) =>
    `${pl.name}｜${pl.trafficText}｜` + Object.entries(pl.prices).filter(([, v]) => v).map(([k, v]) => `${LBL[k]}¥${v!.value}${v!.from ? '起' : ''}`).join(' '));
  chunks.push({
    document_id: `${p.brandId}:plans`, brand_id: p.brandId, section: '结构化套餐表',
    content: `【${b.name}】套餐（未折扣标价，人民币）：\n${lines.join('\n')}`,
    source_file: 'src/data/pricing.json', source_date: b.verifiedAt, verification_type: 'public-reference', document_version: VERSION,
  });
}

// 品牌 FAQ（200 条）
const faqs: unknown[] = [];
const planMap = Object.fromEntries(pricingJ.brands.map((p: { brandId: string; plans: unknown[] }) => [p.brandId, p.plans]));
const couponMap = Object.fromEntries(couponsJ.coupons.map((c: { brandId: string }) => [c.brandId, c]));
for (const b of brandsJ.brands) {
  for (const f of brandFaqs(b, planMap[b.id], couponMap[b.id])) {
    faqs.push(f);
    chunks.push({ document_id: f.id, brand_id: b.id, section: 'FAQ', content: `【${b.name}】问：${f.q}\n答：${f.a}`, source_file: 'src/lib/faq/brandFaq.ts', source_date: b.verifiedAt, verification_type: 'derived', document_version: VERSION });
  }
}
// 通用 FAQ（40 条）
const generalPath = D('faq-general.json');
const general = existsSync(generalPath) ? JSON.parse(readFileSync(generalPath, 'utf8')) : [];
for (const f of general) {
  chunks.push({ document_id: f.id, brand_id: null, section: `通用FAQ·${f.category}`, content: `问：${f.q}\n答：${f.a}`, source_file: 'src/data/faq-general.json', source_date: VERSION, verification_type: 'editorial', document_version: VERSION });
}

writeFileSync(D('knowledge.json'), JSON.stringify({ version: VERSION, count: chunks.length, chunks }, null, 1) + '\n', 'utf8');
writeFileSync(D('faq-brands.json'), JSON.stringify(faqs, null, 1) + '\n', 'utf8');

// 浏览器本地模式数据集（精简，不含 40 字段明细）
const compactBrands = brandsJ.brands.map((b: Record<string, unknown>) => {
  const { fields, ...rest } = b as { fields: Record<string, { status: string }> };
  const vals = Object.values(fields);
  return { ...rest, completeness: Math.round((vals.filter((f) => f.status !== 'unknown').length / vals.length) * 100) / 100 };
});
const pub = join(ROOT, 'public', 'data');
if (!existsSync(pub)) mkdirSync(pub, { recursive: true });
writeFileSync(join(pub, 'kb.json'), JSON.stringify({
  version: VERSION,
  brands: compactBrands,
  plans: planMap,
  coupons: couponMap,
  links: Object.fromEntries(linksJ.links.map((l: { brandId: string }) => [l.brandId, l])),
  chunks: chunks.map((c) => ({ id: c.document_id, b: c.brand_id, s: c.section, c: c.content, v: c.verification_type, d: c.source_date })),
}), 'utf8');
console.log(`✓ 知识库 ${chunks.length} 块（品牌 FAQ ${faqs.length} 条，通用 FAQ ${general.length} 条）`);
