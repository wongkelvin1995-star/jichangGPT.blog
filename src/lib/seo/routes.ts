/** 公开可索引 URL 注册表：Sitemap、IndexNow、SEO 审计共用。私人/动态页面（/account/ /search/）不在其中。 */
import { getCollection } from 'astro:content';
import { brands } from '../data';
import { SITE, TOOLS } from '../site';

export type Group = 'pages' | 'brands' | 'articles' | 'ai-platforms' | 'tools' | 'guides';
export interface RouteEntry { path: string; group: Group; lastmod: string; title?: string; description?: string }

export const NOINDEX_PATHS = ['/account/', '/search/', '/404/'];

const CORE = ['/', '/ai-airport/', '/ranking/', '/brands/', '/speedtest/', '/knowledge/', '/ai-platforms/', '/pricing/', '/pricing/monthly/', '/pricing/yearly/', '/compare/', '/clients/', '/compatibility/', '/coupons/', '/tools/', '/prompts/', '/guides/', '/articles/', '/faq/', '/updates/', '/methodology/', '/ai-policy/', '/about/', '/contact/', '/disclosure/', '/privacy/', '/terms/'];

export async function allRoutes(): Promise<RouteEntry[]> {
  const out: RouteEntry[] = [];
  for (const p of CORE) out.push({ path: p, group: p === '/guides/' ? 'guides' : 'pages', lastmod: SITE.updated });
  out.push({ path: '/ai/', group: 'tools', lastmod: SITE.updated });
  for (const t of TOOLS) if (!NOINDEX_PATHS.includes(t.path) && !CORE.includes(t.path)) out.push({ path: t.path, group: 'tools', lastmod: SITE.updated });
  for (const b of brands) out.push({ path: `/brands/${b.id}/`, group: 'brands', lastmod: b.verifiedAt || SITE.updated, title: b.name });
  for (const a of await getCollection('articles')) out.push({ path: `/articles/${a.id}/`, group: 'articles', lastmod: a.data.updatedAt, title: a.data.title, description: a.data.description });
  for (const p of await getCollection('platforms')) out.push({ path: `/ai-platforms/${p.id}/`, group: 'ai-platforms', lastmod: p.data.checkedAt, title: p.data.title, description: p.data.description });
  for (const g of await getCollection('guides')) out.push({ path: `/guides/${g.id}/`, group: 'guides', lastmod: g.data.updatedAt, title: g.data.title, description: g.data.description });
  const seen = new Set<string>();
  return out.filter((r) => (seen.has(r.path) ? false : (seen.add(r.path), true)));
}

export function urlset(entries: RouteEntry[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map((e) => `  <url><loc>${SITE.url}${e.path}</loc><lastmod>${e.lastmod}</lastmod></url>`).join('\n')}\n</urlset>\n`;
}

export const xml = (body: string) => new Response(body, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
