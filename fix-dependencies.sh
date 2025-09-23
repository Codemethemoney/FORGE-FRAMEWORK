#!/bin/bash
# Quick dependency check script

echo "🔍 Checking for missing workspace dependencies..."
echo ""

# Get all workspace dependencies
workspace_deps=$(grep -r "workspace:\*" libs/*/package.json | grep -o '"@forge/[^"]*"' | sort | uniq)

echo "📦 Required workspace packages:"
for dep in $workspace_deps; do
    # Remove quotes
    dep_clean=$(echo $dep | tr -d '"')
    
    # Check if package exists
    if grep -r "\"name\": $dep" libs/*/package.json > /dev/null 2>&1; then
        echo "  ✅ $dep_clean"
    else
        echo "  ❌ $dep_clean - MISSING!"
    fi
done

echo ""
echo "📋 All available packages:"
grep '"name"' libs/*/package.json | grep -o '"@forge/[^"]*"' | sort | uniq | tr -d '"'

echo ""
echo "🏃 Now running pnpm install..."
pnpm install
