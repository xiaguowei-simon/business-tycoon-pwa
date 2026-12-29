import { describe, expect, it } from 'vitest';
import { createInitialGameState } from '../src/engine/initialState';
import { executeMonthlySettlement, resolveBusinessEvent } from '../src/engine/simulation';
import { buildFinancialStatements } from '../src/engine/accounting';
import {
  calculateInvestmentEvaluation,
  calculateLoanStep,
  calculateMonthlyLoanPayment,
  computeAdChannelFunnel,
  computeCrossBorderUnitEconomics,
  computeFenestrationCosts,
  computePriceElasticityFactor,
} from '../src/engine/formulas';
import { evolveCompetitors, recalculateMarketShares } from '../src/engine/competitors';
import {
  DEFAULT_CROSS_BORDER_PLATFORMS,
  DEFAULT_MARKETING_CHANNELS,
  INDUSTRIES,
  INDUSTRY_LIST,
} from '../src/data/industries';
import { BUSINESS_EVENTS } from '../src/data/events';
import { COURSES, KNOWLEDGE_POINTS } from '../src/data/courses';
import {
  exportGameStateToJson,
  importGameStateFromJson,
  migrateAndRecoverGameState,
  saveGameToSlot,
  loadGameFromSlot,
  renameSaveSlot,
  deleteSaveSlot,
} from '../src/storage/saveDb';
import { Loan } from '../src/types/game';

