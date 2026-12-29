import React, { useState } from 'react';
import { Calculator, X, CheckCircle2, Info } from 'lucide-react';
import { FORMULA_CATALOG } from '../../engine/formulas';
import { useGameStore } from '../../store/useGameStore';
import { formatMoney, formatPercent } from '../../utils/format';

export const FormulaInspectorModal: React.FC = () => {
  const { formulaModalOpen, setFormulaModalOpen, state } = useGameStore();
  const [selectedCat, setSelectedCat] = useState<string>('全部');

  if (!formulaModalOpen) return null;

  const categories = ['全部', '需求与定价', '市场营销', '生产与库存', '财务与融资', '估值与投资'];
  const items =
    selectedCat === '全部'
      ? FORMULA_CATALOG
      : FORMULA_CATALOG.filter((f) => f.category === selectedCat);
  const snap = state?.latestFormulaSnapshot;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="查看经营计算逻辑"
    >
      <div className="bt-panel w-full sm:max-w-3xl max-h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b bt-divider">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--accent-soft)] text-[var(--accent)]">
              <Calculator className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold">经营模拟计算逻辑与公式透明板</h2>
              <p className="text-xs text-[var(--ink-secondary)]">
                所有销量、成本、利润、现金流与估值均由可验证的本地经济引擎驱动
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFormulaModalOpen(false)}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--ink-secondary)] bt-press bt-hover-surface"
            aria-label="关闭计算逻辑面板"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bt-scroll flex-1 p-5 space-y-5 safe-bottom">
          {snap && state && (
            <section className="bt-well p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">
                  当前企业实时运算快照（{snap.month === 0 ? '初始基线' : `第 ${snap.month} 月结算`}）
                </h3>
                <span className="text-xs text-[var(--positive)] flex items-center gap-1 tabular-nums">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  资产负债误差 {formatMoney(state.latestBalanceSheet.balanceGap)}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="bg-[var(--bg-surface)] rounded-lg p-2.5 border bt-divider">
                  <div className="text-[var(--ink-muted)]">宏观 × 季节因子</div>
                  <div className="font-semibold text-sm mt-0.5 tabular-nums">
                    {snap.macroIndex.toFixed(2)} × {snap.seasonalIndex.toFixed(2)}
                  </div>
                </div>
                <div className="bg-[var(--bg-surface)] rounded-lg p-2.5 border bt-divider">
                  <div className="text-[var(--ink-muted)]">平均价格弹性因子</div>
                  <div className="font-semibold text-sm mt-0.5 tabular-nums">
                    {snap.priceElasticityEffect.toFixed(2)}x
                  </div>
                </div>
                <div className="bg-[var(--bg-surface)] rounded-lg p-2.5 border bt-divider">
                  <div className="text-[var(--ink-muted)]">广告增益 / 竞争强度</div>
                  <div className="font-semibold text-sm mt-0.5 tabular-nums">
                    +{formatPercent(snap.adEffectiveScore, 0)} / {snap.competitionIntensity.toFixed(2)}
                  </div>
                </div>
                <div className="bg-[var(--bg-surface)] rounded-lg p-2.5 border bt-divider">
                  <div className="text-[var(--ink-muted)]">有效产能 / 实际产出</div>
                  <div className="font-semibold text-sm mt-0.5 tabular-nums">
                    {snap.effectiveCapacity} / {snap.unitsProduced}
                  </div>
                </div>
                <div className="bg-[var(--bg-surface)] rounded-lg p-2.5 border bt-divider">
                  <div className="text-[var(--ink-muted)]">总需求 / 实际成交</div>
                  <div className="font-semibold text-sm mt-0.5 tabular-nums">
                    {snap.demandGenerated} / {snap.unitsSold}
                  </div>
                </div>
                <div className="bg-[var(--bg-surface)] rounded-lg p-2.5 border bt-divider">
                  <div className="text-[var(--ink-muted)]">缺货流失订单</div>
                  <div className="font-semibold text-sm mt-0.5 tabular-nums text-[var(--warning)]">
                    {snap.stockoutUnits}
                  </div>
                </div>
                <div className="bg-[var(--bg-surface)] rounded-lg p-2.5 border bt-divider">
                  <div className="text-[var(--ink-muted)]">估值·净资产+盈利项</div>
                  <div className="font-semibold text-sm mt-0.5 tabular-nums">
                    {formatMoney(snap.valuationBreakdown.netAssets + snap.valuationBreakdown.annualizedEbitda, true)}
                  </div>
                </div>
                <div className="bg-[var(--bg-surface)] rounded-lg p-2.5 border bt-divider">
                  <div className="text-[var(--ink-muted)]">估值·营收+品牌项</div>
                  <div className="font-semibold text-sm mt-0.5 tabular-nums">
                    {formatMoney(snap.valuationBreakdown.revenueMultiplePart + snap.valuationBreakdown.brandPremium, true)}
                  </div>
                </div>
              </div>
            </section>
          )}

          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCat(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium bt-press ${
                  selectedCat === cat
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-well)] text-[var(--ink-secondary)] bt-hover-surface'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="divide-y bt-divider border-t border-b bt-divider">
            {items.map((item) => (
              <div key={item.id} className="py-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold">{item.name}</h4>
                  <span className="text-xs px-2 py-0.5 rounded bg-[var(--bg-well)] text-[var(--ink-secondary)]">
                    {item.category}
                  </span>
                </div>
                <div className="font-mono text-xs bg-[var(--bg-well)] px-3 py-2 rounded-lg text-[var(--ink-primary)] overflow-x-auto">
                  {item.expression}
                </div>
                <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {item.explanation}
                </p>
                <div className="flex items-start gap-1.5 text-xs text-[var(--accent)]">
                  <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>经营启示：{item.businessInsight}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
