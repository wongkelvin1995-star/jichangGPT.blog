import { SITE } from '../lib/site';
import { xml } from '../lib/seo/routes';

const GROUPS = ['pages', 'brands', 'articles', 'ai-platforms', 'tools', 'guides'];

export function GET() {
  return xml(`<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${GROUPS.map((g) => `  <sitemap><loc>${SITE.url}/sitemap-${g}.xml</loc><lastmod>${SITE.updated}</lastmod></sitemap>`).join('\n')}\n</sitemapindex>\n`);
}
