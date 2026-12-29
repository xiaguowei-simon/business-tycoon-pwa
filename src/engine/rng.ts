/**
 * 可复现伪随机数生成器（Mulberry32）
 * 所有随机波动、事件抽样与竞争对手策略变化均通过此 RNG 生成，
 * 确保相同种子 + 相同决策可 100% 复盘与单元测试验证。
 */
export interface RngStep<T> {
  value: T;
  nextState: number;
}

export function normalizeSeed(seed: number): number {
  const n = Math.floor(Math.abs(seed)) >>> 0;
  return n === 0 ? 123456789 : n;
}

/** 生成 [0, 1) 区间均匀分布浮点数 */
export function nextRandom(state: number): RngStep<number> {
  let t = (state + 0x6d2b79f5) >>> 0;
  let x = Math.imul(t ^ (t >>> 15), 1 | t);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  const value = ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  return { value, nextState: t };
}

/** 生成 [min, max] 区间均匀分布浮点数 */
export function nextRange(state: number, min: number, max: number): RngStep<number> {
  const step = nextRandom(state);
  return {
    value: min + (max - min) * step.value,
    nextState: step.nextState,
  };
}

/** 生成 [min, max] 区间闭区间整数 */
export function nextInt(state: number, min: number, max: number): RngStep<number> {
  const step = nextRandom(state);
  const value = Math.floor(min + (max - min + 1) * step.value);
  return {
    value: Math.min(max, Math.max(min, value)),
    nextState: step.nextState,
  };
}

/** 按权重从候选列表中抽样一个元素 */
export function pickWeighted<T>(
  state: number,
  items: T[],
  getWeight: (item: T) => number
): RngStep<T | null> {
  if (items.length === 0) return { value: null, nextState: state };
  const total = items.reduce((acc, item) => acc + Math.max(0, getWeight(item)), 0);
  if (total <= 0) return { value: items[0], nextState: state };

  const step = nextRandom(state);
  let cursor = step.value * total;
  for (const item of items) {
    cursor -= Math.max(0, getWeight(item));
    if (cursor <= 0) {
      return { value: item, nextState: step.nextState };
    }
  }
  return { value: items[items.length - 1], nextState: step.nextState };
}
