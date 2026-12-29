#!/usr/bin/env bash
# scripts/check.sh — 唯一确定性快检入口（本地 / 云端 / PR CI 三端一致）

set -u
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR" || exit 1

FAILED=()

run_step() {
  local label="$1"
  shift
  echo "==> [check] $label"
  if ! "$@"; then
    FAILED+=("$label")
    echo "FAIL: $label" >&2
  fi
}

if [ ! -d "node_modules" ]; then
  if [ -f "package-lock.json" ]; then
    run_step "npm ci" npm ci --no-audit --no-fund
  else
    run_step "npm install" npm install --no-audit --no-fund
  fi
fi

run_step "typecheck" npm run typecheck
run_step "unit tests" npx vitest run tests/engine.test.ts
run_step "production build (GitHub Pages subpath)" env MSYS_NO_PATHCONV=1 VITE_BASE=./ npm run build
run_step "JSON & webmanifest syntax validation" node -e '
const fs = require("fs");
const path = require("path");
const ignore = new Set(["node_modules", ".git", "dist", "coverage"]);
const bad = [];
function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignore.has(ent.name)) continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p);
    else if (
      (ent.name.endsWith(".json") || ent.name.endsWith(".webmanifest")) &&
      ent.name !== "tsconfig.json"
    ) {
      try { JSON.parse(fs.readFileSync(p, "utf8")); }
      catch (e) { bad.push(`${p}: ${e.message}`); }
    }
  }
}
walk(".");
if (bad.length) {
  console.error("Invalid JSON/webmanifest files:\n" + bad.join("\n"));
  process.exit(1);
}
'
run_step "acceptance smoke tests" npx vitest run tests/acceptance/smoke.test.mjs

if [ "${#FAILED[@]}" -gt 0 ]; then
  echo "" >&2
  echo "=== FAILED CHECKS (${#FAILED[@]}) ===" >&2
  for item in "${FAILED[@]}"; do
    echo " - $item" >&2
  done
  exit 1
fi

echo "==> All checks passed."
exit 0
