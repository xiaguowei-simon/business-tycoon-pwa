import {
  AdvisoryItem,
  BankruptcyPostMortem,
  FinancialMetrics,
  GameState,
  IncomeStatement,
  MonthlyReport,
} from '../types/game';
import { round2 } from './formulas';

/**
 * 本地规则引擎经营顾问（零大模型依赖）
 * 每条建议均基于真实月份经营数据对比，给出量化依据与关联教学课程 ID。
 */
export function generateMonthlyAdvisories(params: {
  state: GameState;
  prevReport?: MonthlyReport;
  income: IncomeStatement;
  metrics: FinancialMetrics;
  endingCash: number;
  totalAdBudget: number;
  prevAdBudget: number;
  totalAdOrders: number;
  prevAdOrders: number;
  totalStockoutUnits: number;
  totalUnitsSold: number;
  capacityUtilization: number;
  finishedInventoryUnits: number;
}): {
  advisories: AdvisoryItem[];
  recommendedCourseIds: string[];
  riskSummary: string;
} {
  const advisories: AdvisoryItem[] = [];
  const recommended = new Set<string>();

  // 1. 现金流安全期检查
  if (params.metrics.cashRunwayMonths < 3 || params.endingCash < params.income.adminExpense) {
    advisories.push({
      id: 'adv-cash-critical',
      severity: 'critical',
      title: '现金流安全期告急',
      evidence: `期末现金 ¥${Math.round(params.endingCash).toLocaleString()}，按当前消耗节奏安全期仅 ${params.metrics.cashRunwayMonths.toFixed(1)} 个月。`,
      suggestion: '立即削减低效广告与非核心开支、催收应收账款、暂缓大额设备采购，必要时申请短期周转贷款或股权融资。',
      relatedCourseId: 'course-06',
    });
    recommended.add('course-06');
    recommended.add('course-14');
  } else if (params.metrics.cashRunwayMonths < 6) {
    advisories.push({
      id: 'adv-cash-warn',
      severity: 'warning',
      title: '现金储备偏紧，建议保持 6 个月以上安全垫',
      evidence: `当前现金流安全期 ${params.metrics.cashRunwayMonths.toFixed(1)} 个月，本月现金净变动 ¥${Math.round(params.endingCash - params.state.cash).toLocaleString()}。`,
      suggestion: '严控大额赊销账期订单，优先保证正向经营现金流。',
      relatedCourseId: 'course-06',
    });
    recommended.add('course-06');
  }

  // 2. 毛利率与定价诊断
  if (params.income.revenue > 0 && params.metrics.grossMargin < 0.22) {
    advisories.push({
      id: 'adv-margin-low',
      severity: 'warning',
      title: '综合毛利率偏低，盈利空间受挤压',
      evidence: `本月营收 ¥${Math.round(params.income.revenue).toLocaleString()}，营业成本 ¥${Math.round(params.income.cogs).toLocaleString()}，毛利率仅 ${(params.metrics.grossMargin * 100).toFixed(1)}%。`,
      suggestion: '检查是否过度降价促销或接受了低利润大单；可切换性价比更高的供应商、淘汰亏损品或通过品质升级支撑提价。',
      relatedCourseId: 'course-05',
    });
    recommended.add('course-05');
    recommended.add('course-08');
  } else if (params.income.revenue > 0 && params.metrics.grossMargin >= 0.42 && params.income.netProfit > 0) {
    advisories.push({
      id: 'adv-margin-healthy',
      severity: 'positive',
      title: '产品毛利结构健康',
      evidence: `本月毛利率达到 ${(params.metrics.grossMargin * 100).toFixed(1)}%，净利润 ¥${Math.round(params.income.netProfit).toLocaleString()}。`,
      suggestion: '可将部分盈余投入研发升级或高 ROAS 渠道，巩固护城河并扩大市场份额。',
      relatedCourseId: 'course-17',
    });
  }

  // 3. 广告效率边际递减诊断
  if (params.prevAdBudget > 1000 && params.totalAdBudget > params.prevAdBudget * 1.15) {
    const budgetGrowth = ((params.totalAdBudget - params.prevAdBudget) / params.prevAdBudget) * 100;
    const orderGrowth =
      params.prevAdOrders > 0
        ? ((params.totalAdOrders - params.prevAdOrders) / params.prevAdOrders) * 100
        : 0;
    if (orderGrowth < budgetGrowth * 0.45) {
      advisories.push({
        id: 'adv-ad-diminishing',
        severity: 'warning',
        title: '广告投放出现明显边际收益递减',
        evidence: `本月广告预算环比增加 ${budgetGrowth.toFixed(1)}%，但广告直接转化订单仅增长 ${orderGrowth.toFixed(1)}%。`,
        suggestion: '进入「市场营销」查看各渠道 ROAS 与 CAC，削减已超饱和拐点的渠道预算，转投私域或转化更高的渠道。',
        relatedCourseId: 'course-09',
      });
      recommended.add('course-09');
    }
  } else if (params.totalAdBudget > params.income.revenue * 0.35 && params.income.revenue > 0) {
    advisories.push({
      id: 'adv-ad-heavy',
      severity: 'warning',
      title: '营销费用占比过高',
      evidence: `本月广告预算 ¥${Math.round(params.totalAdBudget).toLocaleString()}，占总营收 ${((params.totalAdBudget / params.income.revenue) * 100).toFixed(1)}%。`,
      suggestion: '广告无法替代产品力与复购，建议优化定价竞争力并压缩低效曝光渠道。',
      relatedCourseId: 'course-09',
    });
    recommended.add('course-09');
  }

  // 4. 缺货与订单流失诊断
  if (params.totalStockoutUnits > 0 && params.totalStockoutUnits >= params.totalUnitsSold * 0.15) {
    advisories.push({
      id: 'adv-stockout',
      severity: 'warning',
      title: '库存不足导致显著订单流失',
      evidence: `本月实际成交 ${params.totalUnitsSold}，但因缺货流失了约 ${params.totalStockoutUnits} 单位潜在订单。`,
      suggestion: '提高畅销品生产/采购计划，并检查是否受限于原材料未提前采购、设备产能或生产人员不足。',
      relatedCourseId: 'course-12',
    });
    recommended.add('course-11');
    recommended.add('course-12');
  }

  // 5. 库存积压诊断
  if (
    params.finishedInventoryUnits > Math.max(80, params.totalUnitsSold * 2.8) &&
    params.totalUnitsSold > 0
  ) {
    const monthsOfCover = round2(params.finishedInventoryUnits / Math.max(1, params.totalUnitsSold));
    advisories.push({
      id: 'adv-overstock',
      severity: 'warning',
      title: '成品库存积压，占用流动资金',
      evidence: `期末成品库存 ${params.finishedInventoryUnits} 单位，按本月销量计算库存可售周期达 ${monthsOfCover} 个月，仓储费持续吞噬利润。`,
      suggestion: '下月下调滞销品排产计划，适度促销清库存回笼现金。',
      relatedCourseId: 'course-12',
    });
    recommended.add('course-12');
  }

  // 6. 资产负债率预警
  if (params.metrics.debtToAssetRatio > 0.65) {
    advisories.push({
      id: 'adv-debt-high',
      severity: 'critical',
      title: '资产负债率偏高，偿债压力增大',
      evidence: `当前资产负债率为 ${(params.metrics.debtToAssetRatio * 100).toFixed(1)}%，本月利息支出 ¥${Math.round(params.income.financeExpense).toLocaleString()}。`,
      suggestion: '避免继续新增高息贷款，优先用经营现金流偿还高息负债或引入股权融资优化资本结构。',
      relatedCourseId: 'course-14',
    });
    recommended.add('course-14');
  }

  // 7. 产能利用率诊断
  if (params.capacityUtilization > 0.92) {
    advisories.push({
      id: 'adv-cap-tight',
      severity: 'info',
      title: '产能接近满载，可评估扩产时机',
      evidence: `本月产能利用率达到 ${(params.capacityUtilization * 100).toFixed(1)}%。`,
      suggestion: '若未来 3 个月订单趋势持续向好，可在「生产与供应链」或「融资与投资」测算增购设备或升级产线的回收期。',
      relatedCourseId: 'course-18',
    });
    recommended.add('course-18');
  } else if (params.capacityUtilization < 0.35 && params.state.month >= 2) {
    advisories.push({
      id: 'adv-cap-idle',
      severity: 'info',
      title: '产能闲置明显，固定折旧摊销偏重',
      evidence: `本月产能利用率仅 ${(params.capacityUtilization * 100).toFixed(1)}%。`,
      suggestion: '通过拓展销售渠道、承接合适毛利的 B2B/工程订单或合理精简冗员来提高产能利用率。',
      relatedCourseId: 'course-13',
    });
    recommended.add('course-13');
  }

  // 8. 应收账款风险
  if (
    params.income.revenue > 0 &&
    params.state.latestBalanceSheet.accountsReceivable > params.income.revenue * 1.1
  ) {
    advisories.push({
      id: 'adv-ar-high',
      severity: 'warning',
      title: '应收账款高企，存在“纸面盈利但没现金”风险',
      evidence: `应收账款余额已超过单月营收，回款节奏慢于出货节奏。`,
      suggestion: '在「销售与客户」谈判时缩短账期或要求预付款，警惕高风险长账期大单。',
      relatedCourseId: 'course-10',
    });
    recommended.add('course-10');
  }

  // 保底正向引导
  if (advisories.length === 0) {
    advisories.push({
      id: 'adv-steady',
      severity: 'positive',
      title: '整体经营指标均衡稳健',
      evidence: `本月净利润 ¥${Math.round(params.income.netProfit).toLocaleString()}，毛利率 ${(params.metrics.grossMargin * 100).toFixed(1)}%，现金安全期 ${params.metrics.cashRunwayMonths.toFixed(1)} 个月。`,
      suggestion: '可探索新品研发、优化渠道组合或查看「商业实验室」推演下一阶段的扩张方案。',
      relatedCourseId: 'course-16',
    });
    recommended.add('course-16');
  }

  const criticalCount = advisories.filter((a) => a.severity === 'critical').length;
  const warnCount = advisories.filter((a) => a.severity === 'warning').length;
  const riskSummary =
    criticalCount > 0
      ? `存在 ${criticalCount} 项高危预警与 ${warnCount} 项经营隐患，需优先稳住现金流与偿债安全。`
      : warnCount > 0
        ? `无致命风险，但检测到 ${warnCount} 项效率/成本优化点，建议下月针对性调整。`
        : '经营状态健康，财务与市场节奏匹配良好。';

  return {
    advisories,
    recommendedCourseIds: Array.from(recommended).slice(0, 4),
    riskSummary,
  };
}

