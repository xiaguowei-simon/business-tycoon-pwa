import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Briefcase,
  Calculator,
  ChevronDown,
  ChevronUp,
  Factory,
  FlaskConical,
  HardDrive,
  Home,
  Landmark,
  LayoutDashboard,
  Megaphone,
  Menu,
  Moon,
  Package,
  Play,
  Sun,
  Swords,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { NavTab, useGameStore } from '../../store/useGameStore';
import { INDUSTRIES } from '../../data/industries';
import { formatMoney } from '../../utils/format';

interface NavItem {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
  requiresCompany?: boolean;
  group: '经营核心' | '商业市场' | '财务复盘' | '学习与工具';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'cockpit', label: '经营驾驶舱', shortLabel: '驾驶舱', icon: LayoutDashboard, requiresCompany: true, group: '经营核心' },
  { id: 'products', label: '产品管理', shortLabel: '产品', icon: Package, requiresCompany: true, group: '经营核心' },
  { id: 'supply', label: '生产与供应链', shortLabel: '产供链', icon: Factory, requiresCompany: true, group: '经营核心' },
  { id: 'hr', label: '人力资源', shortLabel: '人力', icon: Users, requiresCompany: true, group: '经营核心' },
  { id: 'marketing', label: '市场营销', shortLabel: '营销', icon: Megaphone, requiresCompany: true, group: '商业市场' },
  { id: 'sales', label: '销售与客户 CRM', shortLabel: '销售', icon: Briefcase, requiresCompany: true, group: '商业市场' },
  { id: 'competition', label: '市场竞争', shortLabel: '竞争', icon: Swords, requiresCompany: true, group: '商业市场' },
  { id: 'events', label: '企业事件中心', shortLabel: '事件', icon: Zap, requiresCompany: true, group: '商业市场' },
  { id: 'finance', label: '财务与融资', shortLabel: '财务', icon: Landmark, requiresCompany: true, group: '财务复盘' },
  { id: 'reports', label: '经营分析报告', shortLabel: '报告', icon: BarChart3, requiresCompany: true, group: '财务复盘' },
  { id: 'lab', label: '商业实验室', shortLabel: '实验室', icon: FlaskConical, group: '学习与工具' },
  { id: 'academy', label: '商业学习中心', shortLabel: '课程', icon: BookOpen, group: '学习与工具' },
  { id: 'saves', label: '存档管理', shortLabel: '存档', icon: HardDrive, group: '学习与工具' },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    activeTab,
    setActiveTab,
    setScreen,
    theme,
    toggleTheme,
    setFormulaModalOpen,
    setSettlementModalOpen,
    toasts,
    dismissToast,
  } = useGameStore();

  const [mobileKpiExpanded, setMobileKpiExpanded] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const totalEmployees = state ? state.staff.reduce((s, g) => s + g.count, 0) : 0;
  const unresolvedEvents = state ? state.activeEvents.filter((e) => !e.resolvedChoiceId).length : 0;
  const industryName = state ? INDUSTRIES[state.config.industryId].name : '';

  const healthColor = !state
    ? 'var(--accent)'
    : state.healthScore >= 70
      ? 'var(--positive)'
      : state.healthScore >= 45
        ? 'var(--warning)'
        : 'var(--danger)';

  const groups: NavItem['group'][] = ['经营核心', '商业市场', '财务复盘', '学习与工具'];

  const handleNavClick = (item: NavItem) => {
    if (item.requiresCompany && !state) {
      setScreen('wizard');
      return;
    }
    setActiveTab(item.id);
    setMobileDrawerOpen(false);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col lg:flex-row bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* 桌面端左侧导航栏 */}
      <aside className="hidden lg:flex lg:w-60 xl:w-64 shrink-0 flex-col border-r bt-divider bg-[var(--bg-surface)] sticky top-0 h-[100dvh]">
        <div className="px-4 py-4 border-b bt-divider flex items-center justify-between">
          <button
            type="button"
            onClick={() => setScreen('welcome')}
            className="flex items-center gap-2.5 text-left bt-press"
          >
            <div className="w-8 h-8 rounded-lg bg-[var(--accent)] text-white flex items-center justify-center font-bold text-sm">
              BT
            </div>
            <div>
              <div className="text-sm font-semibold leading-tight">商业模拟器</div>
              <div className="text-[11px] text-[var(--ink-muted)]">Business Tycoon Lab</div>
            </div>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--ink-secondary)] bt-press bt-hover-surface"
            aria-label="切换深浅色主题"
            title="切换深浅色主题"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <nav className="bt-scroll flex-1 px-3 py-3 space-y-4" aria-label="主功能导航">
          {groups.map((grp) => {
            const grpItems = NAV_ITEMS.filter((i) => i.group === grp);
            return (
              <div key={grp} className="space-y-1">
                <div className="px-2.5 text-xs font-medium text-[var(--ink-muted)]">{grp}</div>
                {grpItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  const disabled = Boolean(item.requiresCompany && !state);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleNavClick(item)}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-sm bt-press ${
                        active
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                          : 'text-[var(--ink-secondary)] bt-hover-surface'
                      } disabled:opacity-40`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {item.id === 'events' && unresolvedEvents > 0 && (
                        <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded-full bg-[var(--warning)] text-white tabular-nums">
                          {unresolvedEvents}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t bt-divider space-y-2">
          <button
            type="button"
            onClick={() => setFormulaModalOpen(true)}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-medium bg-[var(--bg-well)] text-[var(--ink-primary)] bt-press bt-hover-surface"
          >
            <Calculator className="w-3.5 h-3.5 text-[var(--accent)]" />
            查看计算逻辑
          </button>
          <button
            type="button"
            onClick={() => setScreen('welcome')}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs text-[var(--ink-secondary)] bt-press bt-hover-surface"
          >
            <Home className="w-3.5 h-3.5" />
            返回启动页
          </button>
        </div>
      </aside>

      {/* 右侧主区域：顶部企业状态栏 + 内容面板 */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* 顶部持续企业状态栏（液态玻璃浮层） */}
        <header className="sticky top-0 z-30 bt-glass border-b safe-top">
          <div className="px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setScreen('welcome')}
                className="lg:hidden w-8 h-8 rounded-lg bg-[var(--accent)] text-white flex items-center justify-center font-bold text-xs shrink-0 bt-press"
                aria-label="返回首页"
              >
                BT
              </button>
              {state ? (
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <span className="font-semibold text-xs sm:text-base truncate max-w-[110px] sm:max-w-none">
                      {state.config.companyName}
                    </span>
                    <span className="px-1.5 sm:px-2 py-0.5 rounded-md text-[11px] sm:text-xs font-semibold bg-[var(--accent-soft)] text-[var(--accent)] shrink-0 tabular-nums">
                      第{state.month}月
                    </span>
                    {state.bankrupt && (
                      <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-[var(--danger-soft)] text-[var(--danger)] shrink-0">
                        已破产
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[var(--ink-muted)] truncate hidden sm:block">
                    {industryName} · 市场：{state.config.initialMarket}
                  </div>
                </div>
              ) : (
                <div>
                  <div className="font-semibold text-sm">独立工具模式</div>
                  <div className="text-[11px] text-[var(--ink-muted)]">尚未加载虚拟企业</div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                className="lg:hidden w-8 h-8 rounded-xl flex items-center justify-center bg-[var(--bg-well)] text-[var(--ink-secondary)] bt-press"
                aria-label="切换深浅色"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              {state && (
                <button
                  type="button"
                  onClick={() => setMobileKpiExpanded((v) => !v)}
                  className="lg:hidden px-2 h-8 rounded-xl flex items-center gap-0.5 bg-[var(--bg-well)] text-xs font-medium text-[var(--ink-primary)] bt-press"
                >
                  <span>指标</span>
                  {mobileKpiExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              )}
              {state && !state.bankrupt && (
                <button
                  type="button"
                  onClick={() => setSettlementModalOpen(true)}
                  className="h-8 sm:h-9 px-2.5 sm:px-4 rounded-xl bg-[var(--accent)] text-white text-xs sm:text-sm font-semibold flex items-center gap-1 sm:gap-1.5 bt-press bt-hover-accent"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>结束本月</span>
                </button>
              )}
            </div>
          </div>

          {/* 桌面端持续显示的 6 项关键财务经营遥测条 */}
          {state && (
            <div className="hidden lg:grid grid-cols-6 gap-2 px-5 pb-2.5 pt-1 border-t bt-divider text-xs">
              <div className="flex flex-col">
                <span className="text-[var(--ink-muted)]">现金余额</span>
                <span
                  className={`font-semibold text-sm tabular-nums ${
                    state.cash < 50000 ? 'text-[var(--danger)]' : 'text-[var(--ink-primary)]'
                  }`}
                >
                  {formatMoney(state.cash)}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[var(--ink-muted)]">上月收入</span>
                <span className="font-semibold text-sm tabular-nums">
                  {formatMoney(state.latestIncomeStatement.revenue)}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[var(--ink-muted)]">上月净利润</span>
                <span
                  className={`font-semibold text-sm tabular-nums ${
                    state.latestIncomeStatement.netProfit > 0
                      ? 'text-[var(--positive)]'
                      : state.latestIncomeStatement.netProfit < 0
                        ? 'text-[var(--danger)]'
                        : ''
                  }`}
                >
                  {formatMoney(state.latestIncomeStatement.netProfit)}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[var(--ink-muted)]">企业估值</span>
                <span className="font-semibold text-sm tabular-nums">
                  {formatMoney(state.valuation, true)}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[var(--ink-muted)]">员工总数</span>
                <span className="font-semibold text-sm tabular-nums">{totalEmployees} 人</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[var(--ink-muted)] flex items-center gap-1">
                  <Activity className="w-3 h-3" /> 企业健康度
                </span>
                <div className="flex items-center gap-2 mt-0.5">
                  <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-well)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{ width: `${state.healthScore}%`, backgroundColor: healthColor }}
                    />
                  </div>
                  <span className="font-semibold tabular-nums" style={{ color: healthColor }}>
                    {state.healthScore}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 手机端精简指标条 + 可折叠全部指标面板 */}
          {state && (
            <div className="lg:hidden px-3 pb-2 border-t bt-divider pt-1.5">
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <div className="text-[11px] text-[var(--ink-muted)]">现金</div>
                  <div
                    className={`font-semibold tabular-nums ${
                      state.cash < 50000 ? 'text-[var(--danger)]' : ''
                    }`}
                  >
                    {formatMoney(state.cash, true)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--ink-muted)]">月利润</div>
                  <div
                    className={`font-semibold tabular-nums ${
                      state.latestIncomeStatement.netProfit >= 0
                        ? 'text-[var(--positive)]'
                        : 'text-[var(--danger)]'
                    }`}
                  >
                    {formatMoney(state.latestIncomeStatement.netProfit, true)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--ink-muted)]">健康度 / 估值</div>
                  <div className="font-semibold tabular-nums flex items-center gap-1.5">
                    <span style={{ color: healthColor }}>{state.healthScore}分</span>
                    <span className="text-[var(--ink-muted)]">·</span>
                    <span>{formatMoney(state.valuation, true)}</span>
                  </div>
                </div>
              </div>

              {mobileKpiExpanded && (
                <div className="grid grid-cols-3 gap-2 pt-2 mt-2 border-t bt-divider text-xs">
                  <div>
                    <div className="text-[11px] text-[var(--ink-muted)]">月收入</div>
                    <div className="font-semibold tabular-nums">
                      {formatMoney(state.latestIncomeStatement.revenue, true)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--ink-muted)]">员工规模</div>
                    <div className="font-semibold tabular-nums">{totalEmployees} 人</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--ink-muted)]">现金安全期</div>
                    <div className="font-semibold tabular-nums">
                      {state.latestMetrics.cashRunwayMonths.toFixed(1)} 月
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </header>

        {/* 中央经营工作面板 */}
        <main className="flex-1 p-3 sm:p-5 lg:p-6 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* 手机端悬浮液态玻璃底部导航 Dock */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bt-glass border-t safe-bottom"
        aria-label="移动端主导航"
      >
        <div className="grid grid-cols-5 px-2 py-1.5">
          {[
            { id: 'cockpit' as NavTab, label: '驾驶舱', icon: LayoutDashboard },
            { id: 'products' as NavTab, label: '产品', icon: Package },
            { id: 'supply' as NavTab, label: '供应链', icon: Factory },
            { id: 'finance' as NavTab, label: '财务', icon: Landmark },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (!state) {
                    setScreen('wizard');
                  } else {
                    setActiveTab(item.id);
                  }
                }}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl bt-press ${
                  active ? 'text-[var(--accent)] font-semibold' : 'text-[var(--ink-secondary)]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px]">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[var(--ink-secondary)] bt-press relative"
          >
            <Menu className="w-5 h-5" />
            <span className="text-[11px]">全部模块</span>
            {unresolvedEvents > 0 && (
              <span className="absolute top-1 right-3 w-2 h-2 rounded-full bg-[var(--warning)]" />
            )}
          </button>
        </div>
      </nav>

      {/* 手机端全模块抽屉 */}
      {mobileDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <div
            className="bt-panel w-full max-h-[82dvh] rounded-t-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3.5 border-b bt-divider">
              <span className="font-semibold text-sm">所有经营与学习模块</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    setFormulaModalOpen(true);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold flex items-center gap-1 bt-press"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  计算逻辑
                </button>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--ink-secondary)] bt-press"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="bt-scroll p-4 grid grid-cols-2 gap-2 safe-bottom">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                const disabled = Boolean(item.requiresCompany && !state);
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleNavClick(item)}
                    className={`flex items-center justify-between p-3 rounded-xl text-left text-sm bt-press ${
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                        : 'bg-[var(--bg-well)] text-[var(--ink-primary)]'
                    } disabled:opacity-40`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.id === 'events' && unresolvedEvents > 0 && (
                      <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-[var(--warning)] text-white tabular-nums">
                        {unresolvedEvents}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 全局 Toast 提示（底部浮出，避免遮挡顶部企业遥测状态栏） */}
      <div className="fixed bottom-20 lg:bottom-5 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto bt-panel px-4 py-3 text-xs flex items-center justify-between gap-3 shadow-lg border-l-4 ${
              t.tone === 'success'
                ? 'border-l-[var(--positive)]'
                : t.tone === 'warning'
                  ? 'border-l-[var(--warning)]'
                  : t.tone === 'danger'
                    ? 'border-l-[var(--danger)]'
                    : 'border-l-[var(--accent)]'
            }`}
          >
            <span className="leading-relaxed">{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-[var(--ink-muted)] bt-press shrink-0"
              aria-label="关闭通知"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
