import {
  ActiveEffectModifier,
  GameState,
  MonthlyReport,
  PayableItem,
  PendingMaterialDelivery,
  ReceivableItem,
} from '../types/game';
import { INDUSTRIES } from '../data/industries';
import { EVENT_MAP } from '../data/events';
import {
  calculateLoanStep,
  clamp,
  computeAdChannelFunnel,
  computeCompetitionIntensity,
  computeCrossBorderUnitEconomics,
  computeMonthlyCapacity,
  computeOrganizationEfficiency,
  computePriceElasticityFactor,
  computeValuationAndHealth,
  getProductDirectUnitCost,
  round2,
} from './formulas';
import { buildFinancialStatements } from './accounting';
import { evolveCompetitors, recalculateMarketShares } from './competitors';
import { buildBankruptcyPostMortem, generateMonthlyAdvisories } from './advisor';
import {
  drawMonthlyEvents,
  generateMarketObservation,
  generateMonthlyCrmOrders,
} from './initialState';
import { nextRange } from './rng';

export interface PreSettlementPreview {
  estimatedPayroll: number;
  estimatedAdBudget: number;
  estimatedMaterialCashOut: number;
  estimatedLoanPayments: number;
  estimatedFixedOverhead: number;
  estimatedImmediateCashOut: number;
  unresolvedEventCount: number;
  acceptedCrmCount: number;
  riskAlerts: string[];
  capacityUtilizationForecast: number;
}

/**
 * 结算前风险预检与重要决策确认数据
 */
export function buildPreSettlementPreview(state: GameState): PreSettlementPreview {
  const industry = INDUSTRIES[state.config.industryId];
  const estimatedPayroll = round2(
    state.staff.reduce((sum, g) => {
      const nextCount = Math.max(0, g.count + g.targetDelta);
      const hireCost = g.targetDelta > 0 ? g.targetDelta * g.hiringCost : 0;
      const layoffCost = g.targetDelta < 0 ? Math.abs(g.targetDelta) * g.monthlySalary * 0.5 : 0;
      const trainCost = g.trainThisMonth ? nextCount * g.trainingCostPerPerson : 0;
      return sum + nextCount * g.monthlySalary + hireCost + layoffCost + trainCost;
    }, 0)
  );
  const estimatedAdBudget = round2(
    state.marketingChannels.reduce((sum, ch) => sum + Math.max(0, ch.budget), 0)
  );
  const supplier = state.suppliers.find((s) => s.id === state.materialPlan.supplierId) ?? state.suppliers[0];
  const matOrder = Math.max(0, state.materialPlan.orderValue);
  const estimatedMaterialCashOut = supplier && supplier.creditTermMonths > 0 ? 0 : matOrder;

  const estimatedLoanPayments = round2(
    state.loans.reduce((sum, l) => sum + calculateLoanStep(l).totalPayment, 0)
  );
  const channelFixed = state.salesChannels
    .filter((c) => c.enabled)
    .reduce((sum, c) => sum + c.monthlyFixedCost, 0);
  const equipMaint = state.equipment.reduce((sum, e) => sum + e.monthlyMaintenance, 0);
  const estimatedFixedOverhead = round2(industry.baseFixedOverhead + channelFixed + equipMaint);

  const estimatedImmediateCashOut = round2(
    estimatedPayroll +
      estimatedAdBudget +
      estimatedMaterialCashOut +
      estimatedLoanPayments +
      estimatedFixedOverhead
  );

  const unresolvedEventCount = state.activeEvents.filter((e) => !e.resolvedChoiceId).length;
  const acceptedCrmCount = state.crmOrders.filter((o) => o.status === 'accepted').length;

  const capInfo = computeMonthlyCapacity(
    state.equipment,
    state.staff,
    industry.hasManufacturing,
    state.factoryExpansionLevel
  );
  const totalPlannedProd = state.products
    .filter((p) => p.active)
    .reduce((s, p) => s + Math.max(0, p.plannedProduction), 0);
  const capacityUtilizationForecast =
    capInfo.effectiveCapacity > 0 ? round2(totalPlannedProd / capInfo.effectiveCapacity) : 0;

  const riskAlerts: string[] = [];
  if (unresolvedEventCount > 0) {
    riskAlerts.push(`尚有 ${unresolvedEventCount} 件本月经营事件未做决策（未选将按默认保守方案执行）。`);
  }
  if (state.cash < estimatedImmediateCashOut * 0.65) {
    riskAlerts.push(
      `本月预计刚性现金支出约 ¥${Math.round(estimatedImmediateCashOut).toLocaleString()}，而当前账面现金仅 ¥${Math.round(state.cash).toLocaleString()}，存在现金流断裂高风险！`
    );
  }
  if (totalPlannedProd > capInfo.effectiveCapacity * 1.05) {
    riskAlerts.push(
      `计划排产 ${totalPlannedProd} 超过当前有效产能 ${capInfo.effectiveCapacity}，超额部分将无法产出。`
    );
  }
  const activeProducts = state.products.filter((p) => p.active);
  const lossProducts = activeProducts.filter((p) => p.price <= getProductDirectUnitCost(p));
  if (lossProducts.length > 0) {
    riskAlerts.push(
      `产品「${lossProducts[0].name}」售价低于或等于单位直接成本，卖出越多亏损越大。`
    );
  }
  const matNeedEst = activeProducts.reduce((s, p) => s + p.plannedProduction * p.materialCost, 0);
  if (
    matNeedEst >
    state.rawMaterialInventoryValue +
      (supplier && supplier.leadTimeMonths === 0 ? matOrder : 0) * 1.02
  ) {
    riskAlerts.push('可用原材料余额不足以支撑全部排产计划，实际产出将被原材料短缺限制。');
  }

  return {
    estimatedPayroll,
    estimatedAdBudget,
    estimatedMaterialCashOut,
    estimatedLoanPayments,
    estimatedFixedOverhead,
    estimatedImmediateCashOut,
    unresolvedEventCount,
    acceptedCrmCount,
    riskAlerts,
    capacityUtilizationForecast,
  };
}

/**
 * 响应当前回合中的单条经营事件（在进入月度结算前立即生效部分即时效果，长效进入 modifiers）
 */
