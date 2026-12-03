/**
 * 品牌数据审计：白名单 20 家、顺序、链接/优惠码与 brandOrder 一致、星岛梦不得为 8 折、已下架品牌不得出现、
 * 价格为正数、知识库 brand_id 合法、40 字段齐全。失败以非零退出。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const r = (f: string) => JSON.parse(readFileSync(join(process.cwd(), 'src/data', f), 'utf8'));
const order = r('brand-order.json');
const brands = r('brands.json').brands as any[];
const pricing = r('pricing.json').brands as any[];
const coupons = r('coupons.json').coupons as any[];
const links = r('brand-links.json').links as any[];
const chunks = r('knowledge.json').chunks as any[];

const errs: string[] = [];
const warns: string[] = [];
const ok = (cond: unknown, msg: string) => { if (!cond) errs.push(msg); };

const ids: string[] = order.brands.map((b: any) => b.id);
ok(ids.length === 20, `brandOrder 应为 20 家，实际 ${ids.length}`);
ok(new Set(ids).size === ids.length, 'brandOrder 存在重复 id');
ok(order.brands[0].id === 'lingdongyun' && order.flagship === 'lingdongyun', '灵动云必须是编辑展示第 1 位');
order.brands.forEach((b: any, i: number) => ok(b.order === i + 1, `${b.id} order 不连续`));

ok(brands.length === 20, `brands.json 应为 20 家，实际 ${brands.length}`);
for (const b of brands) {
  ok(ids.includes(b.id), `brands.json 出现白名单外品牌 ${b.id}`);
  const n = Object.keys(b.fields || {}).length;
  ok(n === 40, `${b.id} 字段数 ${n} ≠ 40`);
}
for (const id of ids) {
  const o = order.brands.find((x: any) => x.id === id);
  const l = links.find((x) => x.brandId === id);
  ok(l && l.url === o.link, `${id} 推广链接与 brandOrder 不一致`);
  ok(l && l.rel === 'sponsored nofollow noopener noreferrer', `${id} 链接 rel 不正确`);
  ok(/^https:\/\//.test(o.link), `${id} 链接必须是 https`);
  if (o.linkWarning) warns.push(`${o.name}：${o.linkWarning}`);
  const c = coupons.find((x) => x.brandId === id);
  ok(c && c.code === o.coupon, `${id} 优惠码与 brandOrder 不一致`);
  const p = pricing.find((x) => x.brandId === id);
  ok(p && p.plans.length > 0, `${id} 无套餐数据`);
  for (const plan of p?.plans || []) for (const [cy, v] of Object.entries<any>(plan.prices)) if (v) ok(v.value > 0 && Number.isFinite(v.value), `${plan.id} ${cy} 价格非法`);
}
const sd = order.brands.find((b: any) => b.id === 'stardream');
// 星岛梦：2026-12-03 资料库写明 9 折；任何情况下都不得为 8 折
ok(sd.discountRate !== 0.8 && coupons.find((c) => c.brandId === 'stardream')?.discountRate !== 0.8, '星岛梦不得为 8 折');
ok(sd.discountRate === null || sd.discountRate === 0.9, '星岛梦折扣只能为 null（未确认）或 0.9（资料库写明）');
const dly = order.brands.find((b: { id: string }) => b.id === 'dalaoyun');
ok(dly?.order === 5 && dly?.discountRate === 0.7, '大佬云应为编辑第 5 位、7 折（站长 2026-12-03 资料）');
// 已移出白名单的品牌不得再出现在数据中
for (const rt of order.retired || []) {
  ok(!ids.includes(rt.id) && !brands.some((b) => b.id === rt.id), `已下架品牌 ${rt.name} 仍在数据中`);
  ok(!chunks.some((c) => c.brand_id === rt.id), `已下架品牌 ${rt.name} 仍在知识库中`);
}
// 时段节点实测：品牌合法、数值合理
const nodeTests = r('node-tests.json').tests as any[];
for (const t of nodeTests) {
  ok(ids.includes(t.brandId), `节点实测品牌非法：${t.brandId}`);
  if (!t.pending) ok(t.avgMs > 0 && t.totalNodes > 0 && t.responseRate > 0 && t.responseRate <= 100 && t.regions.length > 0, `节点实测数据不完整：${t.brandId}`);
}
for (const c of chunks) ok(c.brand_id == null || ids.includes(c.brand_id), `知识块 ${c.document_id} brand_id 非法：${c.brand_id}`);

const plans = pricing.reduce((s, p) => s + p.plans.length, 0);
console.log(`品牌 ${brands.length} · 套餐 ${plans} · 优惠码 ${coupons.length} · 链接 ${links.length} · 知识块 ${chunks.length}`);
for (const w of warns) console.warn('⚠ 待人工核实：' + w);
if (errs.length) { console.error('✗ 数据审计失败：\n' + errs.join('\n')); process.exit(1); }
console.log('✓ 数据审计通过');
