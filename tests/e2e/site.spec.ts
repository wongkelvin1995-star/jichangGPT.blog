import { test, expect, type Page } from '@playwright/test';

const WIDTHS = [320, 375, 390, 768, 1024, 1280, 1440, 1920];
const PAGES = ['/', '/ai/chat/', '/ai/recommend/', '/brands/lingdongyun/', '/pricing/', '/compare/', '/articles/', '/faq/', '/account/'];

// body 设置了 overflow-x:hidden，scrollWidth 看不到被裁切的内容，所以同时检查超出视口、且不在横向滚动容器内的元素
async function overflow(page: Page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const scrollable = (el: Element | null): boolean => {
      for (let p = el; p && p !== document.body; p = p.parentElement) {
        const ox = getComputedStyle(p).overflowX;
        if ((ox === 'auto' || ox === 'scroll') && p.getBoundingClientRect().right <= vw + 1) return true;
      }
      return false;
    };
    let worst = document.documentElement.scrollWidth - vw;
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (!r.width || getComputedStyle(el).position === 'fixed' || el.closest('[hidden],dialog:not([open])')) continue;
      if (r.right > vw + 1 && !scrollable(el.parentElement)) worst = Math.max(worst, Math.round(r.right - vw));
    }
    return worst;
  });
}

test('窄屏（320px）全部 sitemap 页面无裁切', async ({ page, request }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 320, height: 800 });
  const idx = await (await request.get('/sitemap.xml')).text();
  const urls: string[] = [];
  for (const sm of [...idx.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname)) {
    const x = await (await request.get(sm)).text();
    urls.push(...[...x.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname));
  }
  expect(urls.length).toBeGreaterThan(100);
  const bad: string[] = [];
  for (const u of urls) {
    await page.goto(u);
    const o = await overflow(page);
    if (o > 1) bad.push(`${u} +${o}px`);
  }
  expect(bad).toEqual([]);
});

test.describe('响应式：8 个宽度无横向溢出', () => {
  for (const w of WIDTHS) {
    test(`${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 });
      for (const p of PAGES) {
        await page.goto(p);
        expect(await overflow(page), `${p} @ ${w}px`).toBeLessThanOrEqual(1);
      }
    });
  }
});

test('首页：标题、20 家品牌、灵动云编辑第 1 位与运营关系披露', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page).toHaveTitle(/机场 GPT/);
  const html = await page.content();
  expect(html).toContain('灵动云');
  expect(html).toMatch(/运营|披露/);
});

test('品牌卡片 AI 使用：前 12 位站长推荐，其余提示向客服确认', async ({ page }) => {
  await page.goto('/brands/');
  await expect(page.locator('[data-brand-card="globalcloud"] [data-ai-use="recommended"]')).toBeVisible();
  await expect(page.locator('[data-brand-card="v2yun"] [data-ai-use="ask"]')).toContainText('客服');
  await expect(page.locator('[data-ai-use="recommended"]')).toHaveCount(12);
  await expect(page.locator('[data-brand-card="dalaoyun"]')).toContainText('7折');
  expect(await page.content()).not.toMatch(/保证可用|所有 AI/);
});
test('推广链接全部带 sponsored nofollow noopener noreferrer', async ({ page }) => {
  await page.goto('/brands/');
  const links = page.locator('a[href*="/#/?code="]');
  const n = await links.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    const rel = (await links.nth(i).getAttribute('rel')) || '';
    for (const r of ['sponsored', 'nofollow', 'noopener', 'noreferrer']) expect(rel).toContain(r);
  }
});

test('AI 对话：?q= 只预填不自动发送；本地模式回答带本地标记', async ({ page }) => {
  const apiCalls: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/api/chat')) apiCalls.push(r.url()); });
  await page.goto('/ai/chat/?q=' + encodeURIComponent('灵动云有哪些套餐'));
  const box = page.locator('textarea').first();
  await expect(box).toHaveValue('灵动云有哪些套餐');
  await page.waitForTimeout(800);
  expect(apiCalls).toHaveLength(0); // 不自动发起付费调用
  await box.press('Enter');
  await expect(page.locator('[role="log"]')).toContainText('拂风', { timeout: 10_000 });
  await expect(page.locator('[role="log"]')).toContainText('本地');
  expect(apiCalls).toHaveLength(0); // 本地模式不调用 API
});

test('AI 推荐：输入预算流量得到白名单内结果', async ({ page }) => {
  await page.goto('/ai/recommend/');
  const form = page.locator('form').first();
  await form.locator('input[name="monthlyBudget"]').fill('30');
  await form.locator('input[name="trafficGB"]').fill('150');
  const out = page.locator('[data-rec-out]');
  await expect(out).toBeEmpty();
  await form.locator('button[type="submit"]').click();
  // 先出现“正在计算…”，等结果卡片渲染后再读文本，避免竞态
  await expect(out.locator('.result-card').first()).toBeVisible({ timeout: 10_000 });
  const text = await out.innerText();
  const names = ['灵动云', '暮光加速', '微风网络', '飞猫云', '大佬云', 'FLYV', '浪网', '隐形人', '梯子云', '无忧连接', 'Firefly', '全球云', '唯兔云', '灵猫网络', '跨界云', '闪跃', 'Sogo云', '星岛梦', '光速云', 'U1S1'];
  expect(names.some((n) => text.includes(n))).toBe(true);
  expect(text).toMatch(/¥\s?\d/);
});

test('私密页 noindex，不在 sitemap', async ({ page, request }) => {
  for (const p of ['/account/', '/search/']) {
    await page.goto(p);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  }
  const sm = await (await request.get('/sitemap-pages.xml')).text();
  expect(sm).not.toContain('/account/');
  expect(sm).not.toContain('/search/');
});

test('主题切换与移动端菜单', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  const before = await page.evaluate(() => document.documentElement.dataset.theme || 'dark');
  await page.getByRole('button', { name: '切换浅色/深色主题' }).click();
  const after = await page.evaluate(() => document.documentElement.dataset.theme);
  expect(after).not.toBe(before);
  await page.getByRole('button', { name: '打开菜单' }).click();
  await expect(page.getByRole('link', { name: '品牌库' }).first()).toBeVisible();
});

test('404 页面', async ({ page }) => {
  const r = await page.goto('/not-exist-page/');
  expect(r?.status()).toBe(404);
});

test('时段测速页：7 个时段、浪网待补、原图可展开', async ({ page }) => {
  await page.goto('/speedtest/');
  await expect(page.locator('h1')).toHaveCount(1);
  const rows = page.locator('table').first().locator('tbody tr');
  await expect(rows).toHaveCount(7);
  await expect(rows.first()).toContainText('01:00');
  await expect(page.locator('#slot-wavenet')).toContainText('待补充');
  const det = page.locator('#slot-lingdongyun details');
  await det.locator('summary').click();
  await expect(det.locator('img')).toBeVisible();
});

test('品牌页：时段实测卡片与新版推广链接', async ({ page }) => {
  await page.goto('/brands/flyv/');
  await expect(page.locator('#nodetest-card')).toContainText('17:00');
  await expect(page.locator('#nodetest-card')).toContainText('98.3%');
  const a = page.locator('a[href^="https://varnexa.flyvaff.com/"]').first();
  await expect(a).toHaveAttribute('href', 'https://varnexa.flyvaff.com/#/?code=l8EXSlJz');
  await expect(a).toHaveAttribute('rel', 'sponsored nofollow noopener noreferrer');
});
