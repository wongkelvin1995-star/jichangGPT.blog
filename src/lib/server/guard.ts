/** 服务端成本控制、限流、输入校验与日志脱敏（与运行平台无关，便于单元测试）。 */
import type { Env } from '../ai/providers';

export interface AIConfig {
  enabled: boolean;
  dailyTokenLimit: number;
  maxOutputTokens: number;
  timeoutMs: number;
  ratePerMinute: number;
  maxInputChars: number;
  dailyRequestLimit: number;
  turnstileSecret: string | null;
}

const int = (v: string | undefined, def: number, min: number, max: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= min ? Math.min(max, Math.floor(n)) : def;
};

export function readConfig(env: Env): AIConfig {
  return {
    enabled: env.AI_ENABLED === 'true',
    dailyTokenLimit: int(env.AI_DAILY_TOKEN_LIMIT, 200000, 1000, 50_000_000),
    maxOutputTokens: int(env.AI_MAX_OUTPUT_TOKENS, 900, 64, 4000),
    timeoutMs: int(env.AI_REQUEST_TIMEOUT_MS, 30000, 3000, 120000),
    ratePerMinute: int(env.AI_RATE_LIMIT_PER_MINUTE, 6, 1, 120),
    maxInputChars: int(env.AI_MAX_INPUT_CHARS, 2000, 100, 8000),
    dailyRequestLimit: int(env.AI_DAILY_REQUEST_LIMIT, 500, 1, 1_000_000),
    turnstileSecret: env.TURNSTILE_SECRET_KEY?.trim() || null,
  };
}

/** 识别不应发送给第三方模型的敏感内容 */
const SENSITIVE: [RegExp, string][] = [
  [/\bsk-[A-Za-z0-9_-]{16,}/, 'API Key'],
  [/\bsk-ant-[A-Za-z0-9_-]{10,}/, 'API Key'],
  [/AIza[0-9A-Za-z_-]{30,}/, 'API Key'],
  [/(?:vmess|vless|trojan|ss|ssr|hysteria2?|tuic):\/\/\S+/i, '节点/订阅链接'],
  [/https?:\/\/\S*(?:\/api\/v1\/client\/subscribe|[?&]token=|\/sub\/|\/link\/)\S*/i, '订阅链接'],
  [/(?:密码|password)\s*[:：=]\s*\S+/i, '账号密码'],
];

export function findSensitive(text: string): string | null {
  for (const [re, label] of SENSITIVE) if (re.test(text)) return label;
  return null;
}

export function redact(text: string): string {
  let t = text;
  for (const [re] of SENSITIVE) t = t.replace(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'), '[REDACTED]');
  return t;
}

/** 简单 KV 接口：Cloudflare KV 兼容（get/put with expirationTtl），未绑定时退化为内存 */
export interface KVLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
}

export class MemoryKV implements KVLike {
  private m = new Map<string, { v: string; exp: number }>();
  async get(k: string) {
    const e = this.m.get(k);
    if (!e) return null;
    if (e.exp && e.exp < Date.now()) { this.m.delete(k); return null; }
    return e.v;
  }
  async put(k: string, v: string, o?: { expirationTtl?: number }) {
    this.m.set(k, { v, exp: o?.expirationTtl ? Date.now() + o.expirationTtl * 1000 : 0 });
  }
}

const today = () => new Date().toISOString().slice(0, 10);

export async function hashIp(ip: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('agpt:' + ip));
  return [...new Uint8Array(buf)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function checkRate(kv: KVLike, ipHash: string, cfg: AIConfig): Promise<string | null> {
  const minute = Math.floor(Date.now() / 60000);
  const k = `rl:${ipHash}:${minute}`;
  const dk = `req:${today()}`;
  // 先完成全部检查再计数，被拒绝的请求不消耗额度。
  // 注意：KV 的读-写不是原子操作，高并发下计数可能略超上限（见 AI_COST_CONTROL.md）。
  const [n, dn, tk] = await Promise.all([kv.get(k), kv.get(dk), kv.get(`tok:${today()}`)]).then((a) => a.map((v) => Number(v || 0)));
  if (n >= cfg.ratePerMinute) return '请求过于频繁，请一分钟后再试';
  if (dn >= cfg.dailyRequestLimit) return '今日 AI 模型额度已用完，请切换到本地资料查询模式';
  if (tk >= cfg.dailyTokenLimit) return '今日 AI Token 预算已用完，请切换到本地资料查询模式';
  await Promise.all([kv.put(k, String(n + 1), { expirationTtl: 120 }), kv.put(dk, String(dn + 1), { expirationTtl: 172800 })]);
  return null;
}

/** 粗略 token 估算：中文约 1 字≈1 token，英文约 4 字符≈1 token */
export const estimateTokens = (s: string) => Math.ceil((s.match(/[一-鿿]/g)?.length || 0) + (s.replace(/[一-鿿]/g, '').length / 4));

export async function addTokens(kv: KVLike, n: number) {
  const k = `tok:${today()}`;
  const cur = Number((await kv.get(k)) || 0);
  await kv.put(k, String(cur + n), { expirationTtl: 172800 });
}

export async function verifyTurnstile(secret: string, token: unknown, ip: string, f: typeof fetch = fetch): Promise<boolean> {
  if (typeof token !== 'string' || !token) return false;
  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  body.append('remoteip', ip);
  try {
    const r = await f('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const j = (await r.json()) as { success?: boolean };
    return j.success === true;
  } catch { return false; }
}
