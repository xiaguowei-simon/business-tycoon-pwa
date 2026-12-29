import {
  Competitor,
  CrossBorderPlatformConfig,
  Equipment,
  FenestrationCostBreakdown,
  Loan,
  MarketingChannel,
  Product,
  StaffGroup,
} from '../types/game';

/**
 * ============================================================
 * Business Tycoon Lab — 核心经营计算公式集中管理模块
 * 所有经营模拟核心公式均集中于此，附详细中文注释，并同步导出
 * FORMULA_CATALOG 供界面「查看计算逻辑」实时教学展示。
 * ============================================================
 */

export interface FormulaCatalogItem {
  id: string;
  category: '需求与定价' | '市场营销' | '生产与库存' | '财务与融资' | '估值与投资';
  name: string;
  expression: string;
  explanation: string;
  businessInsight: string;
}

export const FORMULA_CATALOG: FormulaCatalogItem[] = [
  {
    id: 'price_elasticity',
    category: '需求与定价',
    name: '价格弹性需求模型',
    expression: '价格因子 = (市场参考价 / 实际售价) ^ 价格弹性系数',
    explanation:
      '当产品售价高于市场竞争参考价时，需求按弹性系数幂次衰减；降价可刺激销量，但单件毛利下降。高端定位且高质量/高品牌产品对涨价的耐受度更高。',
    businessInsight: '一味降价会陷入“增量不增利”的恶性价格战；提升质量与品牌可以降低价格敏感度。',
  },
  {
    id: 'demand_synthesis',
    category: '需求与定价',
    name: '综合月度产品需求',
    expression:
      '有效需求 = 基准需求 × 宏观景气 × 季节系数 × 价格因子 × 质量因子 × 品牌因子 × 渠道拉动 × (1 + 广告转化) × 竞争折减 × 替代调整',
    explanation:
      '销量由市场大盘、产品定价、质量口碑、品牌知名度、广告投放、销售渠道与竞争对手共同决定，而非纯随机生成。',
    businessInsight: '经营是乘法模型：任何一个关键短板（如价格离谱或质量崩塌）都会拖累整体销量。',
  },
  {
    id: 'ad_diminishing',
    category: '市场营销',
    name: '广告边际收益递减（饱和曲线）',
    expression: '有效增益 = 最大拉动 × 预算 / (预算 + 饱和拐点预算)',
    explanation:
      '采用米氏饱和曲线（Michaelis-Menten）。初期投放 ROI 较高，但超过拐点后每多花 1 元带来的新增点击与成交持续下降，获客成本（CAC）上升。',
    businessInsight: '单一渠道预算不要无脑拉满，应在多个渠道间寻找边际 ROAS 最优的组合。',
  },
  {
    id: 'marketing_funnel',
    category: '市场营销',
    name: '五级营销转化漏斗',
    expression: '曝光 = 预算/CPM×1000 → 点击 = 曝光×CTR → 咨询 → 有效线索 → 成交订单',
    explanation:
      '广告预算先转化为曝光和点击，再经咨询与线索筛选转化为成交。产品竞争力越强、品牌越高，末端成交率越高，CAC 越低。',
    businessInsight: '如果曝光高但成交低，往往不是广告渠道问题，而是定价、产品定位或销售承接出了问题。',
  },
  {
    id: 'capacity_and_drag',
    category: '生产与库存',
    name: '有效产能与组织边际递减',
    expression: '有效产能 = min(设备产能 × 设备健康度, 生产人员有效产出) × 原材料约束',
    explanation:
      '产能受设备、生产工人、管理协同效率及在手原材料四重约束。员工规模膨胀但管理人员不足时，会出现组织协同损耗，避免“无脑堆人无限增长”。',
    businessInsight: '扩产前必须同步评估设备瓶颈、原料供应与管理半径，防止空转烧工资。',
  },
  {
    id: 'weighted_avg_cogs',
    category: '生产与库存',
    name: '加权平均库存与营业成本（COGS）',
    expression: '加权单位成本 = (期初库存金额 + 本期入库成本) / (期初数量 + 本期入库数量)；营业成本 = 实际销量 × 加权单位成本',
    explanation:
      '采购原材料与生产入库形成库存资产，不直接全部计入当期利润表成本；只有真正卖出的商品才结转为营业成本（COGS）。',
    businessInsight: '盲目囤货不会立刻压低当月账面利润，但会抽干现金流并持续产生仓储费与减值风险。',
  },
  {
    id: 'loan_amortization',
    category: '财务与融资',
    name: '贷款月供与本息拆分',
    expression: '等额本息月供 = P×r×(1+r)^n / ((1+r)^n - 1)；利息计入财务费用，本金冲减负债',
    explanation:
      '获得贷款增加现金与负债，不计入营业收入；每月还本部分属于筹资现金流出、不影响利润表，仅利息部分计入利润表财务费用。',
    businessInsight: '利润为正但大额贷款本金到期，仍可能导致资金链断裂。',
  },
  {
    id: 'breakeven_and_runway',
    category: '财务与融资',
    name: '盈亏平衡点与现金流安全期',
    expression: '盈亏平衡营收 = 固定成本总额 / 毛利率；现金安全期 = 期末现金 / 月现金净消耗',
    explanation:
      '盈亏平衡点告诉你每月至少要卖多少钱才不亏；现金流安全期告诉你按当前烧钱速度账上现金还能撑几个月。',
    businessInsight: '现金流安全期低于 3 个月即进入红色警戒线，必须立即降本、促回款或融资。',
  },
  {
    id: 'valuation_and_npv',
    category: '估值与投资',
    name: '企业估值与投资回报（NPV / 回收期 / ROI）',
    expression: '企业估值 = 净资产 + 年化营业利润×行业倍数 + 年化营收×0.35 + 品牌溢价；NPV = Σ[CF_t/(1+r)^t] - 初始投入',
    explanation:
      '综合资产基础法、盈利倍数与品牌无形价值评估企业估值；同时为设备/扩产投资提供回收期、净现值与简单 ROI 测算。',
    businessInsight: '好投资不仅要看简单 ROI，还要看回收期是否超过企业现金流承受能力。',
  },
];

