import { GameState, SavePayload, SaveSlotMeta } from '../types/game';
import { CURRENT_SCHEMA_VERSION, createInitialGameState } from '../engine/initialState';
import { INDUSTRIES } from '../data/industries';

const DB_NAME = 'business-tycoon-lab-db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const FALLBACK_KEY = 'business-tycoon-lab-saves-v2';

export const AUTO_SAVE_SLOT_ID = 'slot-autosave';
export const MANUAL_SLOT_IDS = Array.from({ length: 10 }, (_, idx) => `slot-${idx + 1}`);
export const ALL_SLOT_IDS = [AUTO_SAVE_SLOT_ID, ...MANUAL_SLOT_IDS];

function hasIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'meta.slotId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function readFallbackMap(): Record<string, SavePayload> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, SavePayload>;
  } catch {
    return {};
  }
}

function writeFallbackMap(map: Record<string, SavePayload>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(map));
  } catch {
    // 忽略配额限制异常
  }
}

export function extractSaveMeta(slotId: string, state: GameState): SaveSlotMeta {
  return {
    slotId,
    saveName: state.saveName || `${state.config.companyName} · 第${state.month}月`,
    companyName: state.config.companyName,
    industryId: state.config.industryId,
    month: state.month,
    cash: state.cash,
    valuation: state.valuation,
    difficulty: state.config.difficulty,
    gameMode: state.config.gameMode,
    updatedAt: state.updatedAt || new Date().toISOString(),
    isAutoSave: slotId === AUTO_SAVE_SLOT_ID,
    schemaVersion: state.schemaVersion || CURRENT_SCHEMA_VERSION,
    bankrupt: state.bankrupt,
  };
}

/**
 * 存档版本迁移与异常字段自动修复恢复
 * 保证旧版本存档或部分字段缺失/损坏的 JSON 也能安全加载。
 */
export function migrateAndRecoverGameState(rawInput: unknown): {
  state: GameState;
  recovered: boolean;
  warnings: string[];
} {
  const warnings: string[] = [];
  if (!rawInput || typeof rawInput !== 'object') {
    throw new Error('存档内容不是有效的 JSON 对象');
  }

  // 兼容直接导出 GameState 或包装后的 SavePayload
  const candidate =
    'state' in (rawInput as Record<string, unknown>) &&
    (rawInput as Record<string, unknown>).state &&
    typeof (rawInput as Record<string, unknown>).state === 'object'
      ? ((rawInput as Record<string, unknown>).state as Partial<GameState>)
      : (rawInput as Partial<GameState>);

  const industryId =
    candidate.config?.industryId && candidate.config.industryId in INDUSTRIES
      ? candidate.config.industryId
      : 'fenestration';

  if (candidate.config?.industryId && !(candidate.config.industryId in INDUSTRIES)) {
    warnings.push(`未知行业「${candidate.config.industryId}」，已自动恢复为门窗制造工厂模板。`);
  }

  const freshBaseline = createInitialGameState({
    companyName: candidate.config?.companyName || '恢复企业',
    industryId,
    scale: candidate.config?.scale ?? 'small',
    initialCash: candidate.config?.initialCash ?? 500000,
    difficulty: candidate.config?.difficulty ?? 'normal',
    gameMode: candidate.config?.gameMode ?? 'sandbox_career',
    seed: candidate.config?.seed ?? 202601,
  });

  let recovered = false;

  // v1 -> v2 迁移：补齐 settledMonths、activeModifiers、completedCourseIds、formulaSnapshot 等字段
  if (!candidate.schemaVersion || candidate.schemaVersion < CURRENT_SCHEMA_VERSION) {
    warnings.push(`已将存档从 v${candidate.schemaVersion ?? 1} 自动迁移至 v${CURRENT_SCHEMA_VERSION}。`);
    recovered = true;
  }

  const merged: GameState = {
    ...freshBaseline,
    ...candidate,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    config: {
      ...freshBaseline.config,
      ...(candidate.config ?? {}),
      industryId,
    },
    settledMonths: Array.isArray(candidate.settledMonths) ? candidate.settledMonths : [],
    products:
      Array.isArray(candidate.products) && candidate.products.length > 0
        ? candidate.products
        : freshBaseline.products,
    suppliers:
      Array.isArray(candidate.suppliers) && candidate.suppliers.length > 0
        ? candidate.suppliers
        : freshBaseline.suppliers,
    equipment: Array.isArray(candidate.equipment) ? candidate.equipment : freshBaseline.equipment,
    staff:
      Array.isArray(candidate.staff) && candidate.staff.length > 0
        ? candidate.staff
        : freshBaseline.staff,
    marketingChannels:
      Array.isArray(candidate.marketingChannels) && candidate.marketingChannels.length > 0
        ? candidate.marketingChannels
        : freshBaseline.marketingChannels,
    salesChannels:
      Array.isArray(candidate.salesChannels) && candidate.salesChannels.length > 0
        ? candidate.salesChannels
        : freshBaseline.salesChannels,
    competitors:
      Array.isArray(candidate.competitors) && candidate.competitors.length > 0
        ? candidate.competitors
        : freshBaseline.competitors,
    crmOrders: Array.isArray(candidate.crmOrders) ? candidate.crmOrders : freshBaseline.crmOrders,
    receivables: Array.isArray(candidate.receivables) ? candidate.receivables : [],
    payables: Array.isArray(candidate.payables) ? candidate.payables : [],
    loans: Array.isArray(candidate.loans) ? candidate.loans : [],
    equityRounds: Array.isArray(candidate.equityRounds) ? candidate.equityRounds : [],
    pendingMaterials: Array.isArray(candidate.pendingMaterials) ? candidate.pendingMaterials : [],
    activeEvents: Array.isArray(candidate.activeEvents) ? candidate.activeEvents : [],
    eventHistory: Array.isArray(candidate.eventHistory) ? candidate.eventHistory : [],
    activeModifiers: Array.isArray(candidate.activeModifiers) ? candidate.activeModifiers : [],
    reports: Array.isArray(candidate.reports) ? candidate.reports : [],
    completedCourseIds: Array.isArray(candidate.completedCourseIds)
      ? candidate.completedCourseIds
      : [],
    latestIncomeStatement: candidate.latestIncomeStatement ?? freshBaseline.latestIncomeStatement,
    latestBalanceSheet: candidate.latestBalanceSheet ?? freshBaseline.latestBalanceSheet,
    latestCashFlowStatement:
      candidate.latestCashFlowStatement ?? freshBaseline.latestCashFlowStatement,
    latestMetrics: candidate.latestMetrics ?? freshBaseline.latestMetrics,
    latestFormulaSnapshot: candidate.latestFormulaSnapshot ?? freshBaseline.latestFormulaSnapshot,
    observation: candidate.observation ?? freshBaseline.observation,
    materialPlan: candidate.materialPlan ?? freshBaseline.materialPlan,
  };

  if (!Number.isFinite(merged.cash)) {
    merged.cash = freshBaseline.cash;
    recovered = true;
    warnings.push('检测到异常现金数值，已重置为基线值。');
  }
  if (!Number.isFinite(merged.month) || merged.month < 1) {
    merged.month = 1;
    recovered = true;
    warnings.push('检测到异常月份编号，已修复为第 1 月。');
  }

  return { state: merged, recovered, warnings };
}

