/**
 * AI 回答验证：品牌 / 价格 / 优惠码 / 链接 必须与白名单结构化数据一致。
 * - 非白名单 URL 一律移除（推广按钮只由 brand-links 白名单生成）
 * - 与品牌同句出现、但不在该品牌已知价格集合中的金额 → 标记为未经验证
 * - 不存在的优惠码 → 标记
 * - 系统提示词金丝雀泄露 → 整段拦截
 */
import type { Plan, Coupon } from '../../types';
import { detectBrands, type BrandRef } from '../retrieval/search';

export const PROMPT_CANARY = 'AGPT-CANARY-5Q7X';
export const SITE_HOST = 'jichanggpt.blog';

export interface ValidationIssue { type: 'url' | 'price' | 'coupon' | 'leak' | 'brand'; value: string; message: string }
export interface ValidationResult { ok: boolean; issues: ValidationIssue[]; text: string; brands: string[] }

export interface ValidationData {
  brands: BrandRef[];
  plans: Record<string, Plan[]>;
  coupons: Record<string, Coupon>;
  links: Record<string, { url: string }>;
  extraAllowedHosts?: string[];
}

function knownPrices(plans: Plan[], coupon?: Coupon): number[] {
  const set = new Set<number>();
  const months: Record<string, number> = { monthly: 1, quarterly: 3, semiannual: 6, yearly: 12, biennial: 24, triennial: 36, onetime: 1 };
  for (const p of plans) {
    for (const [c, v] of Object.entries(p.prices)) {
      if (!v) continue;
      set.add(v.value);
      set.add(Math.round((v.value / months[c]) * 100) / 100);
      if (coupon?.discountRate) {
        set.add(Math.round(v.value * coupon.discountRate * 100) / 100);
        set.add(Math.round(((v.value * coupon.discountRate) / months[c]) * 100) / 100);
      }
    }
  }
  return [...set];
}

export function validateAnswer(text: string, data: ValidationData): ValidationResult {
  const issues: ValidationIssue[] = [];
  if (text.includes(PROMPT_CANARY)) {
    return { ok: false, issues: [{ type: 'leak', value: '', message: '回答疑似包含内部系统指令，已拦截。' }], text: '该回答因安全原因已被拦截。', brands: [] };
  }
  const allowedUrls = new Set(Object.values(data.links).map((l) => l.url));
  const allowedHosts = new Set([SITE_HOST, ...(data.extraAllowedHosts || [])]);
  let out = text.replace(/https?:\/\/[^\s)<>"'，。）\]]+/g, (u) => {
    let host = '';
    try { host = new URL(u).host; } catch { /* invalid */ }
    if (allowedUrls.has(u) || allowedHosts.has(host)) return u;
    issues.push({ type: 'url', value: u, message: '非白名单链接已移除' });
    return '[链接已移除]';
  });

  const codes = new Set(Object.values(data.coupons).map((c) => c.code.toLowerCase()));
  for (const m of out.matchAll(/优惠码[^A-Za-z0-9\n]{0,6}([A-Za-z0-9]{3,20})/g)) {
    if (!codes.has(m[1].toLowerCase())) issues.push({ type: 'coupon', value: m[1], message: `优惠码 ${m[1]} 不在本站资料库中` });
  }

  const brandIds = detectBrands(out, data.brands);
  const priceCache: Record<string, number[]> = {};
  // 句子中只出现一个品牌时归属该品牌；未出现品牌的句子沿用同段落上一句的品牌
  for (const para of out.split(/\n{2,}/)) {
    let carry: string | null = null;
    for (const sentence of para.split(/[。\n！？；]/)) {
    const inS = detectBrands(sentence, data.brands);
    if (inS.length > 1) { carry = null; continue; }
    if (inS.length === 1) carry = inS[0];
    const id = carry;
    if (!id) continue;
    priceCache[id] ??= knownPrices(data.plans[id] || [], data.coupons[id]);
    for (const m of sentence.matchAll(/(?:¥|￥)\s?(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s?元/g)) {
      const v = Number(m[1] ?? m[2]);
      if (!priceCache[id].some((k) => Math.abs(k - v) <= 0.02)) {
        issues.push({ type: 'price', value: `${id}:¥${v}`, message: `金额 ¥${v} 无法在该品牌资料中核对` });
      }
    }
    }
  }
  if (issues.some((i) => i.type === 'price' || i.type === 'coupon')) {
    out += '\n\n> ⚠️ 本回答包含无法与本站资料核对的价格或优惠码，已标记为未验证；请以品牌页面与结算页为准。';
  }
  return { ok: issues.length === 0, issues, text: out, brands: brandIds };
}