/** 限制数值在指定闭区间内 */
export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/** 四舍五入保留 2 位小数，消除浮点尾差 */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** 计算门窗产品按平方米（㎡）拆分的单位制造成本与交付成本 */
export function computeFenestrationCosts(spec: FenestrationCostBreakdown): {
  materialCostPerSqm: number;
  laborCostPerSqm: number;
  packagingCostPerSqm: number;
  logisticsCostPerSqm: number;
  totalUnitCostPerSqm: number;
  costPerWindowSet: number;
} {
  const materialCostPerSqm = round2(
    spec.aluminumPerSqm + spec.glassPerSqm + spec.hardwarePerSqm + spec.sealantPerSqm
  );
  const laborCostPerSqm = round2(spec.laborPerSqm + spec.installPerSqm);
  const packagingCostPerSqm = round2(spec.packagingPerSqm);
  const logisticsCostPerSqm = round2(spec.freightPerSqm + spec.afterSalesPerSqm);
  const totalUnitCostPerSqm = round2(
    materialCostPerSqm + laborCostPerSqm + packagingCostPerSqm + logisticsCostPerSqm
  );
  const costPerWindowSet = round2(totalUnitCostPerSqm * spec.avgSqmPerUnit);

  return {
    materialCostPerSqm,
    laborCostPerSqm,
    packagingCostPerSqm,
    logisticsCostPerSqm,
    totalUnitCostPerSqm,
    costPerWindowSet,
  };
}

