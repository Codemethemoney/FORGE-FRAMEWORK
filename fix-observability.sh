#!/bin/bash
# Fix OpenTelemetry dependencies

echo "🔧 Fixing observability package dependencies..."

# Use Node.js to properly edit the JSON
node - <<'NODE'
const fs = require('fs');
const p = 'libs/observability/package.json';
const j = JSON.parse(fs.readFileSync(p,'utf8'));

// Add workspace dependencies to regular dependencies
j.dependencies = j.dependencies || {};
j.dependencies['@forge/common'] = 'workspace:*';
j.dependencies['@forge/tcode-core'] = 'workspace:*';

// Remove peerDependencies if they exist
delete j.peerDependencies;

// Write back the fixed JSON
fs.writeFileSync(p, JSON.stringify(j, null, 2));
console.log('✅ Fixed observability dependencies');
NODE

echo ""
echo "🚀 Running pnpm install..."
pnpm install

if [ $? -eq 0 ]; then
  echo ""
  echo "✅ SUCCESS! All dependencies installed."
  echo ""
  echo "Running verification..."
  ./scripts/verify-phase-0.sh
else
  echo ""
  echo "❌ Installation failed. Checking for issues..."
fi
