/**
 * /api/chat 处理器：请求验证 → 模型白名单 → 敏感信息拦截 → 限流/额度 → 机器人验证（可选）
 * → RAG 上下文 → 流式输出（SSE）→ 回答验证 → 用量记录。
 * 平台无关：Cloudflare Pages Functions 只做薄包装（functions/api/chat.ts）。
 */
import { getProvider, ProviderError, type Env, type ChatMessage } from '../ai/providers';
import { TASKS, buildSystem, type TaskId } from '../ai/prompts/tasks';
import { buildContext, validationData } from '../ai/retrieval/context';
import { validateAnswer } from '../ai/validation/validate';
import { recommend, validateInput } from '../recommendation/engine';
import { brands, plansByBrand, couponByBrand } from '../data';
import { readConfig, findSensitive, checkRate, hashIp, estimateTokens, addTokens, verifyTurnstile, redact, type KVLike, MemoryKV } from './guard';

const memoryKV = new MemoryKV();
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });

export interface HandlerDeps { env: Env; kv?: KVLike; ip: string; fetchImpl?: typeof fetch; log?: (msg: string) => void }

export async function handleChat(request: Request, deps: HandlerDeps): Promise<Response> {
  const { env } = deps;
  const kv = deps.kv ?? memoryKV;
  const log = deps.log ?? ((m: string) => console.log(m));
  const cfg = readConfig(env);
  if (request.method !== 'POST') return json({ error: '仅支持 POST' }, 405);
  if (!cfg.enabled) return json({ error: 'AI 模型模式未启用，请使用本地资料查询模式', mode: 'local' }, 503);

  const MAX_BODY = 64_000;
  if (Number(request.headers.get('content-length') || 0) > MAX_BODY) return json({ error: '请求内容过大' }, 413);
  let body: Record<string, unknown>;
  try {
    // 无 content-length（分块传输）时也按实际字节数限制
    const text = await request.text();
    if (new TextEncoder().encode(text).length > MAX_BODY) return json({ error: '请求内容过大' }, 413);
    body = JSON.parse(text);
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('not object');
  } catch { return json({ error: '请求格式错误' }, 400); }

  const provider = getProvider(String(body.provider || ''));
  if (!provider) return json({ error: '不支持的模型服务' }, 400);
  if (!provider.isConfigured(env)) return json({ error: `${provider.label} 未在服务端配置，当前不可用`, mode: 'local' }, 503);

  const taskId = String(body.task || 'chat');
  if (!Object.hasOwn(TASKS, taskId)) return json({ error: '未知的 AI 工具' }, 400);
  const task = TASKS[taskId as TaskId];

  const raw = Array.isArray(body.messages) ? body.messages : [];
  const messages: ChatMessage[] = raw
    .filter((m): m is ChatMessage => !!m && typeof m === 'object' && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-10)
    .map((m) => ({ role: m.role, content: m.content.slice(0, cfg.maxInputChars * 2) }));
  // 截断后历史须以 user 开头（部分服务商拒绝以 assistant 开头的对话）
  while (messages.length && messages[0].role !== 'user') messages.shift();
  const last = messages[messages.length - 1];
  if (!last || last.role !== 'user' || !last.content.trim()) return json({ error: '请输入问题' }, 400);
  if (last.content.length > cfg.maxInputChars) return json({ error: `问题过长（上限 ${cfg.maxInputChars} 字）` }, 400);
  const sensitive = messages.map((m) => findSensitive(m.content)).find(Boolean);
  if (sensitive) return json({ error: `检测到疑似${sensitive}，为保护你的隐私已拒绝发送到外部 AI 服务。请删除后重试，并尽快重置相关凭据。` }, 400);

  if (cfg.turnstileSecret) {
    const ok = await verifyTurnstile(cfg.turnstileSecret, body.turnstileToken, deps.ip, deps.fetchImpl);
    if (!ok) return json({ error: '机器人验证未通过' }, 403);
  }
  // 输入校验放在限流计数之前，无效请求不消耗额度
  let recInput: ReturnType<typeof validateInput> | null = null;
  if (task.id === 'recommend' || task.id === 'reports') {
    recInput = validateInput(body.recommendInput);
    if (!recInput.ok) return json({ error: recInput.error }, 400);
  }
  const ipHash = await hashIp(deps.ip || 'unknown');
  let limited: string | null;
  try { limited = await checkRate(kv, ipHash, cfg); } catch (e) {
    log(`[ai] kv error ${redact(String((e as Error)?.message || e))}`);
    return json({ error: '额度服务暂时不可用，请使用本地资料查询模式', mode: 'local' }, 503);
  }
  if (limited) return json({ error: limited, mode: 'local' }, 429);

  // 上下文
  const brandHint = Array.isArray(body.brandIds) ? body.brandIds.filter((x): x is string => typeof x === 'string').slice(0, 4) : [];
  const ctx = buildContext(task, messages.filter((m) => m.role === 'user').slice(-2).map((m) => m.content).join('\n'), brandHint);
  let extra = '';
  if (recInput?.ok) {
    const r = recommend({ brands, plans: plansByBrand, coupons: couponByBrand }, recInput.value);
    extra = `<推荐结果>\n${JSON.stringify({
      results: r.results.map((c) => ({ brand: c.brandName, plan: c.plan.name, traffic: c.plan.trafficText, cycle: c.cycle, price: c.price, perMonth: c.perMonth, score: c.score, reasons: c.reasons, unmet: c.unmet, limits: c.limits.slice(0, 2) })),
      alternatives: r.alternatives.slice(0, 3).map((c) => ({ brand: c.brandName, plan: c.plan.name, cycle: c.cycle, price: c.price })),
      notice: r.notice,
    })}\n</推荐结果>`;
  }
  const system = buildSystem(task, ctx.text, extra);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
  const enc = new TextEncoder();
  const send = (ctrl: ReadableStreamDefaultController, event: string, data: unknown) =>
    ctrl.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));

  const stream = new ReadableStream({
    async start(ctrl) {
      let full = '';
      const started = Date.now();
      send(ctrl, 'meta', { provider: provider.id, label: provider.label, citations: ctx.citations, brandIds: ctx.brandIds, task: task.id });
      try {
        for await (const t of provider.stream({ system, messages, maxTokens: cfg.maxOutputTokens, signal: controller.signal }, env, deps.fetchImpl)) {
          full += t;
          send(ctrl, 'delta', { t });
          if (full.length > cfg.maxOutputTokens * 4) break;
        }
        const v = validateAnswer(full, validationData());
        send(ctrl, 'done', { validation: { ok: v.ok, issues: v.issues, brands: v.brands }, text: v.text });
      } catch (e) {
        const aborted = controller.signal.aborted;
        const msg = aborted ? '模型响应超时，请稍后重试或切换本地模式' : e instanceof ProviderError ? `${e.message}，请稍后重试或切换本地模式` : 'AI 服务暂时不可用';
        send(ctrl, 'error', { error: msg, mode: 'local' });
        log(`[ai] error provider=${provider.id} task=${task.id} ${redact(String((e as Error)?.message || e))}`);
      } finally {
        clearTimeout(timer);
        const used = estimateTokens(system) + estimateTokens(messages.map((m) => m.content).join('')) + estimateTokens(full);
        await addTokens(kv, used).catch(() => {});
        log(`[ai] provider=${provider.id} task=${task.id} ip=${ipHash} tokens≈${used} ms=${Date.now() - started}`);
        ctrl.close();
      }
    },
    cancel() { controller.abort(); clearTimeout(timer); },
  });
  return new Response(stream, {
    headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'x-content-type-options': 'nosniff' },
  });
}
