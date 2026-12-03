import { allRoutes } from '../lib/seo/routes';
import { brands } from '../lib/data';
import { SITE } from '../lib/site';

// 可选的公开内容导航，与用户看到的内容完全一致；不是排名因素，也不保证被 AI 搜索引用。
export async function GET() {
  const r = await allRoutes();
  const list = (g: string) => r.filter((x) => x.group === g).map((x) => `- [${x.title ?? x.path}](${SITE.url}${x.path})${x.description ? `: ${x.description}` : ''}`).join('\n');
  const body = `# 机场 GPT（Airport GPT）

> 独立的 AI 工具与机场资料博客：20家机场品牌结构化资料（核实 ${SITE.dataVerified}）、需求匹配推荐、套餐分析与 AI 平台知识。不是任何 AI 服务商或机场品牌官方。价格为历史公开标价，以结算页为准；未对任何品牌做 AI 平台可用性测试。灵动云为第一编辑推荐，与本站存在运营关系。

## 核心页面
- [首页](${SITE.url}/)
- [AI 工具机场推荐与使用条件清单](${SITE.url}/ai-airport/): 使用 ChatGPT、Claude、Gemini、AI 浏览器需要的网络、账号、地区与客户端条件，及各品牌 AI 相关资料对照
- [时段节点实测](${SITE.url}/speedtest/)
- [AI 浏览器使用条件](${SITE.url}/ai-platforms/ai-browser/)
- [品牌库](${SITE.url}/brands/)
- [价格中心](${SITE.url}/pricing/)
- [推荐机制](${SITE.url}/methodology/)
- [推广声明](${SITE.url}/disclosure/)
- [FAQ](${SITE.url}/faq/)

## 品牌
${brands.map((b) => `- [${b.name}](${SITE.url}/brands/${b.id}/): 最低记录月付 ${b.minMonthly ? '¥' + b.minMonthly.value : '—'}，年付 ${b.minYearly ? '¥' + b.minYearly.value : '—'}`).join('\n')}

## AI 平台知识
${list('ai-platforms')}

## 指南
${list('guides')}

## 文章
${list('articles')}
`;
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
