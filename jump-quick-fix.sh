#!/bin/bash
# JumpCode Quick Fix Script
# This script removes macOS provenance attributes and sets up the basic CLI

set -e  # Exit on error

echo "🚀 JumpCode Quick Fix Script"
echo "================================"
echo ""

PROJECT_ROOT="/Users/garyoleary/T-Code US-A/forge-framework"
cd "$PROJECT_ROOT"

# Step 1: Remove provenance attributes
echo "Step 1: Removing macOS provenance attributes..."
xattr -cr apps/jump-cli
echo "✅ Provenance attributes removed"
echo ""

# Step 2: Create bin directory if needed
echo "Step 2: Ensuring bin directory exists..."
mkdir -p apps/jump-cli/bin
mkdir -p apps/jump-cli/tests
echo "✅ Directories ready"
echo ""

# Step 3: Check if we can write
echo "Step 3: Testing write permissions..."
touch apps/jump-cli/bin/.test && rm apps/jump-cli/bin/.test
echo "✅ Write permissions verified"
echo ""

echo "🎉 SUCCESS! You can now create CLI files."
echo ""
echo "Next steps:"
echo "1. Create apps/jump-cli/bin/jump.mjs (see TODO.md Task 1.1)"
echo "2. Make it executable: chmod +x apps/jump-cli/bin/jump.mjs"
echo "3. Test it: node apps/jump-cli/bin/jump.mjs hello"
echo ""
echo "See TODO.md for complete implementation guide!"
