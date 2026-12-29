export type IndustryId =
  | 'fenestration'
  | 'custom_furniture'
  | 'cross_border_ecom'
  | 'domestic_ecom'
  | 'coffee_shop'
  | 'fast_food'
  | 'consumer_electronics'
  | 'saas_internet'
  | 'apparel_brand'
  | 'intl_trade';

export type DifficultyLevel = 'beginner' | 'easy' | 'normal' | 'hard' | 'challenge';

export type GameMode =
  | 'sandbox_career'
  | 'startup_12m'
  | 'growth_36m'
  | 'turnaround'
  | 'cashflow_survival'
  | 'industry_special';

export type CompanyScale = 'micro' | 'small' | 'medium';

export type TurnPhase = 'observe' | 'decide' | 'simulate' | 'settle';

export type ProductPositioning = 'value' | 'mainstream' | 'premium' | 'niche';

export type ProductLifecycle = 'launch' | 'growth' | 'maturity' | 'decline';

export type StaffRole =
  | 'production'
  | 'sales'
  | 'marketing'
  | 'rd'
  | 'management'
  | 'finance'
  | 'support'
  | 'logistics';

export type MarketingChannelId =
  | 'search_ads'
  | 'social_ads'
  | 'short_video'
  | 'marketplace_ads'
  | 'offline_ads'
  | 'trade_show'
  | 'brand_pr'
  | 'private_domain'
  | 'outbound_sales';

export type CustomerType = 'consumer' | 'enterprise' | 'dealer' | 'wholesaler' | 'overseas';

export interface FenestrationCostBreakdown {
  aluminumPerSqm: number; // 铝型材（元/㎡）
  glassPerSqm: number; // 玻璃（元/㎡）
  hardwarePerSqm: number; // 五金配件（元/㎡）
  sealantPerSqm: number; // 密封胶条（元/㎡）
  laborPerSqm: number; // 加工人工（元/㎡）
  packagingPerSqm: number; // 包装（元/㎡）
  freightPerSqm: number; // 运输（元/㎡）
  installPerSqm: number; // 安装（元/㎡）
  afterSalesPerSqm: number; // 售后质保预提（元/㎡）
  avgSqmPerUnit: number; // 单套平均面积（㎡）
}

export interface CrossBorderPlatformConfig {
  id: 'amazon' | 'dtc' | 'ebay' | 'tiktok_shop' | 'other_marketplace';
  name: string;
  enabled: boolean;
  commissionRate: number; // 平台佣金比例（虚拟可编辑）
  paymentFeeRate: number; // 支付手续费比例
  firstLegFreightPerUnit: number; // 头程运费（元/件）
  warehouseFeePerUnit: number; // 境外仓/FBA 仓储及配送费（元/件）
  returnRate: number; // 退货率
  exchangeRate: number; // 模拟结算汇率（如 USD->CNY 7.2）
  tariffAndTaxRate: number; // 关税与虚拟税费率
  trafficShare: number; // 流量占比权重
}

export interface Product {
  id: string;
  name: string;
  category: string;
  positioning: ProductPositioning;
  price: number;
  materialCost: number; // 单位原材料成本
  laborCost: number; // 单位直接人工
  packagingCost: number; // 单位包装成本
  logisticsCost: number; // 单位物流配送成本
  quality: number; // 1-100
  baseDemand: number; // 月基准市场需求（件或㎡）
  inventory: number; // 成品库存数量
  inventoryUnitCost: number; // 加权平均单位库存成本（用于准确核算销售成本 COGS）
  productionCycleMonths: number;
  plannedProduction: number; // 本月计划产量/采购入库量
  lifecycle: ProductLifecycle;
  monthsOnMarket: number;
  active: boolean;
  unitLabel: string; // 件 / ㎡ / 杯 / 套 / 订阅席位
  substitutionGroup: string; // 存在替代关系的产品组
  fenestrationSpec?: FenestrationCostBreakdown;
  lastMonthSales?: number;
  lastMonthRevenue?: number;
  lastMonthGrossProfit?: number;
  lastMonthStockout?: number;
}

