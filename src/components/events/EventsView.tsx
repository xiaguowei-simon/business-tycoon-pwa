import React, { useState } from 'react';
import { BookOpen, CheckCircle2, History, Zap } from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';
import { BUSINESS_EVENTS, EVENT_MAP } from '../../data/events';
import { formatMoney } from '../../utils/format';

const CATEGORY_LABELS: Record<string, string> = {
  all: '全部类别',
  industry_fenestration: '门窗专属',
  industry_cross_border: '跨境专属',
  supply_chain: '供应链与生产',
  finance: '财务与资金',
  sales: '销售与客户',
  hr: '人力与组织',
  marketing: '营销与品牌',
  competition: '市场竞争',
  macro: '宏观与淡旺季',
  quality: '品质与运营',
  opportunity: '战略机遇',
};

export const EventsView: React.FC = () => {
  const { state, chooseEventOption } = useGameStore();
  const [viewMode, setViewMode] = useState<'active' | 'history' | 'library'>('active');
  const [catFilter, setCatFilter] = useState<string>('all');

  if (!state) return null;

  const filteredLibrary =
    catFilter === 'all'
      ? BUSINESS_EVENTS
      : BUSINESS_EVENTS.filter((e) => e.category === catFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">企业经营事件中心</h1>
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5">
            内置 {BUSINESS_EVENTS.length} 个状态触发型商业事件，根据您企业的现金、库存、品质与行业动态触发。
          </p>
        </div>

        <div className="flex gap-1.5 bg-[var(--bg-well)] p-1 rounded-xl self-start">
          {[
            { id: 'active' as const, label: `本月事件 (${state.activeEvents.length})`, icon: Zap },
            { id: 'history' as const, label: `决策记录 (${state.eventHistory.length})`, icon: History },
            { id: 'library' as const, label: `事件百科 (${BUSINESS_EVENTS.length})`, icon: BookOpen },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 bt-press ${
                  viewMode === tab.id
                    ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
                    : 'text-[var(--ink-secondary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 进行中的长期修饰器状态条 */}
      {state.activeModifiers.length > 0 && (
        <section className="bt-panel p-4 space-y-2">
          <div className="text-xs font-semibold text-[var(--ink-secondary)]">
            当前持续生效中的历史决策影响（{state.activeModifiers.length} 项）
          </div>
          <div className="flex flex-wrap gap-2">
            {state.activeModifiers.map((m) => (
              <span
                key={m.id}
                className="px-2.5 py-1 rounded-lg bg-[var(--bg-well)] text-xs text-[var(--ink-primary)] tabular-nums"
              >
                {m.sourceTitle.slice(0, 16)}… · 剩余 {m.remainingMonths} 月
              </span>
            ))}
          </div>
        </section>
      )}

      {viewMode === 'active' && (
        <div className="space-y-4">
          {state.activeEvents.length === 0 ? (
            <div className="bt-panel p-8 text-center text-sm text-[var(--ink-muted)]">
              本月暂无新的突发经营事件。
            </div>
          ) : (
            state.activeEvents.map((inst) => {
              const tpl = EVENT_MAP[inst.eventId];
              if (!tpl) return null;
              return (
                <section key={inst.eventId} className="bt-panel p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] font-semibold">
                          {CATEGORY_LABELS[tpl.category] ?? tpl.category}
                        </span>
                        <span className="text-xs text-[var(--ink-muted)]">
                          触发依据：{tpl.triggerDescription}
                        </span>
                      </div>
                      <h2 className="text-lg font-bold mt-1.5">{tpl.title}</h2>
                    </div>
                    {inst.resolvedChoiceId && (
                      <span className="text-xs px-2.5 py-1 rounded-lg bg-[var(--positive-soft)] text-[var(--positive)] font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        已完成决策
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                    {tpl.background}
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {tpl.choices.map((ch) => {
                      const chosen = inst.resolvedChoiceId === ch.id;
                      const locked = Boolean(inst.resolvedChoiceId);
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          disabled={locked}
                          onClick={() => chooseEventOption(inst.eventId, ch.id)}
                          className={`p-4 rounded-xl border text-left space-y-2 flex flex-col justify-between bt-press ${
                            chosen
                              ? 'border-[var(--positive)] bg-[var(--positive-soft)]'
                              : locked
                                ? 'bt-divider bg-[var(--bg-canvas)] opacity-50'
                                : 'bt-divider bg-[var(--bg-canvas)] bt-hover-surface'
                          }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-sm font-semibold">{ch.label}</span>
                              <span
                                className={`text-xs font-bold tabular-nums shrink-0 ${
                                  ch.immediateCost > 0
                                    ? 'text-[var(--warning)]'
                                    : ch.immediateCost < 0
                                      ? 'text-[var(--positive)]'
                                      : 'text-[var(--ink-muted)]'
                                }`}
                              >
                                {ch.immediateCost > 0
                                  ? `成本 ${formatMoney(ch.immediateCost)}`
                                  : ch.immediateCost < 0
                                    ? `净获 ${formatMoney(Math.abs(ch.immediateCost))}`
                                    : '零直接费用'}
                              </span>
                            </div>
                            <p className="text-xs text-[var(--ink-secondary)]">{ch.description}</p>
                          </div>
                          <div className="pt-2 border-t bt-divider space-y-1 text-[11px]">
                            <div className="text-[var(--ink-primary)]">短期：{ch.shortTermSummary}</div>
                            <div className="text-[var(--accent)]">长期：{ch.longTermSummary}</div>
                            <div className="text-[var(--ink-muted)]">风险提示：{ch.riskNote}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </div>
      )}

      {viewMode === 'history' && (
        <section className="bt-panel overflow-hidden">
          <div className="divide-y bt-divider">
            {state.eventHistory.length === 0 ? (
              <div className="p-8 text-center text-sm text-[var(--ink-muted)]">
                暂无历史事件决策记录。
              </div>
            ) : (
              [...state.eventHistory].reverse().map((h, i) => (
                <div key={i} className="p-4 sm:px-5 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm">
                      第 {h.month} 月 · {h.title}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-well)] text-[var(--accent)] font-medium">
                      选择：{h.choiceLabel}
                    </span>
                  </div>
                  <div className="text-[var(--ink-secondary)]">{h.summary}</div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {viewMode === 'library' && (
        <section className="bt-panel p-5 space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setCatFilter(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium bt-press ${
                  catFilter === k
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-well)] text-[var(--ink-secondary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="divide-y bt-divider border-t bt-divider">
            {filteredLibrary.map((ev) => (
              <div key={ev.id} className="py-3 space-y-1 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-sm">{ev.title}</span>
                  <span className="px-2 py-0.5 rounded bg-[var(--bg-well)] text-[var(--ink-muted)]">
                    {CATEGORY_LABELS[ev.category] ?? ev.category} · 触发：{ev.triggerDescription}
                  </span>
                </div>
                <p className="text-[var(--ink-secondary)]">{ev.background}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
