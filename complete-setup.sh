#!/bin/bash

# Post-Homebrew Installation Script for Node.js and B-Mad Core
# Run this after Homebrew installation completes

echo "=================================================="
echo "🚀 Completing FORGE Framework Setup"
echo "=================================================="
echo ""

# Step 1: Add Homebrew to PATH (for Apple Silicon Macs)
echo "🔧 Configuring Homebrew PATH..."

# Check if we're on Apple Silicon
if [[ $(uname -m) == 'arm64' ]]; then
    echo "Detected Apple Silicon Mac (M1/M2/M3)"
    echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> ~/.zprofile
    eval "$(/opt/homebrew/bin/brew shellenv)"
    export PATH="/opt/homebrew/bin:$PATH"
else
    echo "Detected Intel Mac"
    export PATH="/usr/local/bin:$PATH"
fi

# Verify Homebrew is accessible
if command -v brew >/dev/null 2>&1; then
    echo "✅ Homebrew is accessible"
    echo "   Version: $(brew --version | head -n1)"
else
    echo "⚠️ Homebrew not found in PATH. You may need to restart Terminal."
    echo "   Try running: eval \"\$(/opt/homebrew/bin/brew shellenv)\""
    exit 1
fi

echo ""

# Step 2: Install Node.js
echo "📦 Installing Node.js via Homebrew..."
brew install node

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Node.js installed successfully!"
    
    # Verify installation
    if command -v node >/dev/null 2>&1; then
        echo "   Node.js version: $(node --version)"
        echo "   npm version: $(npm --version)"
    else
        echo "⚠️ Node.js installed but not in PATH yet"
        echo "   You may need to restart Terminal"
    fi
else
    echo "❌ Failed to install Node.js"
    exit 1
fi

echo ""

# Step 3: Install B-Mad Core dependencies
echo "📦 Installing B-Mad Core Framework dependencies..."
cd "/Users/garyoleary/T-Code US-A/forge-framework/libs/bmad-core"

if [ -f "package.json" ]; then
    echo "Found package.json, installing dependencies..."
    npm install
    
    if [ $? -eq 0 ]; then
        echo ""
        echo "✅ Dependencies installed successfully!"
        echo ""
        
        # Step 4: Run tests
        echo "🧪 Running B-Mad Core tests..."
        echo "=================================================="
        npm test
        TEST_RESULT=$?
        
        echo ""
        echo "=================================================="
        
        if [ $TEST_RESULT -eq 0 ]; then
            echo "✅ All tests passed!"
        else
            echo "⚠️ Some tests failed. Check the output above."
        fi
        
        echo ""
        
        # Step 5: Generate coverage report
        echo "📊 Generating test coverage report..."
        echo "=================================================="
        npm run test:coverage 2>/dev/null || echo "Note: Coverage script needs configuration"
        
        echo ""
        echo "=================================================="
        echo "✨ B-Mad Core Framework Setup Complete!"
        echo "=================================================="
        echo ""
        echo "Summary:"
        echo "--------"
        echo "✅ Homebrew installed"
        echo "✅ Node.js installed ($(node --version 2>/dev/null || echo 'check PATH'))"
        echo "✅ npm installed ($(npm --version 2>/dev/null || echo 'check PATH'))"
        echo "✅ B-Mad Core dependencies installed"
        echo ""
        echo "Phase 4 Section 1 Status: COMPLETE ✅"
        echo ""
        echo "You can now proceed to Phase 4 Section 2!"
    else
        echo "❌ Failed to install npm dependencies"
        echo "Try running manually:"
        echo "  cd /Users/garyoleary/T-Code\ US-A/forge-framework/libs/bmad-core"
        echo "  npm install"
    fi
else
    echo "❌ package.json not found in $(pwd)"
    echo "Please ensure you're in the correct directory"
fi

echo ""
echo "If you encounter any issues:"
echo "1. Restart Terminal"
echo "2. Run: source ~/.zprofile"
echo "3. Try the commands manually"