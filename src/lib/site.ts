export const SITE = {
  name: '机场 GPT',
  nameEn: 'Airport GPT',
  url: 'https://jichanggpt.blog',
  locale: 'zh-CN',
  author: '机场GPT编辑部',
  published: '2026-12-02',
  updated: '2026-12-03',
  dataVerified: '2026-12-03',
  description: 'AI机场推荐 2027：收录20家机场的套餐价格、客户端、时段节点实测与优惠码，提供AI智能匹配、套餐分析与品牌对比；想知道用ChatGPT、Claude等AI工具需要什么条件，可看AI工具机场专题。',
};

export const NAV = [
  { href: '/ai/', label: 'AI工具' },
  { href: '/ai/chat/', label: 'AI对话' },
  { href: '/ai/recommend/', label: 'AI推荐' },
  { href: '/brands/', label: '品牌库' },
  { href: '/speedtest/', label: '时段测速' },
  { href: '/pricing/', label: '价格' },
  { href: '/compare/', label: '对比' },
  { href: '/ai-airport/', label: 'AI工具机场' },
  { href: '/ai-platforms/', label: 'AI平台' },
  { href: '/prompts/', label: '提示词' },
  { href: '/articles/', label: '文章' },
  { href: '/account/', label: '工作台' },
];

export interface ToolDef { n: number; id: string; name: string; path: string; desc: string; kind: 'ai' | 'local' | 'hybrid'; icon: string }
export const TOOLS: ToolDef[] = [
  { n: 1, id: 'recommend', name: 'AI机场推荐助手', path: '/ai/recommend/', desc: '四阶段需求匹配：硬性过滤 + 可调权重排序 + AI 解释', kind: 'hybrid', icon: '🎯' },
  { n: 2, id: 'brand-assistant', name: 'AI品牌知识问答', path: '/ai/brand-assistant/', desc: '基于 20家品牌知识库的引用式问答', kind: 'hybrid', icon: '📚' },
  { n: 3, id: 'pricing-analysis', name: 'AI套餐分析师', path: '/ai/pricing-analysis/', desc: '折合月成本、每 GB 成本、周期取舍', kind: 'hybrid', icon: '📊' },
  { n: 4, id: 'compare', name: 'AI品牌对比', path: '/ai/compare/', desc: '2–4 家品牌资料并排比较', kind: 'hybrid', icon: '⚖️' },
  { n: 5, id: 'budget-advisor', name: 'AI预算顾问', path: '/ai/budget-advisor/', desc: '按月/年预算列出可选档位', kind: 'hybrid', icon: '💰' },
  { n: 6, id: 'traffic-advisor', name: 'AI流量顾问', path: '/ai/traffic-advisor/', desc: '按使用习惯估算每月流量', kind: 'hybrid', icon: '📶' },
  { n: 7, id: 'client-advisor', name: 'AI客户端顾问', path: '/ai/client-advisor/', desc: '设备与客户端资料状态查询', kind: 'hybrid', icon: '💻' },
  { n: 8, id: 'network-assistant', name: 'AI网络知识助手', path: '/ai/network-assistant/', desc: '线路、协议、延迟等基础知识', kind: 'hybrid', icon: '🌐' },
  { n: 9, id: 'reports', name: 'AI选购报告', path: '/ai/reports/', desc: '生成可保存在本地的个人选购报告', kind: 'hybrid', icon: '📝' },
  { n: 10, id: 'chat', name: 'AI多模型对话', path: '/ai/chat/', desc: 'OpenAI / Claude / Gemini / DeepSeek 可配置接入', kind: 'ai', icon: '💬' },
  { n: 11, id: 'ai-platforms', name: 'AI平台知识中心', path: '/ai-platforms/', desc: 'ChatGPT、Claude、AI 浏览器等使用条件知识', kind: 'local', icon: '🧭' },
  { n: 12, id: 'prompts', name: 'AI提示词中心', path: '/prompts/', desc: '80 条原创模板，变量替换一键复制', kind: 'local', icon: '✨' },
  { n: 13, id: 'search', name: '全站智能搜索', path: '/search/', desc: '品牌、FAQ、资料片段本地检索', kind: 'local', icon: '🔎' },
  { n: 14, id: 'coupons', name: '优惠码工具', path: '/coupons/', desc: '20家优惠码与折扣状态、折后价计算', kind: 'local', icon: '🎟️' },
  { n: 15, id: 'calculator', name: '套餐计算器', path: '/tools/calculator/', desc: '多周期成本与每 GB 成本计算', kind: 'local', icon: '🧮' },
  { n: 16, id: 'account', name: 'AI个人工作台', path: '/account/', desc: '对话历史、收藏、报告，仅存本地', kind: 'local', icon: '🗂️' },
];

export const BRAND_COLORS = ['#65E6B5', '#8274F5', '#4389F5', '#F5B84A', '#F2727F', '#4FD1E8', '#B48CF5', '#7BE07A'];
export const brandColor = (order: number) => BRAND_COLORS[(order - 1) % BRAND_COLORS.length];

/**
 * 站长 2026-12-03 指定：编辑顺序前 12 位为“AI 使用推荐”品牌，卡片显示品牌资料列出的 AI 工具；
 * 其余品牌显示“未确认，购买前向客服确认”。这是站长推荐与品牌说法，不是本站测试结论，
 * 不得写成“解锁 / 保证可用 / 所有 AI 都能用”。
 */
export const AI_RECOMMENDED_MAX_ORDER = 12;
export const isAiRecommended = (order: number) => order <= AI_RECOMMENDED_MAX_ORDER;
