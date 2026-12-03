/**
 * IndexNow 提交（Bing 等）。默认 dry-run，只打印将要提交的 URL；加 --submit 才真正发送。
 *   INDEXNOW_KEY=xxxx node scripts/indexnow.ts [--submit] [--only=/brands/,/articles/]
 * 前提：构建时已设置相同的 INDEXNOW_KEY，postbuild 会写出 dist/<key>.txt 作为 keyLocation。
 * 提交成功只表示通知已送达，不代表已收录或已有排名。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SITE = 'https://jichanggpt.blog';
const HOST = 'jichanggpt.blog';
const key = process.env.INDEXNOW_KEY || '';
const submit = process.argv.includes('--submit');
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',').filter(Boolean) ?? [];

if (!/^[A-Za-z0-9-]{8,128}$/.test(key)) { console.error('INDEXNOW_KEY 未设置或格式不合法（8–128 位字母数字或 -）'); process.exit(1); }
const DIST = join(process.cwd(), 'dist');
if (!existsSync(join(DIST, `${key}.txt`))) { console.error(`dist/${key}.txt 不存在：请用相同的 INDEXNOW_KEY 重新构建`); process.exit(1); }

const urls: string[] = [];
for (const f of readdirSync(DIST).filter((f) => /^sitemap-.*\.xml$/.test(f)))
  for (const m of readFileSync(join(DIST, f), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)) urls.push(m[1]);
const list = [...new Set(urls)].filter((u) => !only.length || only.some((p) => u.startsWith(SITE + p))).slice(0, 10000);

console.log(`待提交 ${list.length} 个 URL${submit ? '' : '（dry-run，未发送；加 --submit 发送）'}`);
if (!submit) { list.slice(0, 20).forEach((u) => console.log('  ' + u)); process.exit(0); }

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: HOST, key, keyLocation: `${SITE}/${key}.txt`, urlList: list }),
});
console.log(`IndexNow 响应：HTTP ${res.status}（200/202 表示已接收通知，不代表已收录）`);
if (res.status >= 400) process.exit(1);
