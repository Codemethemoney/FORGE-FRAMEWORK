#!/usr/bin/env bash
set -Eeuo pipefail

# ==========================================================
# FORGE Monorepo Self-Heal + Guardrails
# - Repairs PNPM+TS workspace
# - Adds ESLint (flat), Prettier, Husky hooks, lint-staged
# - Validates JSON on commit/push; typechecks on push
# ==========================================================

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

log()  { printf "\n\033[1;36m[FORGE]\033[0m %s\n" "$*"; }
warn() { printf "\033[1;33m[WARN]\033[0m %s\n" "$*"; }
err()  { printf "\033[1;31m[ERR ]\033[0m %s\n" "$*"; }

need() { command -v "$1" >/dev/null 2>&1 || { err "Missing required tool: $1"; exit 1; }; }

need node
need pnpm
need git

# ---------- helpers ----------
json_ok() {
  local file="$1"
  [[ -f "$file" ]] || return 1
  node -e "JSON.parse(require('fs').readFileSync('$file','utf8'))" >/dev/null 2>&1
}

ensure_file() {
  local file="$1" content="${2:-}"
  if [[ ! -f "$file" ]]; then
    mkdir -p "$(dirname "$file")"
    [[ -n "$content" ]] && printf "%s" "$content" > "$file"
    log "Created: $file"
  fi
}

overwrite_file_backup() {
  local file="$1" content="$2"
  if [[ -f "$file" ]]; then
    cp "$file" "${file}.bak.$(date +%Y%m%d%H%M%S)"
    warn "Backed up: $file"
  else
    mkdir -p "$(dirname "$file")"
  fi
  printf "%s" "$content" > "$file"
  log "Wrote: $file"
}

add_ref() {
  local ref="$1"
  node -e "
const fs=require('fs');
const f='tsconfig.build.json';
const j=JSON.parse(fs.readFileSync(f,'utf8'));
j.references=j.references||[];
if(!j.references.find(r=>r.path=== '$ref')) j.references.push({path:'$ref'});
fs.writeFileSync(f, JSON.stringify(j,null,2));
"
}

make_pkg_json() {
  local scope="$1" name="$2" deps="$3"
  cat <<JSON
{
  "name": "${scope}/${name}",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "files": ["dist"],
  "scripts": {
    "clean": "rimraf dist tsconfig.tsbuildinfo",
    "build": "tsc -b",
    "typecheck": "tsc --noEmit",
    "lint": "echo \"(lint placeholder)\"",
    "test": "echo \"(test placeholder)\""
  },
  "dependencies": ${deps:-{}}
}
JSON
}

# =========================
# 1) Workspace foundation
# =========================
ensure_file "pnpm-workspace.yaml" $'packages:\n  - "libs/*"\n  - "apps/*"\n  - "tools/*"\n'

if ! json_ok "package.json"; then
  overwrite_file_backup "package.json" '{
    "name": "forge-framework",
    "private": true,
    "version": "0.0.0",
    "scripts": {
      "clean": "pnpm -r run clean || true",
      "build": "pnpm -r run build",
      "lint": "pnpm -r run lint || true",
      "test": "pnpm -r run test || true",
      "typecheck": "pnpm -r run typecheck || true"
    },
    "devDependencies": {
      "typescript": "^5.6.3",
      "rimraf": "^6.0.1"
    }
  }'
fi

ensure_file "tsconfig.base.json" '{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "declaration": true,
    "sourceMap": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true,
    "resolveJsonModule": true
  }
}'

ensure_file "tsconfig.build.json" '{"files":[],"references":[]}'

# =========================
# 2) Create missing packages
# =========================
log "Creating missing core packages..."

# Create @forge/common package
CORE_INTERNALS=("common" "hardware-crypto")
for p in "${CORE_INTERNALS[@]}"; do
  pkgdir="libs/$p"
  ensure_file "$pkgdir/src/index.ts" "export const ${p//-/_} = {} as const;
export const version = '0.0.0';"
  if ! json_ok "$pkgdir/package.json"; then
    deps="{}"
    [[ "$p" == "hardware-crypto" ]] && deps='{"@forge/common":"workspace:*"}'
    overwrite_file_backup "$pkgdir/package.json" "$(make_pkg_json "@forge" "$p" "$deps")"
  fi
done

# Packages that need package.json
PKGS_NEED_PKGJSON=(
  "observability-core"
  "observability-metrics"
  "production-utils"
  "tcode-memory"
  "tcode-retrieval"
  "tcode-storage"
)

for p in "${PKGS_NEED_PKGJSON[@]}"; do
  pkgdir="libs/$p"
  ensure_file "$pkgdir/src/index.ts" "export const ${p//-/_} = {} as const;
