import React from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  Boxes,
  Factory,
  Plus,
  Truck,
  Warehouse,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useGameStore } from '../../store/useGameStore';
import { INDUSTRIES } from '../../data/industries';
import { computeMonthlyCapacity } from '../../engine/formulas';
import { formatMoney, formatPercent } from '../../utils/format';

export const SupplyChainView: React.FC = () => {
  const {
    state,
    setMaterialPlan,
    updateProduct,
    buyEquipment,
    maintainEquipment,
    upgradeEquipment,
    expandFacility,
  } = useGameStore();

  if (!state) return null;

  const industry = INDUSTRIES[state.config.industryId];
  const cap = computeMonthlyCapacity(
    state.equipment,
    state.staff,
    industry.hasManufacturing,
    state.factoryExpansionLevel
  );
  const activeProducts = state.products.filter((p) => p.active);
  const totalPlannedProd = activeProducts.reduce((s, p) => s + p.plannedProduction, 0);
  const totalMaterialNeeded = activeProducts.reduce(
    (s, p) => s + p.plannedProduction * p.materialCost,
    0
  );
  const totalFinishedUnits = state.products.reduce((s, p) => s + p.inventory, 0);
  const warehouseUsage = totalFinishedUnits / Math.max(1, state.warehouseCapacityUnits);
  const selectedSupplier =
    state.suppliers.find((s) => s.id === state.materialPlan.supplierId) ?? state.suppliers[0];

  const capChartData =
    state.reports.length > 0
      ? state.reports.slice(-8).map((r) => ({
          name: `第${r.month}月`,
          产能利用率: Math.round(r.capacityUtilization * 100),
        }))
      : [
          {
            name: '本月预估',
            产能利用率: Math.min(120, Math.round((totalPlannedProd / Math.max(1, cap.effectiveCapacity)) * 100)),
          },
        ];

  const newEquipmentCatalog = [
    {
      name: industry.hasManufacturing ? '高速自动化精加工产线' : '智能分拣与 ERP 履约工作站',
      capacityBonus: Math.round(Math.max(350, cap.equipmentCapacity * 0.45)),
      purchaseCost: 135000,
      usefulLifeMonths: 60,
      monthlyMaintenance: 2400,
      efficiencyBonus: 1.08,
    },
    {
      name: industry.hasManufacturing ? '柔性紧凑型辅助加工单元' : '轻量化云仓打包终端',
      capacityBonus: Math.round(Math.max(180, cap.equipmentCapacity * 0.24)),
      purchaseCost: 68000,
      usefulLifeMonths: 48,
      monthlyMaintenance: 1300,
      efficiencyBonus: 1.04,
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">生产计划与供应链管理</h1>
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5">
          采购原材料、比选供应商、排产调度并监控设备产能与仓库容积预警。
        </p>
      </div>

      {/* 库存与产能核心预警仪表条 */}
      <section className="bt-panel p-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <div className="text-xs text-[var(--ink-muted)]">在手原材料账面余额</div>
          <div className="text-xl font-bold mt-1 tabular-nums">
            {formatMoney(state.rawMaterialInventoryValue)}
          </div>
          <div className="text-[11px] text-[var(--ink-secondary)] mt-1 tabular-nums">
            本月排产约需 {formatMoney(totalMaterialNeeded)} · 均质 {state.rawMaterialQualityAvg.toFixed(0)}分
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--ink-muted)]">月度有效产能上限</div>
          <div className="text-xl font-bold mt-1 tabular-nums">
            {cap.effectiveCapacity.toLocaleString()} {industry.unitLabel}
          </div>
          <div className="text-[11px] text-[var(--ink-secondary)] mt-1 tabular-nums">
            设备上限 {cap.equipmentCapacity} · 人工上限 {cap.laborCapacity}
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--ink-muted)]">成品库存 / 仓库容积</div>
          <div
            className={`text-xl font-bold mt-1 tabular-nums ${
              warehouseUsage > 0.95 ? 'text-[var(--danger)]' : ''
            }`}
          >
            {totalFinishedUnits} / {state.warehouseCapacityUnits} {industry.unitLabel}
          </div>
          <div className="text-[11px] text-[var(--ink-secondary)] mt-1 tabular-nums">
            月仓储成本 ¥{industry.warehouseUnitCostPerMonth}/{industry.unitLabel}（超容 1.8x）
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--ink-muted)]">在途未到货原料</div>
          <div className="text-xl font-bold mt-1 tabular-nums">
            {formatMoney(state.pendingMaterials.reduce((s, d) => s + d.value, 0))}
          </div>
          <div className="text-[11px] text-[var(--ink-secondary)] mt-1">
            {state.pendingMaterials.length} 笔在途采购单
          </div>
        </div>
      </section>

      {(totalMaterialNeeded > state.rawMaterialInventoryValue + (selectedSupplier?.leadTimeMonths === 0 ? state.materialPlan.orderValue : 0) ||
        warehouseUsage > 0.92 ||
        totalPlannedProd > cap.effectiveCapacity) && (
        <div className="rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-soft)] p-3.5 flex items-start gap-2.5 text-xs">
          <AlertTriangle className="w-4 h-4 text-[var(--warning)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold text-[var(--warning)]">供应链与库存预警</div>
            <ul className="list-disc pl-4 space-y-0.5 text-[var(--ink-primary)]">
              {totalPlannedProd > cap.effectiveCapacity && (
                <li>
                  当前计划产量（{totalPlannedProd}）高于有效产能（{cap.effectiveCapacity}），请增购设备、增招生产技工或下调排产。
                </li>
              )}
              {totalMaterialNeeded >
                state.rawMaterialInventoryValue +
                  (selectedSupplier?.leadTimeMonths === 0 ? state.materialPlan.orderValue : 0) && (
                <li>
                  在手与当月到货原料不足以覆盖排产需求（需 {formatMoney(totalMaterialNeeded)}），请增加本月采购金额或选用当日/当月直供商。
                </li>
              )}
              {warehouseUsage > 0.92 && (
                <li>仓库容积已达 {formatPercent(warehouseUsage, 0)}，超容将产生 1.8 倍外部溢价仓储费。</li>
              )}
            </ul>
          </div>
        </div>
      )}

      {/* 原材料供应商比选与采购下单 */}
      <section className="bt-panel p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold">供应商比选与原材料采购计划</h2>
          </div>
          <span className="text-xs text-[var(--ink-muted)] tabular-nums">
            本月大宗原料价格指数：{(state.observation.rawMaterialPriceIndex * 100).toFixed(0)}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {state.suppliers.map((sup) => {
            const active = sup.id === state.materialPlan.supplierId;
            return (
              <button
                key={sup.id}
                type="button"
                onClick={() => setMaterialPlan(sup.id, state.materialPlan.orderValue)}
                className={`p-3.5 rounded-xl border text-left space-y-2 bt-press ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'bt-divider bg-[var(--bg-canvas)] bt-hover-surface'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-semibold leading-snug">{sup.name}</div>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--accent)] shrink-0">
                    {sup.profileTag}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px] text-[var(--ink-secondary)] tabular-nums">
                  <span>价格系数：{sup.priceMultiplier.toFixed(2)}x</span>
                  <span>原料品质：{sup.qualityScore}分</span>
                  <span>交货周期：{sup.leadTimeMonths === 0 ? '当月直达' : `${sup.leadTimeMonths}个月`}</span>
                  <span>稳定度：{formatPercent(sup.reliability, 0)}</span>
                  <span>账期：{sup.creditTermMonths === 0 ? '现款现货' : `${sup.creditTermMonths * 30}天应付`}</span>
                  <span>合作月数：{sup.partnershipMonths}月</span>
                </div>
                <div className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                  满 {formatMoney(sup.bulkDiscountThreshold, true)} 享 {formatPercent(sup.bulkDiscountRate, 0)} 批量折扣
                </div>
              </button>
            );
          })}
        </div>

        <div className="bt-well p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 flex-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">
                本月向「{selectedSupplier?.name}」采购金额
              </span>
              <span className="text-base font-bold text-[var(--accent)] tabular-nums">
                {formatMoney(state.materialPlan.orderValue)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(400000, Math.round(totalMaterialNeeded * 2.5))}
              step={5000}
              value={state.materialPlan.orderValue}
              onChange={(e) =>
                setMaterialPlan(state.materialPlan.supplierId, Number(e.target.value))
              }
              className="w-full accent-[var(--accent)]"
            />
            <div className="text-[11px] text-[var(--ink-secondary)]">
              会计提示：采购原材料增加资产负债表「原材料库存」，仅在投入生产并售出成品后才结转为利润表营业成本（COGS）。
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              setMaterialPlan(
                state.materialPlan.supplierId,
                Math.max(0, Math.round(totalMaterialNeeded * 1.15))
              )
            }
            className="px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border bt-divider text-xs font-semibold bt-press shrink-0"
          >
            按排产 1.15x 自动匹配备料
          </button>
        </div>
      </section>

      {/* 排产计划与产能利用率图 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bt-panel p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Boxes className="w-4 h-4 text-[var(--accent)]" />
              <h2 className="text-base font-semibold">各产品本月排产计划</h2>
            </div>
            <span className="text-xs tabular-nums text-[var(--ink-secondary)]">
              合计排产 {totalPlannedProd} / 有效产能 {cap.effectiveCapacity}
            </span>
          </div>
          <div className="divide-y bt-divider">
            {activeProducts.map((p) => (
              <div key={p.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <div className="text-sm font-medium">{p.name}</div>
                  <div className="text-[var(--ink-muted)] tabular-nums">
                    现库存 {p.inventory} · 上月售出 {p.lastMonthSales ?? 0} · 单位耗料 ¥{p.materialCost}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    step={10}
                    value={p.plannedProduction}
                    onChange={(e) =>
                      updateProduct(p.id, {
                        plannedProduction: Math.max(0, Math.round(Number(e.target.value))),
                      })
                    }
                    className="w-24 px-2.5 py-1.5 rounded-lg bg-[var(--bg-well)] border bt-divider text-sm font-semibold tabular-nums text-right"
                  />
                  <span className="text-[var(--ink-muted)] w-8">{p.unitLabel}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 bt-panel p-5 space-y-3">
          <h2 className="text-base font-semibold">历史产能利用率 (%)</h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={capChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} />
                <YAxis domain={[0, 120]} tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} />
                <Tooltip
                  formatter={(v: number) => `${v}%`}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="产能利用率" fill="#0E5CAD" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* 设备管理、保养、升级与厂房/仓库扩建 */}
      <section className="bt-panel p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Factory className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold">设备资产管理与厂房/仓储扩建</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => expandFacility('factory', 180000)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent-soft)] text-[var(--accent)] flex items-center gap-1 bt-press"
            >
              <Factory className="w-3.5 h-3.5" />
              扩建工厂/门店（¥18万 · 总产能 +28%）
            </button>
            <button
              type="button"
              onClick={() => expandFacility('warehouse', 65000)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-well)] text-[var(--ink-primary)] flex items-center gap-1 bt-press bt-hover-surface"
            >
              <Warehouse className="w-3.5 h-3.5" />
              扩容仓库（¥6.5万 · +600库容）
            </button>
          </div>
        </div>

        <div className="divide-y bt-divider border-t border-b bt-divider">
          {state.equipment.map((eq) => (
            <div
              key={eq.id}
              className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">{eq.name}</span>
                  <span className="px-1.5 py-0.5 rounded bg-[var(--bg-well)] text-[var(--accent)] font-semibold tabular-nums">
                    Lv.{eq.level}
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[var(--ink-secondary)] tabular-nums">
                  <span>月产能 +{eq.capacityBonus}</span>
                  <span>效率系数 {eq.efficiencyBonus.toFixed(2)}x</span>
                  <span>健康度 {eq.condition.toFixed(0)}%</span>
                  <span>账面净值 {formatMoney(eq.bookValue)}</span>
                  <span>月折旧 {formatMoney(eq.purchaseCost / Math.max(1, eq.usefulLifeMonths))}</span>
                  <span>月维护 {formatMoney(eq.monthlyMaintenance)}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => maintainEquipment(eq.id, 6000)}
                  className="px-3 py-1.5 rounded-lg bg-[var(--bg-well)] font-medium flex items-center gap-1 bt-press bt-hover-surface"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  保养 (¥6,000)
                </button>
                <button
                  type="button"
                  disabled={eq.level >= 5}
                  onClick={() => upgradeEquipment(eq.id, 42000)}
                  className="px-3 py-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] font-semibold flex items-center gap-1 bt-press disabled:opacity-40"
                >
                  <ArrowUpCircle className="w-3.5 h-3.5" />
                  升级 (¥4.2万)
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {newEquipmentCatalog.map((item, idx) => (
            <div key={idx} className="bt-well p-3.5 flex items-center justify-between gap-3 text-xs">
              <div>
                <div className="font-semibold text-sm">{item.name}</div>
                <div className="text-[var(--ink-secondary)] mt-0.5 tabular-nums">
                  产能 +{item.capacityBonus} · 折旧 {item.usefulLifeMonths} 月 · 月维护 {formatMoney(item.monthlyMaintenance)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => buyEquipment(item)}
                className="px-3.5 py-2 rounded-xl bg-[var(--accent)] text-white font-semibold flex items-center gap-1 shrink-0 bt-press"
              >
                <Plus className="w-3.5 h-3.5" />
                购置 {formatMoney(item.purchaseCost, true)}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
