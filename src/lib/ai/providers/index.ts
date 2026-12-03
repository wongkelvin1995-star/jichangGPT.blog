/**
 * AIProviderAdapter：统一多模型接口。
 * 模型名称一律来自服务端环境变量（*_MODEL），代码不硬编码任何模型版本；
 * 接口路径与请求格式依据各服务商官方 API 文档（部署前请再次核实，见 AI_PROVIDER_SETUP.md）。
 */
export interface ChatMessage { role: 'user' | 'assistant'; content: string }
export interface StreamRequest { system: string; messages: ChatMessage[]; maxTokens: number; signal: AbortSignal }
export type Env = Record<string, string | undefined>;

export interface AIProviderAdapter {
  id: 'openai' | 'anthropic' | 'gemini' | 'deepseek';
  label: string;
  vendor: string;
  stage: 1 | 2;
  isConfigured(env: Env): boolean;
  model(env: Env): string;
  stream(req: StreamRequest, env: Env, fetchImpl?: typeof fetch): AsyncGenerator<string>;
}

export class ProviderError extends Error {
  status: number;
  constructor(message: string, status = 502) { super(message); this.status = status; }
}

/** 通用 SSE 解析：逐个产出 data: 行内容 */
export async function* sseData(res: Response): AsyncGenerator<string> {
  if (!res.body) return;
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).replace(/\r$/, '');
      buf = buf.slice(i + 1);
      if (line.startsWith('data:')) yield line.slice(5).trim();
    }
  }
  if (buf.startsWith('data:')) yield buf.slice(5).trim();
}

async function ensureOk(res: Response, vendor: string) {
  if (res.ok) return;
  // 不把上游错误正文（可能含账户信息）透传给用户，只记录状态码
  throw new ProviderError(`${vendor} 接口返回 ${res.status}`, res.status === 429 ? 429 : 502);
}

const has = (v?: string) => !!v && v.trim().length > 0;

function openAICompatible(id: 'openai' | 'deepseek', label: string, vendor: string, stage: 1 | 2, url: string, keyVar: string, modelVar: string, tokenParam: string): AIProviderAdapter {
  return {
    id, label, vendor, stage,
    isConfigured: (env) => has(env[keyVar]) && has(env[modelVar]),
    model: (env) => (env[modelVar] || '').trim(),
    async *stream(req, env, f = fetch) {
      const res = await f(url, {
        method: 'POST',
        signal: req.signal,
        headers: { 'content-type': 'application/json', authorization: `Bearer ${env[keyVar]}` },
        body: JSON.stringify({
          model: (env[modelVar] || '').trim(),
          stream: true,
          [tokenParam]: req.maxTokens,
          messages: [{ role: 'system', content: req.system }, ...req.messages],
        }),
      });
      await ensureOk(res, vendor);
      for await (const data of sseData(res)) {
        if (data === '[DONE]') return;
        try {
          const j = JSON.parse(data);
          const t = j.choices?.[0]?.delta?.content;
          if (typeof t === 'string' && t) yield t;
        } catch { /* 忽略非 JSON 心跳 */ }
      }
    },
  };
}

export const openai = openAICompatible('openai', 'OpenAI', 'OpenAI', 1, 'https://api.openai.com/v1/chat/completions', 'OPENAI_API_KEY', 'OPENAI_MODEL', 'max_completion_tokens');
export const deepseek = openAICompatible('deepseek', 'DeepSeek', 'DeepSeek', 2, 'https://api.deepseek.com/chat/completions', 'DEEPSEEK_API_KEY', 'DEEPSEEK_MODEL', 'max_tokens');

export const anthropic: AIProviderAdapter = {
  id: 'anthropic', label: 'Claude', vendor: 'Anthropic', stage: 1,
  isConfigured: (env) => has(env.ANTHROPIC_API_KEY) && has(env.ANTHROPIC_MODEL),
  model: (env) => (env.ANTHROPIC_MODEL || '').trim(),
  async *stream(req, env, f = fetch) {
    const res = await f('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: req.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY || '', 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: (env.ANTHROPIC_MODEL || '').trim(), max_tokens: req.maxTokens, system: req.system, messages: req.messages, stream: true }),
    });
    await ensureOk(res, 'Anthropic');
    for await (const data of sseData(res)) {
      try {
        const j = JSON.parse(data);
        if (j.type === 'content_block_delta' && j.delta?.type === 'text_delta') yield j.delta.text as string;
        if (j.type === 'error') throw new ProviderError('Anthropic 流式响应错误');
        if (j.type === 'message_stop') return;
      } catch (e) { if (e instanceof ProviderError) throw e; }
    }
  },
};

export const gemini: AIProviderAdapter = {
  id: 'gemini', label: 'Gemini', vendor: 'Google', stage: 2,
  isConfigured: (env) => has(env.GEMINI_API_KEY) && has(env.GEMINI_MODEL),
  model: (env) => (env.GEMINI_MODEL || '').trim(),
  async *stream(req, env, f = fetch) {
    const model = encodeURIComponent((env.GEMINI_MODEL || '').trim());
    const res = await f(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, {
      method: 'POST',
      signal: req.signal,
      headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY || '' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: req.system }] },
        contents: req.messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: req.maxTokens },
      }),
    });
    await ensureOk(res, 'Google Gemini');
    for await (const data of sseData(res)) {
      try {
        const j = JSON.parse(data);
        for (const p of j.candidates?.[0]?.content?.parts || []) if (typeof p.text === 'string') yield p.text;
      } catch { /* ignore */ }
    }
  },
};

export const PROVIDERS: AIProviderAdapter[] = [openai, anthropic, gemini, deepseek];
export const getProvider = (id: string) => PROVIDERS.find((p) => p.id === id);

export function providerStatus(env: Env) {
  const enabled = env.AI_ENABLED === 'true';
  return PROVIDERS.map((p) => ({
    id: p.id,
    label: p.label,
    vendor: p.vendor,
    stage: p.stage,
    enabled: enabled && p.isConfigured(env),
    reason: !enabled ? 'AI_ENABLED 未开启' : p.isConfigured(env) ? null : '服务端未配置 API Key 或模型名称',
  }));
}
