import {
  BalanceSheet,
  CashFlowStatement,
  Competitor,
  CrmOrder,
  FinancialMetrics,
  FormulaSnapshot,
  GameConfig,
  GameState,
  IncomeStatement,
  Loan,
  MarketObservation,
  Product,
  StaffGroup,
} from '../types/game';
import { DEFAULT_MARKETING_CHANNELS, INDUSTRIES } from '../data/industries';
import { BUSINESS_EVENTS } from '../data/events';
import {
  calculateMonthlyLoanPayment,
  clamp,
  computeMonthlyCapacity,
  computeValuationAndHealth,
  getProductDirectUnitCost,
  round2,
} from './formulas';
import { nextInt, nextRange, normalizeSeed, pickWeighted } from './rng';

export const CURRENT_SCHEMA_VERSION = 2;

const NEWS_POOL = [
  {
    headline: '行业消费升级趋势延续，中高端品质需求保持韧性',
    impactSummary: '高质量与高品牌知名度产品享有更高定价权。',
    sentiment: 'positive' as const,
  },
  {
    headline: '上游大宗原材料价格出现阶段性波动',
    impactSummary: '建议提前关注原料价格指数与供应商交货周期。',
    sentiment: 'neutral' as const,
  },
  {
    headline: '线上流量获客成本小幅攀升，精细化投放成胜负手',
    impactSummary: '单一广告渠道预算过高将加速触发边际收益递减。',
    sentiment: 'negative' as const,
  },
  {
    headline: '供应链数字化与柔性快反成为行业降本新焦点',
    impactSummary: '提升库存周转率与设备维护健康度可明显增厚净利。',
    sentiment: 'positive' as const,
  },
  {
    headline: '多地促消费政策持续落地，终端询盘活跃度温和回升',
    impactSummary: '把握旺季窗口备足安全库存，避免缺货丢单。',
    sentiment: 'positive' as const,
  },
  {
    headline: '部分同行低价抢单引发利润承压，客户账期普遍拉长',
    impactSummary: '接大单前务必核查毛利率、产能与回款周期。',
    sentiment: 'negative' as const,
  },
];

const CRM_CUSTOMERS: Array<{ name: string; type: CrmOrder['customerType'] }> = [
  { name: '华筑商业采购中心', type: 'enterprise' },
  { name: '长三角区域优选经销商', type: 'dealer' },
  { name: '金桥连锁批发商行', type: 'wholesaler' },
  { name: 'Pacific Trade Partners (海外)', type: 'overseas' },
  { name: '星悦社区团购联盟', type: 'consumer' },
  { name: '中建装饰集采事业部', type: 'enterprise' },
  { name: '粤港澳渠道联采平台', type: 'dealer' },
  { name: 'Nordic Home Import (海外)', type: 'overseas' },
];

export function generateMarketObservation(params: {
  industryId: GameConfig['industryId'];
  difficulty: GameConfig['difficulty'];
  month: number;
  rngState: number;
}): { observation: MarketObservation; nextRngState: number } {
  const industry = INDUSTRIES[params.industryId];
  let rng = params.rngState;

  const vol =
    params.difficulty === 'challenge'
      ? 0.16
      : params.difficulty === 'hard'
        ? 0.13
        : params.difficulty === 'normal'
          ? 0.09
          : 0.06;

  const macroStep = nextRange(rng, 1 - vol, 1 + vol);
  rng = macroStep.nextState;
  const macroEconomyIndex = round2(clamp(macroStep.value, 0.8, 1.24));

  const seasonalMultiplier = industry.seasonalityPattern[(params.month - 1) % 12] ?? 1.0;
  const seasonalLabel =
    seasonalMultiplier >= 1.12
      ? '行业旺季'
      : seasonalMultiplier <= 0.88
        ? '行业淡季'
        : '常规平稳季';

  const matStep = nextRange(rng, 1 - vol * 0.9, 1 + vol * 1.1);
  rng = matStep.nextState;
  const rawMaterialPriceIndex = round2(clamp(matStep.value, 0.84, 1.32));

  const consumerTrendLabel =
    macroEconomyIndex >= 1.06
      ? '消费信心强劲，愿意为品质与品牌付溢价'
      : macroEconomyIndex <= 0.94
        ? '消费趋于理性谨慎，对价格敏感度上升'
        : '需求温和稳健，性价比与口碑并重';

  const n1 = nextInt(rng, 0, NEWS_POOL.length - 1);
  rng = n1.nextState;
  const n2 = nextInt(rng, 0, NEWS_POOL.length - 1);
  rng = n2.nextState;
  const idx2 = n2.value === n1.value ? (n1.value + 1) % NEWS_POOL.length : n2.value;

  const industryNews = [
    { id: `news-${params.month}-1`, ...NEWS_POOL[n1.value] },
    { id: `news-${params.month}-2`, ...NEWS_POOL[idx2] },
  ];

  const marketDemandTotal = Math.round(
    industry.baseMarketDemand * macroEconomyIndex * seasonalMultiplier
  );

  return {
    observation: {
      month: params.month,
      macroEconomyIndex,
      consumerTrendLabel,
      seasonalMultiplier,
      seasonalLabel,
      rawMaterialPriceIndex,
      industryNews,
      marketDemandTotal,
    },
    nextRngState: rng,
  };
}

