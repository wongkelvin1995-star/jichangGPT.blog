export type CompatStatus = 'mentioned' | 'unclear' | 'unsupported' | 'unknown';
export type ClientKey = 'windows' | 'macos' | 'android' | 'ios' | 'clash' | 'shadowrocket' | 'v2ray';
export type Cycle = 'monthly' | 'quarterly' | 'semiannual' | 'yearly' | 'biennial' | 'triennial' | 'onetime';

export interface Price { value: number; from: boolean }
export type PlanKind = 'cycle' | 'annual-mini' | 'onetime' | 'dedicated';
export interface Plan {
  id: string;
  name: string;
  kind?: PlanKind;
  trafficText: string;
  trafficGB: number | null;
  trafficType: 'monthly' | 'total' | 'custom';
  prices: Partial<Record<Cycle, Price | null>>;
  note?: string | null;
}

export interface TestRecord {
  kind: string;
  header: string;
  date: string | null;
  lines: { key: string; value: string }[];
  latencyRegions: { region: string; nodes: number | null; responded: number | null; avg: number | null; min: number | null; max: number | null; timeout: boolean; text: string }[];
  speedRegions: { region: string; nodes: number | null; medianMBs: number | null; mbps: number | null; tlsMs: number | null; text: string }[];
}

export interface NodeTest {
  brandId: string;
  date: string | null;
  dateText: string | null;
  slotStart: string | null;
  slotEnd: string | null;
  location: string;
  period: string | null;
  source: string | null;
  protocol: string | null;
  summary: string | null;
  totalNodes: number | null;
  responded: number | null;
  responseRate: number | null;
  avgMs: number | null;
  minMs: number | null;
  maxMs: number | null;
  helpers: string | null;
  regions: TestRecord['latencyRegions'];
  lowNodes: string | null;
  highNodes: string | null;
  abnormal: string | null;
  nodeNote: string | null;
  method: string | null;
  hours: string | null;
  audience: string | null;
  advice: string | null;
  disclaimer: string | null;
  pending: boolean;
  image: string | null;
}

export interface Brand {
  order: number;
  id: string;
  mdId: string;
  name: string;
  nameEn: string;
  aliases: string[];
  flagship: boolean;
  positioning: string | null;
  official: string | null;
  line: string | null;
  regions: string | null;
  protocols: string | null;
  clientText: string;
  deviceText: string | null;
  supportText: string | null;
  clients: Record<ClientKey, { status: CompatStatus; note: string | null }>;
  scenario: string;
  notes: string[];
  tests: string[];
  minMonthly: { value: number; plan: string; traffic: string } | null;
  minYearly: { value: number; plan: string; traffic: string; perMonth: number } | null;
  intro?: string | null;
  advantage?: string | null;
  audience?: string | null;
  founded?: string | null;
  multiplier?: string | null;
  systems?: string | null;
  subscription?: string | null;
  thirdParty?: string | null;
  support?: { channels: string | null; hours: string | null; refund: string | null; trial: string | null; payment: string | null; antiScam: string | null; other: string[] };
  trafficRules?: string[];
  streaming?: string | null;
  aiTools?: string | null;
  mediaNotes?: string[];
  couponInfo?: { code: string; discountText: string | null; applies: string | null; excludes: string | null; limits: string | null; howTo: string | null };
  purchaseSteps?: string[];
  testRecords?: TestRecord[];
  testsPending?: string | null;
  verifiedAt: string | null;
  sourceFile: string;
  fields?: Record<string, { value: unknown; status: string }>;
}

export interface Coupon { brandId: string; code: string; discount: string; discountRate: number | null; terms: string; verified: string }
export interface BrandLink { brandId: string; url: string; host: string; rel: string; warning: string | null }

export interface KnowledgeChunk {
  document_id: string;
  brand_id: string | null;
  section: string;
  content: string;
  source_file: string;
  source_date: string | null;
  verification_type: string;
  document_version: string;
}

export interface FaqItem { id: string; q: string; a: string; category?: string; brandId?: string }

export const CLIENT_LABELS: Record<ClientKey, string> = {
  windows: 'Windows', macos: 'macOS', android: 'Android', ios: 'iOS', clash: 'Clash 类', shadowrocket: 'Shadowrocket', v2ray: 'V2Ray 类',
};
export const CYCLE_LABELS: Record<Cycle, string> = {
  monthly: '月付', quarterly: '季付', semiannual: '半年付', yearly: '年付', biennial: '两年付', triennial: '三年付', onetime: '一次性',
};
export const CYCLE_MONTHS: Record<Exclude<Cycle, 'onetime'>, number> = {
  monthly: 1, quarterly: 3, semiannual: 6, yearly: 12, biennial: 24, triennial: 36,
};
export const STATUS_LABELS: Record<CompatStatus, string> = {
  mentioned: '公开资料提及', unclear: '资料不明确', unsupported: '资料称不支持', unknown: '未确认',
};