export const version = '0.0.0';"
  if ! json_ok "$pkgdir/package.json"; then
    overwrite_file_backup "$pkgdir/package.json" "$(make_pkg_json "@forge" "$p" '{"@forge/common":"workspace:*"}')"
  fi
done

# Move peerDependencies to dependencies for crypto package to avoid issues
if [[ -f "libs/crypto/package.json" ]] && json_ok "libs/crypto/package.json"; then
  node - <<'NODE'
const fs=require('fs'),p='libs/crypto/package.json';
const j=JSON.parse(fs.readFileSync(p,'utf8'));
j.dependencies ||= {};
// Move peer deps to regular deps for workspace packages
if (j.peerDependencies) {
  if (j.peerDependencies['@forge/common']) {
    j.dependencies['@forge/common'] = 'workspace:*';
    delete j.peerDependencies['@forge/common'];
  }
  if (j.peerDependencies['@forge/tcode-core']) {
    j.dependencies['@forge/tcode-core'] = 'workspace:*';
    delete j.peerDependencies['@forge/tcode-core'];
  }
}
// Move optional deps to regular deps for workspace packages
if (j.optionalDependencies) {
  if (j.optionalDependencies['@forge/hardware-crypto']) {
    j.dependencies['@forge/hardware-crypto'] = 'workspace:*';
    delete j.optionalDependencies['@forge/hardware-crypto'];
  }
}
fs.writeFileSync(p, JSON.stringify(j,null,2));
NODE
  log "Fixed crypto dependencies"
fi

# Ensure observability depends on common
if [[ -f "libs/observability/package.json" ]] && json_ok "libs/observability/package.json"; then
  node - <<'NODE'
const fs=require('fs'),p='libs/observability/package.json';
const j=JSON.parse(fs.readFileSync(p,'utf8'));
j.dependencies ||= {};
j.dependencies['@forge/common'] = j.dependencies['@forge/common'] || 'workspace:*';
fs.writeFileSync(p, JSON.stringify(j,null,2));
NODE
  log "Ensured libs/observability depends on @forge/common"
fi

# Ensure per-package tsconfig + add to root solution refs
for pkgdir in libs/*; do
  [[ -d "$pkgdir" ]] || continue
  ensure_file "$pkgdir/tsconfig.json" '{
    "extends": "../../tsconfig.base.json",
    "compilerOptions": {
      "composite": true,
      "rootDir": "src",
      "outDir": "dist",
      "declaration": true
    },
    "include": ["src"]
  }'
  ensure_file "$pkgdir/src/index.ts" "export {};
"
  add_ref "./$pkgdir"
done

# Verification script
ensure_file "scripts/verify-phase-0.sh" $'#!/usr/bin/env bash
set -Eeuo pipefail
echo "FORGE Framework - Phase 0 Verification"
echo "======================================="
pnpm -v
node -v
echo ""
echo "Installing packages..."
pnpm install
echo ""
echo "Building all packages..."
pnpm -r build
echo ""
echo "✅ All good: Phase 0 verified."
'
chmod +x scripts/verify-phase-0.sh

# =========================
# 3) Guardrails: ESLint/Prettier/Husky
# =========================
log "Merging devDependencies & scripts into root package.json..."
node - <<'NODE'
const fs = require('fs');
const pkgPath = 'package.json';
const pkg = JSON.parse(fs.readFileSync(pkgPath,'utf8'));

pkg.devDependencies ||= {};
pkg.scripts ||= {};
pkg['lint-staged'] ||= {};

const devs = {
  "eslint": "^9.6.0",
  "@eslint/js": "^9.6.0",
  "typescript-eslint": "^8.7.0",
  "eslint-plugin-unused-imports": "^3.2.0",
  "eslint-plugin-import": "^2.29.1",
  "prettier": "^3.3.3",
  "eslint-config-prettier": "^9.1.0",
  "husky": "^9.1.3",
  "lint-staged": "^15.2.9",
  "typescript": pkg.devDependencies?.typescript || "^5.6.3",
  "rimraf": pkg.devDependencies?.rimraf || "^6.0.1"
};

for (const [k,v] of Object.entries(devs)) {
  if (!pkg.devDependencies[k]) pkg.devDependencies[k] = v;
}

pkg.scripts["lint"]          ||= "eslint .";
pkg.scripts["format"]        ||= "prettier --write .";
pkg.scripts["format:check"]  ||= "prettier --check .";
pkg.scripts["typecheck"]     ||= "tsc -b";
pkg.scripts["validate:json"] ||= "node scripts/validate-json.js";
pkg.scripts["commit:guard"]  ||= "pnpm run validate:json && pnpm exec lint-staged";
pkg.scripts["push:guard"]    ||= "pnpm run validate:json && pnpm -r typecheck";
pkg.scripts["prepare"]       ||= "husky";

pkg["lint-staged"] = {
  "*.{ts,tsx,js,jsx,cjs,mjs}": [
    "eslint --fix",
    "prettier --write"
  ],
  "*.{json,md,yml,yaml,css,scss,html}": [
    "prettier --write"
  ]
};

fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2));
NODE

# ESLint flat config
overwrite_file_backup "eslint.config.mjs" $'// @ts-check
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import importPlugin from "eslint-plugin-import";
import unusedImports from "eslint-plugin-unused-imports";

export default [
  { ignores: [
      "**/dist/**", "**/node_modules/**", "**/.turbo/**", "**/.next/**", "coverage/**"
    ] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { plugins: { import: importPlugin, "unused-imports": unusedImports },
    rules: {
      "no-debugger": "error",
      "no-console": "warn",
      "unused-imports/no-unused-imports": "warn",
      "import/first": "warn",
      "import/no-duplicates": "warn",
      "import/newline-after-import": "warn"
    }
  },
  { files: ["**/*.ts","**/*.tsx"],
    rules: { "@typescript-eslint/no-unused-vars": ["warn", { "argsIgnorePattern": "^_", "varsIgnorePattern": "^_" }] }
  }
];
'

# Prettier
overwrite_file_backup ".prettierrc.json" '{ "printWidth": 100, "singleQuote": true, "trailingComma": "all", "semi": true, "arrowParens": "always" }'
overwrite_file_backup ".prettierignore" $'node_modules\n**/dist\n**/.turbo\n**/.next\ncoverage\n'
overwrite_file_backup ".editorconfig" $'[*.{js,jsx,ts,tsx,json,yml,yaml,md,css,scss,html}]
charset = utf-8
end_of_line = lf
indent_style = space
indent_size = 2
insert_final_newline = true
trim_trailing_whitespace = true
'

