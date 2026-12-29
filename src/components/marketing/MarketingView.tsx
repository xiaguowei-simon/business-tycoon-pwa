import React from 'react';
import { Filter, Megaphone, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useGameStore } from '../../store/useGameStore';
import { computeAdChannelFunnel, computeCompetitionIntensity } from '../../engine/formulas';
import { formatMoney, formatNumber, formatPercent } from '../../utils/format';

export const MarketingView: React.FC = () => {
  const { state, setMarketingBudget } = useGameStore();
  if (!state) return null;

  const activeProducts = state.products.filter((p) => p.active);
  const avgPrice =
    activeProducts.reduce((s, p) => s + p.price, 0) / Math.max(1, activeProducts.length);
  const avgQuality =
    activeProducts.reduce((s, p) => s + p.quality, 0) / Math.max(1, activeProducts.length);
  const activeComps = state.competitors.filter((c) => c.active);
  const avgCompPrice =
    activeComps.length > 0
      ? activeComps.reduce((s, c) => s + c.avgPrice, 0) / activeComps.length
      : avgPrice;
  const compIntensity = computeCompetitionIntensity(state.competitors);
  const mktEff = state.staff.find((g) => g.role === 'marketing')?.efficiency ?? 0.92;

  const simulatedFunnels = state.marketingChannels.map((ch) => ({
    channel: ch,
    preview: computeAdChannelFunnel(
      ch,
      avgPrice,
      avgCompPrice,
      state.brandAwareness,
      avgQuality,
      compIntensity,
      1,
      mktEff
    ),
  }));

  const totals = simulatedFunnels.reduce(
    (acc, item) => ({
      budget: acc.budget + item.channel.budget,
      impressions: acc.impressions + item.preview.impressions,
      clicks: acc.clicks + item.preview.clicks,
      inquiries: acc.inquiries + item.preview.inquiries,
      leads: acc.leads + item.preview.qualifiedLeads,
      orders: acc.orders + item.preview.orders,
      revenue: acc.revenue + item.preview.revenue,
    }),
    { budget: 0, impressions: 0, clicks: 0, inquiries: 0, leads: 0, orders: 0, revenue: 0 }
  );

  const avgRoas = totals.budget > 0 ? totals.revenue / totals.budget : 0;
  const avgCac = totals.orders > 0 ? totals.budget / totals.orders : 0;
  const estUnitGrossMargin = Math.max(0.2, state.latestMetrics.grossMargin || 0.35);
  const estimatedLtv = (avgPrice * estUnitGrossMargin) / Math.max(0.25, 1 - state.repeatPurchaseRate);

  const chartData = simulatedFunnels.map((item) => ({
    name: item.channel.name.replace(/广告|信息流|运营|推广|开发/g, '').slice(0, 6),
    ROAS: Number(item.preview.roas.toFixed(2)),
    边际效率: Math.round(item.preview.marginalEfficiency * 100),
  }));

  const funnelStages = [
    { label: '1. 广告曝光', count: totals.impressions, rate: '100%' },
    {
      label: '2. 有效点击',
      count: totals.clicks,
      rate: totals.impressions > 0 ? formatPercent(totals.clicks / totals.impressions, 2) : '0%',
    },
    {
      label: '3. 客户咨询',
      count: totals.inquiries,
      rate: totals.clicks > 0 ? formatPercent(totals.inquiries / totals.clicks, 1) : '0%',
    },
    {
      label: '4. 有效线索',
      count: totals.leads,
      rate: totals.inquiries > 0 ? formatPercent(totals.leads / totals.inquiries, 1) : '0%',
    },
    {
      label: '5. 成交订单',
      count: totals.orders,
      rate: totals.leads > 0 ? formatPercent(totals.orders / totals.leads, 1) : '0%',
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">市场营销与五级转化漏斗</h1>
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5">
          所有 9 大投放渠道遵循边际收益递减模型；超过饱和拐点后，每追加 1 元预算的获客成本 (CAC) 将持续攀升。
        </p>
      </div>

      {/* 营销核心指标条 */}
      <section className="bt-panel p-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <div className="text-xs text-[var(--ink-muted)]">本月广告总预算</div>
          <div className="text-2xl font-bold mt-1 tabular-nums">{formatMoney(totals.budget)}</div>
          <div className="text-[11px] text-[var(--ink-secondary)] mt-1">
            当前品牌知名度 {state.brandAwareness.toFixed(0)} / 100
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--ink-muted)]">预估综合 ROAS (产出/投入)</div>
          <div
            className={`text-2xl font-bold mt-1 tabular-nums ${
              avgRoas >= 3
                ? 'text-[var(--positive)]'
                : avgRoas >= 1.8
                  ? 'text-[var(--warning)]'
                  : 'text-[var(--danger)]'
            }`}
          >
            {avgRoas.toFixed(2)}x
          </div>
          <div className="text-[11px] text-[var(--ink-secondary)] mt-1 tabular-nums">
            预估广告带动收入 {formatMoney(totals.revenue, true)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--ink-muted)]">预估平均获客成本 (CAC)</div>
          <div className="text-2xl font-bold mt-1 tabular-nums">{formatMoney(avgCac)}</div>
          <div className="text-[11px] text-[var(--ink-secondary)] mt-1 tabular-nums">
            预估成交 {formatNumber(totals.orders)} 单
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--ink-muted)]">客户终身价值 (LTV) / LTV:CAC</div>
          <div className="text-2xl font-bold mt-1 tabular-nums">
            {formatMoney(estimatedLtv)}
          </div>
          <div className="text-[11px] text-[var(--ink-secondary)] mt-1 tabular-nums">
            LTV/CAC = {avgCac > 0 ? (estimatedLtv / avgCac).toFixed(2) : '-'}（健康线 ≥ 3.0）
          </div>
        </div>
      </section>

      {/* 五级漏斗可视化 + 渠道对比图 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 bt-panel p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold">实时五级营销转化漏斗</h2>
          </div>
          <div className="space-y-2.5 pt-1">
            {funnelStages.map((st, idx) => {
              const widthPct = Math.max(18, 100 - idx * 17);
              return (
                <div key={st.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium">{st.label}</span>
                    <span className="tabular-nums text-[var(--ink-secondary)]">
                      {formatNumber(st.count)} · 环节转化 {st.rate}
                    </span>
                  </div>
                  <div className="h-6 rounded-lg bg-[var(--bg-well)] overflow-hidden">
                    <div
                      className="h-full rounded-lg bg-[var(--accent)] flex items-center px-2.5 text-[11px] text-white font-semibold tabular-nums"
                      style={{ width: `${widthPct}%`, opacity: 1 - idx * 0.12 }}
                    >
                      {formatNumber(st.count)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-7 bt-panel p-5 space-y-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold">9 大渠道 ROAS 与边际效率对比</h2>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 10, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar yAxisId="left" dataKey="ROAS" fill="#0E5CAD" radius={[5, 5, 0, 0]} />
                <Bar yAxisId="right" dataKey="边际效率" fill="#157A4B" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* 9大渠道预算调节面板 */}
      <section className="bt-panel overflow-hidden">
        <div className="px-5 py-4 border-b bt-divider flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold">各营销渠道预算分配（拖动实时重算漏斗）</h2>
          </div>
          <span className="text-xs text-[var(--ink-muted)]">饱和拐点越高承载预算越大</span>
        </div>

        <div className="divide-y bt-divider">
          {simulatedFunnels.map(({ channel, preview }) => {
            const overSaturated = channel.budget > channel.saturationPoint;
            return (
              <div key={channel.id} className="p-4 sm:px-5 space-y-2.5 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{channel.name}</span>
                    {overSaturated && (
                      <span className="px-2 py-0.5 rounded bg-[var(--warning-soft)] text-[var(--warning)] font-medium">
                        已超饱和拐点 (¥{(channel.saturationPoint / 1000).toFixed(0)}k)
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="text-[var(--ink-secondary)]">
                      边际效率 <strong className="text-[var(--ink-primary)]">{formatPercent(preview.marginalEfficiency, 0)}</strong>
                    </span>
                    <span className="text-[var(--ink-secondary)]">
                      ROAS <strong className="text-[var(--accent)]">{preview.roas.toFixed(2)}x</strong>
                    </span>
                    <span className="text-[var(--ink-secondary)]">
                      CAC <strong>{formatMoney(preview.cac)}</strong>
                    </span>
                    <span className="text-[var(--ink-secondary)]">
                      预估成交 <strong>{preview.orders}单</strong>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={Math.round(channel.saturationPoint * 2)}
                    step={1000}
                    value={channel.budget}
                    onChange={(e) => setMarketingBudget(channel.id, Number(e.target.value))}
                    className="flex-1 accent-[var(--accent)]"
                  />
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={channel.budget}
                    onChange={(e) => setMarketingBudget(channel.id, Number(e.target.value))}
                    className="w-24 px-2.5 py-1.5 rounded-lg bg-[var(--bg-well)] border bt-divider text-sm font-semibold tabular-nums text-right"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
