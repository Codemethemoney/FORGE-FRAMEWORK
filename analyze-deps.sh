#!/bin/bash
# Comprehensive dependency analysis

echo "==================================="
echo "FORGE Framework Dependency Analysis"
echo "==================================="
echo ""

# Get all package names
echo "📦 All packages in workspace:"
echo "-----------------------------------"
for pkg in libs/*/package.json; do
    name=$(grep '"name"' "$pkg" | head -1 | cut -d'"' -f4)
    echo "  - $name"
done

echo ""
echo "🔗 Dependency relationships:"
echo "-----------------------------------"

# Check each package's dependencies
for pkg in libs/*/package.json; do
    dir=$(dirname "$pkg")
    name=$(grep '"name"' "$pkg" | head -1 | cut -d'"' -f4)
    
    # Get workspace dependencies
    deps=$(grep -o '"@forge/[^"]*": "workspace:\*"' "$pkg" 2>/dev/null | cut -d'"' -f2)
    
    if [ ! -z "$deps" ]; then
        echo ""
        echo "📌 $name requires:"
        for dep in $deps; do
            # Check if dependency exists
            if grep -l "\"name\": \"$dep\"" libs/*/package.json > /dev/null 2>&1; then
                echo "  ✅ $dep"
            else
                echo "  ❌ $dep [MISSING!]"
                # Try to find similar package
                similar=$(grep '"name"' libs/*/package.json | grep -i $(echo $dep | sed 's/@forge\///') | cut -d'"' -f4)
                if [ ! -z "$similar" ]; then
                    echo "     💡 Did you mean: $similar?"
                fi
            fi
        done
    fi
done

echo ""
echo "==================================="
echo ""