/** 跨境电商单平台单品毛利与保本售价测算（虚拟可编辑参数） */
export function computeCrossBorderUnitEconomics(
  sellingPriceCny: number,
  purchaseCostCny: number,
  adCostPerUnitCny: number,
  platform: CrossBorderPlatformConfig
): {
  sellingPriceUsd: number;
  platformCommission: number;
  paymentFee: number;
  firstLegFreight: number;
  warehouseFee: number;
  tariffAndTax: number;
  returnLoss: number;
  totalCost: number;
  netUnitProfit: number;
  netMarginRate: number;
} {
  const price = Math.max(1, sellingPriceCny);
  const fx = Math.max(0.1, platform.exchangeRate);
  const sellingPriceUsd = round2(price / fx);
  const platformCommission = round2(price * platform.commissionRate);
  const paymentFee = round2(price * platform.paymentFeeRate);
  const tariffAndTax = round2(price * platform.tariffAndTaxRate);
  // 退货损耗 = 退货率 × (售价扣除佣金退回部分 + 头程与配送沉没成本)
  const returnLoss = round2(
    platform.returnRate *
      (price * 0.35 + platform.firstLegFreightPerUnit + platform.warehouseFeePerUnit)
  );
  const totalCost = round2(
    purchaseCostCny +
      platform.firstLegFreightPerUnit +
      platform.warehouseFeePerUnit +
      platformCommission +
      paymentFee +
      tariffAndTax +
      returnLoss +
      adCostPerUnitCny
  );
  const netUnitProfit = round2(price - totalCost);
  const netMarginRate = round2(netUnitProfit / price);

  return {
    sellingPriceUsd,
    platformCommission,
    paymentFee,
    firstLegFreight: platform.firstLegFreightPerUnit,
    warehouseFee: platform.warehouseFeePerUnit,
    tariffAndTax,
    returnLoss,
    totalCost,
    netUnitProfit,
    netMarginRate,
  };
}

/** 计算单个产品的变动直接单位成本 */
export function getProductDirectUnitCost(product: Product): number {
  return round2(
    product.materialCost + product.laborCost + product.packagingCost + product.logisticsCost
  );
}

/**
 * 价格弹性因子计算
 * 高端定位+高质量/高品牌可获得合理溢价空间；低价走量定位对涨价更敏感。
 */
export function computePriceElasticityFactor(
  price: number,
  referencePrice: number,
  baseElasticity: number,
  positioning: Product['positioning'],
  quality: number,
  brandAwareness: number
): number {
  const positioningElasticityBonus =
    positioning === 'value'
      ? 0.35
      : positioning === 'premium'
        ? -0.3
        : positioning === 'niche'
          ? -0.22
          : 0;

  // 质量与品牌每高出基准线，用户愿支付更高参考价
  const qualityPremium = 1 + ((quality - 65) / 100) * 0.45;
  const brandPremium = 1 + ((brandAwareness - 30) / 100) * 0.35;
  const perceivedFairPrice = Math.max(1, referencePrice * qualityPremium * brandPremium);

  const effectiveElasticity = clamp(baseElasticity + positioningElasticityBonus, 0.65, 2.6);
  const ratio = perceivedFairPrice / Math.max(1, price);
  return clamp(Math.pow(ratio, effectiveElasticity), 0.16, 2.65);
}

/**
 * 广告边际收益递减模型（米氏饱和函数）
 * 返回 0 ~ 1 之间的饱和效率系数与综合拉动增益。
 */
