#!/bin/bash

echo "🔧 Final Build Fixes for FORGE Framework"
echo "========================================="
echo ""

cd "$(dirname "$0")"

# Fix 1: Update turbo.json (pipeline → tasks)
echo "📝 Fix 1: Updating turbo.json for Turbo v2..."
node - <<'NODE'
const fs = require('fs');
const turboPath = 'turbo.json';

try {
  const turboConfig = JSON.parse(fs.readFileSync(turboPath, 'utf8'));
  
  if (turboConfig.pipeline && !turboConfig.tasks) {
    turboConfig.tasks = turboConfig.pipeline;
    delete turboConfig.pipeline;
    fs.writeFileSync(turboPath, JSON.stringify(turboConfig, null, 2) + '\n');
    console.log('   ✅ Renamed "pipeline" to "tasks" in turbo.json');
  } else if (turboConfig.tasks) {
    console.log('   ✅ turbo.json already uses "tasks"');
  } else {
    console.log('   ⚠️  No pipeline or tasks found in turbo.json');
  }
} catch (error) {
  console.error('   ❌ Failed to update turbo.json:', error.message);
}
NODE

# Fix 2: Create missing forge init script
echo ""
echo "📝 Fix 2: Creating missing forge init script..."
mkdir -p scripts/forge

cat > scripts/forge/init.js << 'EOF'
#!/usr/bin/env node

/**
 * FORGE Framework Initialization Script
 * This script runs during postinstall to set up the development environment
 */

console.log('🚀 FORGE Framework Initialization');
console.log('==================================');

const fs = require('fs');
const path = require('path');

// Check Node version
const nodeVersion = process.version;
const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0]);

if (majorVersion < 20) {
  console.warn(`⚠️  Node ${nodeVersion} detected. Node 20+ is recommended for best compatibility.`);
} else {
  console.log(`✅ Node ${nodeVersion} detected`);
}

// Check if running in CI
if (process.env.CI) {
  console.log('📦 Running in CI environment');
}

// Ensure dist directories exist for CLI tools
const cliPackages = [
  'libs/usa-ci/dist',
  'libs/usa-performance/dist', 
  'libs/usa-rollback/dist'
];

for (const dir of cliPackages) {
  const fullPath = path.join(process.cwd(), dir);
  if (!fs.existsSync(fullPath)) {
    fs.mkdirSync(fullPath, { recursive: true });
    
    // Create placeholder CLI files to prevent bin warnings
    const cliFile = path.join(fullPath, 'cli.js');
    fs.writeFileSync(cliFile, '#!/usr/bin/env node\nconsole.log("Build required before using this CLI");');
    fs.chmodSync(cliFile, '755');
  }
}

console.log('✅ FORGE initialization complete');
console.log('');
console.log('Next steps:');
console.log('  1. Run: pnpm build');
console.log('  2. Run: ./scripts/verify-phase-0.sh');
EOF

chmod +x scripts/forge/init.js

echo "   ✅ Created scripts/forge/init.js"

# Fix 3: Create a safer postinstall script
echo ""
echo "📝 Fix 3: Creating safe postinstall handler..."

cat > scripts/postinstall-safe.js << 'EOF'
#!/usr/bin/env node

const fs = require('fs');
const { spawnSync } = require('child_process');

function exists(path) {
  try {
    fs.accessSync(path);
    return true;
  } catch {
    return false;
  }
}

console.log('Running postinstall tasks...');

// Only run husky if .git exists
if (exists('.git')) {
  if (exists('node_modules/.bin/husky')) {
    console.log('Setting up git hooks with Husky...');
    const result = spawnSync('npx', ['husky', 'install'], { 
      stdio: 'inherit', 
      shell: true 
    });
    if (result.status !== 0) {
      console.warn('⚠️  Husky install had issues, but continuing...');
    }
  }
} else {
  console.log('Skipping Husky (no .git directory found)');
}

// Run forge init if it exists
if (exists('scripts/forge/init.js')) {
  const result = spawnSync('node', ['scripts/forge/init.js'], { 
    stdio: 'inherit' 
  });
  if (result.status !== 0) {
    console.warn('⚠️  Forge init had issues, but continuing...');
  }
}
EOF

# Fix 4: Update package.json to use safe postinstall
echo ""
echo "📝 Fix 4: Updating package.json postinstall..."

node - <<'NODE'
const fs = require('fs');
const packagePath = 'package.json';

try {
  const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
  
  pkg.scripts = pkg.scripts || {};
  pkg.scripts.postinstall = 'node scripts/postinstall-safe.js';
  pkg.scripts['forge:init'] = 'node scripts/forge/init.js';
  
  fs.writeFileSync(packagePath, JSON.stringify(pkg, null, 2) + '\n');
  console.log('   ✅ Updated postinstall script to use safe handler');
} catch (error) {
  console.error('   ❌ Failed to update package.json:', error.message);
}
NODE

# Fix 5: Initialize git if not present (optional)
echo ""
echo "🔍 Fix 5: Checking git repository..."

if [ ! -d ".git" ]; then
  echo "   ⚠️  No .git directory found"
  echo "   Would you like to initialize git? (Recommended for Husky hooks)"
  echo "   Run: git init && git add . && git commit -m 'Initial commit'"
else
  echo "   ✅ Git repository found"
fi

echo ""
echo "✅ All fixes applied!"
echo ""
echo "🚀 Now run these commands:"
echo "   1. pnpm install        # Re-run to execute new postinstall"
echo "   2. pnpm build          # Build all packages"
echo "   3. ./scripts/verify-phase-0.sh  # Verify everything works"
echo ""
echo "If build still fails, try:"
echo "   npx turbo run build --force"