export interface Supplier {
  id: string;
  name: string;
  profileTag: string;
  priceMultiplier: number; // 采购单价系数（0.88 - 1.18）
  qualityScore: number; // 1-100 影响成品良率与质量
  leadTimeMonths: number; // 交货周期（0 = 当月到达，1 = 次月到达）
  reliability: number; // 0.65 - 0.99 供货稳定性
  bulkDiscountThreshold: number; // 长期/大额采购优惠门槛
  bulkDiscountRate: number; // 优惠比例
  creditTermMonths: number; // 应付账款账期
  partnershipMonths: number; // 合作月数（长期合作优惠）
}

export interface Equipment {
  id: string;
  name: string;
  capacityBonus: number; // 每月提供的产能上限
  purchaseCost: number; // 原值
  bookValue: number; // 当前账面净值
  usefulLifeMonths: number; // 折旧年限（月）
  monthlyMaintenance: number; // 月维护费
  efficiencyBonus: number; // 良率/效率加成
  condition: number; // 0-100 设备健康度
  level: number; // 1-5 升级等级
}

export interface StaffGroup {
  role: StaffRole;
  label: string;
  count: number;
  monthlySalary: number;
  efficiency: number; // 0.6 - 1.4
  skillLevel: number; // 1 - 100
  hiringCost: number;
  trainingCostPerPerson: number;
  targetDelta: number; // 本月计划增减人数（正=招聘，负=裁减）
  trainThisMonth: boolean;
}

export interface MarketingChannel {
  id: MarketingChannelId;
  name: string;
  budget: number;
  cpm: number; // 千次曝光成本
  baseCtr: number; // 基础点击率
  inquiryRate: number; // 点击到咨询率
  leadQualificationRate: number; // 咨询到有效线索率
  baseConversionRate: number; // 有效线索到成交率
  saturationPoint: number; // 边际收益递减拐点预算
  brandLiftFactor: number; // 品牌拉动系数
  // 上月漏斗结果
  lastImpressions: number;
  lastClicks: number;
  lastInquiries: number;
  lastQualifiedLeads: number;
  lastOrders: number;
  lastRevenue: number;
  lastCac: number;
  lastRoas: number;
}

export interface SalesChannel {
  id: string;
  name: string;
  enabled: boolean;
  commissionRate: number; // 渠道抽成/返点
  demandMultiplier: number; // 客流/订单拉动权重
  creditDays: number; // 回款周期（天），影响应收账款比例
  monthlyFixedCost: number; // 渠道固定维护费（门店租金/平台年费分摊/渠道管理）
}

export interface CrmOrder {
  id: string;
  customerName: string;
  customerType: CustomerType;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number; // 客户报价
  referencePrice: number; // 公司标准售价
  totalAmount: number;
  estimatedUnitCost: number;
  estimatedGrossMargin: number;
  deliveryMonths: number;
  paymentMethod: 'prepaid' | 'cod' | 'net30' | 'net60' | 'net90';
  receivableMonths: number; // 回款周期（月）
  defaultRisk: number; // 0-0.35 坏账/拖欠风险
  closeProbability: number; // 0-1
  status: 'pending' | 'accepted' | 'rejected' | 'negotiated' | 'fulfilled' | 'shortfall';
  negotiatedCount: number;
  riskTag?: string;
}

export interface ReceivableItem {
  id: string;
  source: string;
  amount: number;
  dueMonth: number;
  defaultRisk: number;
}

export interface PayableItem {
  id: string;
  source: string;
  amount: number;
  dueMonth: number;
}

export interface Competitor {
  id: string;
  name: string;
  positioning: ProductPositioning;
  priceIndex: number; // 相对行业基准价（0.8 - 1.35）
  avgPrice: number;
  quality: number; // 1-100
  brandStrength: number; // 1-100
  adSpendLevel: 'low' | 'medium' | 'high';
  marketShare: number; // 0-1
  strategy: 'price_war' | 'quality_leader' | 'brand_push' | 'niche_focus' | 'steady';
  active: boolean;
  lastMoveNote: string;
}

export interface Loan {
  id: string;
  name: string;
  type: 'bank' | 'equipment' | 'trade_credit';
  principal: number;
  remainingPrincipal: number;
  annualInterestRate: number; // 虚拟年利率
  termMonths: number;
  remainingMonths: number;
  repaymentMethod: 'equal_installment' | 'equal_principal' | 'interest_only';
  monthlyPayment: number;
  startMonth: number;
  isShortTerm: boolean; // <=12个月计入短期负债，否则长期负债
}

export interface EquityRound {
  id: string;
  name: string;
  month: number;
  amountRaised: number;
  preMoneyValuation: number;
  postMoneyValuation: number;
  dilutionRate: number;
}

