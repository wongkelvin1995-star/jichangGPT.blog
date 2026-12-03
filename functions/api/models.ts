// Cloudflare Pages Function: GET /api/models —— 返回各模型服务启用状态（不返回密钥或模型名称以外的配置）
import { providerStatus } from '../../src/lib/ai/providers';

export const onRequestGet = async ({ env }: { env: Record<string, unknown> }): Promise<Response> => {
  const strEnv = Object.fromEntries(Object.entries(env).filter(([, v]) => typeof v === 'string')) as Record<string, string>;
  return new Response(JSON.stringify({ aiEnabled: strEnv.AI_ENABLED === 'true', providers: providerStatus(strEnv), turnstileSiteKey: strEnv.PUBLIC_TURNSTILE_SITE_KEY || null }), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60', 'x-robots-tag': 'noindex' },
  });
};
