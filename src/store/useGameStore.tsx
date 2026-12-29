import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  CrossBorderPlatformConfig,
  Equipment,
  FenestrationCostBreakdown,
  GameConfig,
  GameState,
  Loan,
  Product,
  SaveSlotMeta,
  StaffRole,
  TurnPhase,
} from '../types/game';
import { createInitialGameState } from '../engine/initialState';
import { executeMonthlySettlement, resolveBusinessEvent } from '../engine/simulation';
import {
  calculateMonthlyLoanPayment,
  clamp,
  computeFenestrationCosts,
  round2,
} from '../engine/formulas';
import {
  AUTO_SAVE_SLOT_ID,
  deleteSaveSlot,
  exportGameStateToJson,
  importGameStateFromJson,
  listSaveSlots,
  loadGameFromSlot,
  renameSaveSlot,
  saveGameToSlot,
} from '../storage/saveDb';

export type NavTab =
  | 'cockpit'
  | 'products'
  | 'supply'
  | 'hr'
  | 'marketing'
  | 'sales'
  | 'competition'
  | 'finance'
  | 'events'
  | 'reports'
  | 'lab'
  | 'academy'
  | 'saves';

export type AppScreen = 'welcome' | 'wizard' | 'app';

export interface ToastNotice {
  id: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
  message: string;
}

interface GameStoreValue {
  screen: AppScreen;
  setScreen: (screen: AppScreen) => void;
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  formulaModalOpen: boolean;
  setFormulaModalOpen: (open: boolean) => void;
  settlementModalOpen: boolean;
  setSettlementModalOpen: (open: boolean) => void;
  toasts: ToastNotice[];
  notify: (message: string, tone?: ToastNotice['tone']) => void;
  dismissToast: (id: string) => void;

  state: GameState | null;
  saves: SaveSlotMeta[];
  refreshSaves: () => Promise<void>;

  // 生命周期与存档操作
  startNewEnterprise: (config: Partial<GameConfig> & { companyName: string; industryId: GameConfig['industryId'] }) => void;
  continueAutoSave: () => Promise<void>;
  loadSlot: (slotId: string) => Promise<void>;
  saveToSlot: (slotId: string, customName?: string) => Promise<void>;
  renameSlot: (slotId: string, newName: string) => Promise<void>;
  removeSlot: (slotId: string) => Promise<void>;
  exportActiveJson: () => string | null;
  importJsonToActive: (jsonText: string) => Promise<void>;
  openStandaloneTab: (tab: 'lab' | 'academy' | 'saves') => void;

  // 回合推进
  setTurnPhase: (phase: TurnPhase) => void;
  confirmEndMonth: () => void;

  // 产品管理
  updateProduct: (productId: string, patch: Partial<Product>) => void;
  updateFenestrationSpec: (productId: string, spec: FenestrationCostBreakdown) => void;
  createNewProduct: (input: {
    name: string;
    category: string;
    positioning: Product['positioning'];
    price: number;
    materialCost: number;
    laborCost: number;
    packagingCost: number;
    logisticsCost: number;
    quality: number;
    baseDemand: number;
    rdCost: number;
  }) => void;
  upgradeProduct: (productId: string, rdCost: number) => void;
  toggleProductActive: (productId: string) => void;

  // 跨境电商平台参数
  updateCrossBorderPlatform: (
    platformId: CrossBorderPlatformConfig['id'],
    patch: Partial<CrossBorderPlatformConfig>
  ) => void;

  // 供应链与设备
  setMaterialPlan: (supplierId: string, orderValue: number) => void;
  buyEquipment: (item: Omit<Equipment, 'id' | 'bookValue' | 'condition' | 'level'>) => void;
  maintainEquipment: (equipmentId: string, cost: number) => void;
  upgradeEquipment: (equipmentId: string, cost: number) => void;
  expandFacility: (type: 'factory' | 'warehouse', cost: number) => void;

  // 人力资源
  updateStaffPlan: (
    role: StaffRole,
    patch: { targetDelta?: number; monthlySalary?: number; trainThisMonth?: boolean }
  ) => void;

  // 市场营销与销售渠道
  setMarketingBudget: (channelId: string, budget: number) => void;
  toggleSalesChannel: (channelId: string) => void;

