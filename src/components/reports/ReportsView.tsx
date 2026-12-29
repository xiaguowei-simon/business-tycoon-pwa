import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  FileText,
  RefreshCw,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useGameStore } from '../../store/useGameStore';
import { COURSES } from '../../data/courses';
import { formatMoney, formatPercent } from '../../utils/format';

export const ReportsView: React.FC = () => {
  const { state, setActiveTab, setScreen } = useGameStore();
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number>(-1);
  const [tab, setTab] = useState<'monthly' | 'annual'>('monthly');

  if (!state) return null;

  const reports = state.reports;
  const activeReport =
    reports.length > 0
      ? selectedMonthIdx >= 0 && selectedMonthIdx < reports.length
        ? reports[selectedMonthIdx]
        : reports[reports.length - 1]
      : null;

  // 按每 12 个月聚合年度报告
  const annualGroups: Array<{
    year: number;
    monthsCount: number;
    revenue: number;
    netProfit: number;
    avgMargin: number;
    endingCash: number;
    endingValuation: number;
    endingShare: number;
  }> = [];
  for (let i = 0; i < reports.length; i += 12) {
    const slice = reports.slice(i, i + 12);
    const rev = slice.reduce((s, r) => s + r.revenue, 0);
    const np = slice.reduce((s, r) => s + r.netProfit, 0);
    const last = slice[slice.length - 1];
    annualGroups.push({
      year: Math.floor(i / 12) + 1,
      monthsCount: slice.length,
      revenue: rev,
      netProfit: np,
      avgMargin: rev > 0 ? np / rev : 0,
      endingCash: last.endingCash,
      endingValuation: last.valuation,
      endingShare: last.marketShare,
    });
  }

  const trendData = reports.map((r) => ({
    name: `第${r.month}月`,
    营业收入: Math.round(r.revenue),
    净利润: Math.round(r.netProfit),
    企业估值: Math.round(r.valuation / 10), // 缩放展示趋势或单独图
    期末现金: Math.round(r.endingCash),
  }));

  return (
    <div className="space-y-5">
      {/* 破产复盘报告（不直接结束学习，提供深度诊断与学习指引） */}
      {state.bankrupt && state.postMortem && (
        <section className="bt-panel p-5 sm:p-6 border-2 border-[var(--danger)]/50 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--danger-soft)] text-[var(--danger)] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-[var(--danger)]">
                  企业破产复盘报告（止步第 {state.postMortem.month} 月）
                </h1>
                <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5">
                  {state.postMortem.reason}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setScreen('wizard')}
              className="px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold flex items-center gap-1.5 bt-press shrink-0"
            >
              <RefreshCw className="w-4 h-4" />
              带着复盘经验重新创业
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bt-well p-4 text-xs tabular-nums">
            <div>
              <div className="text-[var(--ink-muted)]">累计营业收入</div>
              <div className="text-base font-bold mt-0.5">{formatMoney(state.postMortem.cumulativeRevenue)}</div>
            </div>
            <div>
              <div className="text-[var(--ink-muted)]">累计净利润</div>
              <div className="text-base font-bold mt-0.5 text-[var(--danger)]">
                {formatMoney(state.postMortem.cumulativeNetProfit)}
              </div>
            </div>
            <div>
              <div className="text-[var(--ink-muted)]">历史最高估值</div>
              <div className="text-base font-bold mt-0.5">{formatMoney(state.postMortem.peakValuation, true)}</div>
            </div>
            <div>
              <div className="text-[var(--ink-muted)]">末月资产负债率</div>
              <div className="text-base font-bold mt-0.5">{formatPercent(state.postMortem.debtToAssetRatio)}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <div className="font-semibold text-sm">核心败因诊断</div>
              <ul className="list-disc pl-4 space-y-1.5 text-[var(--ink-secondary)] leading-relaxed">
                {state.postMortem.rootCauses.map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <div className="font-semibold text-sm">关键商业教训与下次改进方向</div>
              <ul className="list-disc pl-4 space-y-1.5 text-[var(--ink-primary)] leading-relaxed">
                {state.postMortem.lessons.map((l, idx) => (
                  <li key={idx}>{l}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="pt-3 border-t bt-divider flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-[var(--ink-secondary)]">推荐复盘课程：</span>
            {COURSES.filter((c) => state.postMortem!.recommendedCourseIds.includes(c.id)).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveTab('academy')}
                className="px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] font-medium bt-press"
              >
                第{c.order}课 · {c.title}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 达成阶段经营目标横幅 */}
      {state.goalAchieved && !state.bankrupt && (
        <div className="rounded-xl border border-[var(--positive)]/40 bg-[var(--positive-soft)] p-4 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-[var(--positive)] shrink-0" />
            <div>
              <div className="font-bold text-sm text-[var(--positive)]">
                恭喜！您已顺利完成本阶段 {state.config.targetMonths} 个月经营挑战目标
              </div>
              <div className="text-[var(--ink-primary)] mt-0.5">
                您仍可以继续推进后续月份扩展商业版图，或导出存档复盘。
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">经营分析报告与历史趋势</h1>
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5">
            每条经营建议由本地规则引擎基于真实结算数据生成，绝不编造虚构诊断。
          </p>
        </div>

        <div className="flex gap-1.5 bg-[var(--bg-well)] p-1 rounded-xl self-start">
          <button
            type="button"
            onClick={() => setTab('monthly')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold bt-press ${
              tab === 'monthly'
                ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            月度诊断报告
          </button>
          <button
            type="button"
            onClick={() => setTab('annual')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold bt-press ${
              tab === 'annual'
                ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            年度汇总与趋势
          </button>
        </div>
      </div>

      {reports.length === 0 ? (
        <div className="bt-panel p-10 text-center space-y-2">
          <FileText className="w-8 h-8 text-[var(--ink-muted)] mx-auto" />
          <div className="font-semibold text-sm">尚无月度结算报告</div>
          <p className="text-xs text-[var(--ink-secondary)]">
            请先在经营驾驶舱完成第 1 月的决策，并点击顶部「结束本月」生成首份经营分析报告。
          </p>
        </div>
      ) : tab === 'monthly' && activeReport ? (
        <div className="space-y-5">
          {/* 月份切换器 */}
          <div className="flex flex-wrap gap-1.5">
            {reports.map((r, idx) => {
              const selected = activeReport.month === r.month;
              return (
                <button
                  key={r.month}
                  type="button"
                  onClick={() => setSelectedMonthIdx(idx)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold tabular-nums bt-press ${
                    selected
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-[var(--bg-surface)] border bt-divider text-[var(--ink-secondary)]'
                  }`}
                >
                  第 {r.month} 月
                </button>
              );
            })}
          </div>

          {/* 单月报告主体 */}
          <section className="bt-panel p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b bt-divider pb-3">
              <div>
                <h2 className="text-lg font-bold">第 {activeReport.month} 月经营分析报告</h2>
                <p className="text-xs text-[var(--ink-secondary)] mt-0.5">{activeReport.riskSummary}</p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[var(--bg-well)] tabular-nums">
                健康度 {activeReport.healthScore} 分 · 市占率 {formatPercent(activeReport.marketShare, 1)}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bt-well p-4 text-xs tabular-nums">
              <div>
                <div className="text-[var(--ink-muted)]">本月营收</div>
                <div className="text-lg font-bold mt-0.5">{formatMoney(activeReport.revenue)}</div>
              </div>
              <div>
                <div className="text-[var(--ink-muted)]">本月净利润</div>
                <div
                  className={`text-lg font-bold mt-0.5 ${
                    activeReport.netProfit >= 0 ? 'text-[var(--positive)]' : 'text-[var(--danger)]'
                  }`}
                >
                  {formatMoney(activeReport.netProfit)}
                </div>
              </div>
              <div>
                <div className="text-[var(--ink-muted)]">现金净变动</div>
                <div
                  className={`text-lg font-bold mt-0.5 ${
                    activeReport.cashChange >= 0 ? 'text-[var(--positive)]' : 'text-[var(--warning)]'
                  }`}
                >
                  {formatMoney(activeReport.cashChange)}
                </div>
              </div>
              <div>
                <div className="text-[var(--ink-muted)]">月末企业估值</div>
                <div className="text-lg font-bold mt-0.5">{formatMoney(activeReport.valuation, true)}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="space-y-1">
                <div className="font-semibold text-[var(--ink-primary)]">产品表现</div>
                <p className="text-[var(--ink-secondary)] leading-relaxed">{activeReport.topProductSummary}</p>
              </div>
              <div className="space-y-1">
                <div className="font-semibold text-[var(--ink-primary)]">广告与营销效率</div>
                <p className="text-[var(--ink-secondary)] leading-relaxed">{activeReport.marketingSummary}</p>
              </div>
              <div className="space-y-1">
                <div className="font-semibold text-[var(--ink-primary)]">库存与产能表现</div>
                <p className="text-[var(--ink-secondary)] leading-relaxed">{activeReport.inventorySummary}</p>
              </div>
            </div>

            {/* 本地规则引擎数据驱动建议 */}
            <div className="space-y-3 pt-3 border-t bt-divider">
              <div className="text-sm font-semibold">下月行动建议（附真实数据依据）</div>
              <div className="space-y-2.5">
                {activeReport.advisories.map((adv) => (
                  <div
                    key={adv.id}
                    className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                      adv.severity === 'critical'
                        ? 'border-[var(--danger)]/40 bg-[var(--danger-soft)]'
                        : adv.severity === 'warning'
                          ? 'border-[var(--warning)]/40 bg-[var(--warning-soft)]'
                          : adv.severity === 'positive'
                            ? 'border-[var(--positive)]/40 bg-[var(--positive-soft)]'
                            : 'bt-divider bg-[var(--bg-well)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm flex items-center gap-1.5">
                        {adv.severity === 'positive' ? (
                          <CheckCircle2 className="w-4 h-4 text-[var(--positive)]" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-[var(--warning)]" />
                        )}
                        {adv.title}
                      </span>
                      {adv.relatedCourseId && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('academy')}
                          className="text-[11px] text-[var(--accent)] font-semibold flex items-center gap-1 bt-press"
                        >
                          <BookOpen className="w-3 h-3" />
                          学习相关课程
                        </button>
                      )}
                    </div>
                    <div className="text-[var(--ink-primary)]">
                      <strong>数据依据：</strong>
                      {adv.evidence}
                    </div>
                    <div className="text-[var(--ink-secondary)]">
                      <strong>执行建议：</strong>
                      {adv.suggestion}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-5">
          {/* 历史趋势面积图 */}
          <section className="bt-panel p-5 space-y-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[var(--accent)]" />
              <h2 className="text-base font-semibold">全周期历史财务趋势</h2>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 10, right: 12, left: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: 'var(--ink-muted)' }}
                    tickFormatter={(v) => `${Math.round(v / 10000)}万`}
                  />
                  <Tooltip
                    formatter={(v: number) => formatMoney(v)}
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Area type="monotone" dataKey="营业收入" stroke="#0E5CAD" fill="#0E5CAD" fillOpacity={0.15} strokeWidth={2} />
                  <Area type="monotone" dataKey="净利润" stroke="#157A4B" fill="#157A4B" fillOpacity={0.18} strokeWidth={2} />
                  <Area type="monotone" dataKey="期末现金" stroke="#C2600A" fill="#C2600A" fillOpacity={0.1} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* 年度报告汇总表 */}
          <section className="bt-panel p-5 space-y-3">
            <h2 className="text-base font-semibold">年度经营汇总表</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b bt-divider text-[var(--ink-muted)]">
                    <th className="py-2 pr-3">经营年度</th>
                    <th className="py-2 px-2">包含月数</th>
                    <th className="py-2 px-2">年度总营收</th>
                    <th className="py-2 px-2">年度总净利</th>
                    <th className="py-2 px-2">年度净利率</th>
                    <th className="py-2 px-2">年末现金</th>
                    <th className="py-2 px-2">年末估值</th>
                    <th className="py-2 pl-2">年末份额</th>
                  </tr>
                </thead>
                <tbody className="divide-y bt-divider tabular-nums">
                  {annualGroups.map((y) => (
                    <tr key={y.year}>
                      <td className="py-2.5 pr-3 font-semibold">第 {y.year} 年度</td>
                      <td className="py-2.5 px-2">{y.monthsCount} 个月</td>
                      <td className="py-2.5 px-2">{formatMoney(y.revenue)}</td>
                      <td
                        className={`py-2.5 px-2 font-semibold ${
                          y.netProfit >= 0 ? 'text-[var(--positive)]' : 'text-[var(--danger)]'
                        }`}
                      >
                        {formatMoney(y.netProfit)}
                      </td>
                      <td className="py-2.5 px-2">{formatPercent(y.avgMargin)}</td>
                      <td className="py-2.5 px-2">{formatMoney(y.endingCash)}</td>
                      <td className="py-2.5 px-2 font-semibold">{formatMoney(y.endingValuation, true)}</td>
                      <td className="py-2.5 pl-2">{formatPercent(y.endingShare)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
