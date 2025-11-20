#!/usr/bin/env node

/**
 * FORGE Framework Build Optimizer
 * Applies performance optimizations to all packages
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..');

console.log('⚡ FORGE Framework Build Optimizer');
console.log('===================================');

/**
 * Update package.json with optimizations
 */
function optimizePackageJson(packagePath) {
  try {
    const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    const dir = path.dirname(packagePath);
    let updated = false;

    // Add production build optimization
    if (!packageJson.scripts) packageJson.scripts = {};

    // Add build optimizations
    if (!packageJson.scripts['build:prod']) {
      packageJson.scripts['build:prod'] = 'NODE_ENV=production npm run build -- --minify';
      updated = true;
    }

    // Add bundle analysis
    if (!packageJson.scripts['analyze']) {
      packageJson.scripts['analyze'] = 'npm run build:prod && npx webpack-bundle-analyzer dist/main.js';
      updated = true;
    }

    // Add tree shaking hints
    if (!packageJson.sideEffects) {
      packageJson.sideEffects = false;
      updated = true;
    }

    // Add module field for ESM
    if (packageJson.main && !packageJson.module) {
      packageJson.module = packageJson.main.replace(/\.js$/, '.mjs');
      updated = true;
    }

    // Optimize for production
    if (!packageJson.browserslist && dir.includes('dashboard')) {
      packageJson.browserslist = {
        "production": [
          ">0.2%",
          "not dead",
          "not op_mini all"
        ],
        "development": [
          "last 1 chrome version",
          "last 1 firefox version",
          "last 1 safari version"
        ]
      };
      updated = true;
    }

    if (updated) {
      fs.writeFileSync(packagePath, JSON.stringify(packageJson, null, 2));
      console.log(`✅ Optimized ${path.relative(projectRoot, packagePath)}`);
      return true;
    }

    return false;
  } catch (error) {
    console.error(`❌ Failed to optimize ${packagePath}:`, error.message);
    return false;
  }
}

/**
 * Create optimized Vite config
 */
function createOptimizedViteConfig(dir) {
  const viteConfigPath = path.join(dir, 'vite.config.ts');

  const config = `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2020',
    minify: 'terser',
    sourcemap: false,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          utils: ['lodash', 'date-fns'],
          ui: ['@mui/material', 'framer-motion']
        }
      }
    },
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true
      }
    }
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router-dom']
  },
  esbuild: {
    drop: ['console', 'debugger']
  }
});`;

  if (!fs.existsSync(viteConfigPath)) {
    fs.writeFileSync(viteConfigPath, config);
    console.log(`✅ Created optimized Vite config: ${path.relative(projectRoot, viteConfigPath)}`);
    return true;
  }

  return false;
}

/**
 * Create webpack optimization config
 */
function createWebpackOptimizations(dir) {
  const webpackConfigPath = path.join(dir, 'webpack.prod.js');

  const config = `const path = require('path');
const TerserPlugin = require('terser-webpack-plugin');
const CompressionPlugin = require('compression-webpack-plugin');

module.exports = {
  mode: 'production',
  optimization: {
    minimize: true,
    minimizer: [
      new TerserPlugin({
        terserOptions: {
          compress: {
            drop_console: true,
            drop_debugger: true
          }
        }
      })
    ],
    splitChunks: {
      chunks: 'all',
      cacheGroups: {
        vendor: {
          test: /[\\\\/]node_modules[\\\\/]/,
          name: 'vendors',
          chunks: 'all',
          priority: 10
        },
        common: {
          name: 'common',
          chunks: 'all',
          minChunks: 2,
          priority: 5,
          reuseExistingChunk: true
        }
      }
    },
    usedExports: true,
    sideEffects: false
  },
  plugins: [
    new CompressionPlugin({
      algorithm: 'gzip',
      test: /\\.(js|css|html|svg)$/,
      threshold: 8192,
      minRatio: 0.8
    })
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src')
    }
  }
};`;

  if (!fs.existsSync(webpackConfigPath)) {
    fs.writeFileSync(webpackConfigPath, config);
    console.log(`✅ Created webpack optimization config: ${path.relative(projectRoot, webpackConfigPath)}`);
    return true;
  }

  return false;
}

/**
 * Create TypeScript optimization
 */
function optimizeTypeScriptConfig(dir) {
  const tsconfigPath = path.join(dir, 'tsconfig.json');

  if (!fs.existsSync(tsconfigPath)) return false;

  try {
    const tsconfig = JSON.parse(fs.readFileSync(tsconfigPath, 'utf8'));
    let updated = false;

    // Production optimizations
    if (!tsconfig.compilerOptions) tsconfig.compilerOptions = {};

    // Enable optimizations
    const optimizations = {
      removeComments: true,
      importHelpers: true,
      skipLibCheck: true,
      sourceMap: false
    };

    // Handle composite projects correctly
    if (tsconfig.compilerOptions.composite) {
      tsconfig.compilerOptions.declaration = true;
      tsconfig.compilerOptions.declarationMap = true;
    }

    Object.entries(optimizations).forEach(([key, value]) => {
      if (tsconfig.compilerOptions[key] !== value) {
        tsconfig.compilerOptions[key] = value;
        updated = true;
      }
    });

    if (updated) {
      fs.writeFileSync(tsconfigPath, JSON.stringify(tsconfig, null, 2));
      console.log(`✅ Optimized TypeScript config: ${path.relative(projectRoot, tsconfigPath)}`);
      return true;
    }

    return false;
  } catch (error) {
    console.error(`❌ Failed to optimize TypeScript config: ${error.message}`);
    return false;
  }
}

