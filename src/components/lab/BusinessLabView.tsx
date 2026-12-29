import React, { useState } from 'react';
import { FlaskConical, Plus, Trash2 } from 'lucide-react';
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
import { calculateMonthlyLoanPayment, round2 } from '../../engine/formulas';
import { formatMoney, formatPercent } from '../../utils/format';

interface LabScenario {
  id: string;
  name: string;
  price: number;
  unitCost: number;
  volume: number;
  adBudget: number;
  staffCount: number;
  avgSalary: number;
  loanAmount: number;
  loanRate: number;
  fixedScaleCost: number;
}

function evaluateScenario(s: LabScenario) {
  const revenue = round2(s.price * s.volume);
  const variableCost = round2(s.unitCost * s.volume);
  const grossProfit = round2(revenue - variableCost);
  const grossMargin = revenue > 0 ? grossProfit / revenue : 0;
  const payroll = round2(s.staffCount * s.avgSalary);
  const loanPayment =
    s.loanAmount > 0
      ? calculateMonthlyLoanPayment(s.loanAmount, s.loanRate, 24, 'equal_installment')
      : 0;
  const monthlyInterest = round2((s.loanAmount * s.loanRate) / 12);
  const monthlyPrincipal = round2(Math.max(0, loanPayment - monthlyInterest));

  const fixedOperating = round2(payroll + s.adBudget + s.fixedScaleCost + monthlyInterest);
  const preTaxProfit = round2(grossProfit - fixedOperating);
  const tax = preTaxProfit > 0 ? round2(preTaxProfit * 0.15) : 0;
  const netProfit = round2(preTaxProfit - tax);
  const netCashFlow = round2(netProfit - monthlyPrincipal);

  const unitContribution = s.price - s.unitCost;
  const breakEvenUnits =
    unitContribution > 0 ? Math.ceil(fixedOperating / unitContribution) : Number.POSITIVE_INFINITY;
  const breakEvenRevenue =
    grossMargin > 0.01 ? round2(fixedOperating / grossMargin) : Number.POSITIVE_INFINITY;

  return {
    revenue,
    variableCost,
    grossProfit,
    grossMargin,
    payroll,
    loanPayment,
    monthlyInterest,
    monthlyPrincipal,
    fixedOperating,
    netProfit,
    netCashFlow,
    breakEvenUnits,
    breakEvenRevenue,
  };
}

