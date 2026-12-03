/**
 * 本地存储（localStorage）：只保存非敏感数据——对话、收藏、对比、报告、偏好。
 * 不上传服务器、不进入搜索引擎；可在 /account/ 一键清除。
 */
export interface Msg { role: 'user' | 'assistant'; content: string; mode?: string }
export interface Convo { id: string; title: string; task: string; messages: Msg[]; updated: number }
export interface Report { id: string; title: string; markdown: string; created: number }

const K = { convos: 'agpt:convos', fav: 'agpt:fav', compare: 'agpt:compare', reports: 'agpt:reports', prefs: 'agpt:prefs', history: 'agpt:compare-history' };

function get<T>(k: string, def: T): T {
  try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : def; } catch { return def; }
}
function set(k: string, v: unknown) {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 存储已满或被禁用 */ }
  window.dispatchEvent(new CustomEvent('agpt:store', { detail: k }));
}

export const store = {
  keys: K,
  convos: () => get<Convo[]>(K.convos, []),
  saveConvo(c: Convo) {
    const all = store.convos().filter((x) => x.id !== c.id);
    all.unshift({ ...c, messages: c.messages.slice(-30), updated: Date.now() });
    set(K.convos, all.slice(0, 50));
  },
  deleteConvo(id: string) { set(K.convos, store.convos().filter((x) => x.id !== id)); },
  favs: () => get<string[]>(K.fav, []),
  toggleFav(key: string): boolean {
    const f = store.favs();
    const on = !f.includes(key);
    set(K.fav, on ? [key, ...f].slice(0, 200) : f.filter((x) => x !== key));
    return on;
  },
  compare: () => get<string[]>(K.compare, []),
  setCompare(ids: string[]) { set(K.compare, [...new Set(ids)].slice(0, 4)); },
  compareHistory: () => get<{ ids: string[]; at: number }[]>(K.history, []),
  pushCompareHistory(ids: string[]) { set(K.history, [{ ids, at: Date.now() }, ...store.compareHistory()].slice(0, 20)); },
  reports: () => get<Report[]>(K.reports, []),
  saveReport(r: Report) { set(K.reports, [r, ...store.reports().filter((x) => x.id !== r.id)].slice(0, 30)); },
  deleteReport(id: string) { set(K.reports, store.reports().filter((x) => x.id !== id)); },
  prefs: () => get<{ provider?: string }>(K.prefs, {}),
  setPrefs(p: { provider?: string }) { set(K.prefs, { ...store.prefs(), ...p }); },
  clearAll() { for (const k of Object.values(K)) localStorage.removeItem(k); window.dispatchEvent(new CustomEvent('agpt:store', { detail: '*' })); },
};

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