export function computeAdChannelFunnel(
  channel: MarketingChannel,
  avgPrice: number,
  avgCompetitorPrice: number,
  brandAwareness: number,
  avgQuality: number,
  competitionIntensity: number,
  adCostMultiplier: number,
  marketingTeamEfficiency: number
): {
  impressions: number;
  clicks: number;
  inquiries: number;
  qualifiedLeads: number;
  orders: number;
  revenue: number;
  cac: number;
  roas: number;
  marginalEfficiency: number;
} {
  const budget = Math.max(0, channel.budget);
  if (budget <= 0) {
    return {
      impressions: 0,
      clicks: 0,
      inquiries: 0,
      qualifiedLeads: 0,
      orders: 0,
      revenue: 0,
      cac: 0,
      roas: 0,
      marginalEfficiency: 1,
    };
  }

  // 饱和折减：预算越远超拐点，边际有效曝光成本越高（边际收益递减）
  const saturationRatio = budget / (budget + channel.saturationPoint);
  // 平均效率因子：在预算远低于拐点时接近 1，超过拐点后逐步衰减
  const efficiencyCurve = 1 / (1 + Math.pow(budget / Math.max(1000, channel.saturationPoint), 0.72) * 0.55);
  const effectiveCpm = Math.max(5, channel.cpm * adCostMultiplier * (1 + (competitionIntensity - 1) * 0.25));

  const impressions = Math.round((budget / effectiveCpm) * 1000 * (0.55 + 0.45 * efficiencyCurve));

  // 品牌与营销团队效率提升点击率
  const ctrBoost = 1 + (brandAwareness / 100) * 0.25 + (marketingTeamEfficiency - 1) * 0.2;
  const effectiveCtr = clamp(channel.baseCtr * ctrBoost * (0.75 + 0.25 * efficiencyCurve), 0.003, 0.22);
  const clicks = Math.round(impressions * effectiveCtr);

  const inquiries = Math.round(clicks * clamp(channel.inquiryRate * (0.85 + avgQuality / 300), 0.02, 0.65));
  const qualifiedLeads = Math.round(inquiries * clamp(channel.leadQualificationRate, 0.1, 0.85));

  // 价格竞争力与品牌共同决定线索成交率
  const priceCompetitiveness = clamp(avgCompetitorPrice / Math.max(1, avgPrice), 0.55, 1.45);
  const conversionBoost =
    priceCompetitiveness * (0.78 + (brandAwareness / 100) * 0.25 + (avgQuality / 100) * 0.22);
  const effectiveConversion = clamp(
    channel.baseConversionRate * conversionBoost / Math.max(0.75, competitionIntensity * 0.92),
    0.015,
    0.55
  );

  const orders = Math.round(qualifiedLeads * effectiveConversion);
  const revenue = round2(orders * avgPrice);
  const cac = orders > 0 ? round2(budget / orders) : 0;
  const roas = budget > 0 ? round2(revenue / budget) : 0;
  const marginalEfficiency = round2(clamp(1 - saturationRatio * 0.75, 0.18, 1));

  return {
    impressions,
    clicks,
    inquiries,
    qualifiedLeads,
    orders,
    revenue,
    cac,
    roas,
    marginalEfficiency,
  };
}

/**
 * 计算组织协同效率（防“无脑堆员工无限增长”）
 * 当总人数远超管理人员合理跨度（默认 1 位管理者带 8 人）时，沟通成本上升导致整体效率折减。
 */
export function computeOrganizationEfficiency(staff: StaffGroup[]): {
  totalHeadcount: number;
  managementSpanRatio: number;
  orgDragFactor: number;
  roleEfficiency: Record<StaffGroup['role'], number>;
} {
  const totalHeadcount = staff.reduce((sum, s) => sum + s.count, 0);
  const managers = staff.find((s) => s.role === 'management')?.count ?? 0;
  const nonManagers = Math.max(0, totalHeadcount - managers);
  const idealManagers = Math.max(1, Math.ceil(nonManagers / 8));
  const managementSpanRatio = nonManagers / Math.max(1, managers * 8);

  // 管理跨度过大导致沟通损耗；管理层过度臃肿也会轻微拉低人均效能
  let orgDragFactor = 1;
  if (managementSpanRatio > 1.25) {
    orgDragFactor = clamp(1 - (managementSpanRatio - 1.25) * 0.14, 0.62, 1);
  } else if (managers > idealManagers + 4 && totalHeadcount > 12) {
    orgDragFactor = clamp(1 - (managers - idealManagers - 4) * 0.03, 0.82, 1);
  }

  const roleEfficiency = {} as Record<StaffGroup['role'], number>;
  for (const group of staff) {
    // 部门内人数边际递减：人越多，平均边际效率逐步趋缓
    const scaleDim = group.count <= 0 ? 0 : 1 / (1 + Math.max(0, group.count - 10) * 0.015);
    const skillBonus = 0.72 + (group.skillLevel / 100) * 0.52;
    roleEfficiency[group.role] = round2(
      clamp(group.efficiency * skillBonus * scaleDim * orgDragFactor, 0.45, 1.55)
    );
  }

  return {
    totalHeadcount,
    managementSpanRatio: round2(managementSpanRatio),
    orgDragFactor: round2(orgDragFactor),
    roleEfficiency,
  };
}

