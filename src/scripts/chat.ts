/**
 * AI 对话面板控制器（双模式）
 * - 本地模式：浏览器内 answerLocal()，不调用任何模型，明确标记
 * - AI 模式：POST /api/chat，SSE 流式；结束后用服务端验证结果替换文本
 * 推广按钮只从 kb.links 白名单生成；AI 文本经安全 Markdown 渲染。
 */
import { loadKB, $, esc } from './kb';
import { store, uid, type Msg } from './store';
import { answerLocal, LOCAL_BADGE } from '../lib/ai/local/localAssistant';
import { renderMarkdown } from '../lib/markdown';

interface ProviderInfo { id: string; label: string; vendor: string; enabled: boolean; reason: string | null }
let modelsP: Promise<ProviderInfo[]> | null = null;
export function loadModels(): Promise<ProviderInfo[]> {
  modelsP ??= fetch('/api/models', { headers: { accept: 'application/json' } })
    .then((r) => (r.ok && (r.headers.get('content-type') || '').includes('json') ? r.json() : { providers: [] }))
    .then((j) => (j.providers || []) as ProviderInfo[])
    .catch(() => []);
  return modelsP;
}

export interface ChatExtra { brandIds?: string[]; recommendInput?: unknown; prefix?: string }
export type ChatRoot = HTMLElement & { agptExtra?: () => ChatExtra; agptSend?: (q: string) => void };

const ALL_PROVIDERS = [
  { id: 'openai', label: 'OpenAI' }, { id: 'anthropic', label: 'Claude' }, { id: 'gemini', label: 'Gemini' }, { id: 'deepseek', label: 'DeepSeek' },
];

