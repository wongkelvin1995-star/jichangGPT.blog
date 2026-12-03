/**
 * 轻量文本检索：中文二元组（bigram）+ 英文词 BM25。20家品牌规模下无需向量数据库。
 * 浏览器（本地模式 / 全站搜索）与服务端（RAG 上下文）共用。
 */
export interface Doc { id: string; b: string | null; s: string; c: string; v?: string; d?: string | null }
export interface Hit { doc: Doc; score: number }
export interface BrandRef { id: string; name: string; nameEn?: string; aliases?: string[] }

export function tokenize(text: string): string[] {
  const t = text.toLowerCase();
  const out: string[] = [];
  for (const m of t.matchAll(/[a-z0-9.]+/g)) if (m[0].length > 1) out.push(m[0]);
  for (const seg of t.match(/[一-鿿]+/g) || []) {
    if (seg.length === 1) out.push(seg);
    for (let i = 0; i < seg.length - 1; i++) out.push(seg.slice(i, i + 2));
  }
  return out;
}

export class Index {
  private docs: Doc[];
  private tf: Map<string, number>[] = [];
  private df = new Map<string, number>();
  private len: number[] = [];
  private avg = 1;
  constructor(docs: Doc[]) {
    this.docs = docs;
    for (const d of docs) {
      const toks = tokenize(d.s + ' ' + d.c);
      const m = new Map<string, number>();
      for (const t of toks) m.set(t, (m.get(t) || 0) + 1);
      this.tf.push(m);
      this.len.push(toks.length);
      for (const t of m.keys()) this.df.set(t, (this.df.get(t) || 0) + 1);
    }
    this.avg = this.len.reduce((s, n) => s + n, 0) / Math.max(1, docs.length);
  }
  search(query: string, opts: { k?: number; brandIds?: string[]; boostBrand?: number } = {}): Hit[] {
    const q = [...new Set(tokenize(query))];
    if (!q.length) return [];
    const N = this.docs.length, k1 = 1.4, bb = 0.75;
    const hits: Hit[] = [];
    this.docs.forEach((d, i) => {
      let s = 0;
      for (const t of q) {
        const f = this.tf[i].get(t);
        if (!f) continue;
        const idf = Math.log(1 + (N - (this.df.get(t) || 0) + 0.5) / ((this.df.get(t) || 0) + 0.5));
        s += idf * ((f * (k1 + 1)) / (f + k1 * (1 - bb + bb * (this.len[i] / this.avg))));
      }
      if (opts.brandIds?.length) {
        if (d.b && opts.brandIds.includes(d.b)) s *= opts.boostBrand ?? 2.2;
        else if (d.b) s *= 0.35;
      }
      if (s > 0) hits.push({ doc: d, score: s });
    });
    return hits.sort((a, b) => b.score - a.score).slice(0, opts.k ?? 6);
  }
}

/** 在文本中识别 20家白名单品牌（按名称、英文名、别名） */
export function detectBrands(text: string, brands: BrandRef[]): string[] {
  const t = text.toLowerCase();
  const found: { id: string; pos: number }[] = [];
  for (const b of brands) {
    const names = [b.name, b.nameEn, ...(b.aliases || [])].filter((x): x is string => !!x && x.length >= 2);
    let pos = -1;
    for (const n of names) {
      const p = t.indexOf(n.toLowerCase());
      if (p >= 0 && (pos < 0 || p < pos)) pos = p;
    }
    if (pos >= 0) found.push({ id: b.id, pos });
  }
  return found.sort((a, b) => a.pos - b.pos).map((f) => f.id);
}
