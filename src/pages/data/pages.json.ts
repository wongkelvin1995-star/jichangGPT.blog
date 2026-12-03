import { allRoutes } from '../../lib/seo/routes';

// 全站搜索用的公开页面索引（标题 + 描述）
export async function GET() {
  const r = (await allRoutes()).filter((x) => x.title);
  return new Response(JSON.stringify(r.map((x) => ({ t: x.title, u: x.path, d: x.description ?? '' }))), { headers: { 'content-type': 'application/json; charset=utf-8' } });
}