export function resolveBusinessEvent(
  state: GameState,
  eventId: string,
  choiceId: string
): GameState {
  const activeIdx = state.activeEvents.findIndex((e) => e.eventId === eventId);
  if (activeIdx < 0) return state;
  if (state.activeEvents[activeIdx].resolvedChoiceId) return state;

  const template = EVENT_MAP[eventId];
  if (!template) return state;
  const choice = template.choices.find((c) => c.id === choiceId) ?? template.choices[0];
  if (!choice) return state;

  const eff = choice.effects;
  const nextActiveEvents = state.activeEvents.map((ev, idx) =>
    idx === activeIdx ? { ...ev, resolvedChoiceId: choice.id } : ev
  );

  let nextBrand = clamp(state.brandAwareness + (eff.brandDelta ?? 0), 5, 100);
  let nextSat = clamp(state.customerSatisfaction + (eff.satisfactionDelta ?? 0), 10, 100);
  const nextProducts = state.products.map((p) => ({
    ...p,
    quality: round2(clamp(p.quality + (eff.qualityDelta ?? 0), 30, 99)),
  }));

  const nextStaff = state.staff.map((g) => {
    if (eff.staffAttritionRole && g.role === eff.staffAttritionRole && eff.staffAttritionCount) {
      return { ...g, count: Math.max(0, g.count - eff.staffAttritionCount) };
    }
    return g;
  });

  const nextReceivables = state.receivables.map((r) =>
    eff.receivableDelayMonths
      ? { ...r, dueMonth: r.dueMonth + eff.receivableDelayMonths }
      : r
  );

  const nextModifiers: ActiveEffectModifier[] = [...state.activeModifiers];
  const duration = eff.durationMonths ?? 0;
  if (
    duration > 0 &&
    (eff.demandMultiplier ||
      eff.materialCostMultiplier ||
      eff.adCostMultiplier ||
      eff.efficiencyDelta ||
      eff.fixedCostDelta)
  ) {
    nextModifiers.push({
      id: `mod-${state.month}-${eventId}-${choice.id}`,
      sourceTitle: template.title,
      remainingMonths: duration,
      demandMultiplier: eff.demandMultiplier,
      materialCostMultiplier: eff.materialCostMultiplier,
      adCostMultiplier: eff.adCostMultiplier,
      efficiencyDelta: eff.efficiencyDelta,
      fixedCostDelta: eff.fixedCostDelta,
    });
  }

  // 事件现金净影响（负数为现金流出即事件净支出，正数为补贴流入即负事件支出）
  const cashDelta = eff.cashDelta ?? (choice.immediateCost !== 0 ? -choice.immediateCost : 0);
  const rawMatDelta = eff.rawMaterialValueDelta ?? 0;

  // 若事件附带额外奖励订单，记入一个立即可履约的预付 CRM 订单
  const nextCrmOrders = [...state.crmOrders];
  if (eff.bonusOrderUnits && eff.bonusOrderUnits > 0 && nextProducts.some((p) => p.active)) {
    const mainProd = nextProducts.find((p) => p.active)!;
    const bonusQty = Math.round(eff.bonusOrderUnits);
    const unitCost = getProductDirectUnitCost(mainProd);
    nextCrmOrders.push({
      id: `crm-ev-${state.month}-${eventId}`,
      customerName: `事件契机订单（${template.title.slice(0, 12)}）`,
      customerType: 'enterprise',
      productId: mainProd.id,
      productName: mainProd.name,
      quantity: bonusQty,
      unitPrice: mainProd.price,
      referencePrice: mainProd.price,
      totalAmount: round2(mainProd.price * bonusQty),
      estimatedUnitCost: unitCost,
      estimatedGrossMargin: round2((mainProd.price - unitCost) / Math.max(1, mainProd.price)),
      deliveryMonths: 1,
      paymentMethod: 'cod',
      receivableMonths: 0,
      defaultRisk: 0.01,
      closeProbability: 1,
      status: 'accepted',
      negotiatedCount: 0,
    });
  }

  return {
    ...state,
    activeEvents: nextActiveEvents,
    brandAwareness: round2(nextBrand),
    customerSatisfaction: round2(nextSat),
    products: nextProducts,
    staff: nextStaff,
    receivables: nextReceivables,
    crmOrders: nextCrmOrders,
    activeModifiers: nextModifiers,
    // 累计入当月事件现金净变动与原料增量，在月度结算时统一计入三张报表保证完全勾稽
    currentMonthEventCashDelta: round2(state.currentMonthEventCashDelta + cashDelta),
    rawMaterialInventoryValue: round2(Math.max(0, state.rawMaterialInventoryValue + rawMatDelta)),
    eventHistory: [
      ...state.eventHistory,
      {
        eventId,
        title: template.title,
        category: template.category,
        choiceId: choice.id,
        choiceLabel: choice.label,
        cost: choice.immediateCost,
        summary: `${choice.shortTermSummary}；${choice.longTermSummary}`,
        month: state.month,
      },
    ],
  };
}

/**
 * 执行完整月度结算（第三阶段执行模拟 + 第四阶段经营结算）
 * - 严格幂等防重：已结算月份（state.settledMonths 包含 state.month）直接返回原状态
 * - 严格保证资产负债恒等式（balanceGap === 0）与现金流期末余额一致
 */
