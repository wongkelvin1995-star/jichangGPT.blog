import { defineConfig, devices } from '@playwright/test';

// 需先 npm run build。Pages Functions 不在静态预览中运行，/api/* 为 404，前端应回退本地模式。
// 已有 astro preview 在运行时（Astro 同一项目只允许一个预览进程），设置 E2E_BASE_URL 复用它，例如：
//   $env:E2E_BASE_URL='http://localhost:4400'; npx playwright test
const external = process.env.E2E_BASE_URL;
const PORT = 4410;
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: external || `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  webServer: external ? undefined : { command: `npx astro preview --port ${PORT}`, port: PORT, reuseExistingServer: true, timeout: 60_000 },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
