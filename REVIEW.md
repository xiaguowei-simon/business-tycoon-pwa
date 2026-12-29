# REVIEW.md

## 致命故障判定（阻断合并）
- 资产负债恒等式破坏（`Math.abs(balanceGap) >= 0.05`）或现金流量表期末现金与资产负债表现金不一致。
- 破坏月度防重复结算锁（`settledMonths`）或引入非确定性 `Math.random()` 进入核心模拟引擎。
- 引入绝对根路径导致 GitHub Pages 子路径部署出现静态资源或 Service Worker 404。
- 引入任何假按钮、空白占位页或外部收费 API 依赖。

## 评审规范
- 每条评审意见必须附精确 `file:line` 证据与复现推理。
- 跳过 `scripts/check.sh` 已自动校验的格式与类型错误。
- 纯风格类 Nit 意见每次评审不超过 5 条。
