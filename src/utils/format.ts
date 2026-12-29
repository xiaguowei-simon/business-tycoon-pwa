export function formatMoney(value: number, compact = false): string {
  if (!Number.isFinite(value)) return '¥0';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (compact) {
    if (abs >= 100000000) return `${sign}¥${(abs / 100000000).toFixed(2)}亿`;
    if (abs >= 10000) return `${sign}¥${(abs / 10000).toFixed(1)}万`;
  }
  return `${sign}¥${Math.round(abs).toLocaleString('zh-CN')}`;
}

export function formatMoneyPrecise(value: number): string {
  if (!Number.isFinite(value)) return '¥0.00';
  const sign = value < 0 ? '-' : '';
  return `${sign}¥${Math.abs(value).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPercent(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return '0.0%';
  return `${(value * 100).toFixed(digits)}%`;
}

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Math.round(value).toLocaleString('zh-CN');
}

export function formatDateShort(iso: string): string {
  try {
    const d = new Date(iso);
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(
      d.getMinutes()
    ).padStart(2, '0')}`;
  } catch {
    return iso;
  }
}

export const DIFFICULTY_LABELS = {
  beginner: { label: '入门', desc: '提供经营引导与风险提示，波动温和' },
  easy: { label: '简单', desc: '竞争适中，适合首次完整走完经营周期' },
  normal: { label: '普通', desc: '真实商业节奏，均衡的竞争与波动' },
  hard: { label: '困难', desc: '市场波动与竞争加剧，现金流压力明显' },
  challenge: { label: '商业挑战', desc: '高强度竞争与事件密度，考验硬核操盘力' },
} as const;

export const GAME_MODE_LABELS = {
  sandbox_career: { label: '自由经营', desc: '无时间上限，自由探索长期扩张与行业演进' },
  startup_12m: { label: '12个月创业挑战', desc: '从零起步在 12 个月内跑通正盈利与高估值' },
  growth_36m: { label: '36个月企业成长', desc: '穿越三年淡旺季与竞争周期，打造行业标杆' },
  turnaround: { label: '扭亏为盈挑战', desc: '接手高负债低现金的困境企业，6个月内止血翻盘' },
  cashflow_survival: { label: '现金流生存挑战', desc: '极低启动现金高压开局，死守现金安全期' },
  industry_special: { label: '行业专项挑战', desc: '聚焦门窗制造或跨境出海深度经济模型实战' },
} as const;

export const POSITIONING_LABELS = {
  value: '低价走量',
  mainstream: '中端大众',
  premium: '高端精品',
  niche: '差异化细分',
} as const;

export const LIFECYCLE_LABELS = {
  launch: '导入期',
  growth: '成长期',
  maturity: '成熟期',
  decline: '衰退期',
} as const;
