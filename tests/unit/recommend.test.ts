import { describe, it, expect } from 'vitest';
import { recommend, validateInput, type RecommendInput } from '../../src/lib/recommendation/engine';
import { brands, plansByBrand, couponByBrand } from '../../src/lib/data';
import { CYCLE_MONTHS } from '../../src/lib/types';

const ds = { brands, plans: plansByBrand, coupons: couponByBrand };
const base: RecommendInput = { trafficGB: 0, devices: [], clients: [], cycle: 'any' };

// 30 组模拟用户需求
const scenarios: (Partial<RecommendInput> & { name: string; expectEmpty?: boolean })[] = [
  { name: '学生 10元/月 30GB', monthlyBudget: 10, trafficGB: 30 },
  { name: '月付 20元 100GB', monthlyBudget: 20, trafficGB: 100, cycle: 'monthly' },
  { name: '月付 25元 150GB', monthlyBudget: 25, trafficGB: 150, cycle: 'monthly' },
  { name: '月付 30元 200GB', monthlyBudget: 30, trafficGB: 200, cycle: 'monthly' },
  { name: '月付 50元 300GB', monthlyBudget: 50, trafficGB: 300, cycle: 'monthly' },
  { name: '月付 100元 700GB', monthlyBudget: 100, trafficGB: 700, cycle: 'monthly' },
  { name: '月付 200元 1.5TB', monthlyBudget: 200, trafficGB: 1536, cycle: 'monthly' },
  { name: '年付 100元 60GB', yearlyBudget: 100, trafficGB: 60, cycle: 'yearly' },
  { name: '年付 90元 50GB', yearlyBudget: 90, trafficGB: 50, cycle: 'yearly' },
  { name: '年付 80元 40GB', yearlyBudget: 80, trafficGB: 40, cycle: 'yearly' },
  { name: '年付 120元 80GB', yearlyBudget: 120, trafficGB: 80, cycle: 'yearly' },
  { name: '年付 300元 150GB', yearlyBudget: 300, trafficGB: 150, cycle: 'yearly' },
  { name: '一次性 300元 300GB', yearlyBudget: 300, trafficGB: 300, cycle: 'onetime' },
  { name: '一次性 100元 100GB', yearlyBudget: 100, trafficGB: 100, cycle: 'onetime' },
  { name: 'iOS 月付 30元 150GB', monthlyBudget: 30, trafficGB: 150, devices: ['ios'] },
  { name: 'Windows+Android 25元', monthlyBudget: 25, trafficGB: 100, devices: ['windows', 'android'] },
  { name: 'macOS 40元 200GB', monthlyBudget: 40, trafficGB: 200, devices: ['macos'] },
  { name: 'Clash 30元 150GB', monthlyBudget: 30, trafficGB: 150, clients: ['clash'] },
  { name: 'Shadowrocket+iOS 30元', monthlyBudget: 30, trafficGB: 100, devices: ['ios'], clients: ['shadowrocket'] },
  // 2026-12-03 资料库中没有品牌明确提及 V2Ray 类客户端，硬性过滤后应为空，不能凭推测放行
  { name: 'V2Ray 50元（无品牌明确提及）', monthlyBudget: 50, trafficGB: 200, clients: ['v2ray'], expectEmpty: true },
  { name: '四平台 60元 300GB', monthlyBudget: 60, trafficGB: 300, devices: ['windows', 'macos', 'android', 'ios'] },
  { name: '允许未确认 iOS 20元', monthlyBudget: 20, trafficGB: 100, devices: ['ios'], allowUnconfirmed: true },
  { name: 'AI 办公 15元 50GB', monthlyBudget: 15, trafficGB: 50 },
  { name: 'AI 创作 150元 1TB', monthlyBudget: 150, trafficGB: 1024 },
  { name: '预算极低 5元', monthlyBudget: 5, trafficGB: 10, expectEmpty: true },
  { name: '流量超大 10TB', monthlyBudget: 300, trafficGB: 10240, expectEmpty: true },
  { name: '年付 50元', yearlyBudget: 50, trafficGB: 20, cycle: 'yearly', expectEmpty: true },
  { name: '只给年预算按任意周期 240元', yearlyBudget: 240, trafficGB: 100 },
  { name: '权重偏好预算', monthlyBudget: 40, trafficGB: 150, weights: { budget: 80, traffic: 10, device: 0, client: 0, cycle: 0, completeness: 10 } },
  { name: '权重偏好流量', monthlyBudget: 40, trafficGB: 150, weights: { budget: 10, traffic: 80, device: 0, client: 0, cycle: 0, completeness: 10 } },
];

