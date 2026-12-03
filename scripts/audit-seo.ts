/**
 * 构建产物 SEO 审计（需先 npm run build）：
 * title/description/H1/canonical 唯一性与长度、noindex 页不进 sitemap、sitemap 内 URL 均有页面、
 * 推广链接仅来自白名单且带 rel="sponsored nofollow noopener noreferrer"、JSON-LD 可解析、内部链接无 404。
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const DIST = join(process.cwd(), 'dist');
const SITE = 'https://jichanggpt.blog';
if (!existsSync(DIST)) { console.error('请先运行 npm run build'); process.exit(1); }
const order = JSON.parse(readFileSync(join(process.cwd(), 'src/data/brand-order.json'), 'utf8')).brands as { link: string }[];
const whitelist = new Set(order.map((b) => b.link));

const files: string[] = [];
const walk = (d: string) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (f.endsWith('.html')) files.push(p);
  }
};
walk(DIST);

const errs: string[] = [];
const warns: string[] = [];
const titles = new Map<string, string>();
const descs = new Map<string, string>();
const noindex = new Set<string>();
const pages = new Set<string>();
const internal = new Map<string, string>();
const dec = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

for (const f of files) {
  const rel = relative(DIST, f).split(sep).join('/');
  const url = '/' + rel.replace(/index\.html$/, '').replace(/\.html$/, '/');
  pages.add(url);
  const h = readFileSync(f, 'utf8');
  const title = dec(h.match(/<title>([^<]*)<\/title>/)?.[1] ?? '');
  const desc = dec(h.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '');
  const canon = h.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
  const h1 = (h.match(/<h1[\s>]/g) || []).length;
  const isNoindex = /<meta name="robots" content="[^"]*noindex/.test(h);
  if (isNoindex) noindex.add(url);
  if (!title) errs.push(`${url} 缺少 title`);
  if (!desc) errs.push(`${url} 缺少 description`);
  if (url !== '/404/') {
    if (h1 !== 1) errs.push(`${url} H1 数量为 ${h1}`);
    if (!canon) errs.push(`${url} 缺少 canonical`);
    else if (!isNoindex && canon !== SITE + url) errs.push(`${url} canonical 不一致：${canon}`);
  }
  if (!isNoindex && url !== '/404/') {
    if (titles.has(title)) errs.push(`title 重复：${url} 与 ${titles.get(title)}`);
    titles.set(title, url);
    if (descs.has(desc)) warns.push(`description 重复：${url} 与 ${descs.get(desc)}`);
    descs.set(desc, url);
    if ([...title].length > 70) warns.push(`${url} title 偏长（${[...title].length}）`);
    if ([...desc].length < 40 || [...desc].length > 160) warns.push(`${url} description 长度 ${[...desc].length}`);
  }
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch { errs.push(`${url} JSON-LD 无法解析`); }
  }
  for (const m of h.matchAll(/<a\b([^>]*)>/g)) {
    const attrs = m[1];
    const href = dec(attrs.match(/href="([^"]*)"/)?.[1] ?? '');
    const rel = attrs.match(/rel="([^"]*)"/)?.[1] ?? '';
    if (whitelist.has(href)) {
      for (const r of ['sponsored', 'nofollow', 'noopener', 'noreferrer']) if (!rel.split(/\s+/).includes(r)) errs.push(`${url} 推广链接缺少 rel=${r}`);
    } else if (/\bsponsored\b/.test(rel)) errs.push(`${url} 出现白名单外的 sponsored 链接：${href}`);
    if (href.startsWith('/') && !href.startsWith('//')) internal.set(href.split('#')[0].split('?')[0], url);
  }
}

const sitemapUrls: string[] = [];
for (const f of readdirSync(DIST).filter((f) => /^sitemap-.*\.xml$/.test(f))) {
  for (const m of readFileSync(join(DIST, f), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)) sitemapUrls.push(m[1]);
}
for (const u of sitemapUrls) {
  const p = u.replace(SITE, '');
  if (!pages.has(p)) errs.push(`sitemap 中的 ${p} 没有对应页面`);
  if (noindex.has(p)) errs.push(`noindex 页面 ${p} 不应出现在 sitemap`);
}
for (const [href, from] of internal) {
  if (/\.(xml|txt|json|svg|png|ico|webmanifest)$/.test(href)) { if (!existsSync(join(DIST, href))) errs.push(`${from} 链接的资源不存在：${href}`); continue; }
  const p = href.endsWith('/') ? href : href + '/';
  if (!pages.has(p)) errs.push(`${from} 内部链接 404：${href}`);
}
// —— 关键词防打架：每页一个主关键词（src/data/seo-primary.json），title 必须包含，其他页 title / H1 不得包含 ——
const norm = (s: string) => s.replace(/\s+/g, '').replace(/-机场GPT$/, '').toLowerCase();
const primaryCfg = JSON.parse(readFileSync(join(process.cwd(), 'src/data/seo-primary.json'), 'utf8')).pages as Record<string, string>;
const brandNames = new Map((order as unknown as { id: string; name: string }[]).map((b) => [`/brands/${b.id}/`, b.name]));
const seen = new Map<string, { title: string; h1: string }>();
for (const f of files) {
  const url = '/' + relative(DIST, f).split(sep).join('/').replace(/index\.html$/, '');
  if (noindex.has(url) || url === '/404/' || !url.endsWith('/')) continue;
  const h = readFileSync(f, 'utf8');
  const title = norm(dec(h.match(/<title>([^<]*)<\/title>/)?.[1] ?? ''));
  const h1 = norm(dec((h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? '').replace(/<[^>]+>/g, '')));
  seen.set(url, { title, h1 });
}
const primaryOf = (url: string) => primaryCfg[url] ?? (brandNames.has(url) ? `${brandNames.get(url)}机场` : url.startsWith('/articles/') ? seen.get(url)?.title : undefined);
const owners = new Map<string, string>();
let kwChecked = 0;
for (const [url, page] of seen) {
  const p = primaryOf(url);
  if (!p) { errs.push(`${url} 未在 seo-primary.json 中登记主关键词`); continue; }
  const k = norm(p);
  if (owners.has(k)) errs.push(`主关键词“${p}”重复：${url} 与 ${owners.get(k)}`);
  owners.set(k, url);
  if (!page.title.includes(k)) errs.push(`${url} 的 title 未包含主关键词“${p}”`);
  kwChecked++;
}
for (const [k, owner] of owners) {
  if (owner.startsWith('/articles/')) continue; // 文章以整句标题为主关键词，只检查别人是否抢它的词
  for (const [url, page] of seen) {
    if (url === owner) continue;
    if (page.title.includes(k)) errs.push(`关键词打架：“${k}”属于 ${owner}，但 ${url} 的 title 也包含它`);
    if (page.h1.includes(k)) errs.push(`关键词打架：“${k}”属于 ${owner}，但 ${url} 的 H1 也包含它`);
  }
}
for (const url of Object.keys(primaryCfg)) if (!seen.has(url)) errs.push(`seo-primary.json 登记的 ${url} 不存在或为 noindex`);

const robots = readFileSync(join(DIST, 'robots.txt'), 'utf8');
if (!robots.includes(`Sitemap: ${SITE}/sitemap.xml`)) errs.push('robots.txt 缺少 Sitemap 声明');

console.log(`页面 ${files.length} · sitemap URL ${sitemapUrls.length} · noindex ${noindex.size} · 内部链接 ${internal.size} · 主关键词 ${kwChecked} 个（无打架）`);
for (const w of warns.slice(0, 30)) console.warn('⚠ ' + w);
if (warns.length > 30) console.warn(`⚠ …另有 ${warns.length - 30} 条提示`);
if (errs.length) { console.error('✗ SEO 审计失败：\n' + errs.join('\n')); process.exit(1); }
console.log('✓ SEO 审计通过');
