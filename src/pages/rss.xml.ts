import { getCollection } from 'astro:content';
import { SITE } from '../lib/site';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function GET() {
  const items = (await getCollection('articles')).sort((a, b) => b.data.number - a.data.number);
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>机场 GPT 原创文章</title>
  <link>${SITE.url}/articles/</link>
  <atom:link href="${SITE.url}/rss.xml" rel="self" type="application/rss+xml" />
  <description>${esc(SITE.description)}</description>
  <language>zh-CN</language>
${items.map((a) => `  <item><title>${esc(a.data.title)}</title><link>${SITE.url}/articles/${a.id}/</link><guid isPermaLink="true">${SITE.url}/articles/${a.id}/</guid><pubDate>${new Date(a.data.publishedAt + 'T08:00:00+08:00').toUTCString()}</pubDate><description>${esc(a.data.description)}</description></item>`).join('\n')}
</channel>
</rss>
`;
  return new Response(body, { headers: { 'content-type': 'application/rss+xml; charset=utf-8' } });
}
