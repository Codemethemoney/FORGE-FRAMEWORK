#!/usr/bin/env bash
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
