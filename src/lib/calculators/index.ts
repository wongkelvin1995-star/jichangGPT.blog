import type { Plan, Cycle, Coupon } from '../types';
import { CYCLE_MONTHS } from '../types';

export const round2 = (n: number) => Math.round(n * 100) / 100;

/** 周期总价折合每月成本；一次性包返回 null（不可视为月流量） */
export function perMonth(plan: Plan, cycle: Cycle): number | null {
  const p = plan.prices[cycle];
  if (!p || cycle === 'onetime') return null;
  return round2(p.value / CYCLE_MONTHS[cycle]);
}

/** 折后价：仅当折扣比例已确认时计算，否则返回 null */
export function discounted(price: number, coupon: Coupon | undefined): number | null {
  if (!coupon || coupon.discountRate == null) return null;
  return round2(price * coupon.discountRate);
}

/** 每 GB 成本（周期包按月额度；一次性包按总量） */
export function costPerGB(plan: Plan, cycle: Cycle): number | null {
  const p = plan.prices[cycle];
  if (!p || !plan.trafficGB) return null;
  if (cycle === 'onetime') return plan.trafficType === 'total' ? round2(p.value / plan.trafficGB) : null;
  if (plan.trafficType !== 'monthly') return null;
  return round2(p.value / CYCLE_MONTHS[cycle] / plan.trafficGB);
}

export interface UsageInput {
  /** 每天 AI 对话/办公小时 */
  aiChatHours: number;
  /** 每天高清视频小时 */
  videoHours: number;
  /** 每天 AI 绘图/多模态上传张数 */
  images: number;
  /** 每月代码仓库/依赖下载 GB */
  devGB: number;
  /** 设备数 */
  devices: number;
}

/**
 * 流量粗略估算（规划假设，不是实测）：
 * AI 文本对话约 0.05GB/小时；1080p 视频约 1.5GB/小时；图片上传/下载约 5MB/张；
 * 多设备后台同步每台约 2GB/月；结果再乘 1.3 安全系数。
 */
export const TRAFFIC_ASSUMPTIONS = { chatGBPerHour: 0.05, videoGBPerHour: 1.5, imageMB: 5, deviceBackgroundGB: 2, safety: 1.3 };

export function estimateMonthlyTraffic(u: UsageInput): { gb: number; breakdown: Record<string, number> } {
  const a = TRAFFIC_ASSUMPTIONS;
  const breakdown = {
    AI对话与办公: round2(u.aiChatHours * a.chatGBPerHour * 30),
    视频影音: round2(u.videoHours * a.videoGBPerHour * 30),
    图片与多模态: round2((u.images * a.imageMB * 30) / 1024),
    开发下载: round2(u.devGB),
    多设备后台: round2(u.devices * a.deviceBackgroundGB),
  };
  const raw = Object.values(breakdown).reduce((s, n) => s + n, 0);
  return { gb: Math.ceil(raw * a.safety), breakdown };
}

/** 一段时间的总成本（月数），从周期包中选最省的周期组合（只用单一周期） */
export function cheapestCycleFor(plan: Plan, months: number): { cycle: Cycle; total: number } | null {
  let best: { cycle: Cycle; total: number } | null = null;
  for (const [c, m] of Object.entries(CYCLE_MONTHS) as [Exclude<Cycle, 'onetime'>, number][]) {
    const p = plan.prices[c];
    if (!p || p.from) continue;
    const total = round2(Math.ceil(months / m) * p.value);
    if (!best || total < best.total) best = { cycle: c, total };
  }
  return best;
}