export async function saveGameToSlot(
  slotId: string,
  state: GameState,
  customName?: string
): Promise<SaveSlotMeta> {
  const stampedState: GameState = {
    ...state,
    saveName: customName?.trim() || state.saveName || `${state.config.companyName} · 第${state.month}月`,
    updatedAt: new Date().toISOString(),
    schemaVersion: CURRENT_SCHEMA_VERSION,
  };
  const meta = extractSaveMeta(slotId, stampedState);
  const payload: SavePayload = { meta, state: stampedState };

  if (!hasIndexedDB()) {
    const map = readFallbackMap();
    map[slotId] = payload;
    writeFallbackMap(map);
    return meta;
  }

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(payload);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    const map = readFallbackMap();
    map[slotId] = payload;
    writeFallbackMap(map);
  }
  return meta;
}

export async function loadGameFromSlot(
  slotId: string
): Promise<{ payload: SavePayload; recovered: boolean; warnings: string[] } | null> {
  let rawPayload: SavePayload | undefined;

  if (hasIndexedDB()) {
    try {
      const db = await openDatabase();
      rawPayload = await new Promise<SavePayload | undefined>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(slotId);
        req.onsuccess = () => resolve(req.result as SavePayload | undefined);
        req.onerror = () => reject(req.error);
      });
      db.close();
    } catch {
      rawPayload = readFallbackMap()[slotId];
    }
  } else {
    rawPayload = readFallbackMap()[slotId];
  }

  if (!rawPayload) return null;
  const migrated = migrateAndRecoverGameState(rawPayload);
  return {
    payload: {
      meta: extractSaveMeta(slotId, migrated.state),
      state: migrated.state,
    },
    recovered: migrated.recovered,
    warnings: migrated.warnings,
  };
}

export async function listSaveSlots(): Promise<SaveSlotMeta[]> {
  let allPayloads: SavePayload[] = [];

  if (hasIndexedDB()) {
    try {
      const db = await openDatabase();
      allPayloads = await new Promise<SavePayload[]>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve((req.result as SavePayload[]) || []);
        req.onerror = () => reject(req.error);
      });
      db.close();
    } catch {
      allPayloads = Object.values(readFallbackMap());
    }
  } else {
    allPayloads = Object.values(readFallbackMap());
  }

  return allPayloads
    .map((p) => p.meta)
    .filter(Boolean)
    .sort((a, b) => {
      if (a.isAutoSave) return -1;
      if (b.isAutoSave) return 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

export async function deleteSaveSlot(slotId: string): Promise<void> {
  if (hasIndexedDB()) {
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(slotId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch {
      // 同步清理 fallback
    }
  }
  const map = readFallbackMap();
  delete map[slotId];
  writeFallbackMap(map);
}

export async function renameSaveSlot(slotId: string, newName: string): Promise<SaveSlotMeta | null> {
  const loaded = await loadGameFromSlot(slotId);
  if (!loaded) return null;
  return saveGameToSlot(slotId, loaded.payload.state, newName.trim());
}

export function exportGameStateToJson(state: GameState): string {
  const payload: SavePayload = {
    meta: extractSaveMeta(state.saveId || 'export', state),
    state: { ...state, schemaVersion: CURRENT_SCHEMA_VERSION },
  };
  return JSON.stringify(payload, null, 2);
}

export function importGameStateFromJson(jsonText: string): {
  state: GameState;
  recovered: boolean;
  warnings: string[];
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    // 尝试提取 JSON 主体做异常存档容错恢复
    const start = jsonText.indexOf('{');
    const end = jsonText.lastIndexOf('}');
    if (start >= 0 && end > start) {
      parsed = JSON.parse(jsonText.slice(start, end + 1));
    } else {
      throw new Error('JSON 格式损坏，无法解析有效存档结构');
    }
  }
  return migrateAndRecoverGameState(parsed);
}