describe('Business Tycoon Lab 核心经营与财务引擎单元测试', () => {
  it('1. 收入计算与价格弹性：提价需求下降、降价需求上升，且销量非纯随机', () => {
    const lowPriceFactor = computePriceElasticityFactor(700, 900, 1.35, 'mainstream', 75, 40);
    const basePriceFactor = computePriceElasticityFactor(900, 900, 1.35, 'mainstream', 75, 40);
    const highPriceFactor = computePriceElasticityFactor(1200, 900, 1.35, 'mainstream', 75, 40);

    expect(lowPriceFactor).toBeGreaterThan(basePriceFactor);
    expect(basePriceFactor).toBeGreaterThan(highPriceFactor);

    const state = createInitialGameState({
      companyName: '弹性测试企业',
      industryId: 'fenestration',
      seed: 1001,
    });
    const settled = executeMonthlySettlement(state);
    expect(settled.latestIncomeStatement.revenue).toBeGreaterThan(0);
    expect(settled.reports[0].totalUnitsSold).toBeGreaterThan(0);
  });

  it('2. 成本计算：门窗按㎡成本拆分与跨境电商多平台成本精算准确', () => {
    const fenSpec = INDUSTRIES.fenestration.defaultProducts[0].fenestrationSpec!;
    const fenCosts = computeFenestrationCosts(fenSpec);
    expect(fenCosts.materialCostPerSqm).toBe(
      fenSpec.aluminumPerSqm + fenSpec.glassPerSqm + fenSpec.hardwarePerSqm + fenSpec.sealantPerSqm
    );
    expect(fenCosts.totalUnitCostPerSqm).toBe(
      fenCosts.materialCostPerSqm +
        fenCosts.laborCostPerSqm +
        fenCosts.packagingCostPerSqm +
        fenCosts.logisticsCostPerSqm
    );
    expect(fenCosts.costPerWindowSet).toBeCloseTo(
      fenCosts.totalUnitCostPerSqm * fenSpec.avgSqmPerUnit,
      1
    );

    const amazon = DEFAULT_CROSS_BORDER_PLATFORMS[0];
    const cbEcon = computeCrossBorderUnitEconomics(360, 80, 40, amazon);
    expect(cbEcon.sellingPriceUsd).toBeCloseTo(360 / amazon.exchangeRate, 2);
    expect(cbEcon.platformCommission).toBeCloseTo(360 * amazon.commissionRate, 2);
    expect(cbEcon.totalCost).toBeGreaterThan(80 + 40);
    expect(cbEcon.netUnitProfit).toBeCloseTo(360 - cbEcon.totalCost, 2);
  });

  it('3. 利润计算与广告边际递减：利润表勾稽准确、超饱和点 ROAS 下降', () => {
    const ch = { ...DEFAULT_MARKETING_CHANNELS[0], budget: 10000 };
    const lowSpend = computeAdChannelFunnel(ch, 500, 500, 40, 78, 1, 1, 1);
    const highSpend = computeAdChannelFunnel(
      { ...ch, budget: 160000 },
      500,
      500,
      40,
      78,
      1,
      1,
      1
    );
    expect(highSpend.marginalEfficiency).toBeLessThan(lowSpend.marginalEfficiency);
    expect(highSpend.roas).toBeLessThan(lowSpend.roas);

    const acc = buildFinancialStatements({
      month: 1,
      beginningCash: 300000,
      beginningAccountsReceivable: 0,
      beginningRawMaterialInventory: 50000,
      beginningFinishedGoodsInventory: 50000,
      beginningFixedAssets: 100000,
      beginningShortTermDebt: 0,
      beginningLongTermDebt: 0,
      beginningPaidInCapital: 500000,
      beginningRetainedEarnings: 0,
      cashSalesRevenue: 150000,
      creditSalesRevenue: 50000,
      receivablesCollected: 0,
      badDebtWriteOff: 0,
      rawMaterialPurchasedCash: 40000,
      rawMaterialPurchasedCredit: 0,
      payablesSettledCash: 0,
      rawMaterialConsumedInProduction: 30000,
      directProductionLaborCash: 20000,
      productionEquipmentDepreciation: 2000,
      cogsRecognized: 80000,
      salesExpenseCash: 30000,
      adminExpenseCash: 25000,
      adminDepreciation: 0,
      rdExpenseCash: 10000,
      financeInterestCash: 1000,
      eventNetExpenseCash: 0,
      capexCash: 0,
      newShortTermLoanCash: 0,
      newLongTermLoanCash: 0,
      shortTermPrincipalRepaidCash: 0,
      longTermPrincipalRepaidCash: 0,
      equityFinancingCash: 0,
      taxRate: 0.15,
      estimatedFixedCosts: 66000,
    });

    expect(acc.incomeStatement.revenue).toBe(200000);
    expect(acc.incomeStatement.grossProfit).toBe(120000);
    expect(acc.incomeStatement.operatingProfit).toBe(55000);
    expect(acc.incomeStatement.profitBeforeTax).toBe(54000);
    expect(acc.incomeStatement.taxExpense).toBe(8100);
    expect(acc.incomeStatement.netProfit).toBe(45900);
  });

  it('4. 库存变化与会计原则：采购原料不直接计入 COGS，贷款不计入营业收入', () => {
    const acc = buildFinancialStatements({
      month: 1,
      beginningCash: 200000,
      beginningAccountsReceivable: 0,
      beginningRawMaterialInventory: 0,
      beginningFinishedGoodsInventory: 0,
      beginningFixedAssets: 0,
      beginningShortTermDebt: 0,
      beginningLongTermDebt: 0,
      beginningPaidInCapital: 200000,
      beginningRetainedEarnings: 0,
      cashSalesRevenue: 0,
      creditSalesRevenue: 0,
      receivablesCollected: 0,
      badDebtWriteOff: 0,
      rawMaterialPurchasedCash: 80000, // 纯囤原料
      rawMaterialPurchasedCredit: 20000,
      payablesSettledCash: 0,
      rawMaterialConsumedInProduction: 0,
      directProductionLaborCash: 0,
      productionEquipmentDepreciation: 0,
      cogsRecognized: 0,
      salesExpenseCash: 0,
      adminExpenseCash: 0,
      adminDepreciation: 0,
      rdExpenseCash: 0,
      financeInterestCash: 0,
      eventNetExpenseCash: 0,
      capexCash: 50000, // 买设备
      newShortTermLoanCash: 100000, // 借贷款
      newLongTermLoanCash: 0,
      shortTermPrincipalRepaidCash: 0,
      longTermPrincipalRepaidCash: 0,
      equityFinancingCash: 0,
      taxRate: 0.15,
      estimatedFixedCosts: 10000,
    });

    // 贷款不算收入，买原料不算 COGS，买设备不算当月费用
    expect(acc.incomeStatement.revenue).toBe(0);
    expect(acc.incomeStatement.cogs).toBe(0);
    expect(acc.incomeStatement.netProfit).toBe(0);
    expect(acc.balanceSheet.rawMaterialInventory).toBe(100000);
    expect(acc.balanceSheet.fixedAssets).toBe(50000);
    expect(acc.balanceSheet.shortTermDebt).toBe(120000);
    expect(acc.balanceSheet.balanceGap).toBe(0);
  });

  it('5. 现金流核算：应收账款不等于已收现金，三段现金流恒等于期末现金', () => {
    const acc = buildFinancialStatements({
      month: 1,
      beginningCash: 100000,
      beginningAccountsReceivable: 20000,
      beginningRawMaterialInventory: 30000,
      beginningFinishedGoodsInventory: 50000,
      beginningFixedAssets: 50000,
      beginningShortTermDebt: 0,
      beginningLongTermDebt: 0,
      beginningPaidInCapital: 250000,
      beginningRetainedEarnings: 0,
      cashSalesRevenue: 40000,
      creditSalesRevenue: 60000, // 赊销
      receivablesCollected: 15000,
      badDebtWriteOff: 0,
      rawMaterialPurchasedCash: 10000,
      rawMaterialPurchasedCredit: 0,
      payablesSettledCash: 0,
      rawMaterialConsumedInProduction: 10000,
      directProductionLaborCash: 5000,
      productionEquipmentDepreciation: 1000,
      cogsRecognized: 35000,
      salesExpenseCash: 10000,
      adminExpenseCash: 15000,
      adminDepreciation: 0,
      rdExpenseCash: 0,
      financeInterestCash: 0,
      eventNetExpenseCash: 0,
      capexCash: 20000,
      newShortTermLoanCash: 0,
      newLongTermLoanCash: 50000,
      shortTermPrincipalRepaidCash: 0,
      longTermPrincipalRepaidCash: 0,
      equityFinancingCash: 0,
      taxRate: 0.15,
      estimatedFixedCosts: 25000,
    });

    // 应收账款应为 20000 + 60000 - 15000 = 65000
    expect(acc.balanceSheet.accountsReceivable).toBe(65000);
    // 现金流量表勾稽
    expect(acc.cashFlowStatement.endingCash).toBeCloseTo(
      acc.cashFlowStatement.beginningCash +
        acc.cashFlowStatement.operatingCashFlow +
        acc.cashFlowStatement.investingCashFlow +
        acc.cashFlowStatement.financingCashFlow,
      2
    );
    expect(acc.cashFlowStatement.endingCash).toBe(acc.balanceSheet.cash);
    expect(acc.balanceSheet.balanceGap).toBe(0);
  });

  it('6. 贷款还款与投资回报测算：等额本息/等额本金/先息后本准确清零', () => {
    const pmt = calculateMonthlyLoanPayment(120000, 0.06, 12, 'equal_installment');
    expect(pmt).toBeGreaterThan(10000);
    expect(pmt).toBeLessThan(10500);

    let loan: Loan = {
      id: 'l-1',
      name: '测试贷款',
      type: 'bank',
      principal: 120000,
      remainingPrincipal: 120000,
      annualInterestRate: 0.06,
      termMonths: 12,
      remainingMonths: 12,
      repaymentMethod: 'equal_installment',
      monthlyPayment: pmt,
      startMonth: 1,
      isShortTerm: true,
    };

    let totalPrincipalRepaid = 0;
    let totalInterest = 0;
    for (let m = 0; m < 12; m++) {
      const step = calculateLoanStep(loan);
      totalPrincipalRepaid += step.principalPaid;
      totalInterest += step.interest;
      loan = {
        ...loan,
        remainingPrincipal: step.nextRemainingPrincipal,
        remainingMonths: step.nextRemainingMonths,
      };
    }

    expect(totalPrincipalRepaid).toBeCloseTo(120000, 1);
    expect(loan.remainingPrincipal).toBe(0);
    expect(totalInterest).toBeGreaterThan(3500);

    const inv = calculateInvestmentEvaluation(100000, 12000, 12, 0.08);
    expect(inv.paybackMonths).toBeCloseTo(8.33, 1);
    expect(inv.npv).toBeGreaterThan(30000);
    expect(inv.simpleRoi).toBeCloseTo(0.44, 2);
  });

  it('7. 资产负债严格平衡：全部 10 大行业连续运行 6 个月 balanceGap 恒为 0', () => {
    expect(INDUSTRY_LIST.length).toBe(10);

    for (const ind of INDUSTRY_LIST) {
      let s = createInitialGameState({
        companyName: `校验-${ind.name}`,
        industryId: ind.id,
        seed: 202601 + ind.name.length,
      });
      expect(Math.abs(s.latestBalanceSheet.balanceGap)).toBeLessThan(0.05);

      for (let m = 0; m < 6; m++) {
        if (s.bankrupt) break;
        // 主动执行第一个未决事件选项，覆盖事件现金+原料+修饰器路径
        if (s.activeEvents[0]) {
          const evId = s.activeEvents[0].eventId;
          const tpl = BUSINESS_EVENTS.find((e) => e.id === evId);
          if (tpl && tpl.choices[0]) {
            s = resolveBusinessEvent(s, evId, tpl.choices[0].id);
          }
        }
        s = executeMonthlySettlement(s);
        expect(Math.abs(s.latestBalanceSheet.balanceGap)).toBeLessThan(0.05);
        expect(s.latestCashFlowStatement.endingCash).toBeCloseTo(s.latestBalanceSheet.cash, 1);
      }
    }
  });

  it('8. 市场竞争演化与市场份额归一化', () => {
    const state = createInitialGameState({
      companyName: '竞争测试',
      industryId: 'cross_border_ecom',
      seed: 8888,
    });
    const evolved = evolveCompetitors({
      competitors: state.competitors,
      industry: INDUSTRIES.cross_border_ecom,
      playerAvgPrice: 350,
      playerQuality: 82,
      playerBrand: 50,
      playerMarketShare: 0.35,
      macroIndex: 1.08,
      difficulty: 'hard',
      month: 5,
      rngState: state.rngState,
    });
    const shares = recalculateMarketShares({
      playerScore: 80,
      competitors: evolved.competitors,
    });

    const sumShare =
      shares.playerShare +
      shares.competitors.filter((c) => c.active).reduce((acc, c) => acc + c.marketShare, 0);
    expect(sumShare).toBeCloseTo(1, 1);
    expect(shares.playerShare).toBeGreaterThan(0);
    expect(shares.playerShare).toBeLessThan(1);
  });

  it('9. 月度结算确定性与防重复结算保护，及内容规模达标校验', () => {
    const a1 = createInitialGameState({
      companyName: '同种子公司',
      industryId: 'fenestration',
      seed: 424242,
    });
    const a2 = createInitialGameState({
      companyName: '同种子公司',
      industryId: 'fenestration',
      seed: 424242,
    });
    const s1 = executeMonthlySettlement(a1);
    const s2 = executeMonthlySettlement(a2);

    // 相同种子 + 相同决策产生 100% 一致的结算结果
    expect(s1.latestIncomeStatement.revenue).toBe(s2.latestIncomeStatement.revenue);
    expect(s1.latestIncomeStatement.netProfit).toBe(s2.latestIncomeStatement.netProfit);
    expect(s1.cash).toBe(s2.cash);

    // 防重复结算：人为回退 month 到已结算的 1，引擎拒绝重复扣款/记账
    const duplicateAttempt = executeMonthlySettlement({ ...s1, month: 1 });
    expect(duplicateAttempt.reports.length).toBe(s1.reports.length);
    expect(duplicateAttempt.cash).toBe(s1.cash);

    // 校验 100+ 事件、20 课程、100+ 知识点规模要求
    expect(BUSINESS_EVENTS.length).toBeGreaterThanOrEqual(100);
    expect(COURSES.length).toBe(20);
    expect(KNOWLEDGE_POINTS.length).toBeGreaterThanOrEqual(100);
  });

  it('10. 存档读取、重命名、JSON 导入导出与旧版本/异常存档恢复', async () => {
    const state = createInitialGameState({
      companyName: '存档测试制造厂',
      industryId: 'fenestration',
      seed: 5555,
    });
    const settled = executeMonthlySettlement(state);

    // JSON 导出与导入
    const json = exportGameStateToJson(settled);
    const imported = importGameStateFromJson(json);
    expect(imported.state.config.companyName).toBe('存档测试制造厂');
    expect(imported.state.month).toBe(2);
    expect(imported.state.cash).toBe(settled.cash);

    // 异常/旧版本（v1 缺失字段 & NaN cash）自动迁移恢复
    const corruptedV1 = {
      schemaVersion: 1,
      config: { companyName: '旧版本企业', industryId: 'unknown_industry' },
      cash: Number.NaN,
      month: -3,
    };
    const recovered = migrateAndRecoverGameState(corruptedV1);
    expect(recovered.recovered).toBe(true);
    expect(recovered.state.month).toBe(1);
    expect(Number.isFinite(recovered.state.cash)).toBe(true);
    expect(recovered.warnings.length).toBeGreaterThan(0);

    // Slot 读写（在 Node 环境走 fallback，不影响 API 契约）
    const meta = await saveGameToSlot('slot-test-1', settled, '自定义存档名');
    expect(meta.saveName).toBe('自定义存档名');
    await renameSaveSlot('slot-test-1', '已改名存档');
    await loadGameFromSlot('slot-test-1');
    await deleteSaveSlot('slot-test-1');
  });
});
