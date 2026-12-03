/** 服务端 RAG 上下文构建：结构化数据优先，文本检索补充；每条资料带编号与来源。 */
import knowledge from '../../../data/knowledge.json';
import { brands, plansByBrand, couponByBrand, linkByBrand } from '../../data';
import { Index, detectBrands, type Doc } from './search';
import type { TaskConfig } from '../prompts/tasks';

const docs: Doc[] = (knowledge.chunks as { document_id: string; brand_id: string | null; section: string; content: string; verification_type: string; source_date: string | null }[])
  .map((c) => ({ id: c.document_id, b: c.brand_id, s: c.section, c: c.content, v: c.verification_type, d: c.source_date }));
let index: Index | null = null;
const getIndex = () => (index ??= new Index(docs));

export interface ContextResult { text: string; citations: { n: number; id: string; section: string; brandId: string | null; date: string | null; type?: string }[]; brandIds: string[] }

export function buildContext(task: TaskConfig, query: string, brandHint: string[] = []): ContextResult {
  const valid = new Set(brands.map((b) => b.id));
  const brandIds = [...new Set([...brandHint.filter((b) => valid.has(b)), ...detectBrands(query, brands)])].slice(0, 4);
  const parts: string[] = [];
  const citations: ContextResult['citations'] = [];
  let n = 0;
  const push = (d: Doc) => {
    n++;
    citations.push({ n, id: d.id, section: d.s, brandId: d.b, date: d.d ?? null, type: d.v });
    parts.push(`[${n}] (${d.s}｜${d.v}｜核实 ${d.d ?? '—'})\n${d.c.slice(0, 1400)}`);
  };
  if (task.includePlans || brandIds.length) {
    for (const id of brandIds) {
      const plansDoc = docs.find((d) => d.id === `${id}:plans`);
      if (plansDoc) push(plansDoc);
      const c = couponByBrand[id];
      if (c) {
        n++;
        citations.push({ n, id: `${id}:coupon`, section: '优惠码', brandId: id, date: null, type: c.verified });
        parts.push(`[${n}] (优惠码｜${c.verified})\n【${brands.find((b) => b.id === id)!.name}】优惠码 ${c.code}；${c.discount}。${c.terms}`);
      }
    }
  }
  if (task.retrievalK > 0) {
    const hits = getIndex().search(query, { k: task.retrievalK, brandIds });
    for (const h of hits) if (!citations.some((c) => c.id === h.doc.id)) push(h.doc);
  }
  if (!brandIds.length && task.includePlans) {
    // 未指定品牌时给出 20家价格摘要（只来自结构化数据）
    n++;
    citations.push({ n, id: 'summary:prices', section: '20家最低记录价格', brandId: null, date: null, type: 'public-reference' });
    parts.push(`[${n}] (20家最低记录价格，未折扣标价)\n` + brands.map((b) => `${b.order}. ${b.name}：月付${b.minMonthly ? `¥${b.minMonthly.value}（${b.minMonthly.plan}，${b.minMonthly.traffic}）` : '未记录'}；年付${b.minYearly ? `¥${b.minYearly.value}（${b.minYearly.plan}，${b.minYearly.traffic}，折合¥${b.minYearly.perMonth}/月）` : '未记录'}`).join('\n'));
  }
  return { text: parts.join('\n\n'), citations, brandIds };
}

export const validationData = () => ({
  brands,
  plans: plansByBrand,
  coupons: couponByBrand,
  links: linkByBrand,
});
