// Cloudflare Pages Function: POST /api/recommend —— 规则推荐引擎（无需大模型、无需 API Key）
import { recommend, validateInput } from '../../src/lib/recommendation/engine';
import { brands, plansByBrand, couponByBrand } from '../../src/lib/data';

const json = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });

export const onRequestPost = async ({ request }: { request: Request }): Promise<Response> => {
  if (Number(request.headers.get('content-length') || 0) > 16_000) return json({ error: '请求内容过大' }, 413);
  let body: unknown;
  try { body = await request.json(); } catch { return json({ error: '请求格式错误' }, 400); }
  const v = validateInput(body);
  if (!v.ok) return json({ error: v.error }, 400);
  return json(recommend({ brands, plans: plansByBrand, coupons: couponByBrand }, v.value));
};
