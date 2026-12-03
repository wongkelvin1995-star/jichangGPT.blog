/** 生成默认社交分享图 public/og-default.png（1200×630），需已安装 Playwright Chromium。 */
import { chromium } from '@playwright/test';
import { join } from 'node:path';

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;width:1200px;height:630px;background:radial-gradient(circle at 80% 10%,#1d3b5a 0,#0b1220 55%);font-family:"Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif;color:#e6edf6;display:flex;flex-direction:column;justify-content:center;padding:0 90px;box-sizing:border-box}
.tag{color:#4ade80;font-size:26px;letter-spacing:4px;font-weight:700}
h1{font-size:96px;margin:18px 0 10px;font-weight:800}
h1 span{background:linear-gradient(90deg,#5eead4,#60a5fa);-webkit-background-clip:text;color:transparent}
p{font-size:36px;color:#9fb0c6;margin:0 0 40px}
.chips{display:flex;gap:16px}.chips div{border:2px solid #2b3b52;border-radius:999px;padding:10px 24px;font-size:26px;color:#cbd5e1}
</style></head><body>
<div class="tag">AIRPORT GPT · AI INTELLIGENCE</div>
<h1>机场 <span>GPT</span></h1>
<p>AI 智能机场推荐 · 品牌问答 · 套餐分析</p>
<div class="chips"><div>20家品牌资料库</div><div>可解释推荐</div><div>价格可追溯</div></div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.screenshot({ path: join(process.cwd(), 'public/og-default.png') });
await browser.close();
console.log('✓ public/og-default.png');
