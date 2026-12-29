import React from 'react';
import { Eye, ShieldAlert, Swords } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { useGameStore } from '../../store/useGameStore';
import { computeCompetitionIntensity } from '../../engine/formulas';
import { formatMoney, formatPercent, POSITIONING_LABELS } from '../../utils/format';

const STRATEGY_LABELS = {
  price_war: '低价抢量',
  quality_leader: '品质领先',
  brand_push: '重金推品牌',
  niche_focus: '细分差异化',
  steady: '稳健防守',
} as const;

export const CompetitionView: React.FC = () => {
  const { state } = useGameStore();
  if (!state) return null;

  const activeComps = state.competitors.filter((c) => c.active);
  const exitedComps = state.competitors.filter((c) => !c.active);
  const intensity = computeCompetitionIntensity(state.competitors);

  const activeProducts = state.products.filter((p) => p.active);
  const myAvgPrice =
    activeProducts.reduce((s, p) => s + p.price, 0) / Math.max(1, activeProducts.length);
  const myAvgQuality =
    activeProducts.reduce((s, p) => s + p.quality, 0) / Math.max(1, activeProducts.length);

  const shareData = [
    { name: `${state.config.companyName}（我方）`, 份额: Number((state.marketShare * 100).toFixed(1)), isMe: true },
    ...activeComps.map((c) => ({
      name: c.name,
      份额: Number((c.marketShare * 100).toFixed(1)),
      isMe: false,
    })),
  ].sort((a, b) => b.份额 - a.份额);

  const scatterData = [
    {
      name: `${state.config.companyName}（我方）`,
      价格: Math.round(myAvgPrice),
      质量: Math.round(myAvgQuality),
      品牌: Math.round(state.brandAwareness),
      isMe: true,
    },
    ...activeComps.map((c) => ({
      name: c.name,
      价格: Math.round(c.avgPrice),
      质量: Math.round(c.quality),
      品牌: Math.round(c.brandStrength),
      isMe: false,
    })),
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">市场竞争格局与公开情报</h1>
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5">
          遵循真实商业信息边界：可观测对手定价、产品口碑、品牌声量与策略动向，无法偷窥对手内部利润与现金流。
        </p>
      </div>

      {/* 竞争强度概览 */}
      <section className="bt-panel p-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <div className="text-xs text-[var(--ink-muted)]">我方市场份额</div>
          <div className="text-2xl font-bold mt-1 text-[var(--accent)] tabular-nums">
            {formatPercent(state.marketShare, 1)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--ink-muted)]">活跃竞争对手数</div>
          <div className="text-2xl font-bold mt-1 tabular-nums">
            {activeComps.length} 家
            {exitedComps.length > 0 && (
              <span className="text-xs text-[var(--ink-muted)] ml-1.5">（{exitedComps.length}家已退出）</span>
            )}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--ink-muted)]">市场竞争烈度指数</div>
          <div
            className={`text-2xl font-bold mt-1 tabular-nums ${
              intensity >= 1.2 ? 'text-[var(--danger)]' : intensity >= 1.05 ? 'text-[var(--warning)]' : 'text-[var(--positive)]'
            }`}
          >
            {intensity.toFixed(2)}x
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--ink-muted)]">我方均价 / 均质</div>
          <div className="text-xl font-bold mt-1 tabular-nums">
            {formatMoney(myAvgPrice)} <span className="text-sm text-[var(--ink-secondary)]">/ {myAvgQuality.toFixed(0)}分</span>
          </div>
        </div>
      </section>

      {/* 市场份额柱状图 + 价格品质竞争定位散点图 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bt-panel p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Swords className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold">市场份额分布 (%)</h2>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={shareData} layout="vertical" margin={{ top: 4, right: 20, left: 20, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" />
                <XAxis type="number" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} />
                <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: 'var(--ink-secondary)' }} />
                <Tooltip
                  formatter={(v: number) => `${v}%`}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="份额" radius={[0, 6, 6, 0]}>
                  {shareData.map((entry, index) => (
                    <Cell key={index} fill={entry.isMe ? '#0E5CAD' : '#7C8EA6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bt-panel p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">价格 × 品质战略定位象限</h2>
            <span className="text-xs text-[var(--ink-muted)]">气泡大小 = 品牌实力</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 16, bottom: 10, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" />
                <XAxis type="number" dataKey="价格" name="均价" unit="元" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} />
                <YAxis type="number" dataKey="质量" name="品质" domain={[50, 100]} tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} />
                <ZAxis type="number" dataKey="品牌" range={[80, 420]} name="品牌" />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Scatter name="市场玩家" data={scatterData}>
                  {scatterData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.isMe ? '#157A4B' : '#0E5CAD'} />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* 竞争对手公开情报台账 */}
      <section className="bt-panel overflow-hidden">
        <div className="px-5 py-4 border-b bt-divider flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold">活跃竞争企业公开情报</h2>
          </div>
          <span className="text-xs text-[var(--ink-muted)] flex items-center gap-1">
            <ShieldAlert className="w-3.5 h-3.5" />
            内部财报数据保密不可见
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b bt-divider text-[var(--ink-muted)]">
                <th className="py-3 px-4">竞争企业</th>
                <th className="py-3 px-2">定位</th>
                <th className="py-3 px-2">市场均价</th>
                <th className="py-3 px-2">口碑品质</th>
                <th className="py-3 px-2">品牌实力</th>
                <th className="py-3 px-2">广告声量</th>
                <th className="py-3 px-2">市占率</th>
                <th className="py-3 px-2">当前策略</th>
                <th className="py-3 px-4">近期动向</th>
              </tr>
            </thead>
            <tbody className="divide-y bt-divider tabular-nums">
              {state.competitors.map((comp) => (
                <tr key={comp.id} className={!comp.active ? 'opacity-50' : ''}>
                  <td className="py-3 px-4 font-semibold">
                    {comp.name}
                    {!comp.active && <span className="ml-1.5 text-[10px] text-[var(--danger)]">(已退出)</span>}
                  </td>
                  <td className="py-3 px-2">{POSITIONING_LABELS[comp.positioning]}</td>
                  <td className="py-3 px-2">{formatMoney(comp.avgPrice)}</td>
                  <td className="py-3 px-2">{comp.quality.toFixed(0)}</td>
                  <td className="py-3 px-2">{comp.brandStrength.toFixed(0)}</td>
                  <td className="py-3 px-2">
                    {comp.adSpendLevel === 'high' ? '高强度' : comp.adSpendLevel === 'medium' ? '中等' : '克制'}
                  </td>
                  <td className="py-3 px-2 font-semibold">{formatPercent(comp.marketShare, 1)}</td>
                  <td className="py-3 px-2">
                    <span
                      className={`px-2 py-0.5 rounded font-medium ${
                        comp.strategy === 'price_war'
                          ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
                          : 'bg-[var(--bg-well)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {STRATEGY_LABELS[comp.strategy]}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-[var(--ink-secondary)]">{comp.lastMoveNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
