import { SITE } from '../lib/site';

export function GET() {
  // Robots 只是抓取指引，不是隐私保护机制；私人页面另用 noindex 且数据只在本地。
  return new Response(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE.url}/sitemap.xml\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