/** 计算月度有效生产/交付总产能（件/㎡/单） */
export function computeMonthlyCapacity(
  equipment: Equipment[],
  staff: StaffGroup[],
  hasManufacturing: boolean,
  factoryExpansionLevel: number
): {
  equipmentCapacity: number;
  laborCapacity: number;
  effectiveCapacity: number;
} {
  const org = computeOrganizationEfficiency(staff);
  const prodStaff = staff.find((s) => s.role === 'production');
  const logisticsStaff = staff.find((s) => s.role === 'logistics');

  const rawEquipCap = equipment.reduce(
    (sum, eq) => sum + eq.capacityBonus * (0.55 + (eq.condition / 100) * 0.45) * eq.efficiencyBonus,
    0
  );
  const factoryBoost = 1 + factoryExpansionLevel * 0.28;
  const equipmentCapacity = Math.round(rawEquipCap * factoryBoost);

  if (hasManufacturing) {
    const prodCount = prodStaff?.count ?? 0;
    const prodEff = org.roleEfficiency.production || 0.8;
    // 每位生产工人按边际递减产出：前几名高产出，规模越大受限于协同
    const effectiveWorkers = prodCount <= 0 ? 0 : Math.pow(prodCount, 0.91);
    const basePerWorker = Math.max(40, equipmentCapacity / Math.max(4, prodCount || 4) * 1.15);
    const laborCapacity = Math.round(effectiveWorkers * basePerWorker * prodEff);
    const effectiveCapacity = Math.min(equipmentCapacity, Math.max(0, laborCapacity));
    return { equipmentCapacity, laborCapacity, effectiveCapacity };
  }

  // 非制造类（电商/贸易/餐饮/SaaS）受设备系统与运营/物流交付人员共同约束
  const opsCount = (prodStaff?.count ?? 0) + (logisticsStaff?.count ?? 0);
  const opsEff = ((org.roleEfficiency.production || 0.9) + (org.roleEfficiency.logistics || 0.9)) / 2;
  const laborCapacity = Math.round(Math.max(1, Math.pow(Math.max(1, opsCount), 0.92)) * 260 * opsEff);
  const effectiveCapacity = Math.min(Math.max(equipmentCapacity, 300), laborCapacity);
  return { equipmentCapacity: Math.max(equipmentCapacity, 300), laborCapacity, effectiveCapacity };
}

/** 计算贷款月供（支持等额本息、等额本金、先息后本） */
export function calculateMonthlyLoanPayment(
  principal: number,
  annualInterestRate: number,
  termMonths: number,
  method: Loan['repaymentMethod']
): number {
  const r = Math.max(0, annualInterestRate) / 12;
  const n = Math.max(1, Math.round(termMonths));
  if (method === 'interest_only') {
    return round2(principal * r);
  }
  if (method === 'equal_principal') {
    return round2(principal / n + principal * r);
  }
  if (r === 0) return round2(principal / n);
  const factor = Math.pow(1 + r, n);
  return round2((principal * r * factor) / (factor - 1));
}

/** 计算当月贷款应还本金与利息 */
export function calculateLoanStep(loan: Loan): {
  interest: number;
  principalPaid: number;
  totalPayment: number;
  nextRemainingPrincipal: number;
  nextRemainingMonths: number;
} {
  if (loan.remainingPrincipal <= 0.01 || loan.remainingMonths <= 0) {
    return {
      interest: 0,
      principalPaid: 0,
      totalPayment: 0,
      nextRemainingPrincipal: 0,
      nextRemainingMonths: 0,
    };
  }

  const r = Math.max(0, loan.annualInterestRate) / 12;
  const interest = round2(loan.remainingPrincipal * r);
  let principalPaid = 0;

  if (loan.remainingMonths === 1) {
    principalPaid = round2(loan.remainingPrincipal);
  } else if (loan.repaymentMethod === 'interest_only') {
    principalPaid = 0;
  } else if (loan.repaymentMethod === 'equal_principal') {
    principalPaid = round2(Math.min(loan.remainingPrincipal, loan.principal / Math.max(1, loan.termMonths)));
  } else {
    // 等额本息
    const pmt = calculateMonthlyLoanPayment(
      loan.remainingPrincipal,
      loan.annualInterestRate,
      loan.remainingMonths,
      'equal_installment'
    );
    principalPaid = round2(Math.min(loan.remainingPrincipal, Math.max(0, pmt - interest)));
  }

  const totalPayment = round2(interest + principalPaid);
  const nextRemainingPrincipal = round2(Math.max(0, loan.remainingPrincipal - principalPaid));
  const nextRemainingMonths = Math.max(0, loan.remainingMonths - 1);

  return {
    interest,
    principalPaid,
    totalPayment,
    nextRemainingPrincipal,
    nextRemainingMonths,
  };
}

