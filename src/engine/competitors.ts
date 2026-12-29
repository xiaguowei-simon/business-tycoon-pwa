import { Competitor, DifficultyLevel, IndustryDefinition } from '../types/game';
import { clamp, round2 } from './formulas';
import { nextRange } from './rng';

const NEW_ENTRANT_PREFIXES = ['星辰', '华盛', '领航', '智造', '极光', '远景', '宏图', '新锐'];
const NEW_ENTRANT_SUFFIXES = ['实业', '科技', '品牌管理', '贸易', '优选', '工坊'];

/**
 * 竞争对手每月自适应演进引擎
 * - 响应玩家的定价策略与市场份额变化
 * - 动态调整价格、品质、广告投入与经营策略
 * - 支持竞争对手在亏损/份额过低时退出市场，或在市场景气时出现新进入者（维持 3-8 家范围）
 */
export function evolveCompetitors(params: {
  competitors: Competitor[];
  industry: IndustryDefinition;
  playerAvgPrice: number;
  playerQuality: number;
  playerBrand: number;
  playerMarketShare: number;
  macroIndex: number;
  difficulty: DifficultyLevel;
  month: number;
  rngState: number;
}): {
  competitors: Competitor[];
  newsItems: Array<{
    id: string;
    headline: string;
    impactSummary: string;
    sentiment: 'positive' | 'neutral' | 'negative';
  }>;
  nextRngState: number;
} {
  let rng = params.rngState;
  const newsItems: Array<{
    id: string;
    headline: string;
    impactSummary: string;
    sentiment: 'positive' | 'neutral' | 'negative';
  }> = [];

  const diffAggression =
    params.difficulty === 'challenge'
      ? 1.25
      : params.difficulty === 'hard'
        ? 1.15
        : params.difficulty === 'normal'
          ? 1.0
          : params.difficulty === 'easy'
            ? 0.85
            : 0.72;

  const baseIndustryPrice =
    params.industry.defaultProducts.reduce((s, p) => s + p.price, 0) /
    Math.max(1, params.industry.defaultProducts.length);

  const updated: Competitor[] = params.competitors.map((comp) => {
    if (!comp.active) return comp;

    const r1 = nextRange(rng, -1, 1);
    rng = r1.nextState;
    const r2 = nextRange(rng, 0, 1);
    rng = r2.nextState;

    let priceIndex = comp.priceIndex;
    let quality = comp.quality;
    let brandStrength = comp.brandStrength;
    let adSpendLevel = comp.adSpendLevel;
    let strategy = comp.strategy;
    let lastMoveNote = '维持既有市场节奏';

    // 如果玩家抢占份额过高，对手更倾向发起价格战或品牌攻势
    if (params.playerMarketShare > 0.28 && r2.value < 0.35 * diffAggression) {
      if (comp.positioning === 'value' || r1.value < 0) {
        strategy = 'price_war';
        priceIndex = clamp(priceIndex - 0.04 * diffAggression, 0.76, 1.38);
        adSpendLevel = 'high';
        lastMoveNote = '发起促销降价以争夺客源';
      } else {
        strategy = 'brand_push';
        brandStrength = clamp(brandStrength + 2.4 * diffAggression, 20, 96);
        adSpendLevel = 'high';
        lastMoveNote = '加大品牌广告投放，抬高获客门槛';
      }
    } else if (comp.strategy === 'price_war') {
      // 价格战不可无限持续，一定概率回调稳利润
      if (r2.value < 0.35) {
        strategy = 'steady';
        priceIndex = clamp(priceIndex + 0.03, 0.8, 1.35);
        adSpendLevel = 'medium';
        lastMoveNote = '结束低价促销，回调售价修复毛利';
      } else {
        priceIndex = clamp(priceIndex - 0.015, 0.76, 1.35);
        lastMoveNote = '延续低价走量策略';
      }
    } else if (comp.strategy === 'quality_leader') {
      quality = clamp(quality + (r1.value > -0.2 ? 1.1 * diffAggression : -0.3), 45, 97);
      priceIndex = clamp(priceIndex + 0.008, 0.9, 1.42);
      lastMoveNote = '升级产品工艺与材料标准';
    } else if (comp.strategy === 'brand_push') {
      brandStrength = clamp(brandStrength + 1.5 * diffAggression, 25, 96);
      adSpendLevel = r2.value > 0.3 ? 'high' : 'medium';
      lastMoveNote = '持续投放社交媒体与展会曝光';
    } else {
      // 常规微调
      priceIndex = clamp(priceIndex + r1.value * 0.025, 0.8, 1.38);
      quality = clamp(quality + (r2.value > 0.55 ? 0.7 : -0.2), 40, 95);
      adSpendLevel = r2.value > 0.72 ? 'high' : r2.value > 0.28 ? 'medium' : 'low';
      lastMoveNote = r1.value < -0.35 ? '微调售价贴近市场均价' : '保持稳健运营';
    }

    const avgPrice = round2(baseIndustryPrice * priceIndex);
    return {
      ...comp,
      priceIndex: round2(priceIndex),
      avgPrice,
      quality: round2(quality),
      brandStrength: round2(brandStrength),
      adSpendLevel,
      strategy,
      lastMoveNote,
    };
  });

  // 市场退出机制：保留至少 3 家活跃对手
  const activeCount = updated.filter((c) => c.active).length;
  if (activeCount > 3 && params.month >= 4) {
    const weakest = updated
      .filter((c) => c.active)
      .sort((a, b) => a.marketShare - b.marketShare)[0];
    const exitRoll = nextRange(rng, 0, 1);
    rng = exitRoll.nextState;
    if (weakest && weakest.marketShare < 0.055 && exitRoll.value < 0.32) {
      weakest.active = false;
      weakest.marketShare = 0;
      weakest.lastMoveNote = '因资金与份额持续下滑退出本市场';
      newsItems.push({
        id: `comp-exit-${params.month}-${weakest.id}`,
        headline: `竞争对手「${weakest.name}」宣布退出市场`,
        impactSummary: '市场集中度小幅提升，剩余企业可争夺其原有客户。',
        sentiment: 'positive',
      });
    }
  }

  // 新进入者机制：市场景气或玩家高份额时可能涌入新玩家（上限 8 家活跃）
  const activeNow = updated.filter((c) => c.active).length;
  const entryRoll = nextRange(rng, 0, 1);
  rng = entryRoll.nextState;
  const entryThreshold =
    (params.macroIndex > 1.04 || params.playerMarketShare > 0.3)
      ? 0.14 * diffAggression
      : 0.05 * diffAggression;

  if (activeNow < 8 && params.month >= 3 && entryRoll.value < entryThreshold) {
    const pIdx = Math.floor(Math.abs(entryRoll.value * 1000)) % NEW_ENTRANT_PREFIXES.length;
    const sIdx = (params.month + activeNow) % NEW_ENTRANT_SUFFIXES.length;
    const newName = `${NEW_ENTRANT_PREFIXES[pIdx]}${NEW_ENTRANT_SUFFIXES[sIdx]}`;
    const newComp: Competitor = {
      id: `comp-new-${params.month}-${activeNow}`,
      name: newName,
      positioning: params.playerAvgPrice > baseIndustryPrice ? 'value' : 'niche',
      priceIndex: params.playerAvgPrice > baseIndustryPrice ? 0.88 : 1.08,
      avgPrice: round2(baseIndustryPrice * (params.playerAvgPrice > baseIndustryPrice ? 0.88 : 1.08)),
      quality: round2(clamp(params.playerQuality - 4 + diffAggression * 5, 55, 88)),
      brandStrength: round2(clamp(28 + diffAggression * 10, 25, 55)),
      adSpendLevel: 'high',
      marketShare: 0.07,
      strategy: params.playerAvgPrice > baseIndustryPrice ? 'price_war' : 'niche_focus',
      active: true,
      lastMoveNote: '携带资本新进入该赛道并强势获客',
    };
    updated.push(newComp);
    newsItems.push({
      id: `comp-enter-${params.month}-${newComp.id}`,
      headline: `新竞争对手「${newComp.name}」强势切入行业`,
      impactSummary: `主打${newComp.positioning === 'value' ? '高性价比低价切入' : '细分差异化定位'}，建议关注定价与客户留存。`,
      sentiment: 'negative',
    });
  }

  return {
    competitors: updated,
    newsItems,
    nextRngState: rng,
  };
}

