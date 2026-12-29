import React, { useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Landmark,
  Percent,
  PiggyBank,
  Scale,
  Sliders,
} from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';
import {
  calculateInvestmentEvaluation,
  calculateMonthlyLoanPayment,
} from '../../engine/formulas';
import { Loan } from '../../types/game';
import { formatMoney, formatMoneyPrecise, formatPercent } from '../../utils/format';

export const FinanceView: React.FC = () => {
  const {
    state,
    applyLoan,
    injectShareholderCapital,
    raiseEquityFinancing,
    updateFinancialParams,
  } = useGameStore();

  const [subTab, setSubTab] = useState<'statements' | 'financing' | 'invest_calc'>('statements');
  const [loanType, setLoanType] = useState<Loan['type']>('bank');
  const [loanAmount, setLoanAmount] = useState(200000);
  const [loanTerm, setLoanTerm] = useState(12);
  const [loanMethod, setLoanMethod] = useState<Loan['repaymentMethod']>('equal_installment');
  const [equityRaiseAmt, setEquityRaiseAmt] = useState(300000);
  const [shareholderAmt, setShareholderAmt] = useState(100000);

  // 投资回报教学测算器状态
  const [invCapex, setInvCapex] = useState(180000);
  const [invMonthlyCf, setInvMonthlyCf] = useState(22000);
  const [invHorizon, setInvHorizon] = useState(18);
  const [invDiscount, setInvDiscount] = useState(0.08);

  if (!state) return null;

  const inc = state.latestIncomeStatement;
  const bs = state.latestBalanceSheet;
  const cf = state.latestCashFlowStatement;
  const m = state.latestMetrics;

  const effectiveLoanRate =
    loanType === 'equipment'
      ? Math.max(0.035, state.config.baseInterestRate - 0.008)
      : loanType === 'trade_credit'
        ? state.config.baseInterestRate + 0.015
        : state.config.baseInterestRate;

  const previewMonthlyPay = calculateMonthlyLoanPayment(
    loanAmount,
    effectiveLoanRate,
    loanTerm,
    loanMethod
  );

  const preMoney = Math.max(100000, state.valuation);
  const postMoney = preMoney + equityRaiseAmt;
  const previewDilution = equityRaiseAmt / postMoney;

  const invEval = calculateInvestmentEvaluation(invCapex, invMonthlyCf, invHorizon, invDiscount);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">企业财务报表与投融资中心</h1>
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5">
            严格区分库存资本化、固定资产折旧、赊销应收与筹资借款；所有税率与利率均为可调整虚拟教学参数。
          </p>
        </div>

        <div className="flex gap-1.5 bg-[var(--bg-well)] p-1 rounded-xl self-start shrink-0">
          {[
            { id: 'statements' as const, label: '财务三表与指标' },
            { id: 'financing' as const, label: '贷款与股权融资' },
            { id: 'invest_calc' as const, label: '投资回收/NPV测算' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap bt-press ${
                subTab === t.id
                  ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
                  : 'text-[var(--ink-secondary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* 8大核心财务指标条 */}
      <section className="bt-panel p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
        <div>
          <div className="text-[var(--ink-muted)]">毛利率 / 净利率</div>
          <div className="text-lg font-bold mt-1 tabular-nums">
            {formatPercent(m.grossMargin)} / {formatPercent(m.netMargin)}
          </div>
        </div>
        <div>
          <div className="text-[var(--ink-muted)]">资产负债率</div>
          <div
            className={`text-lg font-bold mt-1 tabular-nums ${
              m.debtToAssetRatio > 0.65 ? 'text-[var(--danger)]' : ''
            }`}
          >
            {formatPercent(m.debtToAssetRatio)}
          </div>
        </div>
        <div>
          <div className="text-[var(--ink-muted)]">月库存周转率 / 累计 ROI</div>
          <div className="text-lg font-bold mt-1 tabular-nums">
            {m.inventoryTurnover.toFixed(2)}x / {formatPercent(m.roi)}
          </div>
        </div>
        <div>
          <div className="text-[var(--ink-muted)]">月现金消耗 / 安全期</div>
          <div className="text-lg font-bold mt-1 tabular-nums">
            {m.cashBurnRate > 0 ? formatMoney(m.cashBurnRate, true) : '净流入'} ·{' '}
            <span className={m.cashRunwayMonths < 3 ? 'text-[var(--danger)]' : 'text-[var(--positive)]'}>
              {m.cashRunwayMonths.toFixed(1)}月
            </span>
          </div>
        </div>
      </section>

      {subTab === 'statements' && (
        <div className="space-y-5">
          {/* 虚拟参数可调节栏 */}
          <section className="bt-panel p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2 font-semibold">
              <Sliders className="w-4 h-4 text-[var(--accent)]" />
              <span>虚拟财务参数设置（教学模拟用，不代表真实税法规则）</span>
            </div>
            <div className="flex flex-wrap items-center gap-4 tabular-nums">
              <label className="flex items-center gap-2">
                <span className="text-[var(--ink-secondary)]">虚拟企业所得税率</span>
                <input
                  type="number"
                  min={0}
                  max={40}
                  step={1}
                  value={Math.round(state.config.taxRate * 100)}
                  onChange={(e) =>
                    updateFinancialParams({ taxRate: Number(e.target.value) / 100 })
                  }
                  className="w-16 px-2 py-1 rounded-lg bg-[var(--bg-well)] border bt-divider font-semibold"
                />
                <span>%</span>
              </label>
              <label className="flex items-center gap-2">
                <span className="text-[var(--ink-secondary)]">虚拟基准贷款年利率</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  step={0.5}
                  value={Number((state.config.baseInterestRate * 100).toFixed(1))}
                  onChange={(e) =>
                    updateFinancialParams({ baseInterestRate: Number(e.target.value) / 100 })
                  }
                  className="w-16 px-2 py-1 rounded-lg bg-[var(--bg-well)] border bt-divider font-semibold"
                />
                <span>%</span>
              </label>
              <span className="text-[var(--ink-muted)]">
                盈亏平衡月营收：<strong className="text-[var(--ink-primary)]">{formatMoney(m.breakEvenRevenue)}</strong>
              </span>
            </div>
          </section>

          {/* 三张报表并排/堆叠 */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* 1. 利润表 */}
            <section className="bt-panel p-5 space-y-3">
              <div className="flex items-center justify-between border-b bt-divider pb-3">
                <h2 className="text-base font-semibold">利润表 (第 {inc.month} 月)</h2>
                <span className="text-xs text-[var(--ink-muted)]">权责发生制</span>
              </div>
              <div className="divide-y bt-divider text-xs tabular-nums">
                {[
                  { label: '营业收入', value: inc.revenue, bold: true },
                  { label: '减：营业成本 (COGS)', value: -inc.cogs },
                  { label: '毛利润', value: inc.grossProfit, bold: true, accent: true },
                  { label: '减：销售费用 (广告/佣金/渠道)', value: -inc.salesExpense },
                  { label: '减：管理费用 (薪资/租金/仓储/坏账)', value: -inc.adminExpense },
                  { label: '减：研发费用', value: -inc.rdExpense },
                  { label: '减：财务费用 (贷款利息)', value: -inc.financeExpense },
                  { label: '减：经营事件净支出', value: -inc.eventNetExpense },
                  { label: '减：虚拟所得税费', value: -inc.taxExpense },
                  { label: '净利润', value: inc.netProfit, bold: true, highlight: true },
                ].map((row) => (
                  <div key={row.label} className="py-2 flex items-center justify-between gap-2">
                    <span className={row.bold ? 'font-semibold text-[var(--ink-primary)]' : 'text-[var(--ink-secondary)]'}>
                      {row.label}
                    </span>
                    <span
                      className={`whitespace-nowrap shrink-0 ${row.bold ? 'font-bold text-sm' : ''} ${
                        row.highlight
                          ? row.value >= 0
                            ? 'text-[var(--positive)]'
                            : 'text-[var(--danger)]'
                          : ''
                      }`}
                    >
                      {formatMoneyPrecise(row.value)}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* 2. 资产负债表 */}
            <section className="bt-panel p-5 space-y-3">
              <div className="flex items-center justify-between border-b bt-divider pb-3">
                <h2 className="text-base font-semibold">资产负债表 (第 {bs.month} 月末)</h2>
                <span className="text-[11px] text-[var(--positive)] flex items-center gap-1 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  平衡校验 {Math.abs(bs.balanceGap) < 0.05 ? '通过' : bs.balanceGap}
                </span>
              </div>
              <div className="divide-y bt-divider text-xs tabular-nums">
                {[
                  { label: '货币资金（现金）', value: bs.cash },
                  { label: '应收账款（未收回赊销）', value: bs.accountsReceivable },
                  { label: '原材料库存', value: bs.rawMaterialInventory },
                  { label: '成品库存（加权成本）', value: bs.finishedGoodsInventory },
                  { label: '固定资产净值（扣除累计折旧）', value: bs.fixedAssets },
                  { label: '总资产合计', value: bs.totalAssets, bold: true },
                  { label: '短期负债（短期借款 + 应付账款）', value: bs.shortTermDebt },
                  { label: '长期负债（中长期贷款）', value: bs.longTermDebt },
                  { label: '实收资本（含股权融资）', value: bs.paidInCapital },
                  { label: '留存收益（历月累计净利润）', value: bs.retainedEarnings },
                  { label: '负债 + 所有者权益合计', value: bs.totalLiabilities + bs.totalEquity, bold: true },
                ].map((row) => (
                  <div key={row.label} className="py-2 flex items-center justify-between gap-2">
                    <span className={row.bold ? 'font-semibold text-[var(--ink-primary)]' : 'text-[var(--ink-secondary)]'}>
                      {row.label}
                    </span>
                    <span className={`whitespace-nowrap shrink-0 ${row.bold ? 'font-bold text-sm text-[var(--accent)]' : ''}`}>
                      {formatMoneyPrecise(row.value)}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* 3. 现金流量表 */}
            <section className="bt-panel p-5 space-y-3">
              <div className="flex items-center justify-between border-b bt-divider pb-3">
                <h2 className="text-base font-semibold">现金流量表 (第 {cf.month} 月)</h2>
                <span className="text-xs text-[var(--ink-muted)]">收付实现制</span>
              </div>
              <div className="divide-y bt-divider text-xs tabular-nums">
                {[
                  { label: '期初现金余额', value: cf.beginningCash, bold: true },
                  { label: '现销收现 + 应收账款回款', value: cf.cashFromSales + cf.cashFromReceivables },
                  { label: '购买原料及结算应付现金流出', value: -cf.cashPaidForMaterials },
                  { label: '支付工资、研发、运营与事件现金', value: -cf.cashPaidForPayrollAndOps },
                  { label: '支付广告、销售佣金与渠道费', value: -cf.cashPaidForMarketingAndChannel },
                  { label: '支付贷款利息与所得税费', value: -cf.cashPaidForInterestAndTax },
                  { label: '经营活动现金流净额', value: cf.operatingCashFlow, bold: true },
                  { label: '投资活动现金流（设备/扩建）', value: cf.investingCashFlow, bold: true },
                  { label: '筹资活动现金流（借还本金/融资）', value: cf.financingCashFlow, bold: true },
                  { label: '期末现金余额', value: cf.endingCash, bold: true, highlight: true },
                ].map((row) => (
                  <div key={row.label} className="py-2 flex items-center justify-between gap-2">
                    <span className={row.bold ? 'font-semibold text-[var(--ink-primary)]' : 'text-[var(--ink-secondary)]'}>
                      {row.label}
                    </span>
                    <span
                      className={`whitespace-nowrap shrink-0 ${row.bold ? 'font-bold text-sm' : ''} ${
                        row.highlight
                          ? row.value >= 0
                            ? 'text-[var(--positive)]'
                            : 'text-[var(--danger)]'
                          : ''
                      }`}
                    >
                      {formatMoneyPrecise(row.value)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {subTab === 'financing' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* 债权融资：银行贷款 / 设备融资 / 商业信用 */}
          <section className="bt-panel p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Landmark className="w-4 h-4 text-[var(--accent)]" />
              <h2 className="text-base font-semibold">虚拟债权融资（银行贷款 / 设备融资 / 商业信用）</h2>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              {[
                { id: 'bank' as const, label: '银行流动贷款' },
                { id: 'equipment' as const, label: '设备专项融资' },
                { id: 'trade_credit' as const, label: '商业信用拆借' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setLoanType(t.id)}
                  className={`py-2 px-2 rounded-xl border font-medium bt-press ${
                    loanType === t.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'bt-divider bg-[var(--bg-canvas)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[var(--ink-secondary)] mb-1">融资本金 (¥)</label>
                <input
                  type="number"
                  min={20000}
                  max={2000000}
                  step={20000}
                  value={loanAmount}
                  onChange={(e) => setLoanAmount(Math.max(10000, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border bt-divider text-sm font-semibold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[var(--ink-secondary)] mb-1">期限 (月)</label>
                <select
                  value={loanTerm}
                  onChange={(e) => setLoanTerm(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border bt-divider text-sm"
                >
                  <option value={6}>6 个月 (短期负债)</option>
                  <option value={12}>12 个月 (短期负债)</option>
                  <option value={24}>24 个月 (长期负债)</option>
                  <option value={36}>36 个月 (长期负债)</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-[var(--ink-secondary)] mb-1">还款方式</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'equal_installment' as const, label: '等额本息' },
                    { id: 'equal_principal' as const, label: '等额本金' },
                    { id: 'interest_only' as const, label: '先息后本' },
                  ].map((rm) => (
                    <button
                      key={rm.id}
                      type="button"
                      onClick={() => setLoanMethod(rm.id)}
                      className={`py-2 rounded-lg border font-medium bt-press ${
                        loanMethod === rm.id
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                          : 'bt-divider bg-[var(--bg-well)]'
                      }`}
                    >
                      {rm.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="bt-well p-3.5 text-xs space-y-1.5 tabular-nums">
              <div className="flex justify-between">
                <span className="text-[var(--ink-secondary)]">虚拟年利率</span>
                <span className="font-semibold">{formatPercent(effectiveLoanRate, 2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--ink-secondary)]">首月预计还款额</span>
                <span className="font-bold text-sm text-[var(--warning)]">{formatMoney(previewMonthlyPay)}</span>
              </div>
              <div className="text-[11px] text-[var(--ink-muted)]">
                财务原则：贷款本金到账增加现金与负债，绝不计入营业收入；利息入财务费用，还本冲减负债。
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                applyLoan({
                  name:
                    loanType === 'bank'
                      ? `银行经营贷款 #${state.loans.length + 1}`
                      : loanType === 'equipment'
                        ? `设备购置分期贷款 #${state.loans.length + 1}`
                        : `商业信用短期拆借 #${state.loans.length + 1}`,
                  type: loanType,
                  principal: loanAmount,
                  annualInterestRate: effectiveLoanRate,
                  termMonths: loanTerm,
                  repaymentMethod: loanMethod,
                })
              }
              className="w-full py-2.5 rounded-xl bg-[var(--accent)] text-white text-sm font-semibold bt-press bt-hover-accent"
            >
              立即放款 {formatMoney(loanAmount)}
            </button>

            {/* 在贷清单 */}
            {state.loans.length > 0 && (
              <div className="pt-3 border-t bt-divider space-y-2">
                <div className="text-xs font-semibold">当前存续贷款明细（{state.loans.length} 笔）</div>
                <div className="divide-y bt-divider text-xs tabular-nums">
                  {state.loans.map((l) => (
                    <div key={l.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-medium">{l.name}</div>
                        <div className="text-[11px] text-[var(--ink-muted)]">
                          利率 {formatPercent(l.annualInterestRate, 1)} · 剩 {l.remainingMonths}/{l.termMonths} 期
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">余本 {formatMoney(l.remainingPrincipal)}</div>
                        <div className="text-[11px] text-[var(--ink-muted)]">月供约 {formatMoney(l.monthlyPayment)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 股权融资与股东追加投资 */}
          <section className="bt-panel p-5 space-y-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Percent className="w-4 h-4 text-[var(--accent)]" />
                <h2 className="text-base font-semibold">股权融资（无还本压力，稀释股权）</h2>
              </div>
              <div className="text-xs">
                <label className="block text-[var(--ink-secondary)] mb-1">拟融资金额 (¥)</label>
                <input
                  type="number"
                  min={50000}
                  step={50000}
                  value={equityRaiseAmt}
                  onChange={(e) => setEquityRaiseAmt(Math.max(50000, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border bt-divider text-sm font-semibold tabular-nums"
                />
              </div>
              <div className="bt-well p-3.5 text-xs space-y-1.5 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[var(--ink-secondary)]">当前投前估值</span>
                  <span className="font-semibold">{formatMoney(preMoney)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ink-secondary)]">本轮投后估值</span>
                  <span className="font-semibold text-[var(--accent)]">{formatMoney(postMoney)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ink-secondary)]">本轮股权稀释比例</span>
                  <span className="font-semibold text-[var(--warning)]">{formatPercent(previewDilution, 1)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ink-secondary)]">创始人当前持股 → 融后持股</span>
                  <span className="font-semibold">
                    {formatPercent(state.founderOwnership, 1)} →{' '}
                    {formatPercent(state.founderOwnership * (1 - previewDilution), 1)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => raiseEquityFinancing(equityRaiseAmt)}
                className="w-full py-2.5 rounded-xl bg-[var(--positive)] text-white text-sm font-semibold bt-press"
              >
                签署融资协议并到账 {formatMoney(equityRaiseAmt)}
              </button>
            </div>

            <div className="pt-4 border-t bt-divider space-y-3">
              <div className="flex items-center gap-2">
                <PiggyBank className="w-4 h-4 text-[var(--accent)]" />
                <h3 className="text-sm font-semibold">创始人/老股东追加增资（不稀释控制权）</h3>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={20000}
                  step={20000}
                  value={shareholderAmt}
                  onChange={(e) => setShareholderAmt(Math.max(10000, Number(e.target.value)))}
                  className="flex-1 px-3 py-2 rounded-xl bg-[var(--bg-well)] border bt-divider text-sm font-semibold tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => injectShareholderCapital(shareholderAmt)}
                  className="px-4 py-2 rounded-xl bg-[var(--bg-well)] border bt-divider text-xs font-semibold bt-press bt-hover-surface shrink-0"
                >
                  增资入账
                </button>
              </div>
            </div>

            {state.equityRounds.length > 0 && (
              <div className="pt-3 border-t bt-divider space-y-2 text-xs tabular-nums">
                <div className="font-semibold">历史股权融资记录</div>
                {state.equityRounds.map((r) => (
                  <div key={r.id} className="flex justify-between py-1">
                    <span>
                      第{r.month}月 · {r.name}
                    </span>
                    <span>
                      融得 {formatMoney(r.amountRaised, true)} · 稀释 {formatPercent(r.dilutionRate, 1)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {subTab === 'invest_calc' && (
        <section className="bt-panel p-5 space-y-5">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold">
              资本投资回报教学计算器（投资回收期 · 净现值 NPV · 简单 ROI）
            </h2>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            在购买新设备、扩建厂房、研发新品或开拓海外市场前，可先用此计算器验证投资项目是否具备正净现值（NPV &gt; 0）和可承受的现金回收期。
          </p>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div>
              <label className="block text-[var(--ink-secondary)] mb-1">初始投资额 (¥)</label>
              <input
                type="number"
                min={10000}
                step={10000}
                value={invCapex}
                onChange={(e) => setInvCapex(Math.max(1000, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border bt-divider text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[var(--ink-secondary)] mb-1">预计月净现金流入 (¥)</label>
              <input
                type="number"
                min={0}
                step={1000}
                value={invMonthlyCf}
                onChange={(e) => setInvMonthlyCf(Math.max(0, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border bt-divider text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[var(--ink-secondary)] mb-1">评估周期 (月)</label>
              <input
                type="number"
                min={3}
                max={60}
                value={invHorizon}
                onChange={(e) => setInvHorizon(Math.max(3, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border bt-divider text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[var(--ink-secondary)] mb-1">年化资金折现率 (%)</label>
              <input
                type="number"
                min={1}
                max={30}
                step={1}
                value={Math.round(invDiscount * 100)}
                onChange={(e) => setInvDiscount(Math.max(0.01, Number(e.target.value) / 100))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-well)] border bt-divider text-sm font-semibold tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bt-well p-4">
            <div>
              <div className="text-xs text-[var(--ink-muted)]">静态投资回收期</div>
              <div className="text-2xl font-bold mt-1 tabular-nums">
                {Number.isFinite(invEval.paybackMonths) ? `${invEval.paybackMonths} 个月` : '无法回本'}
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)] mt-1">
                公式：初始投资 ÷ 月净现金流入
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--ink-muted)]">净现值 (NPV)</div>
              <div
                className={`text-2xl font-bold mt-1 tabular-nums ${
                  invEval.npv >= 0 ? 'text-[var(--positive)]' : 'text-[var(--danger)]'
                }`}
              >
                {formatMoney(invEval.npv)}
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)] mt-1">
                {invEval.npv > 0 ? 'NPV > 0：考虑资金时间价值后值得投资' : 'NPV ≤ 0：回报不足以覆盖资金成本'}
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--ink-muted)]">评估期简单 ROI</div>
              <div
                className={`text-2xl font-bold mt-1 tabular-nums ${
                  invEval.simpleRoi >= 0 ? 'text-[var(--accent)]' : 'text-[var(--danger)]'
                }`}
              >
                {formatPercent(invEval.simpleRoi, 1)}
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)] mt-1 tabular-nums">
                累计现金回收 {formatMoney(invEval.totalCashReturn)}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2 text-xs text-[var(--ink-secondary)]">
            <Scale className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />
            <span>
              实战决策提示：即便某项目 NPV 为正、ROI 高达 80%，如果回收期长达 16 个月而您的现金流安全期只有 3 个月，贸然投入仍可能造成中途资金链断裂。
            </span>
          </div>
        </section>
      )}
    </div>
  );
};
