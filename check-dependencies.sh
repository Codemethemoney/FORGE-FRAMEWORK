#!/bin/bash
# Check for workspace dependency issues

echo "🔍 Checking workspace dependencies..."
echo ""

# Find all package.json files
for pkg in libs/*/package.json; do
    dir=$(dirname "$pkg")
    name=$(grep '"name"' "$pkg" | head -1 | cut -d'"' -f4)
    echo "📦 Package: $name"
    
    # Check for workspace dependencies
    deps=$(grep "workspace:\*" "$pkg" | cut -d'"' -f2 | sort | uniq)
    
    if [ ! -z "$deps" ]; then
        echo "  Dependencies:"
        for dep in $deps; do
            # Check if dependency exists
            if ls libs/*/package.json | xargs grep -l "\"name\": \"$dep\"" > /dev/null 2>&1; then
                echo "    ✅ $dep - Found"
            else
                echo "    ❌ $dep - MISSING!"
            fi
        done
    fi
    echo ""
done

echo "🎯 Summary of all packages:"
echo ""
grep '"name"' libs/*/package.json | cut -d'"' -f4 | sort | uniq
