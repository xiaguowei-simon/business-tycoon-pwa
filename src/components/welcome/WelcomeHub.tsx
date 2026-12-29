import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  FlaskConical,
  HardDrive,
  Moon,
  Play,
  PlusCircle,
  ShieldCheck,
  Sliders,
  Sun,
  TrendingUp,
} from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';
import { INDUSTRIES, INDUSTRY_LIST } from '../../data/industries';
import { CompanyScale, DifficultyLevel, GameMode, IndustryId } from '../../types/game';
import { DIFFICULTY_LABELS, formatMoney, GAME_MODE_LABELS } from '../../utils/format';

export const WelcomeHub: React.FC = () => {
  const {
    screen,
    setScreen,
    saves,
    theme,
    toggleTheme,
    continueAutoSave,
    startNewEnterprise,
    openStandaloneTab,
  } = useGameStore();

  const [companyName, setCompanyName] = useState('领航系统门窗有限公司');
  const [industryId, setIndustryId] = useState<IndustryId>('fenestration');
  const [scale, setScale] = useState<CompanyScale>('small');
  const [initialCash, setInitialCash] = useState<number>(520000);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('beginner');
  const [gameMode, setGameMode] = useState<GameMode>('startup_12m');
  const [initialMarket, setInitialMarket] = useState('华东核心经济区');
  const [businessGoal, setBusinessGoal] = useState('12个月内跑通正向现金流，企业估值突破 200 万');
  const [seedInput, setSeedInput] = useState<number>(202601);

  const selectedIndustry = INDUSTRIES[industryId];
  const autoSave = saves.find((s) => s.isAutoSave);

  const handleIndustrySelect = (id: IndustryId) => {
    setIndustryId(id);
    const ind = INDUSTRIES[id];
    setCompanyName(`领航${ind.name.replace(/公司|工厂|店/g, '')}有限公司`);
  };

  const handleScaleSelect = (s: CompanyScale) => {
    setScale(s);
    setInitialCash(s === 'micro' ? 280000 : s === 'small' ? 520000 : 950000);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    startNewEnterprise({
      companyName: companyName.trim() || `${selectedIndustry.name}示范公司`,
      industryId,
      scale,
      initialCash,
      difficulty,
      gameMode,
      initialMarket,
      businessGoal,
      seed: seedInput,
    });
  };

  if (screen === 'wizard') {
    return (
      <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--ink-primary)] safe-top safe-bottom">
        <div className="max-w-5xl mx-auto px-4 py-6 sm:py-8 space-y-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setScreen('welcome')}
              className="flex items-center gap-1.5 text-sm text-[var(--ink-secondary)] bt-press px-2.5 py-1.5 rounded-lg bt-hover-surface"
            >
              <ArrowLeft className="w-4 h-4" />
              返回启动台
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="w-9 h-9 rounded-xl bg-[var(--bg-surface)] border bt-divider flex items-center justify-center text-[var(--ink-secondary)] bt-press"
              aria-label="切换主题"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">创建您的虚拟企业</h1>
            <p className="text-sm text-[var(--ink-secondary)] mt-1">
              10 大差异化行业具备独立成本结构、定价弹性、供应链与风险模型，请自由组合开局参数。
            </p>
          </div>

          <form onSubmit={handleCreate} className="space-y-6">
            {/* 第一步：选择行业 */}
            <section className="bt-panel p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">1. 选择所属行业（共 10 个独立经济模型）</h2>
                <span className="text-xs text-[var(--accent)] font-medium">
                  已选：{selectedIndustry.name}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                {INDUSTRY_LIST.map((ind) => {
                  const active = ind.id === industryId;
                  const isFeatured = ind.id === 'fenestration' || ind.id === 'cross_border_ecom';
                  return (
                    <button
                      key={ind.id}
                      type="button"
                      onClick={() => handleIndustrySelect(ind.id)}
                      className={`p-3 rounded-xl border text-left bt-press flex flex-col justify-between gap-2 ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'bt-divider bg-[var(--bg-canvas)] bt-hover-surface'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-[var(--ink-primary)]">
                            {ind.name}
                          </span>
                          {isFeatured && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--accent)] text-white shrink-0">
                              深度定制
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--ink-muted)]">{ind.category}</div>
                      </div>
                      <div className="text-[11px] text-[var(--ink-secondary)] line-clamp-2 leading-snug">
                        {ind.tagline}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* 行业底层差异剖析条 */}
              <div className="bt-well p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="space-y-1">
                  <div className="font-semibold text-[var(--ink-primary)]">行业特征与核心逻辑</div>
                  <p className="text-[var(--ink-secondary)] leading-relaxed">
                    {selectedIndustry.description}
                  </p>
                </div>
                <div className="space-y-1.5">
                  <div className="font-semibold text-[var(--ink-primary)]">底层模型参数</div>
                  <div className="grid grid-cols-2 gap-1.5 tabular-nums text-[var(--ink-secondary)]">
                    <span>计价单位：{selectedIndustry.unitLabel}</span>
                    <span>价格弹性：{selectedIndustry.priceElasticity}</span>
                    <span>初始产品：{selectedIndustry.defaultProducts.length} 款</span>
                    <span>基础月固费：{formatMoney(selectedIndustry.baseFixedOverhead)}</span>
                    <span>生产类型：{selectedIndustry.hasManufacturing ? '制造/加工' : '采购/服务'}</span>
                    <span>竞争对手：{selectedIndustry.competitorTemplates.length} 家</span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="font-semibold text-[var(--ink-primary)]">关键风险与战略提示</div>
                  <ul className="space-y-1 text-[var(--ink-secondary)] list-disc pl-4">
                    {selectedIndustry.riskCharacteristics.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>

            {/* 第二步：企业基本设定 */}
            <section className="bt-panel p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-4">
                <h2 className="text-base font-semibold">2. 企业配置与启动资金</h2>
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1.5">
                    公司名称
                  </label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-canvas)] border bt-divider text-sm"
                    placeholder="输入您的虚拟企业名称"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1.5">
                    企业规模
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'micro' as CompanyScale, label: '初创微型', desc: '轻资产起步' },
                      { id: 'small' as CompanyScale, label: '成长小型', desc: '均衡标准' },
                      { id: 'medium' as CompanyScale, label: '规模中型', desc: '高产能高固费' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleScaleSelect(item.id)}
                        className={`p-2.5 rounded-xl border text-left bt-press ${
                          scale === item.id
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'bt-divider bg-[var(--bg-canvas)]'
                        }`}
                      >
                        <div className="text-xs font-semibold">{item.label}</div>
                        <div className="text-[11px] text-[var(--ink-muted)] mt-0.5">{item.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-[var(--ink-secondary)]">
                      初始现金资金
                    </label>
                    <span className="text-sm font-semibold tabular-nums text-[var(--accent)]">
                      {formatMoney(initialCash)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={150000}
                    max={2000000}
                    step={50000}
                    value={initialCash}
                    onChange={(e) => setInitialCash(Number(e.target.value))}
                    className="w-full accent-[var(--accent)]"
                  />
                  <div className="flex justify-between text-[11px] text-[var(--ink-muted)] tabular-nums">
                    <span>¥15万</span>
                    <span>¥100万</span>
                    <span>¥200万</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1.5">
                      初始市场区域
                    </label>
                    <select
                      value={initialMarket}
                      onChange={(e) => setInitialMarket(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-canvas)] border bt-divider text-sm"
                    >
                      <option value="华东核心经济区">华东核心经济区</option>
                      <option value="粤港澳大湾区">粤港澳大湾区</option>
                      <option value="京津冀都市圈">京津冀都市圈</option>
                      <option value="中西部成长市场">中西部成长市场</option>
                      <option value="北美与欧洲跨境市场">北美与欧洲跨境市场</option>
                      <option value="东南亚新兴出海市场">东南亚新兴出海市场</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1.5">
                      随机种子（可复盘）
                    </label>
                    <input
                      type="number"
                      value={seedInput}
                      onChange={(e) => setSeedInput(Number(e.target.value) || 202601)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-canvas)] border bt-divider text-sm tabular-nums"
                    />
                  </div>
                </div>
              </div>

              {/* 第三步：难度与游戏模式 */}
              <div className="space-y-4">
                <h2 className="text-base font-semibold">3. 难度等级与经营挑战模式</h2>
                <div>
                  <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1.5">
                    模拟难度（影响市场波动、竞品激进程度与提示深度）
                  </label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {(Object.keys(DIFFICULTY_LABELS) as DifficultyLevel[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDifficulty(d)}
                        className={`py-2 px-1 rounded-xl border text-center text-xs font-medium bt-press ${
                          difficulty === d
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                            : 'bt-divider bg-[var(--bg-canvas)] text-[var(--ink-secondary)]'
                        }`}
                      >
                        {DIFFICULTY_LABELS[d].label}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-[var(--ink-muted)] mt-1.5">
                    {DIFFICULTY_LABELS[difficulty].desc}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1.5">
                    游戏模式
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(GAME_MODE_LABELS) as GameMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setGameMode(m);
                          setBusinessGoal(GAME_MODE_LABELS[m].desc);
                        }}
                        className={`p-2.5 rounded-xl border text-left bt-press ${
                          gameMode === m
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'bt-divider bg-[var(--bg-canvas)]'
                        }`}
                      >
                        <div className="text-xs font-semibold">{GAME_MODE_LABELS[m].label}</div>
                        <div className="text-[11px] text-[var(--ink-muted)] line-clamp-1 mt-0.5">
                          {GAME_MODE_LABELS[m].desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--ink-secondary)] mb-1.5">
                    企业经营目标
                  </label>
                  <input
                    type="text"
                    value={businessGoal}
                    onChange={(e) => setBusinessGoal(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-canvas)] border bt-divider text-sm"
                  />
                </div>
              </div>
            </section>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setScreen('welcome')}
                className="px-5 py-3 rounded-xl text-sm font-medium bg-[var(--bg-surface)] border bt-divider bt-press"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-7 py-3 rounded-xl text-sm font-semibold bg-[var(--accent)] text-white flex items-center justify-center gap-2 bt-press bt-hover-accent"
              >
                <Building2 className="w-4 h-4" />
                正式注册并进入第 1 月驾驶舱
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // 主启动台（商业驾驶舱风格首屏）
  return (
    <div className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--ink-primary)] safe-top safe-bottom flex flex-col">
      <header className="px-4 sm:px-8 py-4 border-b bt-divider bg-[var(--bg-surface)] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[var(--accent)] text-white flex items-center justify-center font-bold text-sm">
            BT
          </div>
          <div>
            <div className="font-bold text-base leading-tight">企业经营与商业模拟器</div>
            <div className="text-xs text-[var(--ink-muted)]">Business Tycoon Lab · 离线 PWA 商业实战平台</div>
          </div>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="h-9 px-3 rounded-xl bg-[var(--bg-well)] text-xs font-medium text-[var(--ink-secondary)] flex items-center gap-1.5 bt-press"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          <span>{theme === 'dark' ? '浅色模式' : '深色模式'}</span>
        </button>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-8">
        {/* 首屏核心 Hero 与实时驾驶舱预览签名元素 */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>纯本地会计与经济引擎 · 10大行业 · 108个动态事件 · 20门商业课程</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-[1.18]">
                像真实 CEO 一样
                <br />
                从零经营一家虚拟企业
              </h1>
              <p className="text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed max-w-xl">
                告别枯燥商业理论。从定价弹性、原材料采购、广告漏斗、大单账期谈判，到亲手核对利润表、资产负债表与现金流量表——在零资金风险的离线沙盒中，练就真正的商业直觉。
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setScreen('wizard')}
                className="px-6 py-3.5 rounded-xl bg-[var(--accent)] text-white text-sm font-semibold flex items-center gap-2 bt-press bt-hover-accent"
              >
                <PlusCircle className="w-4 h-4" />
                开始新游戏 · 创建企业
              </button>

              {autoSave && (
                <button
                  type="button"
                  onClick={continueAutoSave}
                  className="px-5 py-3.5 rounded-xl bg-[var(--bg-surface)] border bt-divider text-sm font-semibold flex items-center gap-2 bt-press bt-hover-surface"
                >
                  <Play className="w-4 h-4 text-[var(--positive)] fill-current" />
                  继续经营（{autoSave.companyName} · 第{autoSave.month}月）
                </button>
              )}
            </div>
          </div>

          {/* Signature Element：精密企业经营模拟遥测卡 */}
          <div className="lg:col-span-5 bt-panel p-5 flex flex-col justify-between space-y-5">
            <div className="flex items-center justify-between border-b bt-divider pb-3">
              <div>
                <div className="text-xs text-[var(--ink-muted)]">月度经营闭环引擎</div>
                <div className="text-sm font-semibold mt-0.5">四阶段确定性核算架构</div>
              </div>
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[var(--positive-soft)] text-[var(--positive)]">
                资产 = 负债 + 权益
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {[
                { step: '01 市场观察', desc: '景气指数 · 季节波动 · 原料行情 · 行业新闻' },
                { step: '02 经营决策', desc: '调价 · 排产 · 采购 · 招培 · 投流 · 融资' },
                { step: '03 执行模拟', desc: '弹性需求 · 漏斗转化 · 产能约束 · 事件触发' },
                { step: '04 经营结算', desc: '财务三表 · 估值份额 · 规则引擎诊断报告' },
              ].map((s) => (
                <div key={s.step} className="bt-well p-3 space-y-1">
                  <div className="font-semibold text-[var(--accent)] tabular-nums">{s.step}</div>
                  <div className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">{s.desc}</div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t bt-divider flex items-center justify-between text-xs text-[var(--ink-secondary)]">
              <span className="flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-[var(--positive)]" />
                支持门窗按㎡精算 & 跨境多平台测算
              </span>
              <span className="tabular-nums font-medium">本地离线自动存档</span>
            </div>
          </div>
        </section>

        {/* 快捷功能入口（加载存档 / 商业课程 / 商业实验室） */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => openStandaloneTab('saves')}
            className="bt-panel p-5 text-left space-y-2.5 bt-press bt-hover-surface"
          >
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
                <HardDrive className="w-4 h-4" />
              </div>
              <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                已有 {saves.length} 个存档
              </span>
            </div>
            <div className="font-semibold text-base">加载与管理存档</div>
            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
              IndexedDB 多槽位本地存档、自动存档恢复、JSON 导入导出与旧版本自动迁移。
            </p>
          </button>

          <button
            type="button"
            onClick={() => openStandaloneTab('academy')}
            className="bt-panel p-5 text-left space-y-2.5 bt-press bt-hover-surface"
          >
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-xl bg-[var(--positive-soft)] text-[var(--positive)] flex items-center justify-center">
                <BookOpen className="w-4 h-4" />
              </div>
              <span className="text-xs text-[var(--ink-muted)] tabular-nums">20 课程 · 108 知识点</span>
            </div>
            <div className="font-semibold text-base">查看商业课程</div>
            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
              零基础小白讲义、生活类比、企业案例与避坑指南，并在实战中随经营问题智能推荐。
            </p>
          </button>

          <button
            type="button"
            onClick={() => openStandaloneTab('lab')}
            className="bt-panel p-5 text-left space-y-2.5 bt-press bt-hover-surface"
          >
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-xl bg-[var(--warning-soft)] text-[var(--warning)] flex items-center justify-center">
                <FlaskConical className="w-4 h-4" />
              </div>
              <span className="text-xs text-[var(--ink-muted)]">独立沙盒</span>
            </div>
            <div className="font-semibold text-base">进入自由商业实验室</div>
            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
              不影响正式存档，实时拖动售价、成本、销量、广告与贷款，并排对比多套商业模型。
            </p>
          </button>
        </section>

        {/* 10大行业预览带 */}
        <section className="bt-panel p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[var(--accent)]" />
              <h2 className="text-sm font-semibold">内置 10 大行业差异化场景</h2>
            </div>
            <button
              type="button"
              onClick={() => setScreen('wizard')}
              className="text-xs font-medium text-[var(--accent)] bt-press"
            >
              立即挑选行业开局 →
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {INDUSTRY_LIST.map((ind) => (
              <button
                key={ind.id}
                type="button"
                onClick={() => {
                  handleIndustrySelect(ind.id);
                  setScreen('wizard');
                }}
                className="px-3 py-1.5 rounded-lg bg-[var(--bg-well)] text-xs font-medium text-[var(--ink-primary)] bt-press bt-hover-surface"
              >
                {ind.name}
                {(ind.id === 'fenestration' || ind.id === 'cross_border_ecom') && (
                  <span className="ml-1.5 text-[10px] text-[var(--accent)]">★深度定制</span>
                )}
              </button>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};
