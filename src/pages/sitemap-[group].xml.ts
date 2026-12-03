import type { APIContext } from 'astro';
import { allRoutes, urlset, xml, type Group } from '../lib/seo/routes';

export function getStaticPaths() {
  return (['pages', 'brands', 'articles', 'ai-platforms', 'tools', 'guides'] as Group[]).map((group) => ({ params: { group } }));
}

export async function GET({ params }: APIContext) {
  const routes = (await allRoutes()).filter((r) => r.group === params.group);
  return xml(urlset(routes));
}