  // CRM 销售订单
  decideCrmOrder: (orderId: string, action: 'accept' | 'reject' | 'negotiate') => void;

  // 融资与税务参数
  applyLoan: (params: {
    name: string;
    type: Loan['type'];
    principal: number;
    annualInterestRate: number;
    termMonths: number;
    repaymentMethod: Loan['repaymentMethod'];
  }) => void;
  injectShareholderCapital: (amount: number) => void;
  raiseEquityFinancing: (amount: number) => void;
  updateFinancialParams: (patch: { taxRate?: number; baseInterestRate?: number }) => void;

  // 经营事件与课程
  chooseEventOption: (eventId: string, choiceId: string) => void;
  toggleCourseCompleted: (courseId: string) => void;
}

const GameStoreContext = createContext<GameStoreValue | null>(null);

export const GameStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [screen, setScreen] = useState<AppScreen>('welcome');
  const [activeTab, setActiveTab] = useState<NavTab>('cockpit');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    const saved = localStorage.getItem('bt-theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const [formulaModalOpen, setFormulaModalOpen] = useState(false);
  const [settlementModalOpen, setSettlementModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const [state, setState] = useState<GameState | null>(null);
  const [saves, setSaves] = useState<SaveSlotMeta[]>([]);

  const notify = useCallback((message: string, tone: ToastNotice['tone'] = 'info') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // 同步深浅色主题与状态栏 theme-color
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const meta = document.getElementById('theme-color-meta');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#0C0F14' : '#F3F5F8');
    }
    try {
      localStorage.setItem('bt-theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const refreshSaves = useCallback(async () => {
    const list = await listSaveSlots();
    setSaves(list);
  }, []);

  useEffect(() => {
    refreshSaves();
  }, [refreshSaves]);

  // 自动存档：每次核心状态变化后节流写入自动存档槽位
  useEffect(() => {
    if (!state) return;
    const timer = setTimeout(() => {
      saveGameToSlot(AUTO_SAVE_SLOT_ID, state)
        .then(() => refreshSaves())
        .catch(() => {});
    }, 350);
    return () => clearTimeout(timer);
  }, [state, refreshSaves]);

  const updateState = useCallback((updater: (prev: GameState) => GameState) => {
    setState((prev) => {
      if (!prev) return prev;
      return updater(prev);
    });
  }, []);

  const startNewEnterprise = useCallback(
    (config: Partial<GameConfig> & { companyName: string; industryId: GameConfig['industryId'] }) => {
      const fresh = createInitialGameState(config);
      setState(fresh);
      setScreen('app');
      setActiveTab('cockpit');
      notify(`已创建企业「${fresh.config.companyName}」，祝经营顺利！`, 'success');
    },
    [notify]
  );

  const continueAutoSave = useCallback(async () => {
    const loaded = await loadGameFromSlot(AUTO_SAVE_SLOT_ID);
    if (!loaded) {
      notify('暂无自动存档，请先创建一家新企业。', 'warning');
      return;
    }
    setState(loaded.payload.state);
    setScreen('app');
    setActiveTab('cockpit');
    if (loaded.warnings.length > 0) {
      notify(loaded.warnings[0], 'warning');
    } else {
      notify(`已恢复「${loaded.payload.state.config.companyName}」第 ${loaded.payload.state.month} 月进度。`, 'success');
    }
  }, [notify]);

  const loadSlot = useCallback(
    async (slotId: string) => {
      const loaded = await loadGameFromSlot(slotId);
      if (!loaded) {
        notify('该存档槽位为空。', 'warning');
        return;
      }
      setState(loaded.payload.state);
      setScreen('app');
      setActiveTab('cockpit');
      notify(`已加载存档「${loaded.payload.meta.saveName}」。`, 'success');
    },
    [notify]
  );

  const saveToSlot = useCallback(
    async (slotId: string, customName?: string) => {
      if (!state) return;
      const meta = await saveGameToSlot(slotId, state, customName);
      await refreshSaves();
      notify(`已保存至槽位：${meta.saveName}`, 'success');
    },
    [state, refreshSaves, notify]
  );

  const renameSlot = useCallback(
    async (slotId: string, newName: string) => {
      const updated = await renameSaveSlot(slotId, newName);
      await refreshSaves();
      if (updated) notify(`存档已重命名为「${updated.saveName}」`, 'success');
    },
    [refreshSaves, notify]
  );

  const removeSlot = useCallback(
    async (slotId: string) => {
      await deleteSaveSlot(slotId);
      await refreshSaves();
      notify('已删除该存档槽位。', 'info');
    },
    [refreshSaves, notify]
  );

  const exportActiveJson = useCallback(() => {
    if (!state) return null;
    return exportGameStateToJson(state);
  }, [state]);

  const importJsonToActive = useCallback(
    async (jsonText: string) => {
      try {
        const res = importGameStateFromJson(jsonText);
        setState(res.state);
        await saveGameToSlot(AUTO_SAVE_SLOT_ID, res.state);
        await refreshSaves();
        setScreen('app');
        setActiveTab('cockpit');
        notify(
          res.recovered
            ? `存档已恢复并加载（${res.warnings.join('；')}）`
            : `已成功导入「${res.state.config.companyName}」存档！`,
          res.recovered ? 'warning' : 'success'
        );
      } catch (err) {
        notify(err instanceof Error ? err.message : '导入失败：无效的 JSON 文件', 'danger');
      }
    },
    [refreshSaves, notify]
  );

  const openStandaloneTab = useCallback(
    (tab: 'lab' | 'academy' | 'saves') => {
      setActiveTab(tab);
      setScreen('app');
    },
    []
  );

  const setTurnPhase = useCallback(
    (phase: TurnPhase) => {
      updateState((prev) => ({ ...prev, phase }));
    },
    [updateState]
  );

  const confirmEndMonth = useCallback(() => {
    setState((prev) => {
      if (!prev) return prev;
      if (prev.settledMonths.includes(prev.month)) {
        notify(`第 ${prev.month} 月已完成结算，已防止重复结算。`, 'warning');
        return prev;
      }
      const next = executeMonthlySettlement(prev);
      setSettlementModalOpen(false);
      if (next.bankrupt) {
        notify('资金链断裂，企业进入破产复盘界面。', 'danger');
        setActiveTab('reports');
      } else {
        const lastReport = next.reports[next.reports.length - 1];
        notify(
          `第 ${lastReport.month} 月结算完成：净利润 ¥${Math.round(lastReport.netProfit).toLocaleString()}，期末现金 ¥${Math.round(lastReport.endingCash).toLocaleString()}`,
          lastReport.netProfit >= 0 ? 'success' : 'warning'
        );
      }
      return next;
    });
  }, [notify]);

  const updateProduct = useCallback(
    (productId: string, patch: Partial<Product>) => {
      updateState((prev) => ({
        ...prev,
        phase: prev.phase === 'observe' ? 'decide' : prev.phase,
        products: prev.products.map((p) => (p.id === productId ? { ...p, ...patch } : p)),
      }));
    },
    [updateState]
  );

  const updateFenestrationSpec = useCallback(
    (productId: string, spec: FenestrationCostBreakdown) => {
      const c = computeFenestrationCosts(spec);
      updateState((prev) => ({
        ...prev,
        phase: 'decide',
        products: prev.products.map((p) =>
          p.id === productId
            ? {
                ...p,
                fenestrationSpec: spec,
                materialCost: c.materialCostPerSqm,
                laborCost: c.laborCostPerSqm,
                packagingCost: c.packagingCostPerSqm,
                logisticsCost: c.logisticsCostPerSqm,
              }
            : p
        ),
      }));
    },
    [updateState]
  );

  const createNewProduct = useCallback(
    (input: {
      name: string;
      category: string;
      positioning: Product['positioning'];
      price: number;
      materialCost: number;
      laborCost: number;
      packagingCost: number;
      logisticsCost: number;
      quality: number;
      baseDemand: number;
      rdCost: number;
    }) => {
      updateState((prev) => {
        if (prev.cash < input.rdCost) {
          notify('现金不足，无法投入新品研发费用。', 'danger');
          return prev;
        }
        const unitLabel = prev.products[0]?.unitLabel ?? '件';
        const newProd: Product = {
          id: `prod-${Date.now()}`,
          name: input.name.trim() || '新研发产品',
          category: input.category.trim() || '新品系列',
          positioning: input.positioning,
          price: Math.max(1, round2(input.price)),
          materialCost: Math.max(0.5, round2(input.materialCost)),
          laborCost: Math.max(0, round2(input.laborCost)),
          packagingCost: Math.max(0, round2(input.packagingCost)),
          logisticsCost: Math.max(0, round2(input.logisticsCost)),
          quality: clamp(input.quality, 40, 96),
          baseDemand: Math.max(20, Math.round(input.baseDemand)),
          inventory: 0,
          inventoryUnitCost: round2(input.materialCost + input.laborCost * 0.65),
          productionCycleMonths: 1,
          plannedProduction: Math.max(10, Math.round(input.baseDemand * 0.6)),
          lifecycle: 'launch',
          monthsOnMarket: 1,
          active: true,
          unitLabel,
          substitutionGroup: input.category || 'custom',
        };
        notify(`新品「${newProd.name}」研发立项成功，已投入研发费 ¥${input.rdCost.toLocaleString()}。`, 'success');
        return {
          ...prev,
          phase: 'decide',
          cash: round2(prev.cash - input.rdCost),
          currentMonthRdInvestment: round2(prev.currentMonthRdInvestment + input.rdCost),
          products: [...prev.products, newProd],
        };
      });
    },
    [updateState, notify]
  );

  const upgradeProduct = useCallback(
    (productId: string, rdCost: number) => {
      updateState((prev) => {
        if (prev.cash < rdCost) {
          notify('账上现金不足以支付产品升级研发费。', 'danger');
          return prev;
        }
        const target = prev.products.find((p) => p.id === productId);
        if (!target) return prev;
        notify(`「${target.name}」升级完成：质量 +4，基准需求 +8%。`, 'success');
        return {
          ...prev,
          phase: 'decide',
          cash: round2(prev.cash - rdCost),
          currentMonthRdInvestment: round2(prev.currentMonthRdInvestment + rdCost),
          products: prev.products.map((p) =>
            p.id === productId
              ? {
                  ...p,
                  quality: round2(clamp(p.quality + 4, 30, 99)),
                  baseDemand: Math.round(p.baseDemand * 1.08),
                  lifecycle: p.lifecycle === 'decline' ? 'growth' : p.lifecycle,
                }
              : p
          ),
        };
      });
    },
    [updateState, notify]
  );

  const toggleProductActive = useCallback(
    (productId: string) => {
      updateState((prev) => {
        const activeCount = prev.products.filter((p) => p.active).length;
        const target = prev.products.find((p) => p.id === productId);
        if (!target) return prev;
        if (target.active && activeCount <= 1) {
          notify('至少需要保留 1 款在售产品。', 'warning');
          return prev;
        }
        return {
          ...prev,
          phase: 'decide',
          products: prev.products.map((p) =>
            p.id === productId ? { ...p, active: !p.active, plannedProduction: !p.active ? p.plannedProduction : 0 } : p
          ),
        };
      });
    },
    [updateState, notify]
  );

  const updateCrossBorderPlatform = useCallback(
    (platformId: CrossBorderPlatformConfig['id'], patch: Partial<CrossBorderPlatformConfig>) => {
      updateState((prev) => {
        if (!prev.crossBorderPlatforms) return prev;
        return {
          ...prev,
          phase: 'decide',
          crossBorderPlatforms: prev.crossBorderPlatforms.map((pf) =>
            pf.id === platformId ? { ...pf, ...patch } : pf
          ),
        };
      });
    },
    [updateState]
  );

  const setMaterialPlan = useCallback(
    (supplierId: string, orderValue: number) => {
      updateState((prev) => ({
        ...prev,
        phase: 'decide',
        materialPlan: { supplierId, orderValue: Math.max(0, round2(orderValue)) },
      }));
    },
    [updateState]
  );

  const buyEquipment = useCallback(
    (item: Omit<Equipment, 'id' | 'bookValue' | 'condition' | 'level'>) => {
      updateState((prev) => {
        if (prev.cash < item.purchaseCost) {
          notify('现金不足，无法购置该设备（可先在融资页申请设备融资贷款）。', 'danger');
          return prev;
        }
        const eq: Equipment = {
          ...item,
          id: `eq-${Date.now()}`,
          bookValue: item.purchaseCost,
          condition: 100,
          level: 1,
        };
        notify(`已购置「${eq.name}」，月产能提升 +${eq.capacityBonus}。`, 'success');
        return {
          ...prev,
          phase: 'decide',
          cash: round2(prev.cash - eq.purchaseCost),
          currentMonthCapex: round2(prev.currentMonthCapex + eq.purchaseCost),
          equipment: [...prev.equipment, eq],
        };
      });
    },
    [updateState, notify]
  );

  const maintainEquipment = useCallback(
    (equipmentId: string, cost: number) => {
      updateState((prev) => {
        if (prev.cash < cost) {
          notify('现金不足以支付设备保养费。', 'danger');
          return prev;
        }
        notify('设备深度保养完成，健康度恢复至 100%。', 'success');
        return {
          ...prev,
          phase: 'decide',
          cash: round2(prev.cash - cost),
          currentMonthEventCashDelta: round2(prev.currentMonthEventCashDelta - cost),
          equipment: prev.equipment.map((e) => (e.id === equipmentId ? { ...e, condition: 100 } : e)),
        };
      });
    },
    [updateState, notify]
  );

  const upgradeEquipment = useCallback(
    (equipmentId: string, cost: number) => {
      updateState((prev) => {
        if (prev.cash < cost) {
          notify('现金不足以支付设备技改升级费用。', 'danger');
          return prev;
        }
        const target = prev.equipment.find((e) => e.id === equipmentId);
        if (!target || target.level >= 5) {
          notify('该设备已达到最高升级等级。', 'info');
          return prev;
        }
        notify(`「${target.name}」升级至 Lv.${target.level + 1}，产能 +22%，效率 +5%。`, 'success');
        return {
          ...prev,
          phase: 'decide',
          cash: round2(prev.cash - cost),
          currentMonthCapex: round2(prev.currentMonthCapex + cost),
          equipment: prev.equipment.map((e) =>
            e.id === equipmentId
              ? {
                  ...e,
                  level: e.level + 1,
                  capacityBonus: Math.round(e.capacityBonus * 1.22),
                  efficiencyBonus: round2(e.efficiencyBonus + 0.05),
                  purchaseCost: round2(e.purchaseCost + cost),
                  bookValue: round2(e.bookValue + cost),
                  condition: 100,
                }
              : e
          ),
        };
      });
    },
    [updateState, notify]
  );

  const expandFacility = useCallback(
    (type: 'factory' | 'warehouse', cost: number) => {
      updateState((prev) => {
        if (prev.cash < cost) {
          notify('现金不足，无法实施本次扩建投资。', 'danger');
          return prev;
        }
        const isFactory = type === 'factory';
        const assetRecord: Equipment = {
          id: `fac-${type}-${Date.now()}`,
          name: isFactory
            ? `扩建厂房/产线配套工程 #${prev.factoryExpansionLevel + 1}`
            : `标准化仓储扩容工程 #${prev.warehouseExpansionLevel + 1}`,
          capacityBonus: isFactory ? 260 : 0,
          purchaseCost: cost,
          bookValue: cost,
          usefulLifeMonths: 96,
          monthlyMaintenance: isFactory ? 1800 : 800,
          efficiencyBonus: 1,
          condition: 100,
          level: 1,
        };
        notify(
          isFactory ? '厂房扩建完成，整体产能上限与产线协同提升！' : '仓库扩容完成，库容提升 +600 单位！',
          'success'
        );
        return {
          ...prev,
          phase: 'decide',
          cash: round2(prev.cash - cost),
          currentMonthCapex: round2(prev.currentMonthCapex + cost),
          factoryExpansionLevel: isFactory ? prev.factoryExpansionLevel + 1 : prev.factoryExpansionLevel,
          warehouseExpansionLevel: !isFactory
            ? prev.warehouseExpansionLevel + 1
            : prev.warehouseExpansionLevel,
          warehouseCapacityUnits: !isFactory
            ? prev.warehouseCapacityUnits + 600
            : prev.warehouseCapacityUnits,
          equipment: [...prev.equipment, assetRecord],
        };
      });
    },
    [updateState, notify]
  );

  const updateStaffPlan = useCallback(
    (
      role: StaffRole,
      patch: { targetDelta?: number; monthlySalary?: number; trainThisMonth?: boolean }
    ) => {
      updateState((prev) => ({
        ...prev,
        phase: 'decide',
        staff: prev.staff.map((g) => {
          if (g.role !== role) return g;
          const nextDelta =
            patch.targetDelta !== undefined
              ? Math.max(-g.count, Math.min(20, Math.round(patch.targetDelta)))
              : g.targetDelta;
          return {
            ...g,
            targetDelta: nextDelta,
            monthlySalary:
              patch.monthlySalary !== undefined
                ? Math.max(2500, Math.round(patch.monthlySalary))
                : g.monthlySalary,
            trainThisMonth:
              patch.trainThisMonth !== undefined ? patch.trainThisMonth : g.trainThisMonth,
          };
        }),
      }));
    },
    [updateState]
  );

  const setMarketingBudget = useCallback(
    (channelId: string, budget: number) => {
      updateState((prev) => ({
        ...prev,
        phase: 'decide',
        marketingChannels: prev.marketingChannels.map((c) =>
          c.id === channelId ? { ...c, budget: Math.max(0, Math.round(budget)) } : c
        ),
      }));
    },
    [updateState]
  );

  const toggleSalesChannel = useCallback(
    (channelId: string) => {
      updateState((prev) => {
        const enabledCount = prev.salesChannels.filter((c) => c.enabled).length;
        const target = prev.salesChannels.find((c) => c.id === channelId);
        if (!target) return prev;
        if (target.enabled && enabledCount <= 1) {
          notify('至少需要保持 1 个开启的销售渠道。', 'warning');
          return prev;
        }
        return {
          ...prev,
          phase: 'decide',
          salesChannels: prev.salesChannels.map((c) =>
            c.id === channelId ? { ...c, enabled: !c.enabled } : c
          ),
        };
      });
    },
    [updateState, notify]
  );

  const decideCrmOrder = useCallback(
    (orderId: string, action: 'accept' | 'reject' | 'negotiate') => {
      updateState((prev) => {
        const order = prev.crmOrders.find((o) => o.id === orderId);
        if (!order || order.status !== 'pending') return prev;

        if (action === 'accept') {
          notify(`已接受「${order.customerName}」订单（¥${Math.round(order.totalAmount).toLocaleString()}），将在本月结算时优先交付。`, 'success');
          return {
            ...prev,
            phase: 'decide',
            crmOrders: prev.crmOrders.map((o) =>
              o.id === orderId ? { ...o, status: 'accepted' } : o
            ),
          };
        }

        if (action === 'reject') {
          notify(`已拒绝「${order.customerName}」询单。`, 'info');
          return {
            ...prev,
            phase: 'decide',
            crmOrders: prev.crmOrders.map((o) =>
              o.id === orderId ? { ...o, status: 'rejected' } : o
            ),
          };
        }

        // 商务谈判：尝试提价 6% 并缩短 1 个月账期，成功概率受 closeProbability 与谈判次数影响
        if (order.negotiatedCount >= 2) {
          notify('该客户已达谈判底线，无法继续施压。', 'warning');
          return prev;
        }
        const salesEff = prev.staff.find((g) => g.role === 'sales')?.efficiency ?? 0.9;
        const successThreshold = clamp(order.closeProbability * salesEff - order.negotiatedCount * 0.25, 0.25, 0.92);
        const pseudoRoll = ((prev.rngState % 1000) / 1000 + order.negotiatedCount * 0.13) % 1;

        if (pseudoRoll <= successThreshold) {
          const nextPrice = round2(order.unitPrice * 1.06);
          const nextRecMonths = Math.max(0, order.receivableMonths - 1);
          const nextTotal = round2(nextPrice * order.quantity);
          const nextMargin = round2((nextPrice - order.estimatedUnitCost) / Math.max(1, nextPrice));
          notify(`谈判成功！「${order.customerName}」同意提价至 ¥${nextPrice} 且账期缩短至 ${nextRecMonths * 30} 天。`, 'success');
          return {
            ...prev,
            phase: 'decide',
            rngState: (prev.rngState + 9973) >>> 0,
            crmOrders: prev.crmOrders.map((o) =>
              o.id === orderId
                ? {
                    ...o,
                    unitPrice: nextPrice,
                    totalAmount: nextTotal,
                    estimatedGrossMargin: nextMargin,
                    receivableMonths: nextRecMonths,
                    paymentMethod:
                      nextRecMonths === 0
                        ? 'cod'
                        : nextRecMonths === 1
                          ? 'net30'
                          : 'net60',
                    negotiatedCount: o.negotiatedCount + 1,
                    riskTag: nextMargin >= 0.18 && nextRecMonths <= 1 ? undefined : o.riskTag,
                  }
                : o
            ),
          };
        }

        notify(`谈判破裂！「${order.customerName}」放弃了本次采购询单。`, 'warning');
        return {
          ...prev,
          phase: 'decide',
          rngState: (prev.rngState + 7919) >>> 0,
          crmOrders: prev.crmOrders.map((o) =>
            o.id === orderId ? { ...o, status: 'rejected', negotiatedCount: o.negotiatedCount + 1 } : o
          ),
        };
      });
    },
    [updateState, notify]
  );

  const applyLoan = useCallback(
    (params: {
      name: string;
      type: Loan['type'];
      principal: number;
      annualInterestRate: number;
      termMonths: number;
      repaymentMethod: Loan['repaymentMethod'];
    }) => {
      updateState((prev) => {
        const principal = Math.max(10000, round2(params.principal));
        const maxDebtCapacity = Math.max(400000, prev.valuation * 0.85);
        const currentDebt = prev.loans.reduce((s, l) => s + l.remainingPrincipal, 0);
        if (currentDebt + principal > maxDebtCapacity) {
          notify('银行风控拒绝：累计授信超过企业当前估值可承载负债上限。', 'danger');
          return prev;
        }
        const monthlyPayment = calculateMonthlyLoanPayment(
          principal,
          params.annualInterestRate,
          params.termMonths,
          params.repaymentMethod
        );
        const loan: Loan = {
          id: `loan-${Date.now()}`,
          name: params.name,
          type: params.type,
          principal,
          remainingPrincipal: principal,
          annualInterestRate: params.annualInterestRate,
          termMonths: params.termMonths,
          remainingMonths: params.termMonths,
          repaymentMethod: params.repaymentMethod,
          monthlyPayment,
          startMonth: prev.month,
          isShortTerm: params.termMonths <= 12,
        };
        notify(
          `融资到账 ¥${principal.toLocaleString()}（计入负债与筹资现金流，非营业收入），月供约 ¥${monthlyPayment.toLocaleString()}。`,
          'success'
        );
        return {
          ...prev,
          phase: 'decide',
          cash: round2(prev.cash + principal),
          currentMonthFinancingInflow: round2(prev.currentMonthFinancingInflow + principal),
          loans: [...prev.loans, loan],
        };
      });
    },
    [updateState, notify]
  );

  const injectShareholderCapital = useCallback(
    (amount: number) => {
      updateState((prev) => {
        const amt = Math.max(10000, round2(amount));
        notify(`股东追加投资 ¥${amt.toLocaleString()} 已到位（增加实收资本与现金）。`, 'success');
        return {
          ...prev,
          phase: 'decide',
          cash: round2(prev.cash + amt),
          paidInCapital: round2(prev.paidInCapital + amt),
          currentMonthFinancingInflow: round2(prev.currentMonthFinancingInflow + amt),
        };
      });
    },
    [updateState, notify]
  );

  const raiseEquityFinancing = useCallback(
    (amount: number) => {
      updateState((prev) => {
        const amt = Math.max(50000, round2(amount));
        const preMoney = Math.max(100000, round2(prev.valuation));
        const postMoney = round2(preMoney + amt);
        const dilution = round2(amt / postMoney);
        if (prev.founderOwnership * (1 - dilution) < 0.25) {
          notify('稀释后创始人持股将低于 25% 控制线，请调低本轮融资金额或先做高估值。', 'warning');
          return prev;
        }
        const roundIdx = prev.equityRounds.length + 1;
        const roundName =
          roundIdx === 1 ? '天使轮融资' : roundIdx === 2 ? 'A 轮融资' : `第 ${roundIdx} 轮战略融资`;
        notify(
          `${roundName}完成：融得 ¥${amt.toLocaleString()}，投后估值 ¥${postMoney.toLocaleString()}，稀释 ${(dilution * 100).toFixed(1)}%。`,
          'success'
        );
        return {
          ...prev,
          phase: 'decide',
          cash: round2(prev.cash + amt),
          paidInCapital: round2(prev.paidInCapital + amt),
          founderOwnership: round2(prev.founderOwnership * (1 - dilution)),
          valuation: postMoney,
          currentMonthFinancingInflow: round2(prev.currentMonthFinancingInflow + amt),
          equityRounds: [
            ...prev.equityRounds,
            {
              id: `eq-round-${Date.now()}`,
              name: roundName,
              month: prev.month,
              amountRaised: amt,
              preMoneyValuation: preMoney,
              postMoneyValuation: postMoney,
              dilutionRate: dilution,
            },
          ],
        };
      });
    },
    [updateState, notify]
  );

  const updateFinancialParams = useCallback(
    (patch: { taxRate?: number; baseInterestRate?: number }) => {
      updateState((prev) => ({
        ...prev,
        config: {
          ...prev.config,
          taxRate:
            patch.taxRate !== undefined ? clamp(patch.taxRate, 0, 0.4) : prev.config.taxRate,
          baseInterestRate:
            patch.baseInterestRate !== undefined
              ? clamp(patch.baseInterestRate, 0.01, 0.2)
              : prev.config.baseInterestRate,
        },
      }));
    },
    [updateState]
  );

  const chooseEventOption = useCallback(
    (eventId: string, choiceId: string) => {
      updateState((prev) => {
        const next = resolveBusinessEvent(prev, eventId, choiceId);
        const lastHist = next.eventHistory[next.eventHistory.length - 1];
        if (lastHist) {
          notify(`已执行决策「${lastHist.choiceLabel}」：${lastHist.summary}`, 'info');
        }
        return { ...next, phase: 'decide' };
      });
    },
    [updateState, notify]
  );

  const toggleCourseCompleted = useCallback(
    (courseId: string) => {
      updateState((prev) => {
        const exists = prev.completedCourseIds.includes(courseId);
        return {
          ...prev,
          completedCourseIds: exists
            ? prev.completedCourseIds.filter((id) => id !== courseId)
            : [...prev.completedCourseIds, courseId],
        };
      });
    },
    [updateState]
  );

  return (
    <GameStoreContext.Provider
      value={{
        screen,
        setScreen,
        activeTab,
        setActiveTab,
        theme,
        toggleTheme,
        formulaModalOpen,
        setFormulaModalOpen,
        settlementModalOpen,
        setSettlementModalOpen,
        toasts,
        notify,
        dismissToast,
        state,
        saves,
        refreshSaves,
        startNewEnterprise,
        continueAutoSave,
        loadSlot,
        saveToSlot,
        renameSlot,
        removeSlot,
        exportActiveJson,
        importJsonToActive,
        openStandaloneTab,
        setTurnPhase,
        confirmEndMonth,
        updateProduct,
        updateFenestrationSpec,
        createNewProduct,
        upgradeProduct,
        toggleProductActive,
        updateCrossBorderPlatform,
        setMaterialPlan,
        buyEquipment,
        maintainEquipment,
        upgradeEquipment,
        expandFacility,
        updateStaffPlan,
        setMarketingBudget,
        toggleSalesChannel,
        decideCrmOrder,
        applyLoan,
        injectShareholderCapital,
        raiseEquityFinancing,
        updateFinancialParams,
        chooseEventOption,
        toggleCourseCompleted,
      }}
    >
      {children}
    </GameStoreContext.Provider>
  );
};

export function useGameStore(): GameStoreValue {
  const ctx = useContext(GameStoreContext);
  if (!ctx) throw new Error('useGameStore must be used inside GameStoreProvider');
  return ctx;
}
