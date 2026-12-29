import {
  BalanceSheet,
  CashFlowStatement,
  FinancialMetrics,
  IncomeStatement,
} from '../types/game';
import { clamp, round2 } from './formulas';

/**
 * 简化企业财务核算引擎（严格满足资产负债恒等式：资产 = 负债 + 所有者权益）
 *
 * 会计原则落实：
 * 1. 采购原材料增加原材料库存（资产），不直接全部计入当期销售成本（COGS）；
 * 2. 生产过程将耗用的原材料 + 直接生产人工 + 生产设备折旧资本化为成品库存；
 * 3. 只有当月实际售出的商品才按加权平均单位成本结转为营业成本（COGS）；
 * 4. 银行贷款/设备融资计入负债与筹资活动现金流，绝不计入营业收入；
 * 5. 设备/厂房购置计入固定资产与投资活动现金流，按月计提折旧进入成本或费用；
 * 6. 赊销收入计入营业收入与应收账款，只有回款到账才增加现金。
 */
export interface AccountingPeriodInputs {
  month: number;
  beginningCash: number;
  beginningAccountsReceivable: number;
  beginningRawMaterialInventory: number;
  beginningFinishedGoodsInventory: number;
  beginningFixedAssets: number;
  beginningShortTermDebt: number;
  beginningLongTermDebt: number;
  beginningPaidInCapital: number;
  beginningRetainedEarnings: number;

  // 收入与回款
  cashSalesRevenue: number; // 当月现销收入
  creditSalesRevenue: number; // 当月赊销收入（新增应收账款）
  receivablesCollected: number; // 当月收回的历史应收账款
  badDebtWriteOff: number; // 当月坏账核销（冲减应收账款，计入管理费用）

  // 采购与应付
  rawMaterialPurchasedCash: number; // 现款采购原材料
  rawMaterialPurchasedCredit: number; // 赊购原材料（新增应付账款，归入短期负债）
  rawMaterialWriteOff?: number; // 非现金原材料报废/损毁核销
  payablesSettledCash: number; // 当月支付历史应付账款

  // 生产与库存结转
  rawMaterialConsumedInProduction: number; // 本期投入生产的原材料金额
  directProductionLaborCash: number; // 本期资本化进入成品库存的直接生产人工（现金支出）
  productionEquipmentDepreciation: number; // 本期资本化进入成品库存的生产设备折旧（非现金）
  cogsRecognized: number; // 本期已售出产品的营业成本（冲减成品库存）

  // 期间费用（现金与非现金）
  salesExpenseCash: number; // 广告费 + 销售佣金 + 销售团队工资 + 渠道固定费
  adminExpenseCash: number; // 管理/财务/客服/物流工资 + 租金水电 + 仓储费 + 维护费 + 招聘培训
  adminDepreciation: number; // 非生产固定资产折旧（非现金）
  rdExpenseCash: number; // 研发团队工资 + 新品研发/升级投入
  financeInterestCash: number; // 贷款利息支出（计入财务费用，属于经营现金流出）
  eventNetExpenseCash: number; // 经营事件净支出（正数=现金支出，负数=政府补贴/赔偿收入）

  // 投资与筹资活动
  capexCash: number; // 购置设备/扩产/建仓（增加固定资产，投资现金流出）
  newShortTermLoanCash: number; // 新增短期借款
  newLongTermLoanCash: number; // 新增长期借款
  shortTermPrincipalRepaidCash: number; // 偿还短期借款本金
  longTermPrincipalRepaidCash: number; // 偿还长期借款本金
  equityFinancingCash: number; // 股东追加投资/股权融资（增加实收资本，筹资现金流入）

  // 虚拟税率（可配置）
  taxRate: number;
  // 估算固定成本（用于盈亏平衡点分析）
  estimatedFixedCosts: number;
}

export interface AccountingPeriodOutputs {
  incomeStatement: IncomeStatement;
  balanceSheet: BalanceSheet;
  cashFlowStatement: CashFlowStatement;
  metrics: FinancialMetrics;
}