export interface IncomeStatement {
  month: number;
  revenue: number;
  cogs: number; // 营业成本（已售出产品的加权平均成本）
  grossProfit: number;
  salesExpense: number; // 广告 + 销售佣金 + 销售团队工资 + 渠道固定费
  adminExpense: number; // 管理/财务/客服/物流团队工资 + 固定租金水电 + 仓储费 + 维护费 + 非生产折旧 + 坏账损失
  rdExpense: number; // 研发团队工资 + 新品研发/升级投入
  financeExpense: number; // 贷款利息支出
  eventNetExpense: number; // 经营事件额外净支出（正=支出，负=补贴/收益）
  operatingProfit: number;
  profitBeforeTax: number;
  taxExpense: number;
  netProfit: number;
}

export interface BalanceSheet {
  month: number;
  // 资产
  cash: number;
  accountsReceivable: number;
  rawMaterialInventory: number;
  finishedGoodsInventory: number;
  fixedAssets: number;
  totalAssets: number;
  // 负债
  shortTermDebt: number; // 短期借款 + 应付账款
  longTermDebt: number; // 长期借款
  totalLiabilities: number;
  // 所有者权益
  paidInCapital: number;
  retainedEarnings: number;
  totalEquity: number;
  // 恒等式误差校验（应严格接近 0）
  balanceGap: number;
}

export interface CashFlowStatement {
  month: number;
  beginningCash: number;
  operatingCashFlow: number;
  investingCashFlow: number;
  financingCashFlow: number;
  netCashChange: number;
  endingCash: number;
  // 明细用于透明展示
  cashFromSales: number;
  cashFromReceivables: number;
  cashPaidForMaterials: number;
  cashPaidForPayrollAndOps: number;
  cashPaidForMarketingAndChannel: number;
  cashPaidForInterestAndTax: number;
}

export interface FinancialMetrics {
  grossMargin: number; // 毛利率
  netMargin: number; // 净利率
  debtToAssetRatio: number; // 资产负债率
  inventoryTurnover: number; // 月度库存周转率
  cashBurnRate: number; // 月现金净消耗（正数代表正在烧钱，0代表净流入）
  breakEvenRevenue: number; // 月度盈亏平衡营收
  roi: number; // 累计投入资本回报率
  cashRunwayMonths: number; // 现金流安全期（月）
}

export interface MonthlyEventDecision {
  eventId: string;
  title: string;
  category: string;
  choiceId: string;
  choiceLabel: string;
  cost: number;
  summary: string;
  month: number;
}

export interface AdvisoryItem {
  id: string;
  severity: 'info' | 'warning' | 'critical' | 'positive';
  title: string;
  evidence: string; // 数据依据
  suggestion: string;
  relatedCourseId?: string;
}

export interface MonthlyReport {
  month: number;
  revenue: number;
  netProfit: number;
  cashChange: number;
  endingCash: number;
  valuation: number;
  marketShare: number;
  healthScore: number;
  totalUnitsSold: number;
  totalStockoutUnits: number;
  capacityUtilization: number;
  customerSatisfaction: number;
  brandAwareness: number;
  topProductSummary: string;
  marketingSummary: string;
  inventorySummary: string;
  riskSummary: string;
  advisories: AdvisoryItem[];
  recommendedCourseIds: string[];
  incomeStatement: IncomeStatement;
  balanceSheet: BalanceSheet;
  cashFlowStatement: CashFlowStatement;
  metrics: FinancialMetrics;
  formulaSnapshot: FormulaSnapshot;
}

export interface FormulaSnapshot {
  month: number;
  marketTotalDemand: number;
  macroIndex: number;
  seasonalIndex: number;
  avgCompanyPrice: number;
  avgCompetitorPrice: number;
  priceElasticityEffect: number;
  qualityScore: number;
  brandAwareness: number;
  adEffectiveScore: number;
  channelMultiplier: number;
  competitionIntensity: number;
  staffEfficiency: number;
  effectiveCapacity: number;
  materialAvailableUnits: number;
  unitsProduced: number;
  demandGenerated: number;
  unitsSold: number;
  stockoutUnits: number;
  valuationBreakdown: {
    netAssets: number;
    annualizedEbitda: number;
    revenueMultiplePart: number;
    brandPremium: number;
    finalValuation: number;
  };
}

