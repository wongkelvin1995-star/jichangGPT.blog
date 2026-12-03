import { defineConfig } from 'astro/config';

// 机场 GPT：静态 SEO 内容（SSG）与动态 AI 接口（functions/api，Cloudflare Pages Functions）相互独立。
export default defineConfig({
  site: 'https://jichanggpt.blog',
  trailingSlash: 'always',
  output: 'static',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  compressHTML: true,
  devToolbar: { enabled: false },
  prefetch: false,
});
