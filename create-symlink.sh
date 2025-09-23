#!/bin/bash

echo "🔗 Creating Symlink Without Spaces"
echo "==================================="
echo ""

CURRENT_PATH="/Users/garyoleary/T-Code US-A/forge-framework"
SYMLINK_PATH="$HOME/forge-framework"

# Check if symlink already exists
if [ -L "$SYMLINK_PATH" ]; then
  echo "⚠️  Symlink already exists at: $SYMLINK_PATH"
  echo "   Removing old symlink..."
  rm "$SYMLINK_PATH"
fi

# Create symlink
echo "📁 Creating symlink..."
echo "   From: $CURRENT_PATH"
echo "   To:   $SYMLINK_PATH"
ln -s "$CURRENT_PATH" "$SYMLINK_PATH"

if [ -L "$SYMLINK_PATH" ]; then
  echo "✅ Symlink created successfully!"
  echo ""
  echo "🚀 You can now work from the symlink path:"
  echo "   cd ~/forge-framework"
  echo ""
  echo "This avoids issues with spaces in the path that can break"
  echo "native module compilation (like TensorFlow.js node bindings)."
  echo ""
  echo "📝 Recommended workflow:"
  echo "  1. cd ~/forge-framework"
  echo "  2. nvm use 20  # If using Node 20"
  echo "  3. pnpm install"
  echo "  4. pnpm build"
else
  echo "❌ Failed to create symlink"
  exit 1
fi
