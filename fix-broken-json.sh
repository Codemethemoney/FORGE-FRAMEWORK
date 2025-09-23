#!/bin/bash
# Direct fix for broken package.json files

echo "🔧 Directly fixing broken package.json files..."

# Fix common
cat > libs/common/package.json <<'EOF'
{
  "name": "@forge/common",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "files": ["dist"],
  "scripts": {
    "clean": "rimraf dist tsconfig.tsbuildinfo",
    "build": "tsc -b",
    "typecheck": "tsc --noEmit",
    "lint": "echo \"(lint placeholder)\"",
    "test": "echo \"(test placeholder)\""
  },
  "dependencies": {}
}
EOF
echo "✅ Fixed libs/common/package.json"

# Fix hardware-crypto
cat > libs/hardware-crypto/package.json <<'EOF'
{
  "name": "@forge/hardware-crypto",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "files": ["dist"],
  "scripts": {
    "clean": "rimraf dist tsconfig.tsbuildinfo",
    "build": "tsc -b",
    "typecheck": "tsc --noEmit",
    "lint": "echo \"(lint placeholder)\"",
    "test": "echo \"(test placeholder)\""
  },
  "dependencies": {
    "@forge/common": "workspace:*"
  }
}
EOF
echo "✅ Fixed libs/hardware-crypto/package.json"

# Fix observability-core
cat > libs/observability-core/package.json <<'EOF'
{
  "name": "@forge/observability-core",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "files": ["dist"],
  "scripts": {
    "clean": "rimraf dist tsconfig.tsbuildinfo",
    "build": "tsc -b",
    "typecheck": "tsc --noEmit",
    "lint": "echo \"(lint placeholder)\"",
    "test": "echo \"(test placeholder)\""
  },
  "dependencies": {
    "@forge/common": "workspace:*"
  }
}
EOF
echo "✅ Fixed libs/observability-core/package.json"

# Fix observability-metrics
cat > libs/observability-metrics/package.json <<'EOF'
{
  "name": "@forge/observability-metrics",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "files": ["dist"],
  "scripts": {
    "clean": "rimraf dist tsconfig.tsbuildinfo",
    "build": "tsc -b",
    "typecheck": "tsc --noEmit",
    "lint": "echo \"(lint placeholder)\"",
    "test": "echo \"(test placeholder)\""
  },
  "dependencies": {
    "@forge/common": "workspace:*"
  }
}
EOF
echo "✅ Fixed libs/observability-metrics/package.json"

# Fix production-utils
cat > libs/production-utils/package.json <<'EOF'
{
  "name": "@forge/production-utils",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "files": ["dist"],
  "scripts": {
    "clean": "rimraf dist tsconfig.tsbuildinfo",
    "build": "tsc -b",
    "typecheck": "tsc --noEmit",
    "lint": "echo \"(lint placeholder)\"",
    "test": "echo \"(test placeholder)\""
  },
  "dependencies": {
    "@forge/common": "workspace:*"
  }
}
EOF
echo "✅ Fixed libs/production-utils/package.json"

# Fix tcode-memory
cat > libs/tcode-memory/package.json <<'EOF'
{
  "name": "@forge/tcode-memory",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "files": ["dist"],
  "scripts": {
    "clean": "rimraf dist tsconfig.tsbuildinfo",
    "build": "tsc -b",
    "typecheck": "tsc --noEmit",
    "lint": "echo \"(lint placeholder)\"",
    "test": "echo \"(test placeholder)\""
  },
  "dependencies": {
    "@forge/common": "workspace:*",
    "@forge/tcode-core": "workspace:*"
  }
}
EOF
echo "✅ Fixed libs/tcode-memory/package.json"

# Fix tcode-retrieval
cat > libs/tcode-retrieval/package.json <<'EOF'
{
  "name": "@forge/tcode-retrieval",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "files": ["dist"],
  "scripts": {
    "clean": "rimraf dist tsconfig.tsbuildinfo",
    "build": "tsc -b",
    "typecheck": "tsc --noEmit",
    "lint": "echo \"(lint placeholder)\"",
    "test": "echo \"(test placeholder)\""
  },
  "dependencies": {
    "@forge/common": "workspace:*",
    "@forge/tcode-core": "workspace:*"
  }
}
EOF
echo "✅ Fixed libs/tcode-retrieval/package.json"

# Fix tcode-storage
cat > libs/tcode-storage/package.json <<'EOF'
{
  "name": "@forge/tcode-storage",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "files": ["dist"],
  "scripts": {
    "clean": "rimraf dist tsconfig.tsbuildinfo",
    "build": "tsc -b",
    "typecheck": "tsc --noEmit",
    "lint": "echo \"(lint placeholder)\"",
    "test": "echo \"(test placeholder)\""
  },
  "dependencies": {
    "@forge/common": "workspace:*",
    "@forge/tcode-core": "workspace:*"
  }
}
EOF
echo "✅ Fixed libs/tcode-storage/package.json"

echo ""
echo "🔍 Validating all fixes..."
for f in libs/common/package.json libs/hardware-crypto/package.json libs/observability-core/package.json libs/observability-metrics/package.json libs/production-utils/package.json libs/tcode-memory/package.json libs/tcode-retrieval/package.json libs/tcode-storage/package.json; do
  if node -e "JSON.parse(require('fs').readFileSync('$f','utf8'))" >/dev/null 2>&1; then
    echo "  ✅ $f is valid"
  else
    echo "  ❌ $f is still invalid"
  fi
done

echo ""
echo "🚀 Running pnpm install..."
pnpm install

if [ $? -eq 0 ]; then
  echo ""
  echo "✅ SUCCESS! All dependencies installed."
  echo ""
  echo "Run: ./scripts/verify-phase-0.sh"
else
  echo ""
  echo "❌ Installation failed. Checking for remaining issues..."
  pnpm install 2>&1 | head -20
fi
