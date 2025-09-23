#!/bin/bash
# Fix tcode-core dependency versions

echo "🔧 Fixing tcode-core dependency versions..."

# Use Node.js to properly edit the JSON
node - <<'NODE'
const fs = require('fs');
const p = 'libs/tcode-core/package.json';
const j = JSON.parse(fs.readFileSync(p,'utf8'));

// Fix versions in all dependency sections
for (const sec of ['dependencies','devDependencies','optionalDependencies','peerDependencies']) {
  if (!j[sec]) continue;
  if (j[sec]['lz4-wasm']) {
    console.log(`  Fixing lz4-wasm from ${j[sec]['lz4-wasm']} to 0.9.2`);
    j[sec]['lz4-wasm'] = '0.9.2';
  }
  if (j[sec]['crc32c']) {
    console.log(`  Fixing crc32c from ${j[sec]['crc32c']} to 0.6.0`);
    j[sec]['crc32c'] = '0.6.0';
  }
}

fs.writeFileSync(p, JSON.stringify(j, null, 2));
console.log('✅ Patched libs/tcode-core/package.json');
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
  echo "❌ Installation failed. Checking for more version issues..."
  pnpm install 2>&1 | grep "ERR_PNPM_NO_MATCHING_VERSION" -A 5
fi
