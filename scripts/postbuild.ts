/** 构建后检查：关键文件存在、页面数量、无前端泄露的密钥特征。失败时以非零退出。 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DIST = join(process.cwd(), 'dist');
// IndexNow keyLocation：仅当构建环境设置了 INDEXNOW_KEY 时写出 /<key>.txt（密钥本身按协议是公开的）
const ink = process.env.INDEXNOW_KEY;
if (ink) {
  if (!/^[A-Za-z0-9-]{8,128}$/.test(ink)) { console.error('INDEXNOW_KEY 格式不合法'); process.exit(1); }
  writeFileSync(join(DIST, `${ink}.txt`), ink);
  console.log(`✓ 已写出 IndexNow key 文件 /${ink}.txt`);
}
const must = ['index.html', 'robots.txt', 'sitemap.xml', 'sitemap-brands.xml', 'sitemap-articles.xml', 'sitemap-ai-platforms.xml', 'sitemap-tools.xml', 'sitemap-guides.xml', 'rss.xml', 'llms.txt', '404.html', 'data/kb.json', '_headers', 'og-default.png', 'favicon.svg'];
const problems: string[] = [];
for (const f of must) if (!existsSync(join(DIST, f))) problems.push(`缺少 ${f}`);

let html = 0;
const leak = /sk-[A-Za-z0-9_-]{20,}|sk-ant-[A-Za-z0-9]|AIza[0-9A-Za-z_-]{30,}|OPENAI_API_KEY=|ANTHROPIC_API_KEY=/;
function walk(d: string) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(html|js|json|txt|xml)$/.test(f)) {
      if (f.endsWith('.html')) html++;
      if (leak.test(readFileSync(p, 'utf8'))) problems.push(`疑似密钥泄露：${p}`);
    }
  }
}
walk(DIST);
console.log(`✓ postbuild：${html} 个 HTML 页面`);
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
