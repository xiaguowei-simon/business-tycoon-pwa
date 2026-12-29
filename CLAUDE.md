# CLAUDE.md

## 唯一验收命令
```bash
bash scripts/check.sh
```

## 不可违反的隐性约束
1. **GitHub Pages 子路径兼容**：生产构建通过 `VITE_BASE` 控制基准路径（默认 `./`），`index.html`、`public/manifest.webmanifest`、`public/sw.js` 均须保持相对路径，禁止写死根路径 `/assets/` 或 `/icons/`。
2. **严格会计平衡**：所有影响现金、存货、固定资产、应收应付、贷款或实收资本的修改，必须保证月度结算后 `balanceSheet.balanceGap` 绝对值 `< 0.05`，且贷款绝不计入营业收入、采购原料不直接计入当期 COGS。
3. **零外部依赖与离线可用**：不得引入后端服务器、数据库或大模型 API 依赖；所有经营报告建议由 `src/engine/advisor.ts` 本地规则引擎生成，所有存档持久化在浏览器 IndexedDB（带 localStorage 降级）。
4. **防重复结算与可复现种子**：`executeMonthlySettlement` 必须检验 `settledMonths` 防止同一月份重复结算，所有随机逻辑走 `src/engine/rng.ts` 确定性 PRNG。
