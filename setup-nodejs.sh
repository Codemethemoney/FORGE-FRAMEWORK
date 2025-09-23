#!/bin/bash

# Node.js Installation and Setup Script for B-Mad Core Framework
# This script checks for Node.js and helps install it if needed

echo "=================================================="
echo "Node.js Environment Setup for FORGE Framework"
echo "=================================================="
echo ""

# Function to check if a command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check for Node.js
echo "🔍 Checking for Node.js installation..."
echo ""

if command_exists node; then
    NODE_VERSION=$(node --version)
    echo "✅ Node.js found: $NODE_VERSION"
else
    echo "❌ Node.js not found"
fi

if command_exists npm; then
    NPM_VERSION=$(npm --version)
    echo "✅ npm found: $NPM_VERSION"
else
    echo "❌ npm not found"
fi

echo ""

# Check for nvm (Node Version Manager)
if [ -s "$HOME/.nvm/nvm.sh" ]; then
    echo "🔍 Found NVM installation, loading it..."
    export NVM_DIR="$HOME/.nvm"
    [ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
    [ -s "$NVM_DIR/bash_completion" ] && \. "$NVM_DIR/bash_completion"
    
    if command_exists nvm; then
        echo "✅ NVM loaded successfully"
        
        # Check if Node is installed via nvm
        if command_exists node; then
            echo "✅ Node.js is available via NVM: $(node --version)"
        else
            echo "📦 Installing Node.js via NVM..."
            nvm install --lts
            nvm use --lts
            nvm alias default lts/*
            echo "✅ Node.js LTS installed via NVM"
        fi
    fi
elif command_exists brew; then
    echo "🔍 Homebrew detected"
    echo ""
    
    if ! command_exists node; then
        echo "📦 Installing Node.js via Homebrew..."
        echo "This may take a few minutes..."
        brew install node
        
        if [ $? -eq 0 ]; then
            echo "✅ Node.js installed successfully via Homebrew"
        else
            echo "❌ Failed to install Node.js via Homebrew"
        fi
    fi
else
    echo "=================================================="
    echo "⚠️  Node.js Installation Required"
    echo "=================================================="
    echo ""
    echo "Node.js is not installed on your system."
    echo ""
    echo "Please install Node.js using one of these methods:"
    echo ""
    echo "Option 1: Download from official website"
    echo "  → Visit: https://nodejs.org/"
    echo "  → Download the LTS version"
    echo "  → Run the installer"
    echo ""
    echo "Option 2: Install via Homebrew (if you have it)"
    echo "  → Run: brew install node"
    echo ""
    echo "Option 3: Install via NVM (Node Version Manager)"
    echo "  → Run: curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash"
    echo "  → Restart Terminal"
    echo "  → Run: nvm install --lts"
    echo ""
    echo "After installing, run this script again."
    exit 1
fi

echo ""
echo "=================================================="
echo "Final Check"
echo "=================================================="
echo ""

# Final verification
if command_exists node && command_exists npm; then
    echo "✅ Node.js environment is ready!"
    echo "   Node: $(node --version)"
    echo "   npm: $(npm --version)"
    echo ""
    echo "You can now run the B-Mad Core setup:"
    echo "  cd /Users/garyoleary/T-Code\ US-A/forge-framework/libs/bmad-core"
    echo "  npm install"
    echo "  npm test"
    echo ""
else
    echo "❌ Node.js environment is not properly configured"
    echo "Please install Node.js and try again"
fi