describe('推荐引擎：30 组模拟需求', () => {
  it('场景数量 ≥ 30', () => expect(scenarios.length).toBeGreaterThanOrEqual(30));
  for (const s of scenarios) {
    it(s.name, () => {
      const input = { ...base, ...s } as RecommendInput;
      const r = recommend(ds, input);
      if (s.expectEmpty) {
        expect(r.results).toHaveLength(0);
        expect(r.notice).toContain('不会强行推荐');
        return;
      }
      expect(r.results.length).toBeGreaterThan(0);
      const ids = new Set(brands.map((b) => b.id));
      for (const c of [...r.results, ...r.alternatives]) {
        expect(ids.has(c.brandId)).toBe(true); // 白名单
        expect(c.plan.trafficGB!).toBeGreaterThanOrEqual(input.trafficGB); // 流量
        if (input.cycle !== 'any') expect(c.cycle).toBe(input.cycle); // 周期
        const mb = input.monthlyBudget ?? (input.yearlyBudget! / 12);
        if (c.cycle === 'onetime') expect(c.price).toBeLessThanOrEqual(input.yearlyBudget ?? mb * 12);
        else if (c.cycle === 'yearly' && input.yearlyBudget != null) expect(c.price).toBeLessThanOrEqual(input.yearlyBudget);
        else expect(c.price / CYCLE_MONTHS[c.cycle as 'monthly']).toBeLessThanOrEqual(mb + 0.01); // 预算
        if (c.cycle !== 'monthly') expect(c.price).toBeLessThanOrEqual(input.yearlyBudget ?? mb * 12); // 一次付清上限
        const b = brands.find((x) => x.id === c.brandId)!;
        if (!input.allowUnconfirmed) {
          for (const d of [...(input.devices || []), ...(input.clients || [])]) expect(b.clients[d].status).toBe('mentioned'); // 兼容性证据
        }
        // 价格必须来自数据
        expect(plansByBrand[c.brandId].some((p) => p.id === c.plan.id && p.prices[c.cycle]?.value === c.price)).toBe(true);
      }
      // 排序单调
      for (let i = 1; i < r.results.length; i++) expect(r.results[i - 1].score).toBeGreaterThanOrEqual(r.results[i].score);
    });
  }

  it('灵动云不会被强制置顶（与编辑顺序独立）', () => {
    const r = recommend(ds, { ...base, monthlyBudget: 30, trafficGB: 200, cycle: 'monthly' });
    expect(r.results.every((c) => c.brandId !== 'lingdongyun' || c.plan.trafficGB! >= 200)).toBe(true);
    // 拂风 100GB 不满足 200GB，因此灵动云不应以拂风出现
    expect(r.results.find((c) => c.brandId === 'lingdongyun')).toBeUndefined();
  });

  it('输入校验', () => {
    expect(validateInput({}).ok).toBe(false);
    expect(validateInput({ monthlyBudget: -1 }).ok).toBe(false);
    expect(validateInput({ monthlyBudget: 'abc' }).ok).toBe(false);
    const v = validateInput({ monthlyBudget: 20, devices: ['ios', 'hack'], cycle: 'weird' });
    expect(v.ok && v.value.devices).toEqual(['ios']);
    expect(v.ok && v.value.cycle).toBe('any');
  });
});
