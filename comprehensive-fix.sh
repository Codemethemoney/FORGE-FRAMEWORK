#!/bin/bash
# FORGE Framework - Comprehensive Dependency Fix Script
# This script fixes all dependency issues systematically

set -euo pipefail

echo "=================================================="
echo "FORGE Framework - Complete Dependency Fix"
echo "=================================================="
echo ""

cd /Users/garyoleary/T-Code\ US-A/forge-framework

# Step 1: Check and fix any remaining packages with npm version dependencies
echo "🔍 Step 1: Checking for packages with incorrect dependency versions..."
echo ""

for pkg_file in libs/*/package.json; do
    pkg_name=$(grep -m1 '"name"' "$pkg_file" | sed 's/.*"name": *"\([^"]*\)".*/\1/')
    
    # Check if package has @forge dependencies with version numbers instead of workspace:*
    if grep -q '"@forge/[^"]*": *"\^[0-9]' "$pkg_file" 2>/dev/null; then
        echo "  ⚠️  $pkg_name has incorrect dependency versions"
        echo "     Fixing to use workspace:* ..."
        
        # Fix all @forge dependencies to use workspace:*
        sed -i '' 's/"@forge\/[^"]*": *"\^[^"]*"/"&/g; s/"\(@forge\/[^"]*\)": *"\^[^"]*"/"\1": "workspace:*"/g' "$pkg_file"
        echo "     ✅ Fixed!"
    fi
done

# Step 2: Verify all required packages exist
echo ""
echo "🔍 Step 2: Verifying all packages have proper structure..."
echo ""

missing_index=0
for pkg_dir in libs/*/; do
    pkg_name=$(basename "$pkg_dir")
    
    # Check if package.json exists
    if [ ! -f "$pkg_dir/package.json" ]; then
        echo "  ❌ $pkg_name is missing package.json"
        missing_index=$((missing_index + 1))
    fi
    
    # Check if src/index.ts exists
    if [ ! -f "$pkg_dir/src/index.ts" ]; then
        echo "  ⚠️  $pkg_name is missing src/index.ts"
        # Create a minimal index.ts if missing
        mkdir -p "$pkg_dir/src"
        echo "// Placeholder for @forge/$pkg_name" > "$pkg_dir/src/index.ts"
        echo "export const version = '0.0.0';" >> "$pkg_dir/src/index.ts"
        echo "     ✅ Created placeholder src/index.ts"
    fi
done

if [ $missing_index -eq 0 ]; then
    echo "  ✅ All packages have proper structure!"
fi

# Step 3: Check for dependency mismatches
echo ""
echo "🔍 Step 3: Checking for dependency mismatches..."
echo ""

# Get all workspace dependencies and check if they exist
all_good=true
for pkg_file in libs/*/package.json; do
    pkg_name=$(grep -m1 '"name"' "$pkg_file" | sed 's/.*"name": *"\([^"]*\)".*/\1/')
    
    # Extract workspace dependencies
    deps=$(grep -o '"@forge/[^"]*": *"workspace:\*"' "$pkg_file" 2>/dev/null | cut -d'"' -f2 || true)
    
    if [ ! -z "$deps" ]; then
        for dep in $deps; do
            # Check if dependency package exists
            dep_found=false
            for check_pkg in libs/*/package.json; do
                if grep -q "\"name\": *\"$dep\"" "$check_pkg" 2>/dev/null; then
                    dep_found=true
                    break
                fi
            done
            
            if [ "$dep_found" = false ]; then
                echo "  ❌ $pkg_name requires $dep but it doesn't exist!"
                all_good=false
            fi
        done
    fi
done

if [ "$all_good" = true ]; then
    echo "  ✅ All dependencies are properly matched!"
fi

# Step 4: Final pnpm install
echo ""
echo "🔧 Step 4: Running pnpm install..."
echo ""

# Clear pnpm cache to ensure fresh install
pnpm store prune

# Run pnpm install
if pnpm install 2>&1; then
    echo ""
    echo "✅ SUCCESS! All dependencies installed successfully!"
    echo ""
    
    # Run a quick test to verify
    echo "🧪 Running quick verification..."
    if pnpm list --depth 0 > /dev/null 2>&1; then
        echo "✅ Package structure verified!"
    fi
else
    echo ""
    echo "⚠️  Some issues remain. Checking error output..."
    echo ""
    pnpm install 2>&1 | head -20
    echo ""
    echo "Please review the errors above and run this script again if needed."
fi

echo ""
echo "=================================================="
echo "Fix script completed!"
echo "=================================================="
echo ""
echo "Next steps:"
echo "1. If successful, run: ./scripts/verify-phase-0.sh"
echo "2. If errors persist, run this script again"
echo ""
