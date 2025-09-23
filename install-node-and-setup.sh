#!/bin/bash

# Comprehensive Node.js Installation Script for macOS
# This script will install Homebrew if needed, then install Node.js

echo "=================================================="
echo "🚀 FORGE Framework - Node.js Installation"
echo "=================================================="
echo ""

# Function to check if a command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Step 1: Check and install Homebrew if needed
echo "📦 Step 1: Checking for Homebrew..."
if command_exists brew; then
    echo "✅ Homebrew is already installed"
    echo "   Version: $(brew --version | head -n1)"
else
    echo "📥 Installing Homebrew..."
    echo "This will require your password and may take a few minutes..."
    
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
    
    # Add Homebrew to PATH for Apple Silicon Macs
    if [[ $(uname -m) == 'arm64' ]]; then
        echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> ~/.zprofile
        eval "$(/opt/homebrew/bin/brew shellenv)"
    fi
    
    if command_exists brew; then
        echo "✅ Homebrew installed successfully!"
    else
        echo "❌ Homebrew installation failed. Please install manually."
        exit 1
    fi
fi

echo ""

# Step 2: Install Node.js
echo "📦 Step 2: Installing Node.js..."
if command_exists node; then
    echo "✅ Node.js is already installed"
    echo "   Version: $(node --version)"
    echo "   npm Version: $(npm --version)"
else
    echo "📥 Installing Node.js via Homebrew..."
    brew install node
    
    if [ $? -eq 0 ]; then
        echo "✅ Node.js installed successfully!"
        echo "   Node.js version: $(node --version)"
        echo "   npm version: $(npm --version)"
    else
        echo "❌ Node.js installation failed"
        exit 1
    fi
fi

echo ""

# Step 3: Verify installation
echo "🔍 Step 3: Verifying installation..."
if command_exists node && command_exists npm; then
    echo "✅ Node.js environment is ready!"
    echo ""
    echo "=================================================="
    echo "✨ Installation Complete!"
    echo "=================================================="
    echo ""
    echo "Now installing B-Mad Core dependencies..."
    echo ""
    
    # Step 4: Install B-Mad Core dependencies
    cd "/Users/garyoleary/T-Code US-A/forge-framework/libs/bmad-core"
    
    if [ -f "package.json" ]; then
        echo "📦 Installing B-Mad Core dependencies..."
        npm install
        
        if [ $? -eq 0 ]; then
            echo ""
            echo "✅ B-Mad Core dependencies installed!"
            echo ""
            echo "🧪 Running tests..."
            npm test
            
            echo ""
            echo "📊 Generating coverage report..."
            npm run test:coverage || echo "Note: Coverage script may need adjustment"
            
            echo ""
            echo "=================================================="
            echo "✅ B-Mad Core Framework Setup Complete!"
            echo "=================================================="
        else
            echo "⚠️ Failed to install B-Mad Core dependencies"
        fi
    else
        echo "⚠️ package.json not found in bmad-core directory"
    fi
else
    echo "❌ Node.js environment verification failed"
    exit 1
fi

echo ""
echo "Next steps:"
echo "1. Check test results above"
echo "2. Review any errors or warnings"
echo "3. Proceed to Phase 4 Section 2 if all tests pass"