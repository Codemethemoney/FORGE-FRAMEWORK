#!/bin/bash
# Final fix script - analyze and fix all dependency issues

cd /Users/garyoleary/T-Code\ US-A/forge-framework

echo "🔧 FORGE Framework - Dependency Fix Script"
echo "=========================================="
echo ""

# First, list all packages
echo "📦 Packages found in workspace:"
for pkg in libs/*/package.json; do
    name=$(grep -m1 '"name"' "$pkg" | sed 's/.*"name": *"\([^"]*\)".*/\1/')
    echo "  $name"
done | sort

echo ""
echo "🔍 Checking for dependency issues..."
echo ""

# Run pnpm install and capture the output
output=$(pnpm install 2>&1)
echo "$output"

# Check if there were errors
if echo "$output" | grep -q "ERR_PNPM_WORKSPACE_PKG_NOT_FOUND"; then
    echo ""
    echo "❌ There are still missing dependencies!"
    echo ""
    
    # Extract missing package name
    missing=$(echo "$output" | grep -o '"@forge/[^"]*@workspace:\*"' | sed 's/@workspace:\*//;s/"//g' | head -1)
    
    if [ ! -z "$missing" ]; then
        echo "Missing package: $missing"
        echo ""
        echo "Looking for similar packages..."
        
        # Try to find a similar package
        base_name=$(echo "$missing" | sed 's/@forge\///')
        found=$(grep -l "\"name\":.*$base_name" libs/*/package.json 2>/dev/null | head -1)
        
        if [ ! -z "$found" ]; then
            current_name=$(grep '"name"' "$found" | sed 's/.*"name": *"\([^"]*\)".*/\1/')
            echo "Found similar package: $current_name in $found"
            echo ""
            read -p "Fix package name to $missing? (y/n) " -n 1 -r
            echo
            if [[ $REPLY =~ ^[Yy]$ ]]; then
                sed -i '' "s/\"name\": *\"[^\"]*\"/\"name\": \"$missing\"/" "$found"
                echo "✅ Fixed package name!"
            fi
        fi
    fi
else
    echo ""
    echo "✅ All dependencies resolved!"
fi