export function initChat(root: ChatRoot) {
  const task = root.dataset.task || 'chat';
  const log = $('.ai-log', root)!;
  const ta = $<HTMLTextAreaElement>('textarea', root)!;
  const sendBtn = $<HTMLButtonElement>('[data-send]', root)!;
  const sel = $<HTMLSelectElement>('[data-model]', root);
  const status = $('[data-status]', root);
  const sideList = $('[data-history]', root);
  const persist = root.dataset.persist === 'true';
  let convo = { id: uid(), title: '', task, messages: [] as Msg[], updated: Date.now() };
  let busy = false;

  // 模型列表：未配置的模型显示“未启用”且不可选
  if (sel) {
    sel.innerHTML = `<option value="local">📚 本地资料查询（无需 API）</option>` + ALL_PROVIDERS.map((p) => `<option value="${p.id}" disabled>${p.label}（检测中…）</option>`).join('');
    loadModels().then((list) => {
      sel.innerHTML = `<option value="local">📚 本地资料查询（无需 API）</option>` + ALL_PROVIDERS.map((p) => {
        const info = list.find((x) => x.id === p.id);
        return `<option value="${p.id}" ${info?.enabled ? '' : 'disabled'}>${p.label}${info?.enabled ? '' : '（未启用）'}</option>`;
      }).join('');
      const pref = store.prefs().provider;
      if (pref && list.some((x) => x.id === pref && x.enabled)) sel.value = pref;
      updateStatus();
    });
    sel.addEventListener('change', () => { store.setPrefs({ provider: sel.value }); updateStatus(); });
  }
  function updateStatus() {
    if (!status || !sel) return;
    status.innerHTML = sel.value === 'local'
      ? '<span class="tag">本地模式 · 不调用大模型</span>'
      : `<span class="tag ai">AI 模型模式 · ${esc(sel.selectedOptions[0]?.textContent || '')}</span> <span class="small muted">提问内容会发送至所选服务商，请勿输入隐私信息</span>`;
  }
  updateStatus();

  function bubble(role: 'user' | 'bot', html = '') {
    const el = document.createElement('div');
    el.className = `msg ${role}`;
    if (role === 'user') el.textContent = html;
    else el.innerHTML = `<div class="md">${html}</div><div class="msg-meta"></div>`;
    log.append(el);
    log.scrollTop = log.scrollHeight;
    return el;
  }

  async function brandButtons(ids: string[], meta: HTMLElement) {
    if (!ids.length) return;
    const kb = await loadKB();
    for (const id of ids.slice(0, 3)) {
      const b = kb.brands.find((x) => x.id === id);
      const l = kb.links[id];
      if (!b || !l) continue;
      const wrap = document.createElement('span');
      wrap.innerHTML = `<a class="btn btn-sm" href="/brands/${b.id}/">${esc(b.name)}资料</a> <a class="btn btn-sm btn-sponsored" href="${esc(l.url)}" rel="sponsored nofollow noopener noreferrer" target="_blank"${l.warning ? ` title="⚠ ${esc(l.warning)}"` : ''}>${esc(b.name)}入口 · 推广${l.warning ? ' ⚠ 待核实' : ''}</a>`;
      meta.append(wrap);
    }
  }

  function renderHistory() {
    if (!sideList) return;
    const list = store.convos();
    sideList.innerHTML = list.length
      ? list.map((c) => `<button type="button" class="hist-item ${c.id === convo.id ? 'active' : ''}" data-cid="${c.id}"><span>${esc(c.title || '新对话')}</span><span data-del="${c.id}" title="删除" aria-label="删除对话">✕</span></button>`).join('')
      : '<p class="small muted">暂无历史，对话仅保存在本机浏览器。</p>';
  }
  sideList?.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const del = t.closest<HTMLElement>('[data-del]');
    if (del) { store.deleteConvo(del.dataset.del!); renderHistory(); e.stopPropagation(); return; }
    const item = t.closest<HTMLElement>('[data-cid]');
    if (!item) return;
    const c = store.convos().find((x) => x.id === item.dataset.cid);
    if (!c) return;
    convo = { ...c };
    log.innerHTML = '';
    for (const m of c.messages) {
      if (m.role === 'user') bubble('user', m.content);
      else bubble('bot', renderMarkdown(m.content));
    }
    renderHistory();
  });
  $('[data-new]', root)?.addEventListener('click', () => { convo = { id: uid(), title: '', task, messages: [], updated: Date.now() }; log.innerHTML = ''; renderHistory(); ta.focus(); });
  $('[data-toggle-side]', root)?.addEventListener('click', () => {
    const side = $('.ai-side', root);
    if (!side) return;
    if (window.matchMedia('(max-width: 860px)').matches) side.classList.toggle('open');
    else { side.classList.toggle('collapsed'); root.querySelector('.ai-shell')?.classList.toggle('side-collapsed'); }
  });
  renderHistory();

  function save() {
    if (!persist) return;
    convo.title ||= (convo.messages.find((m) => m.role === 'user')?.content || '新对话').slice(0, 24);
    store.saveConvo(convo);
    renderHistory();
  }

  async function sendLocal(q: string, el: HTMLElement, extra: ChatExtra) {
    const kb = await loadKB();
    const a = answerLocal(q, kb, extra.brandIds || []);
    el.querySelector('.md')!.innerHTML = renderMarkdown(a.markdown);
    const meta = el.querySelector<HTMLElement>('.msg-meta')!;
    meta.innerHTML = `<span class="tag">本地资料查询</span>${a.citations.map((c) => `<span class="tag" title="${esc(c.id)}">${esc(c.section)}${c.date ? ' · ' + esc(c.date) : ''}</span>`).join('')}`;
    await brandButtons(a.brandIds, meta);
    convo.messages.push({ role: 'assistant', content: a.markdown, mode: 'local' });
  }

  async function sendAI(provider: string, el: HTMLElement, extra: ChatExtra) {
    const md = el.querySelector<HTMLElement>('.md')!;
    const meta = el.querySelector<HTMLElement>('.msg-meta')!;
    md.classList.add('cursor');
    let text = '';
    let res: Response;
    try {
      res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ provider, task, messages: convo.messages.map(({ role, content }) => ({ role, content })), brandIds: extra.brandIds, recommendInput: extra.recommendInput }),
      });
    } catch {
      return fail('网络错误，无法连接 AI 接口。');
    }
    if (!res.ok || !(res.headers.get('content-type') || '').includes('event-stream')) {
      let msg = `AI 接口不可用（${res.status}）`;
      try { msg = (await res.json()).error || msg; } catch { /* 非 JSON */ }
      return fail(msg);
    }
    const reader = res.body!.getReader();
    const dec = new TextDecoder();
    let buf = '';
    let finalText: string | null = null;
    let citations: { n: number; section: string; date: string | null }[] = [];
    let brands: string[] = [];
    let issues: { type: string; message: string }[] = [];
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i: number;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, i);
        buf = buf.slice(i + 2);
        const ev = block.match(/^event: (\w+)/m)?.[1];
        const dataLine = block.match(/^data: (.*)$/m)?.[1];
        if (!ev || !dataLine) continue;
        const data = JSON.parse(dataLine);
        if (ev === 'meta') { citations = data.citations || []; brands = data.brandIds || []; }
        else if (ev === 'delta') { text += data.t; md.innerHTML = renderMarkdown(text); log.scrollTop = log.scrollHeight; }
        else if (ev === 'done') { finalText = data.text; brands = [...new Set([...(data.validation?.brands || []), ...brands])]; issues = data.validation?.issues || []; }
        // 中途出错时丢弃未经校验的部分回答，避免未校验的价格/链接留在页面上
        else if (ev === 'error') { return fail(data.error + (text ? '（已丢弃未完成、未经资料校验的部分回答）' : '')); }
      }
    }
    md.classList.remove('cursor');
    const out = finalText ?? text;
    md.innerHTML = renderMarkdown(out);
    const label = ALL_PROVIDERS.find((p) => p.id === provider)?.label || provider;
    meta.innerHTML = `<span class="tag ai">${esc(label)} 生成</span>` +
      (issues.length ? `<span class="tag warn" title="${esc(issues.map((x) => x.message).join('；'))}">⚠ ${issues.length} 处未通过资料校验</span>` : '<span class="tag ok">资料校验通过</span>') +
      citations.slice(0, 6).map((c) => `<span class="tag" title="引用资料 [${c.n}]">[${c.n}] ${esc(c.section)}</span>`).join('');
    await brandButtons(brands, meta);
    convo.messages.push({ role: 'assistant', content: out, mode: provider });

    function fail(msg: string, partial = '') {
      md.classList.remove('cursor');
      md.innerHTML = (partial ? renderMarkdown(partial) + '<hr>' : '') + `<p class="notice warn">${esc(msg)}</p>`;
      meta.innerHTML = '<button type="button" class="btn btn-sm" data-switch-local>切换到本地资料查询模式</button>';
      meta.querySelector('[data-switch-local]')!.addEventListener('click', () => { if (sel) { sel.value = 'local'; updateStatus(); } });
      convo.messages.pop(); // 移除失败轮次的用户消息，避免污染上下文
    }
  }

  async function send(raw?: string) {
    const extra = root.agptExtra?.() || {};
    const q = (raw ?? ta.value).trim();
    if (!q || busy) return;
    if (q.length > 2000) { bubble('bot', '<p class="notice warn">问题过长（上限 2000 字）。</p>'); return; }
    busy = true; sendBtn.disabled = true;
    ta.value = '';
    bubble('user', q);
    const content = extra.prefix ? `${extra.prefix}\n${q}` : q;
    convo.messages.push({ role: 'user', content });
    const el = bubble('bot', '<span class="muted">正在查询…</span>');
    const mode = sel?.value || 'local';
    try {
      if (mode === 'local') await sendLocal(content, el, extra);
      else await sendAI(mode, el, extra);
      save();
    } catch (e) {
      el.querySelector('.md')!.innerHTML = `<p class="notice warn">出错了：${esc(String((e as Error).message || e))}</p>`;
    } finally {
      busy = false; sendBtn.disabled = false; ta.focus();
      log.scrollTop = log.scrollHeight;
    }
  }
  root.agptSend = (q) => send(q);
  sendBtn.addEventListener('click', () => send());
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(200, ta.scrollHeight) + 'px'; });
  root.querySelectorAll<HTMLElement>('[data-ask]').forEach((c) => c.addEventListener('click', () => send(c.dataset.ask)));
  const initial = new URLSearchParams(location.search).get('q');
  // 只预填输入框，不自动发送（避免打开页面即产生付费 AI 请求）
  if (initial && root.dataset.autoq === 'true') { ta.value = initial.slice(0, 2000); ta.dispatchEvent(new Event('input')); }
  void LOCAL_BADGE;
}

document.querySelectorAll<ChatRoot>('[data-chat]').forEach(initChat);