export function buildFinancialStatements(
  input: AccountingPeriodInputs
): AccountingPeriodOutputs {
  const revenue = round2(input.cashSalesRevenue + input.creditSalesRevenue);
  const cogs = round2(input.cogsRecognized);
  const grossProfit = round2(revenue - cogs);

  const salesExpense = round2(input.salesExpenseCash);
  const adminExpense = round2(
    input.adminExpenseCash + input.adminDepreciation + input.badDebtWriteOff
  );
  const rdExpense = round2(input.rdExpenseCash);
  const financeExpense = round2(input.financeInterestCash);
  const rawMatWriteOff = round2(Math.max(0, input.rawMaterialWriteOff ?? 0));
  const eventNetExpense = round2(input.eventNetExpenseCash + rawMatWriteOff);

  const operatingProfit = round2(grossProfit - salesExpense - adminExpense - rdExpense);
  const profitBeforeTax = round2(operatingProfit - financeExpense - eventNetExpense);
  const taxExpense =
    profitBeforeTax > 0 ? round2(profitBeforeTax * clamp(input.taxRate, 0, 0.45)) : 0;
  const netProfit = round2(profitBeforeTax - taxExpense);

  const incomeStatement: IncomeStatement = {
    month: input.month,
    revenue,
    cogs,
    grossProfit,
    salesExpense,
    adminExpense,
    rdExpense,
    financeExpense,
    eventNetExpense,
    operatingProfit,
    profitBeforeTax,
    taxExpense,
    netProfit,
  };

  // === 现金流量表 ===
  const cashFromSales = round2(input.cashSalesRevenue);
  const cashFromReceivables = round2(input.receivablesCollected);
  const cashPaidForMaterials = round2(
    input.rawMaterialPurchasedCash + input.payablesSettledCash
  );
  const cashPaidForPayrollAndOps = round2(
    input.directProductionLaborCash +
      input.adminExpenseCash +
      input.rdExpenseCash +
      input.eventNetExpenseCash
  );
  const cashPaidForMarketingAndChannel = round2(input.salesExpenseCash);
  const cashPaidForInterestAndTax = round2(input.financeInterestCash + taxExpense);

  const operatingCashFlow = round2(
    cashFromSales +
      cashFromReceivables -
      cashPaidForMaterials -
      cashPaidForPayrollAndOps -
      cashPaidForMarketingAndChannel -
      cashPaidForInterestAndTax
  );

  const investingCashFlow = round2(-input.capexCash);
  const financingCashFlow = round2(
    input.equityFinancingCash +
      input.newShortTermLoanCash +
      input.newLongTermLoanCash -
      input.shortTermPrincipalRepaidCash -
      input.longTermPrincipalRepaidCash
  );

  const netCashChange = round2(operatingCashFlow + investingCashFlow + financingCashFlow);
  const endingCash = round2(input.beginningCash + netCashChange);

  const cashFlowStatement: CashFlowStatement = {
    month: input.month,
    beginningCash: round2(input.beginningCash),
    operatingCashFlow,
    investingCashFlow,
    financingCashFlow,
    netCashChange,
    endingCash,
    cashFromSales,
    cashFromReceivables,
    cashPaidForMaterials,
    cashPaidForPayrollAndOps,
    cashPaidForMarketingAndChannel,
    cashPaidForInterestAndTax,
  };

  // === 资产负债表 ===
  const accountsReceivable = round2(
    Math.max(
      0,
      input.beginningAccountsReceivable +
        input.creditSalesRevenue -
        input.receivablesCollected -
        input.badDebtWriteOff
    )
  );
  const rawMaterialInventory = round2(
    Math.max(
      0,
      input.beginningRawMaterialInventory +
        input.rawMaterialPurchasedCash +
        input.rawMaterialPurchasedCredit -
        input.rawMaterialConsumedInProduction -
        rawMatWriteOff
    )
  );
  const finishedGoodsInventory = round2(
    Math.max(
      0,
      input.beginningFinishedGoodsInventory +
        input.rawMaterialConsumedInProduction +
        input.directProductionLaborCash +
        input.productionEquipmentDepreciation -
        cogs
    )
  );
  const fixedAssets = round2(
    Math.max(
      0,
      input.beginningFixedAssets +
        input.capexCash -
        input.productionEquipmentDepreciation -
        input.adminDepreciation
    )
  );

  const totalAssets = round2(
    endingCash +
      accountsReceivable +
      rawMaterialInventory +
      finishedGoodsInventory +
      fixedAssets
  );

  const shortTermDebt = round2(
    Math.max(
      0,
      input.beginningShortTermDebt +
        input.newShortTermLoanCash +
        input.rawMaterialPurchasedCredit -
        input.shortTermPrincipalRepaidCash -
        input.payablesSettledCash
    )
  );
  const longTermDebt = round2(
    Math.max(
      0,
      input.beginningLongTermDebt +
        input.newLongTermLoanCash -
        input.longTermPrincipalRepaidCash
    )
  );
  const totalLiabilities = round2(shortTermDebt + longTermDebt);

  const paidInCapital = round2(input.beginningPaidInCapital + input.equityFinancingCash);
  const retainedEarnings = round2(input.beginningRetainedEarnings + netProfit);
  const totalEquity = round2(paidInCapital + retainedEarnings);
  const balanceGap = round2(totalAssets - (totalLiabilities + totalEquity));

  const balanceSheet: BalanceSheet = {
    month: input.month,
    cash: endingCash,
    accountsReceivable,
    rawMaterialInventory,
    finishedGoodsInventory,
    fixedAssets,
    totalAssets,
    shortTermDebt,
    longTermDebt,
    totalLiabilities,
    paidInCapital,
    retainedEarnings,
    totalEquity,
    balanceGap,
  };

  // === 核心财务指标 ===
  const grossMargin = revenue > 0 ? round2(grossProfit / revenue) : 0;
  const netMargin = revenue > 0 ? round2(netProfit / revenue) : 0;
  const debtToAssetRatio =
    totalAssets > 0 ? round2(clamp(totalLiabilities / totalAssets, 0, 2)) : 1;

  const avgInventory =
    (input.beginningRawMaterialInventory +
      input.beginningFinishedGoodsInventory +
      rawMaterialInventory +
      finishedGoodsInventory) /
    2;
  const inventoryTurnover = avgInventory > 1 ? round2(cogs / avgInventory) : 0;

  // 现金消耗速度：经营+筹资还本净流出（若当月为正现金流则为 0）
  const monthlyCashOutflowNet = Math.max(0, -(operatingCashFlow - input.shortTermPrincipalRepaidCash - input.longTermPrincipalRepaidCash));
  const cashBurnRate = round2(monthlyCashOutflowNet);

  // 盈亏平衡营收 = 固定经营成本 / 有效毛利率
  const effectiveMarginForBE = grossMargin > 0.05 ? grossMargin : 0.25;
  const breakEvenRevenue = round2(Math.max(0, input.estimatedFixedCosts) / effectiveMarginForBE);

  // 累计投入资本回报率（简化 ROI = 累计留存收益 / 实收资本）
  const roi = paidInCapital > 0 ? round2(retainedEarnings / paidInCapital) : 0;

  // 现金流安全期（月）：若当前在烧钱则 = 现金 / 月消耗；若现金净流入则按极端零收入下的固定开销保底月数显示（上限 36）
  const runwayDenominator =
    cashBurnRate > 0 ? cashBurnRate : Math.max(1, input.estimatedFixedCosts * 0.5);
  const cashRunwayMonths =
    endingCash <= 0
      ? 0
      : round2(clamp(endingCash / runwayDenominator, 0, 36));

  const metrics: FinancialMetrics = {
    grossMargin,
    netMargin,
    debtToAssetRatio,
    inventoryTurnover,
    cashBurnRate,
    breakEvenRevenue,
    roi,
    cashRunwayMonths,
  };

  return {
    incomeStatement,
    balanceSheet,
    cashFlowStatement,
    metrics,
  };
}
