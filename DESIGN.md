# Business Tycoon Lab — Design System (`DESIGN.md`)

## Aesthetic Direction
**Swiss Precision Instrument × Executive Alpine Liquid**
A high-craft, mobile-first business simulation & ERP cockpit designed for serious commercial learning—never cartoonish, never bloated with generic AI neon gradients.

## Color Tokens

### Light Mode (Default — Precision Instrument Clean)
- `--bg-canvas`: `#F3F5F8` (cool architectural paper)
- `--bg-surface`: `#FFFFFF` (crisp flat card surface)
- `--bg-well`: `#E9EEF5` (recessed metric slots & segmented tracks)
- `--border-hairline`: `rgba(15, 27, 45, 0.09)`
- `--ink-primary`: `#0F1B2D` (deep executive navy-slate ink)
- `--ink-secondary`: `#4A5A70`
- `--ink-muted`: `#6E7E94`
- `--accent`: `#0E5CAD` (authoritative executive sapphire)
- `--accent-hover`: `#0A4A8C`
- `--accent-soft`: `rgba(14, 92, 173, 0.10)`
- `--positive`: `#157A4B`
- `--warning`: `#C2600A`
- `--danger`: `#C1272D`

### Dark Mode (Obsidian Financial Terminal)
- `--bg-canvas`: `#0C0F14` (neutral obsidian, zero neon corner glows)
- `--bg-surface`: `#141922` (elevated surface with `inset 0 0.5px 0 rgba(255,255,255,0.08)`)
- `--bg-well`: `#0F131B`
- `--border-hairline`: `rgba(255, 255, 255, 0.09)`
- `--ink-primary`: `#F1F5F9`
- `--ink-secondary`: `#9AA8BC`
- `--ink-muted`: `#64748B`
- `--accent`: `#3B82F6`
- `--accent-hover`: `#60A5FA`
- `--accent-soft`: `rgba(59, 130, 246, 0.14)`
- `--positive`: `#22C55E`
- `--warning`: `#F59E0B`
- `--danger`: `#EF4444`

## Structural & Craft Rules
1. **Two-Layer Liquid Glass Discipline**: `backdrop-filter: blur(22px) saturate(180%)` is strictly reserved for floating chrome (mobile bottom dock, sticky top telemetry header, modal backdrops). Content panels remain crisp opaque surfaces.
2. **Zero Nested Cards**: Hierarchy inside panels relies on vertical spacing, typographic weight, subtle recessed wells, and `0.5px`/`1px` hairline dividers—never cards inside bordered cards.
3. **Tabular Precision**: Every monetary amount, percentage, unit count, ratio, and month indicator uses `font-variant-numeric: tabular-nums`.
4. **Vector Icon Consistency**: Uniform Lucide SVG icons across all navigation and actions; zero UI emojis.
5. **Physical Motion & Mobile Native Baseline**:
   - Easing: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`.
   - All buttons and interactive rows respond immediately on `:active` with `scale(0.97)` (`120ms`).
   - All `:hover` states are gated inside `@media (hover: hover) and (pointer: fine)`.
   - Safe areas via `viewport-fit=cover` + `env(safe-area-inset-*)`, `100dvh` app shell, `16px` inputs on coarse pointers.
6. **Signature Element**: Top **Executive Telemetry Strip** (Company, Month, Cash, Revenue, Profit, Valuation, Headcount, Health Gauge) paired with the interactive **Monthly 4-Phase Command Ribbon** (`观察 → 决策 → 模拟 → 结算`).