export function generateMonthlyCrmOrders(params: {
  products: Product[];
  month: number;
  industryId: GameConfig['industryId'];
  rngState: number;
}): { orders: CrmOrder[]; nextRngState: number } {
  const activeProducts = params.products.filter((p) => p.active);
  if (activeProducts.length === 0) return { orders: [], nextRngState: params.rngState };

  let rng = params.rngState;
  const countStep = nextInt(rng, 2, 4);
  rng = countStep.nextState;
  const orders: CrmOrder[] = [];

  for (let i = 0; i < countStep.value; i++) {
    const prodStep = nextInt(rng, 0, activeProducts.length - 1);
    rng = prodStep.nextState;
    const prod = activeProducts[prodStep.value];

    const custStep = nextInt(rng, 0, CRM_CUSTOMERS.length - 1);
    rng = custStep.nextState;
    const cust = CRM_CUSTOMERS[custStep.value];

    const qtyRatio = nextRange(rng, 0.12, 0.45);
    rng = qtyRatio.nextState;
    const quantity = Math.max(8, Math.round(prod.baseDemand * qtyRatio.value));

    // 大单往往要求压价，偶尔伴随长账期或低利润陷阱
    const priceDisc = nextRange(rng, 0.78, 1.06);
    rng = priceDisc.nextState;
    const unitPrice = round2(Math.max(1, prod.price * priceDisc.value));
    const totalAmount = round2(unitPrice * quantity);
    const estimatedUnitCost = getProductDirectUnitCost(prod);
    const estimatedGrossMargin = round2((unitPrice - estimatedUnitCost) / Math.max(1, unitPrice));

    const payRoll = nextRange(rng, 0, 1);
    rng = payRoll.nextState;
    let paymentMethod: CrmOrder['paymentMethod'] = 'cod';
    let receivableMonths = 0;
    let defaultRisk = 0.02;

    if (cust.type === 'consumer') {
      paymentMethod = 'prepaid';
      receivableMonths = 0;
      defaultRisk = 0.01;
    } else if (payRoll.value < 0.25) {
      paymentMethod = 'prepaid';
      receivableMonths = 0;
      defaultRisk = 0.01;
    } else if (payRoll.value < 0.55) {
      paymentMethod = 'net30';
      receivableMonths = 1;
      defaultRisk = 0.05;
    } else if (payRoll.value < 0.82) {
      paymentMethod = 'net60';
      receivableMonths = 2;
      defaultRisk = 0.11;
    } else {
      paymentMethod = 'net90';
      receivableMonths = 3;
      defaultRisk = 0.18;
    }

    const closeStep = nextRange(rng, 0.65, 0.94);
    rng = closeStep.nextState;

    const riskFlags: string[] = [];
    if (estimatedGrossMargin < 0.16) riskFlags.push('低毛利陷阱');
    if (receivableMonths >= 2) riskFlags.push(`${receivableMonths * 30}天长账期`);
    if (defaultRisk >= 0.12) riskFlags.push('高回款违约风险');

    orders.push({
      id: `crm-${params.month}-${i + 1}`,
      customerName: cust.name,
      customerType: cust.type,
      productId: prod.id,
      productName: prod.name,
      quantity,
      unitPrice,
      referencePrice: prod.price,
      totalAmount,
      estimatedUnitCost,
      estimatedGrossMargin,
      deliveryMonths: 1,
      paymentMethod,
      receivableMonths,
      defaultRisk,
      closeProbability: round2(closeStep.value),
      status: 'pending',
      negotiatedCount: 0,
      riskTag: riskFlags.length > 0 ? riskFlags.join(' · ') : undefined,
    });
  }

  return { orders, nextRngState: rng };
}