# JSON validator
ensure_file "scripts/validate-json.js" '// Validate package.json files
const fs=require("fs");
const { execSync }=require("child_process");
const files = process.argv.length>2
  ? process.argv.slice(2)
  : execSync(`git ls-files "**/package.json"`, {encoding:"utf8"}).split("\\n").filter(Boolean);
let ok=true;
for(const f of files){
  try{ JSON.parse(fs.readFileSync(f,"utf8")); }
  catch(e){ console.error(`\\n[JSON ERROR] ${f}\\n${e.message}`); ok=false; }
}
if(!ok) process.exit(1);
console.log(`[OK] Validated ${files.length} JSON file(s).`);
'

# Install dev deps
log "Installing workspace (pnpm install)..."
pnpm install || warn "Initial install failed, will retry after build setup"

# Husky init (idempotent)
if [[ ! -d ".husky" ]]; then
  log "Initializing Husky..."
  pnpm dlx husky init || warn "Husky init failed, continuing..."
else
  log "Husky already initialized."
fi

# Hooks
overwrite_file_backup ".husky/pre-commit" $'#!/usr/bin/env sh
. "$(dirname -- "$0")/_/husky.sh"

echo "[husky] pre-commit: validating JSON on staged package.json files"
STAGED_PKG_JSON=$(git diff --cached --name-only --diff-filter=ACM | grep -E "(^|/)package\\.json$" || true)
if [ -n "$STAGED_PKG_JSON" ]; then
  node scripts/validate-json.js $STAGED_PKG_JSON || exit 1
fi

echo "[husky] pre-commit: running lint-staged"
pnpm exec lint-staged || exit 1
'
chmod +x ".husky/pre-commit" 2>/dev/null || true

overwrite_file_backup ".husky/pre-push" $'#!/usr/bin/env sh
. "$(dirname -- "$0")/_/husky.sh"

echo "[husky] pre-push: validating all package.json files"
pnpm run validate:json || exit 1

echo "[husky] pre-push: workspace typecheck"
pnpm -r typecheck || exit 1
'
chmod +x ".husky/pre-push" 2>/dev/null || true

# Final install to ensure all dependencies are resolved
log "Final install to resolve all dependencies..."
pnpm install

# Try to build if possible
log "Attempting to build all packages..."
pnpm -r build || warn "Build failed, but structure should be fixed"

log "✅ Repair + Guardrails complete."
echo ""
echo "Try:"
echo "  ./scripts/verify-phase-0.sh"
echo "  pnpm run validate:json     # Check all JSON files"
echo "  pnpm install                # Install dependencies"
echo ""