/**
 * 投资回报教学计算器（投资回收期、NPV、简单 ROI）
 * 用于设备购置、扩产建厂、新品研发等投资决策辅助。
 */
export function calculateInvestmentEvaluation(
  initialInvestment: number,
  monthlyNetCashInflow: number,
  horizonMonths: number,
  annualDiscountRate = 0.08
): {
  paybackMonths: number;
  npv: number;
  simpleRoi: number;
  totalCashReturn: number;
} {
  const capex = Math.max(1, initialInvestment);
  const monthlyRate = annualDiscountRate / 12;
  let pvSum = 0;
  for (let t = 1; t <= horizonMonths; t++) {
    pvSum += monthlyNetCashInflow / Math.pow(1 + monthlyRate, t);
  }
  const npv = round2(pvSum - capex);
  const totalCashReturn = round2(monthlyNetCashInflow * horizonMonths);
  const simpleRoi = round2((totalCashReturn - capex) / capex);
  const paybackMonths =
    monthlyNetCashInflow > 0 ? round2(capex / monthlyNetCashInflow) : Number.POSITIVE_INFINITY;

  return {
    paybackMonths,
    npv,
    simpleRoi,
    totalCashReturn,
  };
}

/** 计算竞争强度（1.0 为均衡基准，竞争对手越激进越高） */
export function computeCompetitionIntensity(competitors: Competitor[]): number {
  const active = competitors.filter((c) => c.active);
  if (active.length === 0) return 0.72;

  const avgBrand = active.reduce((s, c) => s + c.brandStrength, 0) / active.length;
  const priceWarCount = active.filter((c) => c.strategy === 'price_war').length;
  const highAdCount = active.filter((c) => c.adSpendLevel === 'high').length;

  const intensity =
    0.78 +
    active.length * 0.055 +
    (avgBrand - 50) * 0.004 +
    priceWarCount * 0.08 +
    highAdCount * 0.05;

  return round2(clamp(intensity, 0.7, 1.85));
}

/**
 * 计算企业估值与综合健康度（0 - 100）
 */
export function computeValuationAndHealth(params: {
  totalEquity: number;
  monthlyRevenue: number;
  monthlyOperatingProfit: number;
  brandAwareness: number;
  marketShare: number;
  cashRunwayMonths: number;
  grossMargin: number;
  debtToAssetRatio: number;
  customerSatisfaction: number;
}): {
  valuation: number;
  healthScore: number;
  breakdown: {
    netAssets: number;
    annualizedEbitda: number;
    revenueMultiplePart: number;
    brandPremium: number;
    finalValuation: number;
  };
} {
  const netAssets = Math.max(0, params.totalEquity);
  const annualizedOperating = Math.max(0, params.monthlyOperatingProfit * 12);
  const annualizedEbitda = round2(annualizedOperating * 4.5);
  const revenueMultiplePart = round2(params.monthlyRevenue * 12 * 0.35);
  const brandPremium = round2(params.brandAwareness * 3200 + params.marketShare * 450000);
  const finalValuation = round2(
    Math.max(10000, netAssets + annualizedEbitda + revenueMultiplePart + brandPremium)
  );

  // 健康度由现金流安全、盈利能力、负债安全、客户口碑四维度加权
  const runwayScore = clamp((Math.min(params.cashRunwayMonths, 12) / 12) * 35, 0, 35);
  const marginScore = clamp(((params.grossMargin + 0.1) / 0.55) * 25, 0, 25);
  const debtScore = clamp((1 - params.debtToAssetRatio) * 20, 0, 20);
  const satScore = clamp((params.customerSatisfaction / 100) * 20, 0, 20);
  const healthScore = Math.round(clamp(runwayScore + marginScore + debtScore + satScore, 5, 100));

  return {
    valuation: finalValuation,
    healthScore,
    breakdown: {
      netAssets: round2(netAssets),
      annualizedEbitda,
      revenueMultiplePart,
      brandPremium,
      finalValuation,
    },
  };
}