export function drawMonthlyEvents(state: GameState): {
  events: GameState['activeEvents'];
  nextRngState: number;
} {
  let rng = state.rngState;
  const recentIds = new Set(state.eventHistory.slice(-10).map((e) => e.eventId));

  const eligible = BUSINESS_EVENTS.filter((ev) => {
    if (recentIds.has(ev.id)) return false;
    if (ev.minMonth && state.month < ev.minMonth) return false;
    if (ev.industries && !ev.industries.includes(state.config.industryId)) return false;
    if (ev.condition && !ev.condition(state)) return false;
    return true;
  });

  const desiredCount =
    state.config.difficulty === 'challenge' || state.config.difficulty === 'hard'
      ? 2
      : state.month === 1
        ? 1
        : 2;

  const picked: GameState['activeEvents'] = [];
  const pool = [...eligible];

  for (let i = 0; i < desiredCount && pool.length > 0; i++) {
    const step = pickWeighted(rng, pool, (ev) => {
      // 行业专属事件权重加倍，增强行业沉浸感
      const industryBoost = ev.industries?.includes(state.config.industryId) ? 1.8 : 1;
      return ev.weight * industryBoost;
    });
    rng = step.nextState;
    if (!step.value) break;
    picked.push({
      eventId: step.value.id,
      triggeredMonth: state.month,
    });
    const idx = pool.findIndex((e) => e.id === step.value!.id);
    if (idx >= 0) pool.splice(idx, 1);
  }

  return { events: picked, nextRngState: rng };
}

/**
 * 创建全新的虚拟企业 GameState（保证初始资产负债表严格平衡：总资产 = 总负债 + 所有者权益）
 */