export interface MarketObservation {
  month: number;
  macroEconomyIndex: number; // 0.78 - 1.25
  consumerTrendLabel: string;
  seasonalMultiplier: number; // 0.80 - 1.32
  seasonalLabel: string;
  rawMaterialPriceIndex: number; // 0.82 - 1.35
  industryNews: Array<{
    id: string;
    headline: string;
    impactSummary: string;
    sentiment: 'positive' | 'neutral' | 'negative';
  }>;
  marketDemandTotal: number;
}

export interface ActiveEventInstance {
  eventId: string;
  triggeredMonth: number;
  resolvedChoiceId?: string;
}

export interface ActiveEffectModifier {
  id: string;
  sourceTitle: string;
  remainingMonths: number;
  demandMultiplier?: number;
  materialCostMultiplier?: number;
  qualityDelta?: number;
  brandDelta?: number;
  satisfactionDelta?: number;
  adCostMultiplier?: number;
  efficiencyDelta?: number;
  fixedCostDelta?: number;
}

export interface RawMaterialPurchasePlan {
  supplierId: string;
  orderValue: number; // 本月采购原材料金额
}

export interface PendingMaterialDelivery {
  id: string;
  supplierName: string;
  value: number;
  qualityScore: number;
  arrivalMonth: number;
}

export interface BankruptcyPostMortem {
  month: number;
  reason: string;
  endingCash: number;
  debtToAssetRatio: number;
  cumulativeRevenue: number;
  cumulativeNetProfit: number;
  peakValuation: number;
  rootCauses: string[];
  lessons: string[];
  recommendedCourseIds: string[];
}

export interface GameConfig {
  companyName: string;
  industryId: IndustryId;
  scale: CompanyScale;
  initialCash: number;
  difficulty: DifficultyLevel;
  initialMarket: string;
  businessGoal: string;
  gameMode: GameMode;
  targetMonths: number; // 12 / 36 / 0(无限)
  taxRate: number; // 虚拟企业所得税率（默认 0.15，可调整）
  baseInterestRate: number; // 虚拟基准年利率（默认 0.06，可调整）
  seed: number;
}

export interface GameState {
  schemaVersion: number;
  saveId: string;
  saveName: string;
  createdAt: string;
  updatedAt: string;

  config: GameConfig;
  rngState: number; // 可复现 PRNG 状态

  month: number;
  phase: TurnPhase;
  settledMonths: number[]; // 防重复结算轨迹

  // 核心经营状态
  cash: number;
  paidInCapital: number;
  retainedEarnings: number;
  founderOwnership: number; // 创始人持股比例 0-1
  rawMaterialInventoryValue: number; // 原材料库存账面金额
  rawMaterialQualityAvg: number; // 原材料平均质量
  warehouseCapacityUnits: number; // 仓库容量（件）
  warehouseExpansionLevel: number;
  factoryExpansionLevel: number;

  brandAwareness: number; // 0-100
  customerSatisfaction: number; // 0-100
  repeatPurchaseRate: number; // 0-0.8
  churnRate: number; // 0-0.5
  marketShare: number; // 0-1
  valuation: number;
  healthScore: number; // 0-100

  // 各类业务实体
  products: Product[];
  suppliers: Supplier[];
  materialPlan: RawMaterialPurchasePlan;
  pendingMaterials: PendingMaterialDelivery[];
  equipment: Equipment[];
  staff: StaffGroup[];
  marketingChannels: MarketingChannel[];
  salesChannels: SalesChannel[];
  crmOrders: CrmOrder[];
  receivables: ReceivableItem[];
  payables: PayableItem[];
  competitors: Competitor[];
  loans: Loan[];
  equityRounds: EquityRound[];

  // 行业深度参数
  crossBorderPlatforms?: CrossBorderPlatformConfig[];
  fenestrationBusinessModes?: Record<string, boolean>;

  // 当月观察、事件与修饰器
  observation: MarketObservation;
  activeEvents: ActiveEventInstance[];
  eventHistory: MonthlyEventDecision[];
  activeModifiers: ActiveEffectModifier[];

  // 当月已投入的一次性资本/研发/培训动作累计（用于准确归集本回合现金流与费用）
  currentMonthCapex: number;
  currentMonthRdInvestment: number;
  currentMonthFinancingInflow: number;
  currentMonthEventCashDelta: number;

