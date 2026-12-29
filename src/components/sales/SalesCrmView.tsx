import React from 'react';
import {
  AlertTriangle,
  Briefcase,
  Check,
  Clock,
  Handshake,
  Store,
  X,
} from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';
import { formatMoney, formatPercent } from '../../utils/format';

const CUSTOMER_TYPE_LABELS = {
  consumer: '普通消费者',
  enterprise: '企业/工程客户',
  dealer: '区域经销商',
  wholesaler: '批量批发商',
  overseas: '海外采购商',
} as const;

const PAYMENT_LABELS = {
  prepaid: '全额预付',
  cod: '货到现结',
  net30: '30天账期',
  net60: '60天账期',
  net90: '90天长账期',
} as const;

export const SalesCrmView: React.FC = () => {
  const { state, toggleSalesChannel, decideCrmOrder } = useGameStore();
  if (!state) return null;

  const totalAr = state.receivables.reduce((s, r) => s + r.amount, 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">销售渠道与客户订单 CRM</h1>
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5">
          大订单未必是好订单——承接前请核对毛利率、交付产能与回款账期风险，善用商务谈判争取更优条件。
        </p>
      </div>

      {/* 客户复购与应收概览 */}
      <section className="bt-panel p-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <div className="text-xs text-[var(--ink-muted)]">客户满意度</div>
          <div className="text-2xl font-bold mt-1 tabular-nums">
            {state.customerSatisfaction.toFixed(0)} / 100
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--ink-muted)]">客户复购率</div>
          <div className="text-2xl font-bold mt-1 text-[var(--positive)] tabular-nums">
            {formatPercent(state.repeatPurchaseRate, 1)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--ink-muted)]">客户月流失率</div>
          <div
            className={`text-2xl font-bold mt-1 tabular-nums ${
              state.churnRate > 0.22 ? 'text-[var(--warning)]' : ''
            }`}
          >
            {formatPercent(state.churnRate, 1)}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--ink-muted)]">未收回的应收账款</div>
          <div className="text-2xl font-bold mt-1 tabular-nums">{formatMoney(totalAr)}</div>
          <div className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
            共 {state.receivables.length} 笔待回款
          </div>
        </div>
      </section>

      {/* 销售渠道与经营模式开关 */}
      <section className="bt-panel p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold">
              销售渠道与经营模式配置（{state.salesChannels.filter((c) => c.enabled).length} / {state.salesChannels.length} 开启）
            </h2>
          </div>
          <span className="text-xs text-[var(--ink-muted)]">账期越长应收占用越高</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {state.salesChannels.map((ch) => (
            <div
              key={ch.id}
              className={`p-4 rounded-xl border space-y-2.5 ${
                ch.enabled
                  ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)]/50'
                  : 'bt-divider bg-[var(--bg-canvas)] opacity-75'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm">{ch.name}</span>
                <button
                  type="button"
                  onClick={() => toggleSalesChannel(ch.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold bt-press ${
                    ch.enabled
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-[var(--bg-surface)] border bt-divider text-[var(--ink-secondary)]'
                  }`}
                >
                  {ch.enabled ? '已启用' : '点击开启'}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-xs text-[var(--ink-secondary)] tabular-nums">
                <span>渠道抽佣：{formatPercent(ch.commissionRate, 1)}</span>
                <span>客流权重：{ch.demandMultiplier.toFixed(2)}x</span>
                <span>平均账期：{ch.creditDays === 0 ? '现结' : `${ch.creditDays}天`}</span>
                <span>固定月费：{formatMoney(ch.monthlyFixedCost)}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CRM 待审批大客户 / 批量 / 账期订单池 */}
      <section className="bt-panel overflow-hidden">
        <div className="px-5 py-4 border-b bt-divider flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold">本月 B2B / 大客户询单与谈判台</h2>
          </div>
          <span className="text-xs text-[var(--ink-muted)]">接受的订单将在月末优先消耗库存履约</span>
        </div>

        <div className="divide-y bt-divider">
          {state.crmOrders.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--ink-muted)]">
              本月暂无新增专项大客户询单。
            </div>
          ) : (
            state.crmOrders.map((order) => (
              <div key={order.id} className="p-4 sm:px-5 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm">{order.customerName}</span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-[var(--bg-well)] text-[var(--ink-secondary)]">
                        {CUSTOMER_TYPE_LABELS[order.customerType]}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] font-medium">
                        {PAYMENT_LABELS[order.paymentMethod]}
                      </span>
                      {order.riskTag && (
                        <span className="text-[11px] px-2 py-0.5 rounded bg-[var(--warning-soft)] text-[var(--warning)] font-semibold flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          {order.riskTag}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--ink-secondary)] tabular-nums">
                      <span>产品：{order.productName}</span>
                      <span>数量：{order.quantity}</span>
                      <span>
                        报价：¥{order.unitPrice}（标价 ¥{order.referencePrice}）
                      </span>
                      <span className="font-semibold text-[var(--ink-primary)]">
                        总额：{formatMoney(order.totalAmount)}
                      </span>
                      <span
                        className={
                          order.estimatedGrossMargin < 0.15
                            ? 'text-[var(--danger)] font-semibold'
                            : 'text-[var(--positive)] font-semibold'
                        }
                      >
                        预估毛利率：{formatPercent(order.estimatedGrossMargin, 1)}
                      </span>
                      <span>违约风险：{formatPercent(order.defaultRisk, 0)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {order.status === 'pending' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => decideCrmOrder(order.id, 'negotiate')}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-well)] text-[var(--ink-primary)] flex items-center gap-1 bt-press bt-hover-surface"
                        >
                          <Handshake className="w-3.5 h-3.5 text-[var(--accent)]" />
                          谈判提价/缩账期
                        </button>
                        <button
                          type="button"
                          onClick={() => decideCrmOrder(order.id, 'accept')}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--positive)] text-white flex items-center gap-1 bt-press"
                        >
                          <Check className="w-3.5 h-3.5" />
                          接受订单
                        </button>
                        <button
                          type="button"
                          onClick={() => decideCrmOrder(order.id, 'reject')}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--danger-soft)] text-[var(--danger)] flex items-center gap-1 bt-press"
                        >
                          <X className="w-3.5 h-3.5" />
                          拒绝
                        </button>
                      </>
                    ) : (
                      <span
                        className={`text-xs px-3 py-1 rounded-lg font-semibold ${
                          order.status === 'accepted' || order.status === 'fulfilled'
                            ? 'bg-[var(--positive-soft)] text-[var(--positive)]'
                            : order.status === 'shortfall'
                              ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                              : 'bg-[var(--bg-well)] text-[var(--ink-muted)]'
                        }`}
                      >
                        {order.status === 'accepted'
                          ? '已承接（待月末交付）'
                          : order.status === 'fulfilled'
                            ? '已足额交付'
                            : order.status === 'shortfall'
                              ? '库存不足部分违约'
                              : '已拒绝/流单'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* 应收账款账龄台账 */}
      {state.receivables.length > 0 && (
        <section className="bt-panel p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold">应收账款回款排期表</h2>
          </div>
          <div className="divide-y bt-divider text-xs">
            {state.receivables.map((ar) => (
              <div key={ar.id} className="py-2.5 flex items-center justify-between tabular-nums">
                <span>{ar.source}</span>
                <div className="flex items-center gap-4">
                  <span className="text-[var(--ink-muted)]">预计第 {ar.dueMonth} 月回款</span>
                  <span className="font-semibold">{formatMoney(ar.amount)}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