export function createInitialGameState(configInput: Partial<GameConfig> & {
  companyName: string;
  industryId: GameConfig['industryId'];
}): GameState {
  const industry = INDUSTRIES[configInput.industryId];
  const scale = configInput.scale ?? 'small';
  const difficulty = configInput.difficulty ?? 'normal';
  const gameMode = configInput.gameMode ?? 'sandbox_career';

  const scaleMultiplier = scale === 'medium' ? 1.45 : scale === 'small' ? 1.0 : 0.72;
  const defaultCashByScale = scale === 'medium' ? 950000 : scale === 'small' ? 520000 : 280000;
  let initialCash = Math.max(80000, configInput.initialCash ?? defaultCashByScale);

  // 特殊挑战模式初始参数调整
  const targetMonths =
    configInput.targetMonths ??
    (gameMode === 'startup_12m' ? 12 : gameMode === 'growth_36m' ? 36 : 0);

  const seed = normalizeSeed(configInput.seed ?? Date.now() % 999999);
  const config: GameConfig = {
    companyName: configInput.companyName.trim() || `${industry.name}示例企业`,
    industryId: configInput.industryId,
    scale,
    initialCash,
    difficulty,
    initialMarket: configInput.initialMarket ?? '华东核心市场',
    businessGoal:
      configInput.businessGoal ??
      (gameMode === 'startup_12m'
        ? '12 个月内实现持续盈利且企业估值突破 200 万'
        : gameMode === 'turnaround'
          ? '6 个月内扭亏为盈并把现金流安全期拉升至 6 个月以上'
          : gameMode === 'cashflow_survival'
            ? '严控现金流安全活过 12 个月并实现正经营现金流'
            : '稳健盈利成长，成为行业领先品牌'),
    gameMode,
    targetMonths,
    taxRate: configInput.taxRate ?? 0.15,
    baseInterestRate: configInput.baseInterestRate ?? 0.06,
    seed,
  };

  // 构建初始产品（计算准确单位库存成本）
  const products: Product[] = industry.defaultProducts.map((p) => {
    const unitCost = round2(p.materialCost + p.laborCost * 0.65);
    const inv = Math.max(5, Math.round(p.inventory * scaleMultiplier));
    return {
      ...p,
      baseDemand: Math.max(20, Math.round(p.baseDemand * scaleMultiplier)),
      inventory: inv,
      inventoryUnitCost: unitCost,
      plannedProduction: Math.max(10, Math.round(p.baseDemand * scaleMultiplier * 0.85)),
      monthsOnMarket: 1,
    };
  });

  const equipment = industry.defaultEquipment.map((eq) => ({
    ...eq,
    capacityBonus: Math.round(eq.capacityBonus * scaleMultiplier),
    purchaseCost: round2(eq.purchaseCost * scaleMultiplier),
    bookValue: round2(eq.bookValue * scaleMultiplier),
  }));

  const staff: StaffGroup[] = industry.defaultStaff.map((g) => ({
    ...g,
    count: Math.max(1, Math.round(g.count * scaleMultiplier)),
    targetDelta: 0,
    trainThisMonth: false,
  }));

  const suppliers = industry.defaultSuppliers.map((s) => ({ ...s }));
  const salesChannels = industry.defaultSalesChannels.map((c) => ({ ...c }));
  const marketingChannels = DEFAULT_MARKETING_CHANNELS.map((m) => ({
    ...m,
    budget: Math.round(m.budget * scaleMultiplier),
  }));

  const basePrice =
    products.reduce((s, p) => s + p.price, 0) / Math.max(1, products.length);
  const competitors: Competitor[] = industry.competitorTemplates.map((tpl, idx) => ({
    id: `comp-${idx + 1}`,
    name: tpl.name,
    positioning: tpl.positioning,
    priceIndex: tpl.priceIndex,
    avgPrice: round2(basePrice * tpl.priceIndex),
    quality: tpl.quality,
    brandStrength: tpl.brandStrength,
    adSpendLevel: tpl.strategy === 'brand_push' || tpl.strategy === 'price_war' ? 'high' : 'medium',
    marketShare: round2(0.84 / Math.max(1, industry.competitorTemplates.length)),
    strategy: tpl.strategy,
    active: true,
    lastMoveNote: '按既定市场策略正常经营',
  }));

  // 初始原材料库存、成品库存、固定资产
  const rawMaterialInventoryValue = round2(industry.rawMaterialUnitValue * 180 * scaleMultiplier);
  const finishedGoodsInventory = round2(
    products.reduce((s, p) => s + p.inventory * p.inventoryUnitCost, 0)
  );
  const fixedAssets = round2(equipment.reduce((s, e) => s + e.bookValue, 0));

  // 扭亏为盈与现金流生存挑战模式：设定真实的高压起点（负债与偏低现金）
  const initialLoans: Loan[] = [];
  let initialRetainedEarnings = 0;

  if (gameMode === 'turnaround') {
    initialCash = round2(Math.min(initialCash, 160000 * scaleMultiplier));
    const loanPrincipal = round2(220000 * scaleMultiplier);
    initialLoans.push({
      id: 'loan-init-turnaround',
      name: '历史遗留经营周转贷款',
      type: 'bank',
      principal: loanPrincipal,
      remainingPrincipal: loanPrincipal,
      annualInterestRate: 0.075,
      termMonths: 18,
      remainingMonths: 18,
      repaymentMethod: 'equal_installment',
      monthlyPayment: calculateMonthlyLoanPayment(loanPrincipal, 0.075, 18, 'equal_installment'),
      startMonth: 0,
      isShortTerm: false,
    });
    initialRetainedEarnings = round2(-120000 * scaleMultiplier);
  } else if (gameMode === 'cashflow_survival') {
    initialCash = round2(Math.min(initialCash, 140000 * scaleMultiplier));
  }

  const shortTermDebt = round2(
    initialLoans.filter((l) => l.isShortTerm).reduce((s, l) => s + l.remainingPrincipal, 0)
  );
  const longTermDebt = round2(
    initialLoans.filter((l) => !l.isShortTerm).reduce((s, l) => s + l.remainingPrincipal, 0)
  );
  const totalAssets = round2(
    initialCash + rawMaterialInventoryValue + finishedGoodsInventory + fixedAssets
  );
  const totalLiabilities = round2(shortTermDebt + longTermDebt);
  // 严格保证初始资产负债平衡：PaidInCapital + RetainedEarnings = TotalAssets - TotalLiabilities
  const paidInCapital = round2(totalAssets - totalLiabilities - initialRetainedEarnings);
  const totalEquity = round2(paidInCapital + initialRetainedEarnings);

  let rng = seed;
  const obsStep = generateMarketObservation({
    industryId: config.industryId,
    difficulty: config.difficulty,
    month: 1,
    rngState: rng,
  });
  rng = obsStep.nextRngState;

  const crmStep = generateMonthlyCrmOrders({
    products,
    month: 1,
    industryId: config.industryId,
    rngState: rng,
  });
  rng = crmStep.nextRngState;

  const initIncome: IncomeStatement = {
    month: 0,
    revenue: 0,
    cogs: 0,
    grossProfit: 0,
    salesExpense: 0,
    adminExpense: 0,
    rdExpense: 0,
    financeExpense: 0,
    eventNetExpense: 0,
    operatingProfit: 0,
    profitBeforeTax: 0,
    taxExpense: 0,
    netProfit: 0,
  };

  const initBalance: BalanceSheet = {
    month: 0,
    cash: initialCash,
    accountsReceivable: 0,
    rawMaterialInventory: rawMaterialInventoryValue,
    finishedGoodsInventory,
    fixedAssets,
    totalAssets,
    shortTermDebt,
    longTermDebt,
    totalLiabilities,
    paidInCapital,
    retainedEarnings: initialRetainedEarnings,
    totalEquity,
    balanceGap: round2(totalAssets - (totalLiabilities + totalEquity)),
  };

  const initCashFlow: CashFlowStatement = {
    month: 0,
    beginningCash: initialCash,
    operatingCashFlow: 0,
    investingCashFlow: 0,
    financingCashFlow: 0,
    netCashChange: 0,
    endingCash: initialCash,
    cashFromSales: 0,
    cashFromReceivables: 0,
    cashPaidForMaterials: 0,
    cashPaidForPayrollAndOps: 0,
    cashPaidForMarketingAndChannel: 0,
    cashPaidForInterestAndTax: 0,
  };

  const payrollEst = staff.reduce((s, g) => s + g.count * g.monthlySalary, 0);
  const estFixed = payrollEst + industry.baseFixedOverhead;
  const initRunway = round2(clamp(initialCash / Math.max(1, estFixed * 0.6), 0, 36));
  const initMetrics: FinancialMetrics = {
    grossMargin: 0.35,
    netMargin: 0,
    debtToAssetRatio: totalAssets > 0 ? round2(totalLiabilities / totalAssets) : 0,
    inventoryTurnover: 0,
    cashBurnRate: 0,
    breakEvenRevenue: round2(estFixed / 0.35),
    roi: paidInCapital > 0 ? round2(initialRetainedEarnings / paidInCapital) : 0,
    cashRunwayMonths: initRunway,
  };

  const initBrand = gameMode === 'turnaround' ? 24 : 28;
  const initSat = gameMode === 'turnaround' ? 62 : 74;
  const valHealth = computeValuationAndHealth({
    totalEquity,
    monthlyRevenue: 0,
    monthlyOperatingProfit: 0,
    brandAwareness: initBrand,
    marketShare: 0.12,
    cashRunwayMonths: initRunway,
    grossMargin: 0.35,
    debtToAssetRatio: initMetrics.debtToAssetRatio,
    customerSatisfaction: initSat,
  });

  const capInfo = computeMonthlyCapacity(equipment, staff, industry.hasManufacturing, 0);
  const initFormulaSnapshot: FormulaSnapshot = {
    month: 0,
    marketTotalDemand: obsStep.observation.marketDemandTotal,
    macroIndex: obsStep.observation.macroEconomyIndex,
    seasonalIndex: obsStep.observation.seasonalMultiplier,
    avgCompanyPrice: round2(basePrice),
    avgCompetitorPrice: round2(basePrice),
    priceElasticityEffect: 1,
    qualityScore: round2(products.reduce((s, p) => s + p.quality, 0) / products.length),
    brandAwareness: initBrand,
    adEffectiveScore: 0,
    channelMultiplier: 1,
    competitionIntensity: 1,
    staffEfficiency: 0.95,
    effectiveCapacity: capInfo.effectiveCapacity,
    materialAvailableUnits: Math.round(rawMaterialInventoryValue / Math.max(1, industry.rawMaterialUnitValue)),
    unitsProduced: 0,
    demandGenerated: 0,
    unitsSold: 0,
    stockoutUnits: 0,
    valuationBreakdown: valHealth.breakdown,
  };

  const now = new Date().toISOString();
  const baseState: GameState = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    saveId: `save-${Date.now()}-${seed}`,
    saveName: `${config.companyName} · 第1月`,
    createdAt: now,
    updatedAt: now,

    config,
    rngState: rng,
    month: 1,
    phase: 'observe',
    settledMonths: [],

    cash: initialCash,
    paidInCapital,
    retainedEarnings: initialRetainedEarnings,
    founderOwnership: 1,
    rawMaterialInventoryValue,
    rawMaterialQualityAvg: 80,
    warehouseCapacityUnits: Math.max(
      400,
      Math.round(products.reduce((s, p) => s + p.inventory, 0) * 2.8)
    ),
    warehouseExpansionLevel: 0,
    factoryExpansionLevel: 0,

    brandAwareness: initBrand,
    customerSatisfaction: initSat,
    repeatPurchaseRate: 0.24,
    churnRate: 0.14,
    marketShare: 0.12,
    valuation: valHealth.valuation,
    healthScore: valHealth.healthScore,

    products,
    suppliers,
    materialPlan: {
      supplierId: suppliers[0]?.id ?? '',
      orderValue: round2(industry.rawMaterialUnitValue * 120 * scaleMultiplier),
    },
    pendingMaterials: [],
    equipment,
    staff,
    marketingChannels,
    salesChannels,
    crmOrders: crmStep.orders,
    receivables: [],
    payables: [],
    competitors,
    loans: initialLoans,
    equityRounds: [],

    crossBorderPlatforms: industry.crossBorderPlatforms?.map((p) => ({ ...p })),
    fenestrationBusinessModes:
      config.industryId === 'fenestration'
        ? {
            retail: true,
            dealer: true,
            project: true,
            decoration: true,
            export: false,
            oem: false,
          }
        : undefined,

    observation: obsStep.observation,
    activeEvents: [],
    eventHistory: [],
    activeModifiers: [],

    currentMonthCapex: 0,
    currentMonthRdInvestment: 0,
    currentMonthFinancingInflow: 0,
    currentMonthEventCashDelta: 0,

    reports: [],
    latestIncomeStatement: initIncome,
    latestBalanceSheet: initBalance,
    latestCashFlowStatement: initCashFlow,
    latestMetrics: initMetrics,
    latestFormulaSnapshot: initFormulaSnapshot,

    bankrupt: false,
    goalAchieved: false,
    completedCourseIds: [],
  };

  // 为第 1 月抽取初始事件
  const evDraw = drawMonthlyEvents(baseState);
  baseState.activeEvents = evDraw.events;
  baseState.rngState = evDraw.nextRngState;

  return baseState;
}
