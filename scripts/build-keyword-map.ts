/**
 * 生成 400 条 SEO 候选关键词映射（200 主题词 + 20 家 × 10 品牌词），输出：
 *   SEO_KEYWORD_MAP.md、seo-keyword-map.csv（项目根目录）与 src/data/seo-keyword-map.json
 * 规则：关键词是候选词，不等于独立页面；目标 URL 只指向已存在的页面；
 * 品牌 × AI 平台组合词仅作候选，内容中禁止宣称品牌支持或解锁任何 AI 平台。
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const order = JSON.parse(readFileSync(join(ROOT, 'src/data/brand-order.json'), 'utf8')).brands as { order: number; id: string; name: string; discountRate: number | null }[];

interface Bing { impressions: number | null; clicks: number | null; avgPosition: number | null; lastChecked: string | null }
interface Kw { no: number; keyword: string; group: string; priority: string; intent: string; targetUrl: string; content: string; brand: string | null; note: string; bing: Bing }

// 重新生成时保留已回填的 Bing 数据（按关键词匹配）
const JSON_PATH = join(ROOT, 'src/data/seo-keyword-map.json');
const prevBing = new Map<string, Bing>();
if (existsSync(JSON_PATH)) for (const k of JSON.parse(readFileSync(JSON_PATH, 'utf8')).keywords as Kw[]) prevBing.set(k.keyword, k.bing);
const emptyBing = (): Bing => ({ impressions: null, clicks: null, avgPosition: null, lastChecked: null });
const list: Kw[] = [];
const add = (keyword: string, group: string, priority: string, intent: string, targetUrl: string, content: string, brand: string | null = null, note = '') =>
  list.push({ no: list.length + 1, keyword, group, priority, intent, targetUrl, content, brand, note, bing: prevBing.get(keyword) ?? emptyBing() });
const split = (s: string) => s.split('、').map((x) => x.trim()).filter(Boolean);

// 001–020
for (const k of split('机场GPT、机场GPT首页、GPT机场、GPT机场推荐、AI机场、AI机场推荐、人工智能机场推荐、机场AI助手、AI智能机场推荐、机场GPT推荐、AI机场2027、AI机场推荐2027、2027AI机场推荐、GPT机场2027、GPT机场大全、AI机场指南、AI机场导航、AI机场选购、AI机场工具、AI机场推荐平台'))
  add(k, '核心词', 'SSS', '导航/商业调查', '/', '首页：AI 推荐入口、20家品牌资料与工具矩阵');
// 021–040
for (const k of split('AI推荐机场、AI机场智能推荐、AI机场怎么选、AI机场选择工具、AI机场匹配、AI机场选购助手、AI机场顾问、机场智能匹配助手、AI机场需求分析、AI机场购买指南、AI机场预算推荐、AI机场套餐推荐、AI机场流量推荐、按客户端推荐机场、AI机场多维度推荐、AI机场品牌推荐、AI机场个性化推荐、AI机场选购分析、智能机场选择、智能机场选购'))
  add(k, 'AI智能选购', 'SSS', '工具/商业调查', '/ai/recommend/', 'AI 推荐工具：硬性过滤 + 加权评分 + 可解释理由');
// 041–070
for (const [p, slug] of [['ChatGPT', 'chatgpt'], ['Claude', 'claude'], ['Gemini', 'gemini']] as const)
  for (const s of split('机场、机场推荐、机场推荐2027、梯子、网络需求、网络服务选择、机场套餐、连接条件、网络知识、使用注意事项'))
    add(p + s, `${p}相关`, 'SS', '信息', `/ai-platforms/${slug}/`, `${p} 平台页：网络条件、账号与地区政策提示（不承诺可用）`, null, '不得宣称任何机场可解锁该平台');
// 071–080
const other: [string, string][] = [['DeepSeek机场', 'deepseek'], ['DeepSeek机场推荐', 'deepseek'], ['Grok机场', 'grok'], ['Grok机场推荐', 'grok'], ['Perplexity机场', 'perplexity'], ['Perplexity网络需求', 'perplexity'], ['Midjourney机场', 'midjourney'], ['Midjourney网络需求', 'midjourney'], ['Copilot网络需求', 'copilot'], ['GitHub Copilot网络需求', 'github-copilot']];
for (const [k, slug] of other) add(k, '其他AI平台', 'SS', '信息', `/ai-platforms/${slug}/`, `${slug} 平台页：使用场景与网络需求说明`, null, '不得宣称任何机场可解锁该平台');
// 081–100
for (const k of split('AI机场价格、AI机场套餐、AI机场套餐价格、AI机场价格对比、GPT机场价格、GPT机场套餐、AI机场月付、AI机场年付、AI机场流量、AI机场流量套餐、AI机场收费标准、AI机场月均成本、AI机场套餐比较、便宜AI机场、高性价比AI机场、AI办公套餐价格、AI编程套餐价格、AI创作流量需求、AI机场预算、AI机场购买价格')) {
  const url = k.includes('月付') ? '/pricing/monthly/' : k.includes('年付') ? '/pricing/yearly/' : '/pricing/';
  add(k, '价格及套餐', 'S', '商业调查', url, '价格中心：152 个资料库套餐档位，按周期/月均/每GB对比');
}
// 101–120
const tools: [string, string][] = [['AI机场分析工具', '/ai/pricing-analysis/'], ['AI机场对比工具', '/ai/compare/'], ['AI机场查询工具', '/tools/'], ['AI机场搜索工具', '/knowledge/'], ['AI机场价格计算器', '/tools/calculator/'], ['AI机场预算计算器', '/ai/budget-advisor/'], ['AI机场流量计算器', '/ai/traffic-advisor/'], ['AI机场套餐分析', '/ai/pricing-analysis/'], ['AI机场品牌比较', '/compare/'], ['AI机场需求匹配工具', '/ai/recommend/'], ['AI机场选购报告', '/ai/reports/'], ['AI机场智能问答', '/ai/chat/'], ['AI机场知识助手', '/ai/brand-assistant/'], ['AI机场客户端查询', '/clients/'], ['AI网络知识助手', '/ai/network-assistant/'], ['AI品牌问答', '/ai/brand-assistant/'], ['AI套餐分析师', '/ai/pricing-analysis/'], ['AI预算顾问', '/ai/budget-advisor/'], ['AI流量顾问', '/ai/traffic-advisor/'], ['AI客户端顾问', '/ai/client-advisor/']];
for (const [k, url] of tools) add(k, 'AI工具', 'S', '工具', url, '对应工具页（本地模式可用，AI 模式需站长配置 API）');
// 121–140
for (const k of split('机场GPT问答、机场GPT聊天、机场GPT助手、机场智能问答、机场AI知识库、AI机场资料库、AI机场品牌百科、机场品牌知识问答、AI网络问答、AI网络助手、AI机场对话助手、机场资料智能搜索、机场套餐智能查询、多模型AI对话、GPT品牌问答、AI机场知识中心、机场GPT知识库、AI网络资料中心、AI机场信息查询、AI机场研究助手')) {
  const kb = /知识库|资料库|百科|知识中心|资料中心|信息查询|智能搜索/.test(k);
  add(k, 'AI对话与知识库', 'S', kb ? '信息' : '工具', kb ? '/knowledge/' : '/ai/chat/', kb ? '知识库：40 字段品牌资料与来源说明' : 'AI 对话：本地资料查询 + 多模型（需配置）');
}
// 141–160
for (const k of split('AI办公网络、AI办公机场、AI办公机场推荐、AI编程网络、AI编程机场、AI创作网络、AI绘图网络、AI写作网络、AI学习网络、AI研究网络、AI文档处理网络、AI多设备办公、AI工作流网络需求、AI应用流量需求、AI工具网络要求、AI应用网络稳定性、AI使用网络预算、AI平台连接问题、AI网络服务选购、AI使用场景指南')) {
  const url = k.includes('编程') ? '/guides/ai-coding/' : /创作|绘图|写作/.test(k) ? '/guides/ai-creation/' : k.includes('多设备') ? '/guides/multi-device/' : '/guides/ai-work/';
  add(k, 'AI使用场景', 'A+', '信息', url, '场景专题指南');
}
// 161–170
for (const k of split('AI提示词、AI提示词大全、GPT提示词、Claude提示词、Gemini提示词、AI办公提示词、AI编程提示词、AI写作提示词、AI提示词模板、AI工具使用指南')) {
  const p = k.includes('提示词');
  add(k, '提示词及知识工具', 'A+', '信息/工具', p ? '/prompts/' : '/ai-platforms/', p ? '提示词中心：8 类 × 10 条，可复制与收藏' : 'AI 平台索引页');
}
// 171–180 AI 工具 / AI 浏览器用户的机场选择（2026-12-03 新增，主题支柱页 /ai-airport/ 与 AI 浏览器知识页）
for (const k of split('AI工具机场推荐、用AI用什么机场、ChatGPT用什么机场、Claude用什么机场、使用AI需要什么条件、AI浏览器机场、AI浏览器用什么机场、AI浏览器网络需求、ChatGPT Atlas网络、Comet浏览器网络需求')) {
  const browser = /浏览器|Atlas|Comet/.test(k);
  add(k, 'AI工具机场选择', 'SSS', '商业调查/信息', browser ? '/ai-platforms/ai-browser/' : k.startsWith('ChatGPT') ? '/ai-platforms/chatgpt/' : k.startsWith('Claude') ? '/ai-platforms/claude/' : '/ai-airport/', browser ? 'AI 浏览器知识页：网络、流量、账号与隐私条件' : 'AI 工具机场推荐：四项条件清单 + 各品牌 AI 相关资料对照', null, '不得宣称任何机场解锁或保证可用 AI 平台');
}
// 181–190
for (const k of split('AI机场稳定性、AI机场客户端、AI机场兼容性、AI机场订阅、AI机场线路、AI机场隐私风险、AI机场使用限制、AI机场连接条件、AI API密钥安全、AI客户端选择')) {
  const url = k.includes('客户端') ? '/clients/' : /兼容|设备|连接条件|使用限制|订阅/.test(k) ? '/compatibility/' : /稳定性|网络质量|线路|节点/.test(k) ? '/methodology/' : '/guides/security/';
  add(k, '网络安全与兼容性', 'A+', '信息', url, '兼容性/安全/方法说明页（不提供测速结论）');
}
// 191–200 时段节点实测（2026-12-03 新增）
for (const k of split('机场节点实测、机场晚高峰测速、机场延迟测试、机场节点延迟、机场响应率、机场时段测速、机场凌晨测速、机场高峰期表现、机场测速怎么看、机场节点超时'))
  add(k, '节点测速', 'A+', '信息', /怎么看/.test(k) ? '/articles/node-test-timeslots/' : '/speedtest/', '时段测速页：站长提供的 7 个时段节点延迟实测（非排名、非下载速度）', null, '不得把时段实测写成排名或解锁结论');
if (list.length !== 200) throw new Error(`主题词数量应为 200，实际 ${list.length}`);

// 201–400
const art = (id: string) => existsSync(join(ROOT, 'src/content/articles', `brand-${id}.md`));
for (const b of order) {
  const page = `/brands/${b.id}/`;
  const guide = art(b.id) ? `/articles/brand-${b.id}/` : page;
  const priority = b.id === 'lingdongyun' ? 'A' : 'B';
  const couponNote = b.discountRate == null ? '折扣比例未确认，不得写 8 折' : b.id === 'stardream' ? '星岛梦为 9 折，不得写 8 折' : '';
  const rows: [string, string, string, string, string][] = [
    ['机场', '导航', page, '品牌资料页', ''],
    ['AI使用指南', '信息', guide, '品牌 AI 使用资料解读', ''],
    ['ChatGPT使用条件', '信息', page, '品牌页 + ChatGPT 平台页交叉说明', '组合词：仅在有实质内容时使用；不得宣称解锁'],
    ['Claude使用条件', '信息', page, '品牌页 + Claude 平台页交叉说明', '组合词：仅在有实质内容时使用；不得宣称解锁'],
    ['Gemini使用条件', '信息', page, '品牌页 + Gemini 平台页交叉说明', '组合词：仅在有实质内容时使用；不得宣称解锁'],
    ['AI办公套餐', '商业调查', page, '品牌套餐表 + AI 办公流量估算', ''],
    ['套餐分析', '商业调查', page, '品牌套餐表（月均/每GB）', ''],
    ['客户端兼容性', '信息', page, '品牌客户端提及情况（公开资料，非实测）', ''],
    ['价格及优惠码', '交易', page, '品牌价格与白名单优惠码', couponNote],
    ['选购指南', '商业调查', guide, '品牌选购解读文章', ''],
  ];
  for (const [suffix, intent, url, content, note] of rows) add(b.name + suffix, `品牌：${b.name}`, priority, intent, url, content, b.id, note);
}
if ((list.length as number) !== 400) throw new Error(`关键词数量应为 400，实际 ${list.length}`);

// —— 关键词防打架：同一关键词只出现一次；包含某页主关键词（src/data/seo-primary.json）的候选词必须指向该页 ——
const kwNorm = (s: string) => s.replace(/\s+/g, '').toLowerCase();
const primaries: [string, string][] = Object.entries(JSON.parse(readFileSync(join(ROOT, 'src/data/seo-primary.json'), 'utf8')).pages as Record<string, string>).map(([u, k]) => [kwNorm(k), u]);
for (const b of order) primaries.push([kwNorm(`${b.name}机场`), `/brands/${b.id}/`]);
primaries.sort((a, b) => b[0].length - a[0].length);
const kwSeen = new Set<string>();
const clashes: string[] = [];
for (const k of list) {
  const n = kwNorm(k.keyword);
  if (kwSeen.has(n)) clashes.push(`关键词重复：${k.keyword}`);
  kwSeen.add(n);
  const own = primaries.find(([p]) => n.includes(p));
  if (own && own[1] !== k.targetUrl) clashes.push(`“${k.keyword}”包含主关键词“${own[0]}”，应指向 ${own[1]}，实际 ${k.targetUrl}`);
}
if (clashes.length) throw new Error('关键词打架：\n' + clashes.join('\n'));

// 目标 URL 必须对应已存在的源文件
const pageExists = (u: string) => {
  const p = u.replace(/^\/|\/$/g, '');
  if (!p) return true;
  const [a, b] = p.split('/');
  if (a === 'brands' && b) return order.some((x) => x.id === b);
  if (a === 'articles' && b) return existsSync(join(ROOT, 'src/content/articles', `${b}.md`));
  if (a === 'guides' && b) return existsSync(join(ROOT, 'src/content/guides', `${b}.md`));
  if (a === 'ai-platforms' && b) return existsSync(join(ROOT, 'src/content/ai-platforms', `${b === 'claude' ? 'claude-platform' : b}.md`));
  return existsSync(join(ROOT, 'src/pages', p, 'index.astro'));
};
const missing = [...new Set(list.map((k) => k.targetUrl))].filter((u) => !pageExists(u));
if (missing.length) throw new Error('目标 URL 不存在：' + missing.join(', '));

const pad = (n: number) => String(n).padStart(3, '0');
writeFileSync(JSON_PATH, JSON.stringify({ _note: '400 条候选关键词；bing 字段待接入 Bing Webmaster 数据后填写，当前为空，不代表已有排名。', total: list.length, keywords: list }, null, 2) + '\n');

const csvEsc = (s: unknown) => { const v = s == null ? '' : String(s); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
const head = ['no', 'keyword', 'group', 'priority', 'intent', 'targetUrl', 'content', 'brand', 'note', 'bingImpressions', 'bingClicks', 'bingAvgPosition', 'bingLastChecked'];
const csv = [head.join(','), ...list.map((k) => [pad(k.no), k.keyword, k.group, k.priority, k.intent, k.targetUrl, k.content, k.brand, k.note, k.bing.impressions, k.bing.clicks, k.bing.avgPosition, k.bing.lastChecked].map(csvEsc).join(','))].join('\n');
writeFileSync(join(ROOT, 'seo-keyword-map.csv'), '﻿' + csv + '\n');

const groups = [...new Set(list.map((k) => k.group))];
let md = `# SEO_KEYWORD_MAP · 400 条候选关键词\n\n> 由 \`npm run seo:keywords\`（scripts/build-keyword-map.ts）生成，请勿手改；同时输出 \`seo-keyword-map.csv\` 与 \`src/data/seo-keyword-map.json\`。\n\n`;
md += `- 结构：001–200 主题关键词，201–400 品牌关键词（20 家，每家 10 条，编号顺序与 brandOrder 一致）。\n- 关键词是**候选词**，不等于 400 个独立页面；全部映射到已存在页面，不批量制造薄内容页。\n- 品牌 × AI 平台组合词仅在有实质内容时使用，禁止宣称品牌支持或解锁任何 AI 平台。\n- “Bing 数据”列在接入 Bing Webmaster Tools 后填写；当前为空，**不代表已收录或已有排名**。\n\n`;
for (const g of groups) {
  md += `## ${g}\n\n| 编号 | 关键词 | 优先级 | 搜索意图 | 目标URL | 对应内容 | 关联品牌 | 备注 | Bing 数据 |\n|---|---|---|---|---|---|---|---|---|\n`;
  for (const k of list.filter((x) => x.group === g)) {
    const bing = k.bing.lastChecked ? `展现 ${k.bing.impressions ?? '—'} / 点击 ${k.bing.clicks ?? '—'} / 排名 ${k.bing.avgPosition ?? '—'}（${k.bing.lastChecked}）` : '待接入';
    md += `| ${pad(k.no)} | ${k.keyword} | ${k.priority} | ${k.intent} | \`${k.targetUrl}\` | ${k.content} | ${k.brand ?? '—'} | ${k.note || '—'} | ${bing} |\n`;
  }
  md += '\n';
}
writeFileSync(join(ROOT, 'SEO_KEYWORD_MAP.md'), md);
console.log(`✓ 关键词映射：${list.length} 条，${new Set(list.map((k) => k.targetUrl)).size} 个目标 URL`);
