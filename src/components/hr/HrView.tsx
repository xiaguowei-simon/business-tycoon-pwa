import React from 'react';
import { AlertTriangle, GraduationCap, Minus, Plus, Users } from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';
import { computeOrganizationEfficiency } from '../../engine/formulas';
import { formatMoney, formatPercent } from '../../utils/format';

export const HrView: React.FC = () => {
  const { state, updateStaffPlan } = useGameStore();
  if (!state) return null;

  const org = computeOrganizationEfficiency(state.staff);
  const totalPayrollNow = state.staff.reduce((s, g) => s + g.count * g.monthlySalary, 0);
  const projectedHeadcount = state.staff.reduce(
    (s, g) => s + Math.max(0, g.count + g.targetDelta),
    0
  );
  const projectedMonthlyCost = state.staff.reduce((s, g) => {
    const next = Math.max(0, g.count + g.targetDelta);
    const hire = g.targetDelta > 0 ? g.targetDelta * g.hiringCost : 0;
    const layoff = g.targetDelta < 0 ? Math.abs(g.targetDelta) * g.monthlySalary * 0.5 : 0;
    const train = g.trainThisMonth ? next * g.trainingCostPerPerson : 0;
    return s + next * g.monthlySalary + hire + layoff + train;
  }, 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight">人力资源与组织效能</h1>
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5">
          管理 8 大核心职能部门。团队盲目膨胀而缺乏管理跨度支撑将触发组织协同折减，禁止无脑堆人。
        </p>
      </div>

      {/* 组织协同概览 */}
      <section className="bt-panel p-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <div className="text-xs text-[var(--ink-muted)]">当前 / 下月预计总人数</div>
          <div className="text-2xl font-bold mt-1 tabular-nums">
            {org.totalHeadcount} <span className="text-sm text-[var(--ink-muted)]">→ {projectedHeadcount} 人</span>
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--ink-muted)]">当前月基础薪资 / 本月总人工</div>
          <div className="text-xl font-bold mt-1 tabular-nums">
            {formatMoney(totalPayrollNow, true)}
            <span className="text-xs font-normal text-[var(--ink-secondary)] block mt-0.5">
              含招培遣散合计 {formatMoney(projectedMonthlyCost)}
            </span>
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--ink-muted)]">管理跨度比 (理想 ≤ 1.25)</div>
          <div
            className={`text-2xl font-bold mt-1 tabular-nums ${
              org.managementSpanRatio > 1.25 ? 'text-[var(--warning)]' : 'text-[var(--positive)]'
            }`}
          >
            {org.managementSpanRatio.toFixed(2)}x
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--ink-muted)]">组织协同效率系数</div>
          <div
            className={`text-2xl font-bold mt-1 tabular-nums ${
              org.orgDragFactor < 0.9 ? 'text-[var(--warning)]' : 'text-[var(--positive)]'
            }`}
          >
            {formatPercent(org.orgDragFactor, 0)}
          </div>
        </div>
      </section>

      {org.orgDragFactor < 0.92 && (
        <div className="rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-soft)] p-3.5 flex items-start gap-2.5 text-xs">
          <AlertTriangle className="w-4 h-4 text-[var(--warning)] shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-[var(--warning)]">管理跨度超载提示：</span>
            当前一线与职能人员规模超出现有管理人员合理统筹半径（1 名管理者带约 8 人），整体人效折损至{' '}
            {formatPercent(org.orgDragFactor, 0)}。建议补充管理人员或优化编制结构。
          </div>
        </div>
      )}

      {/* 8大部门编制表 */}
      <section className="bt-panel overflow-hidden">
        <div className="px-5 py-4 border-b bt-divider flex items-center gap-2">
          <Users className="w-4 h-4 text-[var(--accent)]" />
          <h2 className="text-base font-semibold">各职能部门编制、薪酬与技能培训</h2>
        </div>

        <div className="divide-y bt-divider">
          {state.staff.map((g) => {
            const effScore = org.roleEfficiency[g.role] ?? g.efficiency;
            const nextCount = Math.max(0, g.count + g.targetDelta);
            return (
              <div
                key={g.role}
                className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1 min-w-0 lg:w-64">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{g.label}</span>
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-well)] tabular-nums font-medium">
                      技能 {g.skillLevel.toFixed(0)}
                    </span>
                  </div>
                  <div className="text-[var(--ink-secondary)] tabular-nums">
                    综合效率 {formatPercent(effScore, 0)} · 招聘费 ¥{g.hiringCost}/人 · 培训 ¥{g.trainingCostPerPerson}/人
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1 items-center">
                  {/* 增减编制 */}
                  <div>
                    <div className="text-[11px] text-[var(--ink-muted)] mb-1">人数调整</div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateStaffPlan(g.role, { targetDelta: g.targetDelta - 1 })
                        }
                        className="w-8 h-8 rounded-lg bg-[var(--bg-well)] flex items-center justify-center bt-press"
                        aria-label={`裁减 ${g.label}`}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="min-w-[58px] text-center font-semibold text-sm tabular-nums">
                        {g.count}
                        {g.targetDelta !== 0 && (
                          <span
                            className={
                              g.targetDelta > 0
                                ? 'text-[var(--positive)] ml-1'
                                : 'text-[var(--danger)] ml-1'
                            }
                          >
                            ({g.targetDelta > 0 ? `+${g.targetDelta}` : g.targetDelta})
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateStaffPlan(g.role, { targetDelta: g.targetDelta + 1 })
                        }
                        className="w-8 h-8 rounded-lg bg-[var(--bg-well)] flex items-center justify-center bt-press"
                        aria-label={`招聘 ${g.label}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* 月薪设定 */}
                  <div>
                    <label className="block text-[11px] text-[var(--ink-muted)] mb-1">
                      人均月薪 (¥)
                    </label>
                    <input
                      type="number"
                      min={2500}
                      step={200}
                      value={g.monthlySalary}
                      onChange={(e) =>
                        updateStaffPlan(g.role, { monthlySalary: Number(e.target.value) })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-well)] border bt-divider text-sm font-semibold tabular-nums"
                    />
                  </div>

                  {/* 部门月薪汇总 */}
                  <div>
                    <div className="text-[11px] text-[var(--ink-muted)] mb-1">预计部门月薪</div>
                    <div className="text-sm font-semibold tabular-nums">
                      {formatMoney(nextCount * g.monthlySalary)}
                    </div>
                  </div>

                  {/* 本月培训开关 */}
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={nextCount === 0}
                      onClick={() =>
                        updateStaffPlan(g.role, { trainThisMonth: !g.trainThisMonth })
                      }
                      className={`px-3 py-2 rounded-xl font-medium flex items-center gap-1.5 bt-press disabled:opacity-40 ${
                        g.trainThisMonth
                          ? 'bg-[var(--accent)] text-white'
                          : 'bg-[var(--bg-well)] text-[var(--ink-primary)] bt-hover-surface'
                      }`}
                    >
                      <GraduationCap className="w-3.5 h-3.5" />
                      <span>{g.trainThisMonth ? '已安排本月培训' : '本月技能培训'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
