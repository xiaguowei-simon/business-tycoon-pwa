import React, { useState } from 'react';
import {
  ArrowUpCircle,
  Globe,
  Layers,
  Package,
  Plus,
  Power,
  Ruler,
  TrendingUp,
} from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';
import { INDUSTRIES } from '../../data/industries';
import {
  computeCrossBorderUnitEconomics,
  computeFenestrationCosts,
  computePriceElasticityFactor,
  getProductDirectUnitCost,
} from '../../engine/formulas';
import { Product } from '../../types/game';
import {
  formatMoney,
  formatPercent,
  LIFECYCLE_LABELS,
  POSITIONING_LABELS,
} from '../../utils/format';

export const ProductsView: React.FC = () => {
  const {
    state,
    updateProduct,
    updateFenestrationSpec,
    createNewProduct,
    upgradeProduct,
    toggleProductActive,
    updateCrossBorderPlatform,
  } = useGameStore();

  const [showNewForm, setShowNewForm] = useState(false);
  const [expandedFenId, setExpandedFenId] = useState<string | null>(null);
  const [cbSampleProdId, setCbSampleProdId] = useState<string>('');
  const [cbAdPerUnit, setCbAdPerUnit] = useState<number>(42);

  // 新品研发表单状态
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState('差异化新品');
  const [newPos, setNewPos] = useState<Product['positioning']>('premium');
  const [newPrice, setNewPrice] = useState(480);
  const [newMat, setNewMat] = useState(140);
  const [newLabor, setNewLabor] = useState(38);
  const [newPack, setNewPack] = useState(14);
  const [newLogi, setNewLogi] = useState(18);
  const [newQuality, setNewQuality] = useState(82);

  if (!state) return null;

  const industry = INDUSTRIES[state.config.industryId];
  const isFenestration = state.config.industryId === 'fenestration';
  const isCrossBorder = state.config.industryId === 'cross_border_ecom';

  const rankedByProfit = [...state.products].sort(
    (a, b) => (b.lastMonthGrossProfit ?? 0) - (a.lastMonthGrossProfit ?? 0)
  );

  const cbProduct =
    state.products.find((p) => p.id === cbSampleProdId) ?? state.products[0];

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    createNewProduct({
      name: newName || '研发新一代主打产品',
      category: newCat,
      positioning: newPos,
      price: newPrice,
      materialCost: newMat,
      laborCost: newLabor,
      packagingCost: newPack,
      logisticsCost: newLogi,
      quality: newQuality,
      baseDemand: Math.round(industry.baseMarketDemand * 0.14),
      rdCost: 35000,
    });
    setShowNewForm(false);
    setNewName('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">产品矩阵与定价管理</h1>
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-0.5">
            动态调价即时预览需求弹性；同替代组多款产品存在内部需求分流；支持新品研发与工艺升级。
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewForm((v) => !v)}
          className="px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 bt-press bt-hover-accent"
        >
          <Plus className="w-4 h-4" />
          研发新产品（投入 ¥35,000）
        </button>
      </div>

      {/* 研发新产品表单 */}
      {showNewForm && (
        <form onSubmit={handleCreateProduct} className="bt-panel p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">立项研发新产品（计入当月研发费用 ¥35,000）</h2>
            <span className="text-xs text-[var(--ink-muted)]">
              单件变动成本：{formatMoney(newMat + newLabor + newPack + newLogi)} · 预计毛利率：
              {formatPercent((newPrice - (newMat + newLabor + newPack + newLogi)) / Math.max(1, newPrice))}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="col-span-2">
              <label className="block text-[var(--ink-secondary)] mb-1">产品名称</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="例如：120极窄三玻系统窗 / Pro 智能旗舰款"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-canvas)] border bt-divider text-sm"
              />
            </div>
            <div>
              <label className="block text-[var(--ink-secondary)] mb-1">产品类别</label>
              <input
                type="text"
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-canvas)] border bt-divider text-sm"
              />
            </div>
            <div>
              <label className="block text-[var(--ink-secondary)] mb-1">产品定位</label>
              <select
                value={newPos}
                onChange={(e) => setNewPos(e.target.value as Product['positioning'])}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-canvas)] border bt-divider text-sm"
              >
                <option value="value">低价走量</option>
                <option value="mainstream">中端大众</option>
                <option value="premium">高端精品</option>
                <option value="niche">差异化产品</option>
              </select>
            </div>
            <div>
              <label className="block text-[var(--ink-secondary)] mb-1">目标售价 (¥)</label>
              <input
                type="number"
                min={5}
                value={newPrice}
                onChange={(e) => setNewPrice(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-canvas)] border bt-divider text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[var(--ink-secondary)] mb-1">原料成本 (¥)</label>
              <input
                type="number"
                min={1}
                value={newMat}
                onChange={(e) => setNewMat(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-canvas)] border bt-divider text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[var(--ink-secondary)] mb-1">人工+包装+物流 (¥)</label>
              <input
                type="number"
                min={0}
                value={newLabor + newPack + newLogi}
                onChange={(e) => {
                  const total = Math.max(0, Number(e.target.value));
                  setNewLabor(Math.round(total * 0.55));
                  setNewPack(Math.round(total * 0.2));
                  setNewLogi(Math.round(total * 0.25));
                }}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-canvas)] border bt-divider text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[var(--ink-secondary)] mb-1">初始质量 (40-92)</label>
              <input
                type="number"
                min={40}
                max={92}
                value={newQuality}
                onChange={(e) => setNewQuality(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg-canvas)] border bt-divider text-sm tabular-nums"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="px-4 py-2 rounded-xl text-xs font-medium bg-[var(--bg-well)] bt-press"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-xs font-semibold bg-[var(--accent)] text-white bt-press"
            >
              确认立项并扣减 ¥35,000 研发费
            </button>
          </div>
        </form>
      )}

      {/* 产品列表与实时弹性调价 */}
      <section className="bt-panel overflow-hidden">
        <div className="px-5 py-4 border-b bt-divider flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-base font-semibold">全部产品线（{state.products.length} 款）</h2>
          </div>
          <span className="text-xs text-[var(--ink-muted)]">
            计价单位：{industry.unitLabel} · 行业价格弹性：{industry.priceElasticity}
          </span>
        </div>

        <div className="divide-y bt-divider">
          {state.products.map((prod) => {
            const directCost = getProductDirectUnitCost(prod);
            const margin = (prod.price - directCost) / Math.max(1, prod.price);
            const refPrice =
              industry.defaultProducts.find((dp) => dp.id === prod.id)?.price ?? prod.price;
            const elasticity = computePriceElasticityFactor(
              prod.price,
              refPrice,
              industry.priceElasticity,
              prod.positioning,
              prod.quality,
              state.brandAwareness
            );

            return (
              <div
                key={prod.id}
                className={`p-4 sm:p-5 space-y-3 ${!prod.active ? 'opacity-60' : ''}`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-base">{prod.name}</span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-[var(--bg-well)] text-[var(--ink-secondary)]">
                        {prod.category}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] font-medium">
                        {POSITIONING_LABELS[prod.positioning]}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-[var(--bg-well)] text-[var(--ink-muted)]">
                        {LIFECYCLE_LABELS[prod.lifecycle]}
                      </span>
                      {!prod.active && (
                        <span className="text-[11px] px-2 py-0.5 rounded bg-[var(--danger-soft)] text-[var(--danger)] font-medium">
                          已停售
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--ink-secondary)] tabular-nums">
                      <span>原料 ¥{prod.materialCost}</span>
                      <span>人工 ¥{prod.laborCost}</span>
                      <span>包装 ¥{prod.packagingCost}</span>
                      <span>物流 ¥{prod.logisticsCost}</span>
                      <span className="font-medium text-[var(--ink-primary)]">
                        合计变动成本 ¥{directCost}/{prod.unitLabel}
                      </span>
                      <span>品质 {prod.quality.toFixed(0)}分</span>
                      <span>库存 {prod.inventory} {prod.unitLabel}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isFenestration && prod.fenestrationSpec && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedFenId(expandedFenId === prod.id ? null : prod.id)
                        }
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent)] flex items-center gap-1 bt-press"
                      >
                        <Ruler className="w-3.5 h-3.5" />
                        按㎡精算成本
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!prod.active}
                      onClick={() => upgradeProduct(prod.id, 18000)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-well)] text-[var(--ink-primary)] flex items-center gap-1 bt-press bt-hover-surface disabled:opacity-40"
                    >
                      <ArrowUpCircle className="w-3.5 h-3.5 text-[var(--positive)]" />
                      升级 (¥1.8万)
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleProductActive(prod.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-well)] text-[var(--ink-secondary)] flex items-center gap-1 bt-press bt-hover-surface"
                    >
                      <Power className="w-3.5 h-3.5" />
                      {prod.active ? '停产停售' : '恢复上架'}
                    </button>
                  </div>
                </div>

                {/* 定价、定位与排产微调行 */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bt-well p-3 text-xs">
                  <div>
                    <label className="block text-[var(--ink-muted)] mb-1">
                      销售定价 (¥/{prod.unitLabel})
                    </label>
                    <input
                      type="number"
                      min={1}
                      step={prod.price >= 100 ? 10 : 1}
                      disabled={!prod.active}
                      value={prod.price}
                      onChange={(e) =>
                        updateProduct(prod.id, { price: Math.max(1, Number(e.target.value)) })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border bt-divider text-sm font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--ink-muted)] mb-1">
                      本月计划产量 ({prod.unitLabel})
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={10}
                      disabled={!prod.active}
                      value={prod.plannedProduction}
                      onChange={(e) =>
                        updateProduct(prod.id, {
                          plannedProduction: Math.max(0, Math.round(Number(e.target.value))),
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border bt-divider text-sm font-semibold tabular-nums"
                    />
                  </div>
                  <div>
                    <div className="text-[var(--ink-muted)] mb-1">预估毛利率</div>
                    <div
                      className={`text-base font-bold tabular-nums pt-1 ${
                        margin < 0.15
                          ? 'text-[var(--danger)]'
                          : margin < 0.28
                            ? 'text-[var(--warning)]'
                            : 'text-[var(--positive)]'
                      }`}
                    >
                      {formatPercent(margin, 1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--ink-muted)] mb-1">价格弹性需求倍率</div>
                    <div className="text-base font-bold tabular-nums pt-1">
                      {elasticity.toFixed(2)}x
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--ink-muted)] mb-1">上月销量 / 缺货</div>
                    <div className="text-sm font-semibold tabular-nums pt-1">
                      {prod.lastMonthSales ?? 0}
                      {(prod.lastMonthStockout ?? 0) > 0 && (
                        <span className="text-[var(--warning)] ml-1.5">
                          (缺 {prod.lastMonthStockout})
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 门窗制造专属：按平方米 9 项成本拆分精算编辑器 */}
                {isFenestration && prod.fenestrationSpec && expandedFenId === prod.id && (
                  <div className="p-4 rounded-xl border border-[var(--accent)]/30 bg-[var(--bg-canvas)] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-[var(--accent)] flex items-center gap-1.5">
                        <Ruler className="w-4 h-4" />
                        门窗按平方米（㎡）全要素成本核算表 — {prod.name}
                      </div>
                      <div className="text-xs tabular-nums text-[var(--ink-secondary)]">
                        单套均面积 {prod.fenestrationSpec.avgSqmPerUnit}㎡ · 单套总成本{' '}
                        <span className="font-semibold text-[var(--ink-primary)]">
                          {formatMoney(computeFenestrationCosts(prod.fenestrationSpec).costPerWindowSet)}
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                      {[
                        { key: 'aluminumPerSqm', label: '铝型材 (元/㎡)' },
                        { key: 'glassPerSqm', label: '玻璃 (元/㎡)' },
                        { key: 'hardwarePerSqm', label: '五金配件 (元/㎡)' },
                        { key: 'sealantPerSqm', label: '密封胶条 (元/㎡)' },
                        { key: 'laborPerSqm', label: '加工人工 (元/㎡)' },
                        { key: 'packagingPerSqm', label: '包装 (元/㎡)' },
                        { key: 'freightPerSqm', label: '运输 (元/㎡)' },
                        { key: 'installPerSqm', label: '上门安装 (元/㎡)' },
                        { key: 'afterSalesPerSqm', label: '售后预提 (元/㎡)' },
                        { key: 'avgSqmPerUnit', label: '单套均面积 (㎡)' },
                      ].map((field) => {
                        const k = field.key as keyof typeof prod.fenestrationSpec;
                        return (
                          <div key={field.key}>
                            <label className="block text-[11px] text-[var(--ink-muted)] mb-1">
                              {field.label}
                            </label>
                            <input
                              type="number"
                              min={0}
                              step={field.key === 'avgSqmPerUnit' ? 0.1 : 5}
                              value={prod.fenestrationSpec![k]}
                              onChange={(e) =>
                                updateFenestrationSpec(prod.id, {
                                  ...prod.fenestrationSpec!,
                                  [k]: Math.max(0, Number(e.target.value)),
                                })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border bt-divider text-xs font-semibold tabular-nums"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 跨境电商专属：多平台可编辑参数与全链路利润精算器 */}
      {isCrossBorder && state.crossBorderPlatforms && cbProduct && (
        <section className="bt-panel p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold flex items-center gap-2">
                <Globe className="w-4 h-4 text-[var(--accent)]" />
                跨境电商多平台成本参数与单品净利测算（虚拟可编辑费率）
              </h2>
              <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                模拟 Amazon、独立站、TikTok Shop、eBay 及区域平台参数；所有费率均支持自定义编辑，不冒充官方实时费率。
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <select
                value={cbProduct.id}
                onChange={(e) => setCbSampleProdId(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-well)] border bt-divider"
              >
                {state.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    测算品：{p.name} (¥{p.price})
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-1.5">
                <span className="text-[var(--ink-muted)]">单件广告费¥</span>
                <input
                  type="number"
                  min={0}
                  value={cbAdPerUnit}
                  onChange={(e) => setCbAdPerUnit(Math.max(0, Number(e.target.value)))}
                  className="w-16 px-2 py-1.5 rounded-lg bg-[var(--bg-well)] border bt-divider tabular-nums"
                />
              </label>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b bt-divider text-[var(--ink-muted)]">
                  <th className="py-2 pr-3">平台渠道</th>
                  <th className="py-2 px-2">启用</th>
                  <th className="py-2 px-2">佣金%</th>
                  <th className="py-2 px-2">头程¥</th>
                  <th className="py-2 px-2">境外仓¥</th>
                  <th className="py-2 px-2">退货率%</th>
                  <th className="py-2 px-2">汇率</th>
                  <th className="py-2 px-2">美元售价</th>
                  <th className="py-2 px-2">单件净利</th>
                  <th className="py-2 pl-2">净利率</th>
                </tr>
              </thead>
              <tbody className="divide-y bt-divider tabular-nums">
                {state.crossBorderPlatforms.map((pf) => {
                  const econ = computeCrossBorderUnitEconomics(
                    cbProduct.price,
                    cbProduct.materialCost,
                    cbAdPerUnit,
                    pf
                  );
                  return (
                    <tr key={pf.id}>
                      <td className="py-2.5 pr-3 font-medium">{pf.name}</td>
                      <td className="py-2.5 px-2">
                        <input
                          type="checkbox"
                          checked={pf.enabled}
                          onChange={(e) =>
                            updateCrossBorderPlatform(pf.id, { enabled: e.target.checked })
                          }
                          className="accent-[var(--accent)] w-4 h-4"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          step={1}
                          min={0}
                          max={40}
                          value={Math.round(pf.commissionRate * 100)}
                          onChange={(e) =>
                            updateCrossBorderPlatform(pf.id, {
                              commissionRate: Number(e.target.value) / 100,
                            })
                          }
                          className="w-14 px-1.5 py-1 rounded bg-[var(--bg-well)] border bt-divider"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min={0}
                          value={pf.firstLegFreightPerUnit}
                          onChange={(e) =>
                            updateCrossBorderPlatform(pf.id, {
                              firstLegFreightPerUnit: Math.max(0, Number(e.target.value)),
                            })
                          }
                          className="w-14 px-1.5 py-1 rounded bg-[var(--bg-well)] border bt-divider"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min={0}
                          value={pf.warehouseFeePerUnit}
                          onChange={(e) =>
                            updateCrossBorderPlatform(pf.id, {
                              warehouseFeePerUnit: Math.max(0, Number(e.target.value)),
                            })
                          }
                          className="w-14 px-1.5 py-1 rounded bg-[var(--bg-well)] border bt-divider"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          step={0.5}
                          min={0}
                          max={40}
                          value={Number((pf.returnRate * 100).toFixed(1))}
                          onChange={(e) =>
                            updateCrossBorderPlatform(pf.id, {
                              returnRate: Number(e.target.value) / 100,
                            })
                          }
                          className="w-14 px-1.5 py-1 rounded bg-[var(--bg-well)] border bt-divider"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          step={0.1}
                          min={4}
                          max={12}
                          value={pf.exchangeRate}
                          onChange={(e) =>
                            updateCrossBorderPlatform(pf.id, {
                              exchangeRate: Math.max(1, Number(e.target.value)),
                            })
                          }
                          className="w-14 px-1.5 py-1 rounded bg-[var(--bg-well)] border bt-divider"
                        />
                      </td>
                      <td className="py-2.5 px-2 font-medium">${econ.sellingPriceUsd}</td>
                      <td
                        className={`py-2.5 px-2 font-semibold ${
                          econ.netUnitProfit >= 0 ? 'text-[var(--positive)]' : 'text-[var(--danger)]'
                        }`}
                      >
                        {formatMoney(econ.netUnitProfit)}
                      </td>
                      <td
                        className={`py-2.5 pl-2 font-semibold ${
                          econ.netMarginRate >= 0.15
                            ? 'text-[var(--positive)]'
                            : econ.netMarginRate >= 0
                              ? 'text-[var(--warning)]'
                              : 'text-[var(--danger)]'
                        }`}
                      >
                        {formatPercent(econ.netMarginRate, 1)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 产品销量与利润排行 */}
      <section className="bt-panel p-5 space-y-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[var(--accent)]" />
          <h2 className="text-base font-semibold">产品利润与销量排行榜</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b bt-divider text-[var(--ink-muted)]">
                <th className="py-2 pr-3">排名</th>
                <th className="py-2 px-2">产品名称</th>
                <th className="py-2 px-2">替代组</th>
                <th className="py-2 px-2">上月销量</th>
                <th className="py-2 px-2">上月营收</th>
                <th className="py-2 px-2">上月毛利</th>
                <th className="py-2 pl-2">加权库存单价</th>
              </tr>
            </thead>
            <tbody className="divide-y bt-divider tabular-nums">
              {rankedByProfit.map((p, idx) => (
                <tr key={p.id}>
                  <td className="py-2.5 pr-3 font-semibold text-[var(--ink-muted)]">#{idx + 1}</td>
                  <td className="py-2.5 px-2 font-medium">{p.name}</td>
                  <td className="py-2.5 px-2 text-[var(--ink-secondary)]">
                    <span className="inline-flex items-center gap-1">
                      <Layers className="w-3 h-3" />
                      {p.substitutionGroup}
                    </span>
                  </td>
                  <td className="py-2.5 px-2">
                    {p.lastMonthSales ?? 0} {p.unitLabel}
                  </td>
                  <td className="py-2.5 px-2">{formatMoney(p.lastMonthRevenue ?? 0)}</td>
                  <td
                    className={`py-2.5 px-2 font-semibold ${
                      (p.lastMonthGrossProfit ?? 0) >= 0
                        ? 'text-[var(--positive)]'
                        : 'text-[var(--danger)]'
                    }`}
                  >
                    {formatMoney(p.lastMonthGrossProfit ?? 0)}
                  </td>
                  <td className="py-2.5 pl-2 text-[var(--ink-secondary)]">
                    ¥{p.inventoryUnitCost.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