/** 重新归一化玩家与所有活跃竞争对手的市场份额 */
export function recalculateMarketShares(params: {
  playerScore: number;
  competitors: Competitor[];
}): {
  playerShare: number;
  competitors: Competitor[];
} {
  const active = params.competitors.filter((c) => c.active);
  const compScores = active.map((c) => {
    const adBonus = c.adSpendLevel === 'high' ? 1.25 : c.adSpendLevel === 'medium' ? 1.0 : 0.78;
    const priceAppeal = clamp(1.15 / Math.max(0.7, c.priceIndex), 0.75, 1.45);
    return {
      id: c.id,
      score: Math.max(5, (c.quality * 0.45 + c.brandStrength * 0.55) * adBonus * priceAppeal),
    };
  });

  const totalCompScore = compScores.reduce((s, item) => s + item.score, 0);
  const totalScore = Math.max(1, params.playerScore + totalCompScore);
  const playerShare = round2(clamp(params.playerScore / totalScore, 0.01, 0.72));
  const remainingShare = Math.max(0.01, 1 - playerShare);

  const scoreMap = new Map(compScores.map((x) => [x.id, x.score]));
  const updated = params.competitors.map((c) => {
    if (!c.active) return { ...c, marketShare: 0 };
    const s = scoreMap.get(c.id) ?? 10;
    const share = totalCompScore > 0 ? round2((s / totalCompScore) * remainingShare) : 0;
    return { ...c, marketShare: share };
  });

  return { playerShare, competitors: updated };
}
