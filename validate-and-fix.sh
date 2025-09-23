#!/usr/bin/env bash
set -Eeuo pipefail

echo "================================================"
echo "JSON Validation & Auto-Fix Script"
echo "================================================"
echo ""

# First, validate ALL package.json files
echo "🔍 Checking all package.json files..."
echo ""

error_count=0

# Check libs directory
if [[ -d "libs" ]]; then
    for f in libs/*/package.json; do
        if [[ -f "$f" ]]; then
            if node -e "JSON.parse(require('fs').readFileSync('$f','utf8'))" >/dev/null 2>&1; then
                echo "  ✅ $f"
            else
                echo "  ❌ $f - INVALID JSON!"
                error_count=$((error_count+1))
                
                # Try to auto-fix common issues
                echo "     Attempting auto-fix..."
                
                # Backup the file
                cp "$f" "${f}.bak.$(date +%Y%m%d%H%M%S)"
                
                # Common fix: remove double quotes at start of package names
                sed -i '' 's/""@forge\//"@forge\//g' "$f"
                
                # Validate again
                if node -e "JSON.parse(require('fs').readFileSync('$f','utf8'))" >/dev/null 2>&1; then
                    echo "     ✅ Fixed automatically!"
                else
                    echo "     ⚠️  Still broken, needs manual fix"
                fi
            fi
        fi
    done
fi

# Check apps directory if it exists
if [[ -d "apps" ]]; then
    for f in apps/*/package.json; do
        if [[ -f "$f" ]]; then
            if node -e "JSON.parse(require('fs').readFileSync('$f','utf8'))" >/dev/null 2>&1; then
                echo "  ✅ $f"
            else
                echo "  ❌ $f - INVALID JSON!"
                error_count=$((error_count+1))
            fi
        fi
    done
fi

echo ""
if [[ $error_count -eq 0 ]]; then
    echo "✅ All JSON files are valid!"
else
    echo "⚠️  Found $error_count invalid JSON file(s)"
fi

echo ""
echo "================================================"
echo "Running pnpm install..."
echo "================================================"
pnpm install

if [[ $? -eq 0 ]]; then
    echo ""
    echo "✅ Installation successful!"
    echo ""
    echo "================================================"
    echo "Running verification..."
    echo "================================================"
    ./scripts/verify-phase-0.sh
else
    echo ""
    echo "❌ Installation failed. Please check the errors above."
fi
