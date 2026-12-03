// Cloudflare Pages Function: POST /api/chat —— 流式 AI 回答（SSE）
import { handleChat } from '../../src/lib/server/chatHandler';
import type { KVLike } from '../../src/lib/server/guard';

interface Ctx { request: Request; env: Record<string, unknown> & { AI_KV?: KVLike } }

export const onRequest = async ({ request, env }: Ctx): Promise<Response> => {
  const strEnv = Object.fromEntries(Object.entries(env).filter(([, v]) => typeof v === 'string')) as Record<string, string>;
  return handleChat(request, { env: strEnv, kv: env.AI_KV, ip: request.headers.get('cf-connecting-ip') || '0.0.0.0' });
};
