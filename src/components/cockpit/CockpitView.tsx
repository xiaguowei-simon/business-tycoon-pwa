import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  Compass,
  Factory,
  Landmark,
  Megaphone,
  Newspaper,
  Package,
  Play,
  Sliders,
  TrendingDown,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useGameStore } from '../../store/useGameStore';
import { INDUSTRIES } from '../../data/industries';
import { EVENT_MAP } from '../../data/events';
import { COURSES } from '../../data/courses';
import { buildPreSettlementPreview } from '../../engine/simulation';
import { formatMoney, formatPercent } from '../../utils/format';

export const CockpitView: React.FC = () => {
  const {
    state,
    setActiveTab,
    setTurnPhase,
    setFormulaModalOpen,
    setSettlementModalOpen,
  } = useGameStore();

  if (!state) return null;

  const industry = INDUSTRIES[state.config.industryId];
  const obs = state.observation;
  const preview = buildPreSettlementPreview(state);
  const latestReport = state.reports[state.reports.length - 1];
  const unresolvedEvents = state.activeEvents.filter((e) => !e.resolvedChoiceId);
  const pendingCrm = state.crmOrders.filter((o) => o.status === 'pending').length;

  const chartData =
    state.reports.length > 0
      ? state.reports.map((r) => ({
          name: `第${r.month}月`,
          营业收入: Math.round(r.revenue),
          净利润: Math.round(r.netProfit),
          期末现金: Math.round(r.endingCash),
        }))
      : [
          {
            name: '初始期',
            营业收入: 0,
            净利润: 0,
            期末现金: Math.round(state.cash),
          },
        ];

  const recommendedIds =
    latestReport?.recommendedCourseIds && latestReport.recommendedCourseIds.length > 0
      ? latestReport.recommendedCourseIds
      : ['course-01', 'course-04', 'course-06'];
  const recommendedCourses = COURSES.filter((c) => recommendedIds.includes(c.id));

  const phases = [
    { id: 'observe' as const, num: '01', label: '市场观察', desc: '读行情与新闻' },
    { id: 'decide' as const, num: '02', label: '经营决策', desc: '定价排产投流' },
    { id: 'simulate' as const, num: '03', label: '执行模拟', desc: '预检风险敞口' },
    { id: 'settle' as const, num: '04', label: '经营结算', desc: '生成财务报告' },
  ];

  return (
    <div className="space-y-5">
      {/* 1. Signature Element：月度四阶段指挥条 */}
      <section className="bt-panel p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              第 {state.month} 月经营驾驶舱
            </h1>
            <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5">
              目标：{state.config.businessGoal}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFormulaModalOpen(true)}
              className="px-3.5 py-2 rounded-xl text-xs font-medium bg-[var(--bg-well)] text-[var(--ink-primary)] flex items-center gap-1.5 bt-press bt-hover-surface"
            >
              <Calculator className="w-3.5 h-3.5 text-[var(--accent)]" />
              查看计算逻辑
            </button>
            {!state.bankrupt && (
              <button
                type="button"
                onClick={() => setSettlementModalOpen(true)}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-[var(--accent)] text-white flex items-center gap-1.5 bt-press bt-hover-accent"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                结束本月并结算
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {phases.map((p) => {
            const active = state.phase === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  if (p.id === 'simulate' || p.id === 'settle') {
                    setSettlementModalOpen(true);
                  } else {
                    setTurnPhase(p.id);
                  }
                }}
                className={`p-3 rounded-xl text-left border bt-press ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'bt-divider bg-[var(--bg-well)]/60 bt-hover-surface'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-bold tabular-nums ${
                      active ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    阶段 {p.num}
                  </span>
                  {active && <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />}
                </div>
                <div className="text-sm font-semibold mt-1">{p.label}</div>
                <div className="text-[11px] text-[var(--ink-secondary)] mt-0.5">{p.desc}</div>
              </button>
            );
          })}
        </div>

        {/* 入门模式实时经营引导 */}
        {state.config.difficulty === 'beginner' && !state.bankrupt && (
          <div className="rounded-xl bg-[var(--accent-soft)] px-4 py-3 flex items-start gap-2.5 text-xs">
            <Compass className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-semibold text-[var(--accent)]">入门新手经营引导</div>
              <p className="text-[var(--ink-primary)] leading-relaxed">
                建议按顺序检查：① 观察下方本月景气度与原料价格指数；② 前往「企业事件」处理 {unresolvedEvents.length} 项待决事件；③ 前往「产品管理」核对售价与毛利率、「供应链」确认排产与备料；④ 确认预计支出不超过现金安全垫后，点击「结束本月」查看三张财务报表。
              </p>
            </div>
          </div>
        )}
      </section>

      {/* 2. 核心财务与运营概览条（扁平分栏，杜绝套娃卡片） */}
      <section className="bt-panel p-4 sm:p-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 divide-y sm:divide-y-0 sm:divide-x bt-divider">
          <div className="pt-2 sm:pt-0 sm:pl-0">
            <div className="text-xs text-[var(--ink-muted)]">现金流安全期 (Runway)</div>
            <div
              className={`text-2xl font-bold mt-1 tabular-nums ${
                state.latestMetrics.cashRunwayMonths < 3
                  ? 'text-[var(--danger)]'
                  : state.latestMetrics.cashRunwayMonths < 6
                    ? 'text-[var(--warning)]'
                    : 'text-[var(--positive)]'
              }`}
            >
              {state.latestMetrics.cashRunwayMonths.toFixed(1)} 个月
            </div>
            <div className="text-[11px] text-[var(--ink-secondary)] mt-1 tabular-nums">
              账面现金 {formatMoney(state.cash)}
            </div>
          </div>

          <div className="pt-2 sm:pt-0 sm:pl-4">
            <div className="text-xs text-[var(--ink-muted)]">综合毛利率 / 净利率</div>
            <div className="text-2xl font-bold mt-1 tabular-nums">
              {formatPercent(state.latestMetrics.grossMargin, 1)}
              <span className="text-sm font-medium text-[var(--ink-secondary)] ml-1.5">
                / {formatPercent(state.latestMetrics.netMargin, 1)}
              </span>
            </div>
            <div className="text-[11px] text-[var(--ink-secondary)] mt-1 tabular-nums">
              盈亏平衡营收 {formatMoney(state.latestMetrics.breakEvenRevenue, true)}
            </div>
          </div>

          <div className="pt-2 sm:pt-0 sm:pl-4">
            <div className="text-xs text-[var(--ink-muted)]">市场份额 / 品牌知名度</div>
            <div className="text-2xl font-bold mt-1 tabular-nums">
              {formatPercent(state.marketShare, 1)}
              <span className="text-sm font-medium text-[var(--accent)] ml-1.5">
                品牌 {state.brandAwareness.toFixed(0)}
              </span>
            </div>
            <div className="text-[11px] text-[var(--ink-secondary)] mt-1 tabular-nums">
              客户满意度 {state.customerSatisfaction.toFixed(0)} · 复购 {formatPercent(state.repeatPurchaseRate, 0)}
            </div>
          </div>

          <div className="pt-2 sm:pt-0 sm:pl-4">
            <div className="text-xs text-[var(--ink-muted)]">资产负债率 / 创始人持股</div>
            <div className="text-2xl font-bold mt-1 tabular-nums">
              {formatPercent(state.latestMetrics.debtToAssetRatio, 1)}
              <span className="text-sm font-medium text-[var(--ink-secondary)] ml-1.5">
                / {formatPercent(state.founderOwnership, 0)}
              </span>
            </div>
            <div className="text-[11px] text-[var(--ink-secondary)] mt-1 tabular-nums">
              预计本月刚性支出 {formatMoney(preview.estimatedImmediateCashOut, true)}
            </div>
          </div>
        </div>
      </section>

      {/* 3. 第一阶段：市场观察 + 待决事件与 CRM 待办 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 市场观察面板 */}
        <section className="lg:col-span-7 bt-panel p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Newspaper className="w-4 h-4 text-[var(--accent)]" />
              <h2 className="text-base font-semibold">本月市场观察与行业动态</h2>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-md bg-[var(--bg-well)] text-[var(--ink-secondary)] font-medium">
              {obs.seasonalLabel}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="bt-well p-3">
              <div className="text-[var(--ink-muted)]">市场总容量</div>
              <div className="text-base font-bold mt-0.5 tabular-nums">
                {obs.marketDemandTotal.toLocaleString()} {industry.unitLabel}
              </div>
            </div>
            <div className="bt-well p-3">
              <div className="text-[var(--ink-muted)]">宏观景气度</div>
              <div
                className={`text-base font-bold mt-0.5 tabular-nums flex items-center gap-1 ${
                  obs.macroEconomyIndex >= 1.02
                    ? 'text-[var(--positive)]'
                    : obs.macroEconomyIndex <= 0.96
                      ? 'text-[var(--warning)]'
                      : ''
                }`}
              >
                {obs.macroEconomyIndex >= 1 ? (
                  <TrendingUp className="w-3.5 h-3.5" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5" />
                )}
                {(obs.macroEconomyIndex * 100).toFixed(0)}
              </div>
            </div>
            <div className="bt-well p-3">
              <div className="text-[var(--ink-muted)]">季节需求系数</div>
              <div className="text-base font-bold mt-0.5 tabular-nums">
                {obs.seasonalMultiplier.toFixed(2)}x
              </div>
            </div>
            <div className="bt-well p-3">
              <div className="text-[var(--ink-muted)]">原材料价格指数</div>
              <div
                className={`text-base font-bold mt-0.5 tabular-nums ${
                  obs.rawMaterialPriceIndex >= 1.06
                    ? 'text-[var(--danger)]'
                    : obs.rawMaterialPriceIndex <= 0.95
                      ? 'text-[var(--positive)]'
                      : ''
                }`}
              >
                {(obs.rawMaterialPriceIndex * 100).toFixed(0)}
              </div>
            </div>
          </div>

          <div className="text-xs text-[var(--ink-secondary)]">
            消费趋势洞察：<span className="text-[var(--ink-primary)] font-medium">{obs.consumerTrendLabel}</span>
          </div>

          <div className="divide-y bt-divider border-t bt-divider">
            {obs.industryNews.map((n) => (
              <div key={n.id} className="py-3 flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-sm font-medium">{n.headline}</div>
                  <div className="text-xs text-[var(--ink-secondary)]">{n.impactSummary}</div>
                </div>
                <span
                  className={`text-[11px] px-2 py-0.5 rounded shrink-0 font-medium ${
                    n.sentiment === 'positive'
                      ? 'bg-[var(--positive-soft)] text-[var(--positive)]'
                      : n.sentiment === 'negative'
                        ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                        : 'bg-[var(--bg-well)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {n.sentiment === 'positive' ? '利好' : n.sentiment === 'negative' ? '警示' : '中性'}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* 本月关键决策待办 */}
        <section className="lg:col-span-5 bt-panel p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">本月决策指挥清单</h2>
            <span className="text-xs text-[var(--ink-muted)]">点击直达调整</span>
          </div>

          {/* 待决事件高亮 */}
          {unresolvedEvents.length > 0 ? (
            <button
              type="button"
              onClick={() => setActiveTab('events')}
              className="w-full p-3.5 rounded-xl bg-[var(--warning-soft)] border border-[var(--warning)]/35 text-left flex items-center justify-between gap-3 bt-press"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <Zap className="w-4 h-4 text-[var(--warning)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--warning)]">
                    {unresolvedEvents.length} 项突发经营事件待您拍板
                  </div>
                  <div className="text-xs text-[var(--ink-primary)] truncate mt-0.5">
                    {EVENT_MAP[unresolvedEvents[0].eventId]?.title}
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[var(--warning)] shrink-0" />
            </button>
          ) : (
            <div className="p-3 rounded-xl bg-[var(--positive-soft)] flex items-center gap-2 text-xs text-[var(--positive)]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>本月突发经营事件已全部决策完毕。</span>
            </div>
          )}

          {/* 快速导航动作清单 */}
          <div className="divide-y bt-divider border-t bt-divider">
            {[
              {
                tab: 'products' as const,
                icon: Package,
                title: '产品定价与成本结构',
                detail: `${state.products.filter((p) => p.active).length} 款在售产品`,
              },
              {
                tab: 'supply' as const,
                icon: Factory,
                title: '原材料采购与排产计划',
                detail: `原料备货 ${formatMoney(state.materialPlan.orderValue, true)} · 预计产能 ${formatPercent(preview.capacityUtilizationForecast, 0)}`,
              },
              {
                tab: 'marketing' as const,
                icon: Megaphone,
                title: '广告投放与渠道分配',
                detail: `本月预算 ${formatMoney(preview.estimatedAdBudget)}`,
              },
              {
                tab: 'sales' as const,
                icon: Sliders,
                title: '大客户 CRM 订单审批',
                detail: `${pendingCrm} 笔待审批 / 谈判订单`,
              },
              {
                tab: 'hr' as const,
                icon: Users,
                title: '员工编制、调薪与培训',
                detail: `当前 ${state.staff.reduce((s, g) => s + g.count, 0)} 人 · 月薪资 ${formatMoney(preview.estimatedPayroll, true)}`,
              },
              {
                tab: 'finance' as const,
                icon: Landmark,
                title: '财务三表、贷款与投资',
                detail: `在贷 ${state.loans.length} 笔 · 应收 ${formatMoney(state.latestBalanceSheet.accountsReceivable, true)}`,
              },
            ].map((row) => {
              const Icon = row.icon;
              return (
                <button
                  key={row.tab}
                  type="button"
                  onClick={() => setActiveTab(row.tab)}
                  className="w-full py-2.5 px-1 flex items-center justify-between gap-2 text-left bt-press bt-hover-surface rounded-lg"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 text-[var(--accent)] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium">{row.title}</div>
                      <div className="text-xs text-[var(--ink-muted)] truncate tabular-nums">
                        {row.detail}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* 4. 营收/利润/现金流趋势图 + 智能课程推荐 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-8 bt-panel p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">经营财务趋势曲线</h2>
              <p className="text-xs text-[var(--ink-muted)]">
                追踪月度营业收入、净利润与期末现金余额的变化轨迹
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className="text-xs font-medium text-[var(--accent)] bt-press"
            >
              完整经营报告 →
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: 'var(--ink-muted)' }}
                  tickFormatter={(v) => `${Math.round(v / 10000)}万`}
                />
                <Tooltip
                  formatter={(value: number) => formatMoney(value)}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line type="monotone" dataKey="营业收入" stroke="#0E5CAD" strokeWidth={2.2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="净利润" stroke="#157A4B" strokeWidth={2.2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="期末现金" stroke="#C2600A" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 2.5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-4 bt-panel p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[var(--accent)]" />
              <h2 className="text-base font-semibold">针对当前经营推荐课程</h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('academy')}
              className="text-xs text-[var(--accent)] font-medium bt-press"
            >
              全部 20 课
            </button>
          </div>

          {latestReport && (
            <div className="bt-well p-3 text-xs space-y-1">
              <div className="font-semibold flex items-center gap-1.5 text-[var(--ink-primary)]">
                <AlertCircle className="w-3.5 h-3.5 text-[var(--warning)]" />
                上月核心诊断摘要
              </div>
              <p className="text-[var(--ink-secondary)] leading-relaxed">{latestReport.riskSummary}</p>
            </div>
          )}

          <div className="divide-y bt-divider border-t bt-divider">
            {recommendedCourses.map((course) => (
              <button
                key={course.id}
                type="button"
                onClick={() => setActiveTab('academy')}
                className="w-full py-3 text-left flex items-start justify-between gap-2 bt-press bt-hover-surface rounded-lg px-1"
              >
                <div>
                  <div className="text-sm font-semibold">
                    第{course.order}课 · {course.title}
                  </div>
                  <div className="text-xs text-[var(--ink-secondary)] mt-0.5 line-clamp-2">
                    {course.subtitle}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0 mt-1" />
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
