#!/bin/bash

# B-Mad Core Framework Setup and Verification Script
# This script installs dependencies and runs tests for Phase 4 Section 1

set -e  # Exit on error

echo "=================================================="
echo "B-Mad Core Framework - Setup & Verification"
echo "=================================================="
echo ""

# Navigate to bmad-core directory
cd /Users/garyoleary/T-Code\ US-A/forge-framework/libs/bmad-core

echo "📍 Current directory: $(pwd)"
echo ""

# Step 1: Install dependencies
echo "📦 Step 1: Installing dependencies..."
echo "=================================================="

# Check if package.json exists
if [ ! -f "package.json" ]; then
    echo "❌ Error: package.json not found in $(pwd)"
    exit 1
fi

# Install dependencies
npm install

if [ $? -eq 0 ]; then
    echo "✅ Dependencies installed successfully!"
else
    echo "❌ Failed to install dependencies"
    exit 1
fi

echo ""

# Step 2: Run tests
echo "🧪 Step 2: Running tests..."
echo "=================================================="

# Check if test command exists in package.json
if grep -q '"test":' package.json; then
    npm test
    
    if [ $? -eq 0 ]; then
        echo "✅ All tests passed!"
    else
        echo "⚠️ Some tests failed"
    fi
else
    echo "⚠️ No test script found in package.json"
fi

echo ""

# Step 3: Run test coverage
echo "📊 Step 3: Running test coverage..."
echo "=================================================="

# Check if test:coverage command exists in package.json
if grep -q '"test:coverage":' package.json; then
    npm run test:coverage
    
    if [ $? -eq 0 ]; then
        echo "✅ Test coverage report generated!"
    else
        echo "⚠️ Failed to generate coverage report"
    fi
else
    echo "⚠️ No test:coverage script found in package.json"
fi

echo ""
echo "=================================================="
echo "✅ B-Mad Core Framework verification complete!"
echo "=================================================="
echo ""
echo "Summary:"
echo "--------"
echo "📁 Location: /Users/garyoleary/T-Code US-A/forge-framework/libs/bmad-core"
echo "📦 Dependencies: Installed"
echo "🧪 Tests: Check results above"
echo "📊 Coverage: Check report above"
echo ""
echo "Next steps:"
echo "1. Review test results above"
echo "2. Check coverage report in coverage/libs/bmad-core/"
echo "3. Proceed to Phase 4 Section 2 if all tests pass"
echo ""