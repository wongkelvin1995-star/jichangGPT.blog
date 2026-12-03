/** 服务端 / 构建期统一数据入口。所有 AI 工具、价格表与品牌卡片均从这里取数。 */
import brandsJson from '../data/brands.json';
import pricingJson from '../data/pricing.json';
import couponsJson from '../data/coupons.json';
import linksJson from '../data/brand-links.json';
import sourcesJson from '../data/sources.json';
import nodeTestsJson from '../data/node-tests.json';
import type { Brand, Plan, Coupon, BrandLink, NodeTest } from './types';

export const brands = (brandsJson.brands as unknown as Brand[]).slice().sort((a, b) => a.order - b.order);
export const plansByBrand: Record<string, Plan[]> = Object.fromEntries(
  (pricingJson.brands as unknown as { brandId: string; plans: Plan[] }[]).map((p) => [p.brandId, p.plans]),
);
export const couponByBrand: Record<string, Coupon> = Object.fromEntries((couponsJson.coupons as Coupon[]).map((c) => [c.brandId, c]));
export const linkByBrand: Record<string, BrandLink> = Object.fromEntries((linksJson.links as BrandLink[]).map((l) => [l.brandId, l]));
export const sourcesByBrand: Record<string, { file: string; verifiedAt: string; fileDate: string; urls: string[] }> = Object.fromEntries(
  (sourcesJson.sources as { brandId: string; file: string; verifiedAt: string; fileDate: string; urls: string[] }[]).map((s) => [s.brandId, s]),
);
/** 站长提供的时段节点实测（按测试开始时间排序；待补原图的排在最后） */
export const nodeTests = (nodeTestsJson.tests as unknown as NodeTest[]).slice().sort((a, b) => (a.pending ? 1 : 0) - (b.pending ? 1 : 0) || (a.slotStart ?? '').localeCompare(b.slotStart ?? ''));
export const nodeTestNote = nodeTestsJson.note;
export const nodeTestByBrand: Record<string, NodeTest> = Object.fromEntries(nodeTests.map((t) => [t.brandId, t]));
export const BRAND_IDS = brands.map((b) => b.id);
export const BRAND_COUNT = brands.length;
export const DATA_VERSION = brandsJson.meta.generatedAt;

export function getBrand(id: string): Brand | undefined {
  return brands.find((b) => b.id === id);
}

export function brandLabel(b: Brand): string {
  return b.nameEn && b.nameEn !== b.name ? `${b.name} ${b.nameEn}` : b.name;
}