export const BusinessLabView: React.FC = () => {
  const [name, setName] = useState('基准稳健方案');
  const [price, setPrice] = useState(880);
  const [unitCost, setUnitCost] = useState(490);
  const [volume, setVolume] = useState(320);
  const [adBudget, setAdBudget] = useState(25000);
  const [staffCount, setStaffCount] = useState(12);
  const [avgSalary, setAvgSalary] = useState(7200);
  const [loanAmount, setLoanAmount] = useState(200000);
  const [loanRate, setLoanRate] = useState(0.06);
  const [fixedScaleCost, setFixedScaleCost] = useState(32000);

  const [savedScenarios, setSavedScenarios] = useState<LabScenario[]>([
    {
      id: 'preset-value',
      name: '低价走量冲规模方案',
      price: 720,
      unitCost: 480,
      volume: 480,
      adBudget: 42000,
      staffCount: 15,
      avgSalary: 7000,
      loanAmount: 300000,
      loanRate: 0.065,
      fixedScaleCost: 38000,
    },
    {
      id: 'preset-premium',
      name: '高毛利高端精品方案',
      price: 1260,
      unitCost: 620,
      volume: 230,
      adBudget: 30000,
      staffCount: 11,
      avgSalary: 7800,
      loanAmount: 100000,
      loanRate: 0.055,
      fixedScaleCost: 34000,
    },
  ]);

  const currentScenario: LabScenario = {
    id: 'current',
    name,
    price,
    unitCost,
    volume,
    adBudget,
    staffCount,
    avgSalary,
    loanAmount,
    loanRate,
    fixedScaleCost,
  };
  const metrics = evaluateScenario(currentScenario);

  // 生成盈亏平衡线图表数据
  const maxChartUnits = Math.max(
    volume * 1.6,
    Number.isFinite(metrics.breakEvenUnits) ? metrics.breakEvenUnits * 1.5 : volume * 2,
    100
  );
  const stepUnits = Math.max(10, Math.round(maxChartUnits / 8));
  const beChartData = Array.from({ length: 9 }, (_, i) => {
    const q = i * stepUnits;
    const rev = round2(q * price);
    const totalCost = round2(metrics.fixedOperating + q * unitCost);
    return {
      销量: `${q}`,
      总收入: Math.round(rev),
      总成本: Math.round(totalCost),
      营业利润: Math.round(rev - totalCost),
    };
  });

  const handleSaveScenario = () => {
    const item: LabScenario = {
      ...currentScenario,
      id: `lab-${Date.now()}`,
      name: name.trim() || `推演方案 #${savedScenarios.length + 1}`,
    };
    setSavedScenarios((prev) => [item, ...prev].slice(0, 6));
  };

  const applyPreset = (s: LabScenario) => {
    setName(s.name);
    setPrice(s.price);
    setUnitCost(s.unitCost);
    setVolume(s.volume);
    setAdBudget(s.adBudget);
    setStaffCount(s.staffCount);
    setAvgSalary(s.avgSalary);
    setLoanAmount(s.loanAmount);
    setLoanRate(s.loanRate);
    setFixedScaleCost(s.fixedScaleCost);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2">
          <FlaskConical className="w-5 h-5 text-[var(--accent)]" />
          商业实验室 · 独立沙盒推演
        </h1>
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5">
          所有参数改动完全隔离，不影响正式存档。实时探索定价、成本、销量、广告、人力与贷款对盈亏平衡点和现金流的杠杆效应。
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 左侧参数推演控制台 */}
        <section className="lg:col-span-5 bt-panel p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="flex-1 px-3 py-1.5 rounded-lg bg-[var(--bg-well)] border bt-divider text-sm font-semibold"
              placeholder="方案名称"
            />
            <button
              type="button"
              onClick={handleSaveScenario}
              className="px-3.5 py-2 rounded-xl bg-[var(--accent)] text-white font-semibold flex items-center gap-1 bt-press shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              保存并排对比
            </button>
          </div>

          <div className="space-y-3.5">
            {[
              { label: '产品售价', value: price, set: setPrice, min: 20, max: 3000, step: 10, fmt: (v: number) => `¥${v}` },
              { label: '单位变动成本', value: unitCost, set: setUnitCost, min: 10, max: 2000, step: 10, fmt: (v: number) => `¥${v}` },
              { label: '月预计销量', value: volume, set: setVolume, min: 10, max: 3000, step: 10, fmt: (v: number) => `${v} 单位` },
              { label: '月广告预算', value: adBudget, set: setAdBudget, min: 0, max: 200000, step: 2000, fmt: (v: number) => formatMoney(v) },
              { label: '员工总人数', value: staffCount, set: setStaffCount, min: 1, max: 80, step: 1, fmt: (v: number) => `${v} 人 (均薪¥${avgSalary})` },
              { label: '贷款本金 (24期)', value: loanAmount, set: setLoanAmount, min: 0, max: 2000000, step: 50000, fmt: (v: number) => formatMoney(v, true) },
              { label: '厂房/门店固定规模成本', value: fixedScaleCost, set: setFixedScaleCost, min: 5000, max: 250000, step: 5000, fmt: (v: number) => formatMoney(v) },
            ].map((ctrl) => (
              <div key={ctrl.label} className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-[var(--ink-secondary)] font-medium">{ctrl.label}</span>
                  <span className="font-bold tabular-nums text-[var(--ink-primary)]">
                    {ctrl.fmt(ctrl.value)}
                  </span>
                </div>
                <input
                  type="range"
                  min={ctrl.min}
                  max={ctrl.max}
                  step={ctrl.step}
                  value={ctrl.value}
                  onChange={(e) => ctrl.set(Number(e.target.value))}
                  className="w-full accent-[var(--accent)]"
                />
              </div>
            ))}
          </div>
        </section>

        {/* 右侧实时输出结果与盈亏平衡图 */}
        <section className="lg:col-span-7 space-y-5">
          <div className="bt-panel p-5 grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs tabular-nums">
            <div>
              <div className="text-[var(--ink-muted)]">月营业收入</div>
              <div className="text-xl font-bold mt-1">{formatMoney(metrics.revenue)}</div>
              <div className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                毛利率 {formatPercent(metrics.grossMargin)}
              </div>
            </div>
            <div>
              <div className="text-[var(--ink-muted)]">月净利润（税后）</div>
              <div
                className={`text-xl font-bold mt-1 ${
                  metrics.netProfit >= 0 ? 'text-[var(--positive)]' : 'text-[var(--danger)]'
                }`}
              >
                {formatMoney(metrics.netProfit)}
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                固定费用合计 {formatMoney(metrics.fixedOperating, true)}
              </div>
            </div>
            <div>
              <div className="text-[var(--ink-muted)]">月净现金流（扣还本）</div>
              <div
                className={`text-xl font-bold mt-1 ${
                  metrics.netCashFlow >= 0 ? 'text-[var(--positive)]' : 'text-[var(--warning)]'
                }`}
              >
                {formatMoney(metrics.netCashFlow)}
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                月还贷本息 {formatMoney(metrics.loanPayment)}
              </div>
            </div>
            <div>
              <div className="text-[var(--ink-muted)]">盈亏平衡销量</div>
              <div className="text-lg font-bold mt-1 text-[var(--accent)]">
                {Number.isFinite(metrics.breakEvenUnits) ? `${metrics.breakEvenUnits} 单位` : '售价低于成本'}
              </div>
            </div>
            <div>
              <div className="text-[var(--ink-muted)]">盈亏平衡营收</div>
              <div className="text-lg font-bold mt-1">
                {Number.isFinite(metrics.breakEvenRevenue) ? formatMoney(metrics.breakEvenRevenue) : '无法平衡'}
              </div>
            </div>
            <div>
              <div className="text-[var(--ink-muted)]">安全边际率</div>
              <div className="text-lg font-bold mt-1">
                {Number.isFinite(metrics.breakEvenUnits) && volume > 0
                  ? formatPercent((volume - metrics.breakEvenUnits) / volume)
                  : '-'}
              </div>
            </div>
          </div>

          <div className="bt-panel p-5 space-y-3">
            <h2 className="text-base font-semibold">本量利（盈亏平衡）动态推演曲线</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={beChartData} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" />
                  <XAxis dataKey="销量" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: 'var(--ink-muted)' }}
                    tickFormatter={(v) => `${Math.round(v / 10000)}万`}
                  />
                  <Tooltip
                    formatter={(v: number) => formatMoney(v)}
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line type="monotone" dataKey="总收入" stroke="#0E5CAD" strokeWidth={2.2} dot={false} />
                  <Line type="monotone" dataKey="总成本" stroke="#C2600A" strokeWidth={2.2} dot={false} />
                  <Line type="monotone" dataKey="营业利润" stroke="#157A4B" strokeWidth={2} strokeDasharray="4 4" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      </div>

      {/* 多方案并排对比表 */}
      <section className="bt-panel p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">多方案并排对比表（点击方案名载入推演）</h2>
          <span className="text-xs text-[var(--ink-muted)]">实时方案 + 已保存 {savedScenarios.length} 套</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b bt-divider text-[var(--ink-muted)]">
                <th className="py-2 pr-3">方案名称</th>
                <th className="py-2 px-2">售价 / 成本</th>
                <th className="py-2 px-2">销量</th>
                <th className="py-2 px-2">月营收</th>
                <th className="py-2 px-2">毛利率</th>
                <th className="py-2 px-2">月净利润</th>
                <th className="py-2 px-2">月净现金流</th>
                <th className="py-2 px-2">盈亏平衡点</th>
                <th className="py-2 pl-2 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y bt-divider tabular-nums">
              {[currentScenario, ...savedScenarios].map((sc) => {
                const ev = evaluateScenario(sc);
                const isCurrent = sc.id === 'current';
                return (
                  <tr key={sc.id} className={isCurrent ? 'bg-[var(--accent-soft)]/50' : ''}>
                    <td className="py-2.5 pr-3 font-semibold">
                      <button
                        type="button"
                        onClick={() => !isCurrent && applyPreset(sc)}
                        className="text-left hover:underline"
                      >
                        {isCurrent ? `当前推演：${sc.name}` : sc.name}
                      </button>
                    </td>
                    <td className="py-2.5 px-2">
                      ¥{sc.price} / ¥{sc.unitCost}
                    </td>
                    <td className="py-2.5 px-2">{sc.volume}</td>
                    <td className="py-2.5 px-2">{formatMoney(ev.revenue, true)}</td>
                    <td className="py-2.5 px-2">{formatPercent(ev.grossMargin)}</td>
                    <td
                      className={`py-2.5 px-2 font-semibold ${
                        ev.netProfit >= 0 ? 'text-[var(--positive)]' : 'text-[var(--danger)]'
                      }`}
                    >
                      {formatMoney(ev.netProfit)}
                    </td>
                    <td
                      className={`py-2.5 px-2 font-semibold ${
                        ev.netCashFlow >= 0 ? 'text-[var(--positive)]' : 'text-[var(--warning)]'
                      }`}
                    >
                      {formatMoney(ev.netCashFlow)}
                    </td>
                    <td className="py-2.5 px-2">
                      {Number.isFinite(ev.breakEvenUnits) ? `${ev.breakEvenUnits}单位` : '不可达'}
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      {!isCurrent && (
                        <button
                          type="button"
                          onClick={() =>
                            setSavedScenarios((prev) => prev.filter((item) => item.id !== sc.id))
                          }
                          className="p-1 text-[var(--ink-muted)] hover:text-[var(--danger)] bt-press"
                          aria-label="删除对比方案"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
