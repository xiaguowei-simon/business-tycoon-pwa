import React from 'react';
import { AlertTriangle, CheckCircle2, Play, X, ShieldAlert } from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';
import { buildPreSettlementPreview } from '../../engine/simulation';
import { formatMoney, formatPercent } from '../../utils/format';

export const SettlementModal: React.FC = () => {
  const { settlementModalOpen, setSettlementModalOpen, state, confirmEndMonth } = useGameStore();

  if (!settlementModalOpen || !state) return null;

  const preview = buildPreSettlementPreview(state);
  const alreadySettled = state.settledMonths.includes(state.month);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="月度结算确认"
    >
      <div className="bt-panel w-full sm:max-w-xl max-h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b bt-divider">
          <div>
            <h2 className="text-base font-semibold">
              确认结束第 {state.month} 月并执行经营结算
            </h2>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              结算将依次运行生产、采购、营销漏斗、销售履约、财务三表核算与竞争对手演进
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSettlementModalOpen(false)}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--ink-secondary)] bt-press bt-hover-surface"
            aria-label="关闭确认弹窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bt-scroll flex-1 p-5 space-y-4">
          {/* 现金与支出预估 */}
          <div className="bt-well p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs text-[var(--ink-secondary)]">
              <span>当前账面现金</span>
              <span className="font-semibold text-sm text-[var(--ink-primary)] tabular-nums">
                {formatMoney(state.cash)}
              </span>
            </div>
            <div className="border-t bt-divider pt-2.5 grid grid-cols-2 gap-y-2 gap-x-4 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--ink-secondary)]">预计薪资/招聘培训</span>
                <span className="tabular-nums font-medium">{formatMoney(preview.estimatedPayroll)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--ink-secondary)]">广告预算合计</span>
                <span className="tabular-nums font-medium">{formatMoney(preview.estimatedAdBudget)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--ink-secondary)]">现款原料采购</span>
                <span className="tabular-nums font-medium">{formatMoney(preview.estimatedMaterialCashOut)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--ink-secondary)]">固定租金/渠道/维护</span>
                <span className="tabular-nums font-medium">{formatMoney(preview.estimatedFixedOverhead)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--ink-secondary)]">到期贷款本息</span>
                <span className="tabular-nums font-medium">{formatMoney(preview.estimatedLoanPayments)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--ink-secondary)]">预计产能利用率</span>
                <span className="tabular-nums font-medium">{formatPercent(preview.capacityUtilizationForecast, 0)}</span>
              </div>
            </div>
            <div className="border-t bt-divider pt-2.5 flex items-center justify-between text-sm font-semibold">
              <span>预计刚性现金总支出（未含销售回款）</span>
              <span className="tabular-nums text-[var(--warning)]">
                {formatMoney(preview.estimatedImmediateCashOut)}
              </span>
            </div>
          </div>

          {/* 决策确认提示 */}
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-md bg-[var(--bg-well)] text-[var(--ink-secondary)] tabular-nums">
              已承接 CRM 订单：{preview.acceptedCrmCount} 笔
            </span>
            <span className="px-2.5 py-1 rounded-md bg-[var(--bg-well)] text-[var(--ink-secondary)] tabular-nums">
              待决事件：{preview.unresolvedEventCount} 项
            </span>
            <span className="px-2.5 py-1 rounded-md bg-[var(--bg-well)] text-[var(--ink-secondary)] tabular-nums">
              已结算历史：{state.settledMonths.length} 个月（防重保护开启）
            </span>
          </div>

          {/* 风险警告清单 */}
          {preview.riskAlerts.length > 0 ? (
            <div className="rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-soft)] p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--warning)]">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>结算前资金与运营风险提示（{preview.riskAlerts.length} 项）</span>
              </div>
              <ul className="space-y-1.5 text-xs text-[var(--ink-primary)] list-disc pl-4">
                {preview.riskAlerts.map((alert, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {alert}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--positive)]/30 bg-[var(--positive-soft)] p-3.5 flex items-center gap-2 text-xs text-[var(--positive)]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>当前现金覆盖、定价与产能计划未检测到致命风险，可以安全进入月度结算。</span>
            </div>
          )}

          {alreadySettled && (
            <div className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] p-3 flex items-center gap-2 text-xs text-[var(--danger)]">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>第 {state.month} 月已结算过，系统已自动锁定防止重复结算。</span>
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t bt-divider flex items-center justify-end gap-2.5 safe-bottom">
          <button
            type="button"
            onClick={() => setSettlementModalOpen(false)}
            className="px-4 py-2.5 rounded-xl text-sm font-medium bg-[var(--bg-well)] text-[var(--ink-primary)] bt-press bt-hover-surface"
          >
            返回修改决策
          </button>
          <button
            type="button"
            disabled={alreadySettled || state.bankrupt}
            onClick={confirmEndMonth}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[var(--accent)] text-white flex items-center gap-2 bt-press bt-hover-accent disabled:opacity-50"
          >
            <Play className="w-4 h-4" />
            确认执行第 {state.month} 月结算
          </button>
        </div>
      </div>
    </div>
  );
};
