#!/bin/bash

# FORGE Framework - Phase 0 Verification Script
# This script verifies all Phase 0 foundation files are in place

set -euo pipefail

echo "═══════════════════════════════════════════════════════════════"
echo "🔍 FORGE Framework - Phase 0 Verification"
echo "═══════════════════════════════════════════════════════════════"
echo ""

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Counters
TOTAL=0
PASSED=0
FAILED=0

# Check function
check_file() {
    local file=$1
    local description=$2
    TOTAL=$((TOTAL + 1))
    
    if [ -f "$file" ]; then
        echo -e "${GREEN}✅${NC} $description"
        PASSED=$((PASSED + 1))
        return 0
    else
        echo -e "${RED}❌${NC} $description (Missing: $file)"
        FAILED=$((FAILED + 1))
        return 1
    fi
}

check_dir() {
    local dir=$1
    local description=$2
    TOTAL=$((TOTAL + 1))
    
    if [ -d "$dir" ]; then
        echo -e "${GREEN}✅${NC} $description"
        PASSED=$((PASSED + 1))
        return 0
    else
        echo -e "${RED}❌${NC} $description (Missing: $dir)"
        FAILED=$((FAILED + 1))
        return 1
    fi
}

echo "📋 Checking Critical Files..."
echo "────────────────────────────────"
check_file ".gitignore" "Git ignore patterns"
check_file "README.md" "Project documentation"
check_file "Dockerfile" "Docker configuration"
check_file ".env.example" "Environment template"
check_file "LICENSE" "License file"
check_file "CONTRIBUTING.md" "Contribution guidelines"

echo ""
echo "📦 Checking Package Management..."
echo "────────────────────────────────"
check_file "package.json" "Root package configuration"
check_file ".nvmrc" "Node version specification"
check_file ".npmrc" "NPM/PNPM configuration"
check_file "pnpm-workspace.yaml" "PNPM workspace configuration"

echo ""
echo "🛠️ Checking Build Tools..."
echo "────────────────────────────────"
check_file "tsconfig.json" "TypeScript configuration"
check_file "tsconfig.base.json" "Base TypeScript configuration"
check_file "nx.json" "Nx monorepo configuration"
check_file "turbo.json" "Turbo configuration"

echo ""
echo "🎨 Checking Code Quality..."
echo "────────────────────────────────"
check_file ".eslintrc.json" "ESLint configuration"
check_file ".prettierrc.json" "Prettier configuration"
check_file ".prettierignore" "Prettier ignore patterns"
check_file ".commitlintrc.json" "Commit lint configuration"
check_file ".editorconfig" "Editor configuration"

echo ""
echo "🧪 Checking Testing..."
echo "────────────────────────────────"
check_file "jest.config.ts" "Jest configuration"
check_file "jest.preset.js" "Jest preset"
check_file "vitest.config.ts" "Vitest configuration"
check_file "playwright.config.ts" "Playwright E2E configuration"
check_dir "test" "Test support directory"
check_file "test/setup.ts" "Test setup file"

echo ""
echo "🚢 Checking Docker..."
echo "────────────────────────────────"
check_file "docker-compose.yml" "Docker Compose configuration"
check_file ".dockerignore" "Docker ignore patterns"

echo ""
echo "🔧 Checking Git Hooks..."
echo "────────────────────────────────"
check_dir ".husky" "Husky hooks directory"
check_file ".husky/pre-commit" "Pre-commit hook"
check_file ".husky/commit-msg" "Commit message hook"

echo ""
echo "🏗️ Checking Project Structure..."
echo "────────────────────────────────"
check_dir "apps" "Applications directory"
check_dir "libs" "Libraries directory"
check_dir "configs" "Configurations directory"
check_dir "scripts" "Scripts directory"
check_dir "docs" "Documentation directory"
check_dir "tests" "Tests directory"
check_dir ".github" "GitHub directory"
check_dir ".github/workflows" "GitHub workflows"
check_dir ".forge" "Forge configuration"

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "📊 VERIFICATION RESULTS"
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo "Total checks: $TOTAL"
echo -e "${GREEN}Passed: $PASSED${NC}"
echo -e "${RED}Failed: $FAILED${NC}"
echo ""

if [ $FAILED -eq 0 ]; then
    echo -e "${GREEN}✅ PHASE 0 COMPLETE!${NC}"
    echo "All foundation files are in place."
    echo ""
    echo "Next steps:"
    echo "1. Run: pnpm install"
    echo "2. Run: docker-compose up -d"
    echo "3. Run: pnpm test"
    echo "4. Reply 'Proceed to Phase 1' to continue"
    exit 0
else
    echo -e "${YELLOW}⚠️  PHASE 0 INCOMPLETE${NC}"
    echo "$FAILED files/directories are missing."
    echo ""
    echo "Please ensure all files are created before proceeding."
    exit 1
fi