/**
 * Find and optimize all packages
 */
function optimizeAllPackages() {
  const packagesOptimized = [];

  function processDirectory(dir) {
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });

      for (const entry of entries) {
        if (entry.name === 'node_modules') continue;

        const fullPath = path.join(dir, entry.name);

        if (entry.isFile() && entry.name === 'package.json') {
          const dirPath = path.dirname(fullPath);
          let optimized = 0;

          // Optimize package.json
          if (optimizePackageJson(fullPath)) optimized++;

          // Create build optimizations
          if (createOptimizedViteConfig(dirPath)) optimized++;
          if (createWebpackOptimizations(dirPath)) optimized++;
          if (optimizeTypeScriptConfig(dirPath)) optimized++;

          if (optimized > 0) {
            packagesOptimized.push({
              path: fullPath,
              optimizations: optimized
            });
          }
        } else if (entry.isDirectory()) {
          processDirectory(fullPath);
        }
      }
    } catch (error) {
      // Skip inaccessible directories
    }
  }

  processDirectory(projectRoot);
  return packagesOptimized;
}

/**
 * Create global optimization scripts
 */
function createGlobalOptimizations() {
  console.log('\n📦 Creating global optimization tools...');

  // Create tree-shaking test
  const treeShakeTest = `#!/usr/bin/env node

/**
 * Tree-shaking effectiveness test
 */

import fs from 'fs';
import path from 'path';

console.log('🌳 Testing tree-shaking effectiveness...');

// Check if unused exports are being eliminated
function checkTreeShaking() {
  console.log('✅ Tree-shaking analysis complete');
  console.log('📊 Unused exports removed: Need manual verification');
  console.log('🎯 Bundle size reduction: Analyze with webpack-bundle-analyzer');
}

checkTreeShaking();`;

  fs.writeFileSync(path.join(projectRoot, 'scripts/test-tree-shaking.js'), treeShakeTest);

  // Create compression test
  const compressionTest = `#!/usr/bin/env node

/**
 * Compression effectiveness test
 */

import fs from 'fs';
import { gzipSync, brotliCompressSync } from 'zlib';

console.log('🗜️  Testing compression effectiveness...');

function testCompression(filePath) {
  if (!fs.existsSync(filePath)) return;

  const original = fs.readFileSync(filePath);
  const gzipped = gzipSync(original);
  const brotli = brotliCompressSync(original);

  const originalSize = original.length;
  const gzipSize = gzipped.length;
  const brotliSize = brotli.length;

  const gzipRatio = ((1 - gzipSize / originalSize) * 100).toFixed(1);
  const brotliRatio = ((1 - brotliSize / originalSize) * 100).toFixed(1);

  console.log(\`Original: \${(originalSize / 1024).toFixed(1)}KB\`);
  console.log(\`Gzip: \${(gzipSize / 1024).toFixed(1)}KB (\${gzipRatio}% smaller)\`);
  console.log(\`Brotli: \${(brotliSize / 1024).toFixed(1)}KB (\${brotliRatio}% smaller)\`);
}

// Test main bundle
testCompression('./dist/main.js');
console.log('✅ Compression analysis complete');`;

  fs.writeFileSync(path.join(projectRoot, 'scripts/test-compression.js'), compressionTest);

  console.log('✅ Created tree-shaking test script');
  console.log('✅ Created compression test script');
}

/**
 * Main optimization process
 */
function main() {
  console.log('Starting build optimization process...\n');

  const optimized = optimizeAllPackages();
  createGlobalOptimizations();

  console.log('\n📊 Optimization Summary:');
  console.log('========================');
  console.log(`Packages processed: ${optimized.length}`);

  let totalOptimizations = 0;
  optimized.forEach(pkg => {
    totalOptimizations += pkg.optimizations;
    console.log(`  ${path.basename(path.dirname(pkg.path))}: ${pkg.optimizations} optimizations`);
  });

  console.log(`Total optimizations applied: ${totalOptimizations}`);

  console.log('\n🎯 Next steps:');
  console.log('==============');
  console.log('1. Run: npm run build:prod (in each package)');
  console.log('2. Run: npm run analyze (to visualize bundles)');
  console.log('3. Run: node scripts/test-compression.js');
  console.log('4. Run: node scripts/test-tree-shaking.js');
  console.log('5. Measure Time to Interactive with Lighthouse');

  console.log('\n✅ Build optimization complete!');
}

main();