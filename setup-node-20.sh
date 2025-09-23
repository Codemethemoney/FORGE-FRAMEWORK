#!/bin/bash

echo "🔄 Node Version Manager Setup for FORGE Framework"
echo "=================================================="
echo ""

# Check if nvm is installed
if ! command -v nvm &> /dev/null 2>&1; then
  if [ -s "$HOME/.nvm/nvm.sh" ]; then
    source "$HOME/.nvm/nvm.sh"
  elif [ -s "$(brew --prefix 2>/dev/null)/opt/nvm/nvm.sh" ]; then
    source "$(brew --prefix)/opt/nvm/nvm.sh"
  else
    echo "📦 Installing nvm (Node Version Manager)..."
    brew install nvm
    
    # Setup nvm in shell
    mkdir -p ~/.nvm
    
    # Add to .zshrc if not already there
    if ! grep -q 'NVM_DIR' ~/.zshrc; then
      echo "" >> ~/.zshrc
      echo '# NVM Configuration' >> ~/.zshrc
      echo 'export NVM_DIR="$HOME/.nvm"' >> ~/.zshrc
      echo '[ -s "$(brew --prefix)/opt/nvm/nvm.sh" ] && source "$(brew --prefix)/opt/nvm/nvm.sh"' >> ~/.zshrc
      echo '[ -s "$(brew --prefix)/opt/nvm/etc/bash_completion.d/nvm" ] && source "$(brew --prefix)/opt/nvm/etc/bash_completion.d/nvm"' >> ~/.zshrc
    fi
    
    # Source it for current session
    export NVM_DIR="$HOME/.nvm"
    [ -s "$(brew --prefix)/opt/nvm/nvm.sh" ] && source "$(brew --prefix)/opt/nvm/nvm.sh"
    
    echo "✅ nvm installed successfully"
  fi
fi

# Current Node version
echo "📍 Current Node version: $(node -v 2>/dev/null || echo 'Not installed')"
echo ""

# Install Node 20 LTS (recommended for this project)
echo "🚀 Installing Node 20 LTS (recommended for FORGE Framework)..."
nvm install 20
nvm use 20

echo ""
echo "✅ Node 20 LTS is now active: $(node -v)"
echo ""

# Setup .nvmrc for the project
echo "20" > .nvmrc
echo "📝 Created .nvmrc file - nvm will automatically use Node 20 in this directory"

# Ensure pnpm is available
echo ""
echo "🔧 Setting up pnpm..."
corepack enable
corepack prepare pnpm@8.15.6 --activate

echo ""
echo "✅ Setup complete!"
echo ""
echo "📝 Important notes:"
echo "  • Node 20 LTS is now active ($(node -v))"
echo "  • .nvmrc file created - run 'nvm use' to switch to Node 20 automatically"
echo "  • To make this permanent for this project:"
echo "    Add to your .zshrc: 'cd \"\$PWD\" && nvm use 2>/dev/null || true'"
echo ""
echo "🚀 Next steps:"
echo "  1. Close and reopen your terminal (or run: source ~/.zshrc)"
echo "  2. Run: nvm use"
echo "  3. Run: ./fix-all-dependencies.sh"
echo "  4. Run: pnpm build"
