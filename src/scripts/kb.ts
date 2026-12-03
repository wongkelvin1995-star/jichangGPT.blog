import type { LocalKB } from '../lib/ai/local/localAssistant';

let p: Promise<LocalKB> | null = null;
/** 按需加载浏览器本地知识库（静态文件，不产生任何 AI 费用） */
export function loadKB(): Promise<LocalKB> {
  p ??= fetch('/data/kb.json', { cache: 'force-cache' }).then((r) => {
    if (!r.ok) throw new Error('知识库加载失败');
    return r.json();
  });
  return p;
}

export const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
export const $$ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const qs = (k: string) => new URLSearchParams(location.search).get(k);
