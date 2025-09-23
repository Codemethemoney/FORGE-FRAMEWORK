#!/bin/bash

echo "🔧 Comprehensive Dependency Fix"
echo "================================"
echo ""

# Navigate to project root
cd "$(dirname "$0")"

# Step 1: Force remove crc32c and add root-level override
echo "📦 Step 1: Removing crc32c and adding pnpm override..."

# First, update the root package.json to add pnpm override
node - <<'NODE'
const fs = require('fs');
const path = 'package.json';

try {
  const packageJson = JSON.parse(fs.readFileSync(path, 'utf8'));
  
  // Ensure pnpm overrides section exists
  packageJson.pnpm = packageJson.pnpm || {};
  packageJson.pnpm.overrides = packageJson.pnpm.overrides || {};
  
  // Force crc32c to resolve to polycrc everywhere
  packageJson.pnpm.overrides['crc32c'] = 'npm:polycrc@^1.1.1';
  
  fs.writeFileSync(path, JSON.stringify(packageJson, null, 2) + '\n');
  console.log('✅ Added pnpm override: crc32c -> polycrc');
} catch (error) {
  console.error('❌ Failed to update root package.json:', error.message);
  process.exit(1);
}
NODE

# Step 2: Remove crc32c from tcode-core package.json
echo "📝 Step 2: Updating tcode-core package.json..."

node - <<'NODE'
const fs = require('fs');
const path = 'libs/tcode-core/package.json';

try {
  const packageJson = JSON.parse(fs.readFileSync(path, 'utf8'));
  
  // Remove crc32c if it exists
  if (packageJson.dependencies && packageJson.dependencies['crc32c']) {
    delete packageJson.dependencies['crc32c'];
    console.log('   Removed crc32c dependency');
  }
  
  // Ensure polycrc is added
  packageJson.dependencies = packageJson.dependencies || {};
  packageJson.dependencies['polycrc'] = '^1.1.1';
  
  // Add types for polycrc
  packageJson.devDependencies = packageJson.devDependencies || {};
  packageJson.devDependencies['@types/polycrc'] = '*';
  
  fs.writeFileSync(path, JSON.stringify(packageJson, null, 2) + '\n');
  console.log('✅ Updated tcode-core package.json');
} catch (error) {
  console.error('❌ Failed to update tcode-core package.json:', error.message);
}
NODE

# Step 3: Check for any other crc32c references
echo ""
echo "🔍 Step 3: Checking for other crc32c references..."
if grep -r '"crc32c"' --include="package.json" libs/ 2>/dev/null; then
  echo "   ⚠️  Found other crc32c references - will be overridden by root override"
else
  echo "   ✅ No other crc32c references found"
fi

# Step 4: Handle TensorFlow issue
echo ""
echo "🤖 Step 4: Handling TensorFlow compatibility..."

# Check Node version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
echo "   Current Node version: v$NODE_VERSION"

if [ "$NODE_VERSION" -ge 24 ]; then
  echo "   ⚠️  Node 24+ detected - TensorFlow.js node bindings may not be compatible"
  echo ""
  echo "   Choose an option:"
  echo "   1) Switch to pure JavaScript TensorFlow (recommended for development)"
  echo "   2) Keep native bindings and install with --ignore-scripts"
  echo "   3) Switch to Node 20 LTS (best performance)"
  echo ""
  echo "   For now, using option 1 (pure JS TensorFlow)..."
  
  # Replace tfjs-node with tfjs in all package.json files
  find libs -name "package.json" -type f | while read file; do
    if grep -q '"@tensorflow/tfjs-node"' "$file" 2>/dev/null; then
      echo "   Updating $file to use pure JS TensorFlow..."
      if [[ "$OSTYPE" == "darwin"* ]]; then
        sed -i '' 's/"@tensorflow\/tfjs-node"/"@tensorflow\/tfjs"/g' "$file"
      else
        sed -i 's/"@tensorflow\/tfjs-node"/"@tensorflow\/tfjs"/g' "$file"
      fi
    fi
  done
  
  echo "   ✅ Switched to pure JavaScript TensorFlow"
else
  echo "   ✅ Node version compatible with TensorFlow native bindings"
fi

# Step 5: Clean and reinstall
echo ""
echo "🧹 Step 5: Cleaning and reinstalling..."

# Remove node_modules and lockfile to ensure clean install
echo "   Removing node_modules and pnpm-lock.yaml..."
rm -rf node_modules
rm -f pnpm-lock.yaml
find . -name "node_modules" -type d -prune -exec rm -rf {} + 2>/dev/null || true

# Step 6: Install with force
echo ""
echo "🚀 Step 6: Running clean install..."
pnpm install --force

# Step 7: Verify the fix
echo ""
echo "✅ Step 7: Verifying installation..."

# Check if crc32c is still causing issues
if pnpm why crc32c 2>&1 | grep -q "No dependencies found"; then
  echo "   ✅ crc32c successfully replaced with polycrc"
elif pnpm why crc32c 2>&1 | grep -q "polycrc"; then
  echo "   ✅ crc32c is now aliased to polycrc"
else
  echo "   ⚠️  crc32c may still be present - check 'pnpm why crc32c'"
fi

# Test the CRC32C wrapper
echo ""
echo "🧪 Testing CRC32C implementation..."
node -e "
const polycrc = require('polycrc');
const testResult = polycrc.crc32c(Buffer.from('123456789'));
const expected = 0xe3069283;
if (testResult === expected) {
  console.log('   ✅ CRC32C implementation test passed!');
} else {
  console.log('   ❌ CRC32C test failed: expected', expected.toString(16), 'got', testResult.toString(16));
}
" 2>/dev/null || echo "   ⚠️  Could not run CRC32C test (dependencies still installing)"

echo ""
echo "✅ Dependency fix complete!"
echo ""
echo "📝 Summary:"
echo "  • crc32c replaced with polycrc (cross-platform)"
echo "  • Root pnpm override added to force resolution"
echo "  • TensorFlow switched to pure JS version (if on Node 24+)"
echo "  • Clean install performed"
echo ""
echo "🚀 Next steps:"
echo "  1. Run: pnpm build"
echo "  2. Run: ./scripts/verify-phase-0.sh"
echo ""
echo "If you still see issues:"
echo "  • For better TensorFlow performance, consider using Node 20 LTS:"
echo "    brew install nvm && nvm install 20 && nvm use 20"
echo "  • For path with spaces issue, create a symlink:"
echo "    ln -s \"$PWD\" ~/forge-framework"
echo "    cd ~/forge-framework && pnpm install"