  // 历史财务与报告
  reports: MonthlyReport[];
  latestIncomeStatement: IncomeStatement;
  latestBalanceSheet: BalanceSheet;
  latestCashFlowStatement: CashFlowStatement;
  latestMetrics: FinancialMetrics;
  latestFormulaSnapshot: FormulaSnapshot;

  // 状态结束标识
  bankrupt: boolean;
  postMortem?: BankruptcyPostMortem;
  goalAchieved: boolean;
  completedCourseIds: string[];
}

export interface IndustryDefinition {
  id: IndustryId;
  name: string;
  englishName: string;
  category: string;
  tagline: string;
  description: string;
  unitLabel: string;
  hasManufacturing: boolean; // 是否为生产型（否则偏采购/服务型）
  baseFixedOverhead: number; // 基础固定运营成本（房租/水电/系统）
  warehouseUnitCostPerMonth: number; // 单位成品月仓储成本
  rawMaterialUnitValue: number; // 原材料单位基准价
  priceElasticity: number; // 行业价格弹性系数（正数，如 1.35）
  qualitySensitivity: number; // 质量敏感度
  brandSensitivity: number; // 品牌敏感度
  adEffectiveness: number; // 广告拉动系数
  baseMarketDemand: number; // 行业月总市场容量
  seasonalityPattern: number[]; // 12个月季节波动系数
  defaultProducts: Omit<Product, 'inventoryUnitCost' | 'plannedProduction' | 'monthsOnMarket'>[];
  defaultSuppliers: Supplier[];
  defaultEquipment: Equipment[];
  defaultStaff: Omit<StaffGroup, 'targetDelta' | 'trainThisMonth'>[];
  defaultSalesChannels: SalesChannel[];
  competitorTemplates: Array<{
    name: string;
    positioning: ProductPositioning;
    priceIndex: number;
    quality: number;
    brandStrength: number;
    strategy: Competitor['strategy'];
  }>;
  crossBorderPlatforms?: CrossBorderPlatformConfig[];
  keyStrategies: string[];
  riskCharacteristics: string[];
}

export interface EventChoice {
  id: string;
  label: string;
  description: string;
  immediateCost: number; // 立即支付成本（可为 0 或负数表示获得补贴）
  riskNote: string;
  shortTermSummary: string;
  longTermSummary: string;
  effects: {
    cashDelta?: number;
    brandDelta?: number;
    satisfactionDelta?: number;
    qualityDelta?: number;
    rawMaterialValueDelta?: number;
    demandMultiplier?: number;
    materialCostMultiplier?: number;
    adCostMultiplier?: number;
    efficiencyDelta?: number;
    fixedCostDelta?: number;
    durationMonths?: number;
    receivableDelayMonths?: number;
    bonusOrderUnits?: number;
    staffAttritionRole?: StaffRole;
    staffAttritionCount?: number;
  };
}

export interface BusinessEventTemplate {
  id: string;
  title: string;
  category:
    | 'supply_chain'
    | 'finance'
    | 'sales'
    | 'hr'
    | 'marketing'
    | 'competition'
    | 'macro'
    | 'quality'
    | 'industry_fenestration'
    | 'industry_cross_border'
    | 'opportunity';
  background: string;
  triggerDescription: string;
  industries?: IndustryId[]; // 为空代表全行业适用
  minMonth?: number;
  weight: number;
  condition?: (state: GameState) => boolean;
  choices: EventChoice[];
}

export interface CourseModule {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  beginnerExplanation: string;
  lifeCase: string;
  businessCase: string;
  commonMistakes: string[];
  relatedToolTab: string;
  relatedToolLabel: string;
  relatedScenario: string;
  triggerTags: string[]; // 用于经营中自动推荐
  knowledgePointIds: string[];
}

export interface KnowledgePoint {
  id: string;
  courseId: string;
  title: string;
  formula?: string;
  summary: string;
  practicalTip: string;
}

export interface SaveSlotMeta {
  slotId: string;
  saveName: string;
  companyName: string;
  industryId: IndustryId;
  month: number;
  cash: number;
  valuation: number;
  difficulty: DifficultyLevel;
  gameMode: GameMode;
  updatedAt: string;
  isAutoSave: boolean;
  schemaVersion: number;
  bankrupt: boolean;
}

export interface SavePayload {
  meta: SaveSlotMeta;
  state: GameState;
}