export function executeMonthlySettlement(inputState: GameState): GameState {
  if (inputState.bankrupt) return inputState;
  if (inputState.settledMonths.includes(inputState.month)) {
    return inputState;
  }

  // 自动处理未决事件（默认选最后一项保守策略）
  let state = inputState;
  for (const ev of state.activeEvents) {
    if (!ev.resolvedChoiceId) {
      const tpl = EVENT_MAP[ev.eventId];
      if (tpl && tpl.choices.length > 0) {
        const defaultChoice = tpl.choices[tpl.choices.length - 1];
        state = resolveBusinessEvent(state, ev.eventId, defaultChoice.id);
      }
    }
  }

  const industry = INDUSTRIES[state.config.industryId];
  const month = state.month;
  let rng = state.rngState;

  // 保存期初资产负债快照（确保三表严格期初期末勾稽）
  const begBS = state.latestBalanceSheet;
  const beginningCash = begBS.cash;
  const beginningAR = begBS.accountsReceivable;
  const beginningRawMat = begBS.rawMaterialInventory;
  const beginningFinGoods = begBS.finishedGoodsInventory;
  const beginningFixedAssets = begBS.fixedAssets;
  const beginningShortDebt = begBS.shortTermDebt;
  const beginningLongDebt = begBS.longTermDebt;
  const beginningPaidIn = begBS.paidInCapital;
  const beginningRetained = begBS.retainedEarnings;

  // 汇总当月生效中的事件修饰器
  let modDemand = 1;
  let modMatCost = 1;
  let modAdCost = 1;
  let modEffDelta = 0;
  let modFixedDelta = 0;
  for (const mod of state.activeModifiers) {
    if (mod.demandMultiplier) modDemand *= mod.demandMultiplier;
    if (mod.materialCostMultiplier) modMatCost *= mod.materialCostMultiplier;
    if (mod.adCostMultiplier) modAdCost *= mod.adCostMultiplier;
    if (mod.efficiencyDelta) modEffDelta += mod.efficiencyDelta;
    if (mod.fixedCostDelta) modFixedDelta += mod.fixedCostDelta;
  }

  // =========================================================================
  // 1. 人力资源变动（招聘、裁减、培训与薪资效率）
  // =========================================================================
  let hiringAndLayoffCost = 0;
  let trainingCostTotal = 0;
  const updatedStaff = state.staff.map((g) => {
    const delta = Math.round(g.targetDelta);
    const nextCount = Math.max(0, g.count + delta);
    if (delta > 0) hiringAndLayoffCost += delta * g.hiringCost;
    if (delta < 0) hiringAndLayoffCost += Math.abs(delta) * g.monthlySalary * 0.5;

    let nextSkill = g.skillLevel;
    let nextEff = g.efficiency;
    if (g.trainThisMonth && nextCount > 0) {
      trainingCostTotal += nextCount * g.trainingCostPerPerson;
      nextSkill = clamp(nextSkill + 4.5, 30, 99);
      nextEff = clamp(nextEff + 0.03, 0.65, 1.38);
    }

    // 薪资相对基准影响士气效率
    const defaultRole = industry.defaultStaff.find((d) => d.role === g.role);
    const salaryRatio = defaultRole ? g.monthlySalary / Math.max(1, defaultRole.monthlySalary) : 1;
    if (salaryRatio < 0.88) {
      nextEff = clamp(nextEff - 0.03, 0.6, 1.38);
    } else if (salaryRatio > 1.12) {
      nextEff = clamp(nextEff + 0.02, 0.6, 1.38);
    }

    return {
      ...g,
      count: nextCount,
      skillLevel: round2(nextSkill),
      efficiency: round2(nextEff),
      targetDelta: 0,
      trainThisMonth: false,
    };
  });

  const orgEff = computeOrganizationEfficiency(updatedStaff);
  const avgStaffEfficiency = round2(
    clamp(
      (Object.values(orgEff.roleEfficiency).reduce((a, b) => a + b, 0) /
        Math.max(1, Object.values(orgEff.roleEfficiency).length)) +
        modEffDelta,
      0.55,
      1.45
    )
  );

  // 分部门工资归集（生产人员工资直接进入成品成本，销售/营销进销售费，研发进研发费，其余进管理费）
  const payrollByRole = Object.fromEntries(
    updatedStaff.map((g) => [g.role, round2(g.count * g.monthlySalary)])
  ) as Record<string, number>;

  // =========================================================================
  // 2. 供应链与原材料采购（含在途交期、供应商可靠性、长期折扣、商业信用应付）
  // =========================================================================
  const remainingPendingMat: PendingMaterialDelivery[] = [];
  let arrivedMatValue = 0;
  let arrivedMatQualityWeighted = 0;

  for (const delivery of state.pendingMaterials) {
    if (delivery.arrivalMonth <= month) {
      arrivedMatValue += delivery.value;
      arrivedMatQualityWeighted += delivery.value * delivery.qualityScore;
    } else {
      remainingPendingMat.push(delivery);
    }
  }

  const chosenSupplier =
    state.suppliers.find((s) => s.id === state.materialPlan.supplierId) ?? state.suppliers[0];
  const rawOrderRequest = Math.max(0, round2(state.materialPlan.orderValue));

  let rawMaterialPurchasedCash = 0;
  let rawMaterialPurchasedCredit = 0;
  const newPayables: PayableItem[] = [];

  const updatedSuppliers = state.suppliers.map((sup) => {
    if (chosenSupplier && sup.id === chosenSupplier.id && rawOrderRequest > 0) {
      return { ...sup, partnershipMonths: sup.partnershipMonths + 1 };
    }
    return sup;
  });

  if (chosenSupplier && rawOrderRequest > 0) {
    const partnerDiscount = chosenSupplier.partnershipMonths >= 4 ? 0.03 : 0;
    const bulkDiscount =
      rawOrderRequest >= chosenSupplier.bulkDiscountThreshold ? chosenSupplier.bulkDiscountRate : 0;
    const netMultiplier = clamp(
      chosenSupplier.priceMultiplier *
        state.observation.rawMaterialPriceIndex *
        modMatCost *
        (1 - partnerDiscount - bulkDiscount),
      0.7,
      1.6
    );

    // 付款金额为 rawOrderRequest，实际折算换回的标准等值原材料反映供应商性价比
    const reliabilityRoll = nextRange(rng, 0, 1);
    rng = reliabilityRoll.nextState;
    const delayedByReliability = reliabilityRoll.value > chosenSupplier.reliability;
    const effectiveLead = chosenSupplier.leadTimeMonths + (delayedByReliability ? 1 : 0);

    // 按实际采购成本计入原材料资产账面（确保会计精准平衡），并通过质量/有效数量系数反映单价优劣
    const invoiceCost = round2(rawOrderRequest);
    if (chosenSupplier.creditTermMonths > 0) {
      rawMaterialPurchasedCredit = invoiceCost;
      newPayables.push({
        id: `pay-${month}-${chosenSupplier.id}`,
        source: `采购应付：${chosenSupplier.name}`,
        amount: invoiceCost,
        dueMonth: month + chosenSupplier.creditTermMonths,
      });
    } else {
      rawMaterialPurchasedCash = invoiceCost;
    }

    const effectiveArrivalValue = round2(invoiceCost / netMultiplier);
    if (effectiveLead === 0) {
      arrivedMatValue += effectiveArrivalValue;
      arrivedMatQualityWeighted += effectiveArrivalValue * chosenSupplier.qualityScore;
    } else {
      remainingPendingMat.push({
        id: `mat-transit-${month}-${chosenSupplier.id}`,
        supplierName: chosenSupplier.name,
        value: invoiceCost,
        qualityScore: chosenSupplier.qualityScore,
        arrivalMonth: month + effectiveLead,
      });
    }
  }

  // 事件直接增加/减少的原材料账面差额需折算进本期采购或损耗以保持严格平衡
  const eventRawMatDelta = round2(state.rawMaterialInventoryValue - beginningRawMat);

  // 可用于本月生产的在手原料账面金额（扣除未到货在途金额）
  const inTransitValue = round2(remainingPendingMat.reduce((s, d) => s + d.value, 0));
  const totalRawMatBookBeforeProd = round2(
    Math.max(
      0,
      beginningRawMat + rawMaterialPurchasedCash + rawMaterialPurchasedCredit + eventRawMatDelta
    )
  );
  const availableOnHandRawMat = round2(Math.max(0, totalRawMatBookBeforeProd - inTransitValue));

  const nextRawMatQuality =
    arrivedMatValue > 0
      ? round2(
          clamp(
            (state.rawMaterialQualityAvg * 0.65 +
              (arrivedMatQualityWeighted / arrivedMatValue) * 0.35),
            45,
            98
          )
        )
      : state.rawMaterialQualityAvg;

  // 结算历史到期应付账款
  let payablesSettledCash = 0;
  const keptPayables: PayableItem[] = [];
  for (const pay of [...state.payables, ...newPayables]) {
    if (pay.dueMonth <= month) {
      payablesSettledCash = round2(payablesSettledCash + pay.amount);
    } else {
      keptPayables.push(pay);
    }
  }

  // =========================================================================
  // 3. 设备折旧与生产排产（受设备产能、工人、在手原材料三重约束）
  // =========================================================================
  let productionEquipmentDepreciation = 0;
  let adminDepreciation = 0;
  let equipmentMaintenanceTotal = 0;

  const updatedEquipment = state.equipment.map((eq) => {
    const monthlyDepr = round2(
      Math.min(eq.bookValue, eq.purchaseCost / Math.max(1, eq.usefulLifeMonths))
    );
    if (industry.hasManufacturing) {
      productionEquipmentDepreciation = round2(productionEquipmentDepreciation + monthlyDepr);
    } else {
      adminDepreciation = round2(adminDepreciation + monthlyDepr);
    }
    equipmentMaintenanceTotal = round2(equipmentMaintenanceTotal + eq.monthlyMaintenance);
    return {
      ...eq,
      bookValue: round2(Math.max(0, eq.bookValue - monthlyDepr)),
      condition: round2(clamp(eq.condition - 1.2, 45, 100)),
    };
  });

  // 加上本期新增 Capex（如扩产、新设备）的账面固定资产差额校验
  const capexCash = round2(state.currentMonthCapex);
  const capInfo = computeMonthlyCapacity(
    updatedEquipment,
    updatedStaff,
    industry.hasManufacturing,
    state.factoryExpansionLevel
  );
  const effectiveCapacity = Math.max(
    1,
    Math.round(capInfo.effectiveCapacity * clamp(1 + modEffDelta, 0.7, 1.35))
  );

  // 按各产品计划产量，受产能上限与在手原材料余额按比例约束
  const activeProducts = state.products.filter((p) => p.active);
  const totalRequestedProd = activeProducts.reduce(
    (s, p) => s + Math.max(0, Math.round(p.plannedProduction)),
    0
  );
  const capacityScale =
    totalRequestedProd > effectiveCapacity ? effectiveCapacity / totalRequestedProd : 1;

  const requestedMatNeed = activeProducts.reduce(
    (s, p) => s + Math.round(Math.max(0, p.plannedProduction) * capacityScale) * p.materialCost,
    0
  );
  const materialScale =
    requestedMatNeed > availableOnHandRawMat && requestedMatNeed > 0
      ? availableOnHandRawMat / requestedMatNeed
      : 1;

  let totalUnitsProduced = 0;
  let rawMaterialConsumed = 0;
  let directProductionLaborCash = 0;

  // 若未生产则生产人员工资计入停工管理费用，避免零产量下资本化虚高存货
  const totalProdPayroll = payrollByRole.production ?? 0;

  const prodAfterProduction = state.products.map((p) => {
    if (!p.active || p.plannedProduction <= 0) {
      return { ...p, monthsOnMarket: p.monthsOnMarket + 1 };
    }
    const produced = Math.max(
      0,
      Math.floor(Math.max(0, p.plannedProduction) * capacityScale * materialScale)
    );
    if (produced <= 0) {
      return { ...p, monthsOnMarket: p.monthsOnMarket + 1 };
    }

    const matUsed = round2(produced * p.materialCost);
    rawMaterialConsumed = round2(rawMaterialConsumed + matUsed);
    totalUnitsProduced += produced;

    // 供应商质量温和影响新批次产品品质
    const qualityDrift = (nextRawMatQuality - 78) * 0.04;
    const nextQuality = round2(clamp(p.quality + qualityDrift, 35, 99));

    // 产品生命周期演进
    const nextMonths = p.monthsOnMarket + 1;
    const nextLifecycle: GameState['products'][number]['lifecycle'] =
      nextMonths <= 3
        ? 'launch'
        : nextMonths <= 10
          ? 'growth'
          : nextMonths <= 20
            ? 'maturity'
            : 'decline';

    return {
      ...p,
      quality: nextQuality,
      monthsOnMarket: nextMonths,
      lifecycle: nextLifecycle,
      // 暂存本月产量，稍后分摊直接人工与设备折旧算加权平均单位成本
      _producedThisMonth: produced,
      _matUsedThisMonth: matUsed,
    };
  });

  // 资本化直接生产人工与生产设备折旧到已产出的成品中
  let idleProdPayrollToAdmin = 0;
  if (totalUnitsProduced > 0) {
    directProductionLaborCash = totalProdPayroll;
  } else {
    directProductionLaborCash = 0;
    idleProdPayrollToAdmin = totalProdPayroll;
    adminDepreciation = round2(adminDepreciation + productionEquipmentDepreciation);
    productionEquipmentDepreciation = 0;
  }

  const totalManufacturingCapitalized = round2(
    rawMaterialConsumed + directProductionLaborCash + productionEquipmentDepreciation
  );

  // 为每款有产出的产品按加权平均法更新成品库存和单位成本
  const productsWithInventory = prodAfterProduction.map((p) => {
    const produced = ('_producedThisMonth' in p ? p._producedThisMonth : 0) as number;
    const matUsed = ('_matUsedThisMonth' in p ? p._matUsedThisMonth : 0) as number;
    const { _producedThisMonth: _, _matUsedThisMonth: __, ...cleanP } = p as typeof p & {
      _producedThisMonth?: number;
      _matUsedThisMonth?: number;
    };

    if (produced <= 0) return cleanP;

    const prodShare = produced / Math.max(1, totalUnitsProduced);
    const allocatedOverhead = round2(
      (directProductionLaborCash + productionEquipmentDepreciation) * prodShare
    );
    const batchCost = round2(matUsed + allocatedOverhead);
    const prevValue = round2(cleanP.inventory * cleanP.inventoryUnitCost);
    const nextQty = cleanP.inventory + produced;
    const nextUnitCost = nextQty > 0 ? round2((prevValue + batchCost) / nextQty) : cleanP.inventoryUnitCost;

    return {
      ...cleanP,
      inventory: nextQty,
      inventoryUnitCost: nextUnitCost,
    };
  });

  // =========================================================================
  // 4. 市场营销漏斗（曝光 → 点击 → 咨询 → 有效线索 → 成交）与品牌积累
  // =========================================================================
  const activeComps = state.competitors.filter((c) => c.active);
  const avgCompanyPrice = round2(
    activeProducts.reduce((s, p) => s + p.price, 0) / Math.max(1, activeProducts.length)
  );
  const avgCompPrice = round2(
    activeComps.length > 0
      ? activeComps.reduce((s, c) => s + c.avgPrice, 0) / activeComps.length
      : avgCompanyPrice
  );
  const avgQuality = round2(
    activeProducts.reduce((s, p) => s + p.quality, 0) / Math.max(1, activeProducts.length)
  );
  const competitionIntensity = computeCompetitionIntensity(state.competitors);

  let totalAdBudget = 0;
  let totalAdOrders = 0;
  let totalBrandLift = 0;
  const marketingEff = orgEff.roleEfficiency.marketing ?? 0.9;

  const updatedMarketingChannels = state.marketingChannels.map((ch) => {
    const res = computeAdChannelFunnel(
      ch,
      avgCompanyPrice,
      avgCompPrice,
      state.brandAwareness,
      avgQuality,
      competitionIntensity,
      modAdCost,
      marketingEff
    );
    totalAdBudget = round2(totalAdBudget + Math.max(0, ch.budget));
    totalAdOrders += res.orders;
    totalBrandLift += (Math.min(ch.budget, ch.saturationPoint * 1.5) / 14000) * ch.brandLiftFactor;
    return {
      ...ch,
      lastImpressions: res.impressions,
      lastClicks: res.clicks,
      lastInquiries: res.inquiries,
      lastQualifiedLeads: res.qualifiedLeads,
      lastOrders: res.orders,
      lastRevenue: res.revenue,
      lastCac: res.cac,
      lastRoas: res.roas,
    };
  });

  // =========================================================================
  // 5. 需求生成、CRM 大单履约、销量与营业成本 (COGS) 核算
  // =========================================================================
  const enabledSalesChannels = state.salesChannels.filter((c) => c.enabled);
  const channelDemandMultiplier = clamp(
    enabledSalesChannels.reduce((s, c) => s + c.demandMultiplier, 0),
    0.2,
    2.1
  );
  const weightedChannelCommission =
    enabledSalesChannels.length > 0
      ? enabledSalesChannels.reduce((s, c) => s + c.commissionRate * c.demandMultiplier, 0) /
        Math.max(0.1, enabledSalesChannels.reduce((s, c) => s + c.demandMultiplier, 0))
      : 0.05;
  const weightedCreditDays =
    enabledSalesChannels.length > 0
      ? enabledSalesChannels.reduce((s, c) => s + c.creditDays * c.demandMultiplier, 0) /
        Math.max(0.1, enabledSalesChannels.reduce((s, c) => s + c.demandMultiplier, 0))
      : 0;
  const channelFixedCosts = round2(
    enabledSalesChannels.reduce((s, c) => s + c.monthlyFixedCost, 0)
  );

  // 跨境电商平台加权额外佣金与退货损耗
  let crossBorderExtraFeeRate = 0;
  if (state.config.industryId === 'cross_border_ecom' && state.crossBorderPlatforms) {
    const enabledPlatforms = state.crossBorderPlatforms.filter((p) => p.enabled);
    const totalShare = enabledPlatforms.reduce((s, p) => s + p.trafficShare, 0) || 1;
    for (const pf of enabledPlatforms) {
      const econ = computeCrossBorderUnitEconomics(avgCompanyPrice, avgCompanyPrice * 0.25, 0, pf);
      const extraRate =
        (econ.paymentFee + econ.tariffAndTax + econ.returnLoss) / Math.max(1, avgCompanyPrice);
      crossBorderExtraFeeRate += extraRate * (pf.trafficShare / totalShare);
    }
  }

  // 同替代组内多款活跃产品存在温和替代效应（避免复制 10 个一样产品无限刷销量）
  const groupCounts = new Map<string, number>();
  for (const p of productsWithInventory) {
    if (p.active) {
      groupCounts.set(p.substitutionGroup, (groupCounts.get(p.substitutionGroup) ?? 0) + 1);
    }
  }

  const salesTeamEff = orgEff.roleEfficiency.sales ?? 0.9;
  const salesCount = updatedStaff.find((g) => g.role === 'sales')?.count ?? 1;
  const salesCapacityFactor = clamp(0.75 + Math.pow(Math.max(1, salesCount), 0.45) * 0.14 * salesTeamEff, 0.72, 1.48);

  const adBoostGlobal = clamp(
    (totalAdOrders / Math.max(120, state.observation.marketDemandTotal * 0.35)) *
      industry.adEffectiveness,
    0,
    0.95
  );

  let cashSalesRevenue = 0;
  let creditSalesRevenue = 0;
  let cogsRecognized = 0;
  let variableFulfillmentCost = 0; // 包装 + 物流配送（随实际售出发生）
  let totalDemandGenerated = 0;
  let totalUnitsSold = 0;
  let totalStockoutUnits = 0;
  let elasticitySum = 0;
  const newReceivables: ReceivableItem[] = [];

  // 先优先履约已接受的 CRM 大客户订单
  const inventoryMap = new Map(productsWithInventory.map((p) => [p.id, p.inventory]));
  const unitCostMap = new Map(productsWithInventory.map((p) => [p.id, p.inventoryUnitCost]));
  const crmSoldByProduct = new Map<string, { qty: number; rev: number; gp: number }>();

  const updatedCrmOrders = state.crmOrders.map((order) => {
    if (order.status !== 'accepted') return order;
    const avail = inventoryMap.get(order.productId) ?? 0;
    const prod = productsWithInventory.find((p) => p.id === order.productId);
    if (!prod || avail <= 0) {
      totalStockoutUnits += order.quantity;
      return { ...order, status: 'shortfall' as const };
    }
    const fulfilledQty = Math.min(avail, order.quantity);
    const shortfall = order.quantity - fulfilledQty;
    totalStockoutUnits += shortfall;
    inventoryMap.set(order.productId, avail - fulfilledQty);

    const rev = round2(fulfilledQty * order.unitPrice);
    const uCost = unitCostMap.get(order.productId) ?? prod.inventoryUnitCost;
    const orderCogs = round2(fulfilledQty * uCost);
    cogsRecognized = round2(cogsRecognized + orderCogs);
    variableFulfillmentCost = round2(
      variableFulfillmentCost + fulfilledQty * (prod.packagingCost + prod.logisticsCost)
    );
    totalUnitsSold += fulfilledQty;
    totalDemandGenerated += order.quantity;

    if (order.receivableMonths <= 0) {
      cashSalesRevenue = round2(cashSalesRevenue + rev);
    } else {
      // 30% 定金现收，70% 记应收账款
      const deposit = round2(rev * 0.3);
      const arPart = round2(rev - deposit);
      cashSalesRevenue = round2(cashSalesRevenue + deposit);
      creditSalesRevenue = round2(creditSalesRevenue + arPart);
      newReceivables.push({
        id: `ar-${month}-${order.id}`,
        source: `CRM 订单：${order.customerName}`,
        amount: arPart,
        dueMonth: month + order.receivableMonths,
        defaultRisk: order.defaultRisk,
      });
    }

    const prevStat = crmSoldByProduct.get(order.productId) ?? { qty: 0, rev: 0, gp: 0 };
    crmSoldByProduct.set(order.productId, {
      qty: prevStat.qty + fulfilledQty,
      rev: round2(prevStat.rev + rev),
      gp: round2(prevStat.gp + (rev - orderCogs)),
    });

    return {
      ...order,
      status: shortfall > 0 ? ('shortfall' as const) : ('fulfilled' as const),
    };
  });

  // 常规市场销售（按产品分别计算弹性、质量、品牌、渠道、广告、竞争与替代）
  const productsAfterSales = productsWithInventory.map((p) => {
    if (!p.active) {
      return {
        ...p,
        lastMonthSales: 0,
        lastMonthRevenue: 0,
        lastMonthGrossProfit: 0,
        lastMonthStockout: 0,
      };
    }

    const refPrice =
      avgCompPrice * (p.price / Math.max(1, avgCompanyPrice)) * 0.5 +
      (industry.defaultProducts.find((dp) => dp.id === p.id)?.price ?? p.price) * 0.5;

    const priceFactor = computePriceElasticityFactor(
      p.price,
      refPrice,
      industry.priceElasticity,
      p.positioning,
      p.quality,
      state.brandAwareness
    );
    elasticitySum += priceFactor;

    const qualityFactor = clamp(
      1 + ((p.quality - 70) / 100) * industry.qualitySensitivity,
      0.62,
      1.42
    );
    const brandFactor = clamp(
      0.78 + (state.brandAwareness / 100) * industry.brandSensitivity,
      0.72,
      1.65
    );
    const lifecycleFactor =
      p.lifecycle === 'launch'
        ? 0.94
        : p.lifecycle === 'growth'
          ? 1.08
          : p.lifecycle === 'maturity'
            ? 1.0
            : 0.84;

    const sameGroupCount = groupCounts.get(p.substitutionGroup) ?? 1;
    const substitutionFactor = 1 / Math.pow(sameGroupCount, 0.24);

    // 复购拉动：客户满意度越高，老客自然复购越高
    const repeatBoost = 1 + state.repeatPurchaseRate * 0.35;

    // 轻微确定性市场微扰（±4%）
    const noiseStep = nextRange(rng, 0.96, 1.04);
    rng = noiseStep.nextState;

    const marketDemand = Math.max(
      0,
      Math.round(
        p.baseDemand *
          state.observation.macroEconomyIndex *
          state.observation.seasonalMultiplier *
          priceFactor *
          qualityFactor *
          brandFactor *
          channelDemandMultiplier *
          salesCapacityFactor *
          (1 + adBoostGlobal) *
          repeatBoost *
          lifecycleFactor *
          substitutionFactor *
          modDemand /
          Math.max(0.72, competitionIntensity) *
          noiseStep.value
      )
    );

    const remainingInv = inventoryMap.get(p.id) ?? p.inventory;
    const soldRegular = Math.min(remainingInv, marketDemand);
    const stockout = Math.max(0, marketDemand - soldRegular);
    const nextInv = remainingInv - soldRegular;
    inventoryMap.set(p.id, nextInv);

    const revRegular = round2(soldRegular * p.price);
    const cogsRegular = round2(soldRegular * p.inventoryUnitCost);
    cogsRecognized = round2(cogsRecognized + cogsRegular);
    variableFulfillmentCost = round2(
      variableFulfillmentCost + soldRegular * (p.packagingCost + p.logisticsCost)
    );

    // 根据启用销售渠道的平均账期拆分现销与赊销（应收账款）
    const creditShare = clamp(weightedCreditDays / 90, 0, 0.55);
    const regularCash = round2(revRegular * (1 - creditShare));
    const regularAr = round2(revRegular - regularCash);
    cashSalesRevenue = round2(cashSalesRevenue + regularCash);
    creditSalesRevenue = round2(creditSalesRevenue + regularAr);
    if (regularAr > 0.5) {
      const arMonths = Math.max(1, Math.round(weightedCreditDays / 30));
      newReceivables.push({
        id: `ar-ch-${month}-${p.id}`,
        source: `渠道结算应收：${p.name}`,
        amount: regularAr,
        dueMonth: month + arMonths,
        defaultRisk: 0.025,
      });
    }

    totalDemandGenerated += marketDemand;
    totalUnitsSold += soldRegular;
    totalStockoutUnits += stockout;

    const crmStat = crmSoldByProduct.get(p.id) ?? { qty: 0, rev: 0, gp: 0 };
    return {
      ...p,
      inventory: nextInv,
      lastMonthSales: soldRegular + crmStat.qty,
      lastMonthRevenue: round2(revRegular + crmStat.rev),
      lastMonthGrossProfit: round2(revRegular - cogsRegular + crmStat.gp),
      lastMonthStockout: stockout,
    };
  });

  // 校正期末成品库存金额与财务核算表保持完全一致（消除单品四舍五入微小尾差）
  const expectedEndingFinGoods = round2(
    beginningFinGoods + totalManufacturingCapitalized - cogsRecognized
  );
  const actualProductFinGoodsSum = round2(
    productsAfterSales.reduce((s, p) => s + p.inventory * p.inventoryUnitCost, 0)
  );
  const finGoodsDrift = round2(expectedEndingFinGoods - actualProductFinGoodsSum);
  if (Math.abs(finGoodsDrift) > 0.01 && Math.abs(finGoodsDrift) < 500) {
    // 极小浮点尾差直接吸收到 COGS 以确保子明细与总账 100% 一致
    cogsRecognized = round2(Math.max(0, cogsRecognized + finGoodsDrift));
  }

  // =========================================================================
  // 6. 历史应收账款回款与坏账核销、贷款还本付息、期间费用汇总
  // =========================================================================
  let receivablesCollected = 0;
  let badDebtWriteOff = 0;
  const keptReceivables: ReceivableItem[] = [];

  for (const ar of [...state.receivables, ...newReceivables]) {
    if (ar.dueMonth <= month) {
      const defRoll = nextRange(rng, 0, 1);
      rng = defRoll.nextState;
      if (defRoll.value < ar.defaultRisk * 0.5) {
        // 违约坏账（部分损失 60%，收回 40%）
        const loss = round2(ar.amount * 0.6);
        const rec = round2(ar.amount - loss);
        badDebtWriteOff = round2(badDebtWriteOff + loss);
        receivablesCollected = round2(receivablesCollected + rec);
      } else {
        receivablesCollected = round2(receivablesCollected + ar.amount);
      }
    } else {
      keptReceivables.push(ar);
    }
  }

  // 贷款逐笔计算当月利息与还本
  let financeInterestCash = 0;
  let shortTermPrincipalRepaidCash = 0;
  let longTermPrincipalRepaidCash = 0;

  const updatedLoans = state.loans
    .map((loan) => {
      const step = calculateLoanStep(loan);
      financeInterestCash = round2(financeInterestCash + step.interest);
      if (loan.isShortTerm) {
        shortTermPrincipalRepaidCash = round2(shortTermPrincipalRepaidCash + step.principalPaid);
      } else {
        longTermPrincipalRepaidCash = round2(longTermPrincipalRepaidCash + step.principalPaid);
      }
      return {
        ...loan,
        remainingPrincipal: step.nextRemainingPrincipal,
        remainingMonths: step.nextRemainingMonths,
      };
    })
    .filter((l) => l.remainingPrincipal > 0.01 && l.remainingMonths > 0);

  // 期间费用归集
  const totalRevenue = round2(cashSalesRevenue + creditSalesRevenue);
  const channelCommissionCost = round2(
    totalRevenue * (weightedChannelCommission + crossBorderExtraFeeRate)
  );
  const salesExpenseCash = round2(
    totalAdBudget +
      channelCommissionCost +
      channelFixedCosts +
      variableFulfillmentCost +
      (payrollByRole.sales ?? 0) +
      (payrollByRole.marketing ?? 0)
  );

  // 仓储成本（超容积时额外收取 1.8 倍溢价外部仓租）
  const endingFinishedUnits = productsAfterSales.reduce((s, p) => s + p.inventory, 0);
  const normalUnits = Math.min(endingFinishedUnits, state.warehouseCapacityUnits);
  const overflowUnits = Math.max(0, endingFinishedUnits - state.warehouseCapacityUnits);
  const warehouseCost = round2(
    normalUnits * industry.warehouseUnitCostPerMonth +
      overflowUnits * industry.warehouseUnitCostPerMonth * 1.8
  );

  const adminPayroll = round2(
    (payrollByRole.management ?? 0) +
      (payrollByRole.finance ?? 0) +
      (payrollByRole.support ?? 0) +
      (payrollByRole.logistics ?? 0) +
      idleProdPayrollToAdmin
  );
  const adminExpenseCash = round2(
    Math.max(
      0,
      adminPayroll +
        industry.baseFixedOverhead +
        equipmentMaintenanceTotal +
        warehouseCost +
        hiringAndLayoffCost +
        trainingCostTotal +
        modFixedDelta
    )
  );

  const rdExpenseCash = round2((payrollByRole.rd ?? 0) + state.currentMonthRdInvestment);

  // 处理当月事件导致的现金与原料净变动，保持三表严格一致
  let adjustedMatPurchasedCash = rawMaterialPurchasedCash;
  let rawMaterialWriteOff = 0;
  let eventNetExpenseCash = round2(-state.currentMonthEventCashDelta);
  if (eventRawMatDelta > 0) {
    adjustedMatPurchasedCash = round2(adjustedMatPurchasedCash + eventRawMatDelta);
    eventNetExpenseCash = round2(eventNetExpenseCash - eventRawMatDelta);
  } else if (eventRawMatDelta < 0) {
    rawMaterialWriteOff = round2(Math.abs(eventRawMatDelta));
  }

  // 本月在决策阶段已经实时新增的贷款/股权融资（反映在当前 state.loans / state.paidInCapital 与期初差值中）
  const currentLoansShort = round2(
    state.loans.filter((l) => l.isShortTerm).reduce((s, l) => s + l.remainingPrincipal, 0) +
      state.payables.reduce((s, p) => s + p.amount, 0)
  );
  const currentLoansLong = round2(
    state.loans.filter((l) => !l.isShortTerm).reduce((s, l) => s + l.remainingPrincipal, 0)
  );
  const newShortTermLoanCash = round2(Math.max(0, currentLoansShort - beginningShortDebt));
  const newLongTermLoanCash = round2(Math.max(0, currentLoansLong - beginningLongDebt));
  const equityFinancingCash = round2(Math.max(0, state.paidInCapital - beginningPaidIn));

  const estimatedFixedCosts = round2(
    adminExpenseCash +
      adminDepreciation +
      rdExpenseCash +
      channelFixedCosts +
      (payrollByRole.sales ?? 0) +
      (payrollByRole.marketing ?? 0) +
      financeInterestCash
  );

  // 生成严格平衡的三张财务报表
  const accounting = buildFinancialStatements({
    month,
    beginningCash,
    beginningAccountsReceivable: beginningAR,
    beginningRawMaterialInventory: beginningRawMat,
    beginningFinishedGoodsInventory: beginningFinGoods,
    beginningFixedAssets,
    beginningShortTermDebt: beginningShortDebt,
    beginningLongTermDebt: beginningLongDebt,
    beginningPaidInCapital: beginningPaidIn,
    beginningRetainedEarnings: beginningRetained,

    cashSalesRevenue,
    creditSalesRevenue,
    receivablesCollected,
    badDebtWriteOff,

    rawMaterialPurchasedCash: adjustedMatPurchasedCash,
    rawMaterialPurchasedCredit,
    rawMaterialWriteOff,
    payablesSettledCash,

    rawMaterialConsumedInProduction: rawMaterialConsumed,
    directProductionLaborCash,
    productionEquipmentDepreciation,
    cogsRecognized,

    salesExpenseCash,
    adminExpenseCash,
    adminDepreciation,
    rdExpenseCash,
    financeInterestCash,
    eventNetExpenseCash,

    capexCash,
    newShortTermLoanCash,
    newLongTermLoanCash,
    shortTermPrincipalRepaidCash,
    longTermPrincipalRepaidCash,
    equityFinancingCash,

    taxRate: state.config.taxRate,
    estimatedFixedCosts,
  });

  // =========================================================================
  // 7. 品牌、满意度、复购率、竞争对手演化、企业估值与经营报告
  // =========================================================================
  const stockoutRate =
    totalDemandGenerated > 0 ? totalStockoutUnits / totalDemandGenerated : 0;
  const supportCount = updatedStaff.find((g) => g.role === 'support')?.count ?? 0;
  const serviceCoverage = clamp((supportCount * 650) / Math.max(200, totalUnitsSold), 0.5, 1.2);

  const nextSatisfaction = round2(
    clamp(
      state.customerSatisfaction +
        (avgQuality - 72) * 0.14 +
        (serviceCoverage - 0.85) * 4 -
        stockoutRate * 14,
      15,
      99
    )
  );
  const nextBrand = round2(
    clamp(
      state.brandAwareness * 0.985 +
        totalBrandLift +
        (nextSatisfaction - 70) * 0.08 +
        (totalUnitsSold > 0 ? 0.6 : -0.8),
      5,
      100
    )
  );
  const nextRepeatRate = round2(clamp(0.12 + (nextSatisfaction / 100) * 0.48, 0.08, 0.68));
  const nextChurnRate = round2(clamp(0.32 - (nextSatisfaction / 100) * 0.25 + stockoutRate * 0.2, 0.04, 0.45));

  // 竞争对手演化与市场份额更新
  const playerCompScore = Math.max(
    8,
    (avgQuality * 0.4 + nextBrand * 0.45 + nextSatisfaction * 0.15) *
      clamp(avgCompPrice / Math.max(1, avgCompanyPrice), 0.72, 1.4) *
      (1 + adBoostGlobal * 0.6)
  );

  const evolved = evolveCompetitors({
    competitors: state.competitors,
    industry,
    playerAvgPrice: avgCompanyPrice,
    playerQuality: avgQuality,
    playerBrand: nextBrand,
    playerMarketShare: state.marketShare,
    macroIndex: state.observation.macroEconomyIndex,
    difficulty: state.config.difficulty,
    month,
    rngState: rng,
  });
  rng = evolved.nextRngState;

  const shareResult = recalculateMarketShares({
    playerScore: playerCompScore,
    competitors: evolved.competitors,
  });

  const valHealth = computeValuationAndHealth({
    totalEquity: accounting.balanceSheet.totalEquity,
    monthlyRevenue: accounting.incomeStatement.revenue,
    monthlyOperatingProfit: accounting.incomeStatement.operatingProfit,
    brandAwareness: nextBrand,
    marketShare: shareResult.playerShare,
    cashRunwayMonths: accounting.metrics.cashRunwayMonths,
    grossMargin: accounting.metrics.grossMargin,
    debtToAssetRatio: accounting.metrics.debtToAssetRatio,
    customerSatisfaction: nextSatisfaction,
  });

  const capacityUtilization = round2(
    clamp(totalUnitsProduced / Math.max(1, effectiveCapacity), 0, 1.2)
  );

  // 本地规则引擎生成数据驱动的经营分析报告
  const prevReport = state.reports[state.reports.length - 1];
  const prevAdBudget = state.marketingChannels.reduce((s, c) => s + c.budget, 0);
  const prevAdOrders = state.marketingChannels.reduce((s, c) => s + c.lastOrders, 0);

  const advisorOut = generateMonthlyAdvisories({
    state: { ...state, latestBalanceSheet: accounting.balanceSheet },
    prevReport,
    income: accounting.incomeStatement,
    metrics: accounting.metrics,
    endingCash: accounting.balanceSheet.cash,
    totalAdBudget,
    prevAdBudget: prevReport ? prevAdBudget : 0,
    totalAdOrders,
    prevAdOrders: prevReport ? prevAdOrders : 0,
    totalStockoutUnits,
    totalUnitsSold,
    capacityUtilization,
    finishedInventoryUnits: endingFinishedUnits,
  });

  const topProd = [...productsAfterSales].sort(
    (a, b) => (b.lastMonthRevenue ?? 0) - (a.lastMonthRevenue ?? 0)
  )[0];
  const topProductSummary = topProd
    ? `主力营收产品「${topProd.name}」售出 ${topProd.lastMonthSales ?? 0} ${topProd.unitLabel}，贡献营收 ¥${Math.round(topProd.lastMonthRevenue ?? 0).toLocaleString()}、毛利 ¥${Math.round(topProd.lastMonthGrossProfit ?? 0).toLocaleString()}。`
    : '本月暂无活跃产品销售记录。';

  const bestChannel = [...updatedMarketingChannels]
    .filter((c) => c.budget > 0)
    .sort((a, b) => b.lastRoas - a.lastRoas)[0];
  const marketingSummary =
    totalAdBudget > 0
      ? `总广告投入 ¥${Math.round(totalAdBudget).toLocaleString()}，带来 ${totalAdOrders} 笔转化订单；最优渠道为「${bestChannel?.name ?? '-'}」（ROAS ${bestChannel?.lastRoas.toFixed(2) ?? '0.00'}）。`
      : '本月广告投放预算为 ¥0，主要依赖自然客流、老客复购与渠道订单。';

  const inventorySummary = `本月产出 ${totalUnitsProduced}，售出 ${totalUnitsSold}，缺货流失 ${totalStockoutUnits}；期末成品库存 ${endingFinishedUnits} ${industry.unitLabel}（账面 ¥${Math.round(accounting.balanceSheet.finishedGoodsInventory).toLocaleString()}），产能利用率 ${(capacityUtilization * 100).toFixed(0)}%。`;

  const formulaSnapshot = {
    month,
    marketTotalDemand: state.observation.marketDemandTotal,
    macroIndex: state.observation.macroEconomyIndex,
    seasonalIndex: state.observation.seasonalMultiplier,
    avgCompanyPrice,
    avgCompetitorPrice: avgCompPrice,
    priceElasticityEffect: round2(elasticitySum / Math.max(1, activeProducts.length)),
    qualityScore: avgQuality,
    brandAwareness: nextBrand,
    adEffectiveScore: round2(adBoostGlobal),
    channelMultiplier: round2(channelDemandMultiplier),
    competitionIntensity,
    staffEfficiency: avgStaffEfficiency,
    effectiveCapacity,
    materialAvailableUnits: Math.round(
      availableOnHandRawMat / Math.max(1, industry.rawMaterialUnitValue)
    ),
    unitsProduced: totalUnitsProduced,
    demandGenerated: totalDemandGenerated,
    unitsSold: totalUnitsSold,
    stockoutUnits: totalStockoutUnits,
    valuationBreakdown: valHealth.breakdown,
  };

  const report: MonthlyReport = {
    month,
    revenue: accounting.incomeStatement.revenue,
    netProfit: accounting.incomeStatement.netProfit,
    cashChange: accounting.cashFlowStatement.netCashChange,
    endingCash: accounting.balanceSheet.cash,
    valuation: valHealth.valuation,
    marketShare: shareResult.playerShare,
    healthScore: valHealth.healthScore,
    totalUnitsSold,
    totalStockoutUnits,
    capacityUtilization,
    customerSatisfaction: nextSatisfaction,
    brandAwareness: nextBrand,
    topProductSummary,
    marketingSummary,
    inventorySummary,
    riskSummary: advisorOut.riskSummary,
    advisories: advisorOut.advisories,
    recommendedCourseIds: advisorOut.recommendedCourseIds,
    incomeStatement: accounting.incomeStatement,
    balanceSheet: accounting.balanceSheet,
    cashFlowStatement: accounting.cashFlowStatement,
    metrics: accounting.metrics,
    formulaSnapshot,
  };

  // =========================================================================
  // 8. 破产判定与进入下一个经营月（生成下月观察、事件与 CRM 询单）
  // =========================================================================
  const nextMonth = month + 1;
  const nextModifiers = state.activeModifiers
    .map((m) => ({ ...m, remainingMonths: m.remainingMonths - 1 }))
    .filter((m) => m.remainingMonths > 0);

  const isInsolvent =
    accounting.balanceSheet.cash < -50000 ||
    (accounting.balanceSheet.cash < 0 && accounting.balanceSheet.totalEquity < 0);

  const nextObs = generateMarketObservation({
    industryId: state.config.industryId,
    difficulty: state.config.difficulty,
    month: nextMonth,
    rngState: rng,
  });
  rng = nextObs.nextRngState;
  if (evolved.newsItems.length > 0) {
    nextObs.observation.industryNews = [
      ...evolved.newsItems,
      ...nextObs.observation.industryNews,
    ].slice(0, 4);
  }

  const nextCrm = generateMonthlyCrmOrders({
    products: productsAfterSales,
    month: nextMonth,
    industryId: state.config.industryId,
    rngState: rng,
  });
  rng = nextCrm.nextRngState;

  const updatedState: GameState = {
    ...state,
    updatedAt: new Date().toISOString(),
    saveName: `${state.config.companyName} · 第${isInsolvent ? month : nextMonth}月`,
    rngState: rng,
    month: isInsolvent ? month : nextMonth,
    phase: isInsolvent ? 'settle' : 'observe',
    settledMonths: [...state.settledMonths, month],

    cash: accounting.balanceSheet.cash,
    paidInCapital: accounting.balanceSheet.paidInCapital,
    retainedEarnings: accounting.balanceSheet.retainedEarnings,
    rawMaterialInventoryValue: accounting.balanceSheet.rawMaterialInventory,
    rawMaterialQualityAvg: nextRawMatQuality,

    brandAwareness: nextBrand,
    customerSatisfaction: nextSatisfaction,
    repeatPurchaseRate: nextRepeatRate,
    churnRate: nextChurnRate,
    marketShare: shareResult.playerShare,
    valuation: valHealth.valuation,
    healthScore: valHealth.healthScore,

    products: productsAfterSales,
    suppliers: updatedSuppliers,
    pendingMaterials: remainingPendingMat,
    equipment: updatedEquipment,
    staff: updatedStaff,
    marketingChannels: updatedMarketingChannels,
    crmOrders: isInsolvent ? updatedCrmOrders : nextCrm.orders,
    receivables: keptReceivables,
    payables: keptPayables,
    competitors: shareResult.competitors,
    loans: updatedLoans,

    observation: isInsolvent ? state.observation : nextObs.observation,
    activeEvents: [],
    activeModifiers: nextModifiers,

    currentMonthCapex: 0,
    currentMonthRdInvestment: 0,
    currentMonthFinancingInflow: 0,
    currentMonthEventCashDelta: 0,

    reports: [...state.reports, report],
    latestIncomeStatement: accounting.incomeStatement,
    latestBalanceSheet: accounting.balanceSheet,
    latestCashFlowStatement: accounting.cashFlowStatement,
    latestMetrics: accounting.metrics,
    latestFormulaSnapshot: formulaSnapshot,

    bankrupt: isInsolvent,
    goalAchieved:
      state.goalAchieved ||
      (state.config.targetMonths > 0 &&
        month >= state.config.targetMonths &&
        !isInsolvent &&
        accounting.balanceSheet.cash > 0),
  };

  if (isInsolvent) {
    updatedState.postMortem = buildBankruptcyPostMortem(
      updatedState,
      accounting.balanceSheet.totalEquity < 0
        ? '企业资不抵债且账面现金耗尽，无法继续履行员工工资与债务兑付义务。'
        : '企业现金流深度透支超过信用底线（低于 -¥50,000），资金链断裂。'
    );
  } else {
    const nextEv = drawMonthlyEvents(updatedState);
    updatedState.activeEvents = nextEv.events;
    updatedState.rngState = nextEv.nextRngState;
  }

  return updatedState;
}