/** 生成破产复盘报告（破产后不直接结束学习，而是给出可执行的复盘分析） */
export function buildBankruptcyPostMortem(state: GameState, reason: string): BankruptcyPostMortem {
  const cumulativeRevenue = round2(
    state.reports.reduce((s, r) => s + r.revenue, 0)
  );
  const cumulativeNetProfit = round2(
    state.reports.reduce((s, r) => s + r.netProfit, 0)
  );
  const peakValuation = round2(
    Math.max(state.valuation, ...state.reports.map((r) => r.valuation))
  );

  const rootCauses: string[] = [];
  const lessons: string[] = [];
  const courses = new Set<string>(['course-06', 'course-19']);

  if (state.latestMetrics.grossMargin < 0.2) {
    rootCauses.push(
      `核心产品毛利率长期偏低（末月 ${(state.latestMetrics.grossMargin * 100).toFixed(1)}%），难以覆盖固定人工与租金。`
    );
    lessons.push('定价前必须算清“变动成本 + 固定成本摊销”，低于盈亏平衡毛利的销量越大亏得越快。');
    courses.add('course-05');
    courses.add('course-08');
  }

  if (state.latestMetrics.debtToAssetRatio > 0.7) {
    rootCauses.push(
      `杠杆率过高（资产负债率 ${(state.latestMetrics.debtToAssetRatio * 100).toFixed(1)}%），刚性还本付息压垮了现金流。`
    );
    lessons.push('贷款是双刃剑：只有当项目稳定回报高于融资成本且回款周期匹配时才适合加杠杆。');
    courses.add('course-14');
  }

  if (state.latestBalanceSheet.finishedGoodsInventory > Math.max(30000, state.latestIncomeStatement.revenue * 1.5)) {
    rootCauses.push(
      `期末积压了 ¥${Math.round(state.latestBalanceSheet.finishedGoodsInventory).toLocaleString()} 的成品库存，大量现金沉淀在仓库里。`
    );
    lessons.push('以销定产、严控库存周转率，切忌在需求未验证前大规模备货。');
    courses.add('course-12');
  }

  if (state.latestBalanceSheet.accountsReceivable > Math.max(20000, state.latestIncomeStatement.revenue)) {
    rootCauses.push(
      `应收账款高达 ¥${Math.round(state.latestBalanceSheet.accountsReceivable).toLocaleString()}，账面有收入却收不到现金。`
    );
    lessons.push('“营收 ≠ 现金”，接长账期大单前必须评估自己的流动资金安全垫。');
    courses.add('course-10');
  }

  if (rootCauses.length === 0) {
    rootCauses.push('扩张与固定费用投入节奏快于营收爬坡速度，导致账面现金耗尽。');
    lessons.push('永远为企业保留至少 3–6 个月固定支出的现金安全垫，先跑通单店/单品正现金流再扩张。');
  }

  return {
    month: state.month,
    reason,
    endingCash: state.cash,
    debtToAssetRatio: state.latestMetrics.debtToAssetRatio,
    cumulativeRevenue,
    cumulativeNetProfit,
    peakValuation,
    rootCauses,
    lessons,
    recommendedCourseIds: Array.from(courses),
  };
}
