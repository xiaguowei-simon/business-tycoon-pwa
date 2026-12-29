import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Lightbulb,
  Search,
  Sparkles,
} from 'lucide-react';
import { COURSES, KNOWLEDGE_POINTS } from '../../data/courses';
import { NavTab, useGameStore } from '../../store/useGameStore';

export const AcademyView: React.FC = () => {
  const { state, setActiveTab, toggleCourseCompleted } = useGameStore();
  const [mode, setMode] = useState<'courses' | 'points'>('courses');
  const [selectedCourseId, setSelectedCourseId] = useState<string>(COURSES[0].id);
  const [search, setSearch] = useState('');

  const selectedCourse = COURSES.find((c) => c.id === selectedCourseId) ?? COURSES[0];
  const coursePoints = KNOWLEDGE_POINTS.filter((kp) => kp.courseId === selectedCourse.id);

  const recommendedIds =
    state?.reports[state.reports.length - 1]?.recommendedCourseIds ?? [];

  const filteredPoints = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return KNOWLEDGE_POINTS;
    return KNOWLEDGE_POINTS.filter(
      (kp) =>
        kp.title.toLowerCase().includes(q) ||
        kp.summary.toLowerCase().includes(q) ||
        kp.practicalTip.toLowerCase().includes(q)
    );
  }, [search]);

  const completedSet = new Set(state?.completedCourseIds ?? []);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[var(--accent)]" />
            商业学习中心
          </h1>
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5">
            20 门系统课程 + {KNOWLEDGE_POINTS.length} 个商业核心知识点，面向商业零基础小白，边实战边掌握。
          </p>
        </div>

        <div className="flex gap-1.5 bg-[var(--bg-well)] p-1 rounded-xl self-start">
          <button
            type="button"
            onClick={() => setMode('courses')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold bt-press ${
              mode === 'courses'
                ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            20 门系统课程
          </button>
          <button
            type="button"
            onClick={() => setMode('points')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold bt-press ${
              mode === 'points'
                ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            {KNOWLEDGE_POINTS.length} 知识点辞典
          </button>
        </div>
      </div>

      {/* 实战问题智能推荐条 */}
      {recommendedIds.length > 0 && (
        <section className="bt-panel p-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-[var(--accent)] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            结合您当前企业报表优先推荐学习：
          </span>
          {COURSES.filter((c) => recommendedIds.includes(c.id)).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setMode('courses');
                setSelectedCourseId(c.id);
              }}
              className="px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] font-semibold bt-press"
            >
              第{c.order}课 · {c.title}
            </button>
          ))}
        </section>
      )}

      {mode === 'courses' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* 左侧 20 门课程目录 */}
          <aside className="lg:col-span-4 bt-panel p-3 max-h-[70dvh] bt-scroll space-y-1">
            {COURSES.map((c) => {
              const active = c.id === selectedCourse.id;
              const done = completedSet.has(c.id);
              const isRec = recommendedIds.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCourseId(c.id)}
                  className={`w-full px-3 py-2.5 rounded-xl text-left flex items-center justify-between gap-2 bt-press ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'bt-hover-surface text-[var(--ink-primary)]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">
                      {String(c.order).padStart(2, '0')}. {c.title}
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)] truncate mt-0.5">
                      {c.subtitle}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {isRec && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--warning-soft)] text-[var(--warning)] font-semibold">
                        推荐
                      </span>
                    )}
                    {done && <CheckCircle2 className="w-4 h-4 text-[var(--positive)]" />}
                  </div>
                </button>
              );
            })}
          </aside>

          {/* 右侧课程精讲详情 */}
          <article className="lg:col-span-8 bt-panel p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b bt-divider pb-4">
              <div>
                <div className="text-xs text-[var(--accent)] font-semibold">
                  第 {selectedCourse.order} 课 / 共 20 课
                </div>
                <h2 className="text-xl sm:text-2xl font-bold mt-1">{selectedCourse.title}</h2>
                <p className="text-sm text-[var(--ink-secondary)] mt-1">{selectedCourse.subtitle}</p>
              </div>
              {state && (
                <button
                  type="button"
                  onClick={() => toggleCourseCompleted(selectedCourse.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 bt-press ${
                    completedSet.has(selectedCourse.id)
                      ? 'bg-[var(--positive-soft)] text-[var(--positive)]'
                      : 'bg-[var(--bg-well)] text-[var(--ink-primary)]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {completedSet.has(selectedCourse.id) ? '已标记掌握' : '标记为已掌握'}
                </button>
              )}
            </div>

            <div className="space-y-4 text-sm leading-relaxed">
              <div className="bt-well p-4 space-y-1">
                <div className="text-xs font-semibold text-[var(--accent)]">小白大白话解释</div>
                <p>{selectedCourse.beginnerExplanation}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl border bt-divider space-y-1.5">
                  <div className="font-semibold text-sm">生活类比案例</div>
                  <p className="text-[var(--ink-secondary)] leading-relaxed">{selectedCourse.lifeCase}</p>
                </div>
                <div className="p-4 rounded-xl border bt-divider space-y-1.5">
                  <div className="font-semibold text-sm">真实企业案例</div>
                  <p className="text-[var(--ink-secondary)] leading-relaxed">{selectedCourse.businessCase}</p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-sm font-semibold">新手最常踩的 3 个坑</div>
                <ul className="list-disc pl-5 space-y-1 text-xs text-[var(--ink-secondary)]">
                  {selectedCourse.commonMistakes.map((m, idx) => (
                    <li key={idx}>{m}</li>
                  ))}
                </ul>
              </div>

              {/* 实战联动入口 */}
              <div className="p-4 rounded-xl bg-[var(--accent-soft)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-semibold text-[var(--accent)]">对应模拟器实战场景</div>
                  <div className="text-[var(--ink-primary)] mt-0.5">{selectedCourse.relatedScenario}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedCourse.relatedToolTab as NavTab;
                    if (!state && target !== 'lab' && target !== 'academy') {
                      setActiveTab('lab');
                    } else {
                      setActiveTab(target);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-[var(--accent)] text-white font-semibold flex items-center gap-1.5 bt-press shrink-0 self-start sm:self-auto"
                >
                  前往「{selectedCourse.relatedToolLabel}」演练
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* 本课配套核心知识点 */}
              <div className="pt-3 border-t bt-divider space-y-3">
                <div className="text-sm font-semibold flex items-center gap-1.5">
                  <Lightbulb className="w-4 h-4 text-[var(--warning)]" />
                  本课必背知识点（{coursePoints.length} 条）
                </div>
                <div className="divide-y bt-divider border-t border-b bt-divider">
                  {coursePoints.map((kp) => (
                    <div key={kp.id} className="py-3 space-y-1 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-sm">{kp.title}</span>
                        {kp.formula && (
                          <code className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--bg-well)] text-[var(--accent)]">
                            {kp.formula}
                          </code>
                        )}
                      </div>
                      <p className="text-[var(--ink-secondary)]">{kp.summary}</p>
                      <p className="text-[var(--positive)]">实操建议：{kp.practicalTip}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </article>
        </div>
      ) : (
        <section className="bt-panel p-5 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索 108 个商业知识点（如：现金流、ROAS、价格弹性、折旧、NPV、门窗、跨境…）"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--bg-well)] border bt-divider text-sm"
            />
          </div>
          <div className="text-xs text-[var(--ink-muted)] tabular-nums">
            共匹配 {filteredPoints.length} / {KNOWLEDGE_POINTS.length} 个知识点
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredPoints.map((kp) => (
              <div key={kp.id} className="p-3.5 rounded-xl border bt-divider bg-[var(--bg-canvas)] space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm">{kp.title}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-well)] text-[var(--ink-muted)] tabular-nums">
                    {kp.id.toUpperCase()}
                  </span>
                </div>
                {kp.formula && (
                  <div className="font-mono text-[11px] bg-[var(--bg-surface)] px-2.5 py-1 rounded border bt-divider text-[var(--accent)]">
                    {kp.formula}
                  </div>
                )}
                <p className="text-[var(--ink-secondary)] leading-relaxed">{kp.summary}</p>
                <p className="text-[var(--positive)]">提示：{kp.practicalTip}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
