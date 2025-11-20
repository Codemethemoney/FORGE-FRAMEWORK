#!/usr/bin/env node

/**
 * FORGE Framework Bundle Analyzer
 * Analyzes bundle sizes and generates optimization recommendations
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..');

console.log('🔍 FORGE Framework Performance Analysis');
console.log('==========================================');

/**
 * Analyze directory size
 */
function getDirectorySize(dirPath) {
  let totalSize = 0;

  function calculateSize(currentPath) {
    try {
      const stats = fs.statSync(currentPath);

      if (stats.isDirectory()) {
        const files = fs.readdirSync(currentPath);
        files.forEach(file => {
          calculateSize(path.join(currentPath, file));
        });
      } else {
        totalSize += stats.size;
      }
    } catch (error) {
      // Skip inaccessible files
    }
  }

  calculateSize(dirPath);
  return totalSize;
}

/**
 * Format bytes to human readable
 */
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Analyze bundle sizes
 */
function analyzeBundles() {
  console.log('\n📊 Bundle Size Analysis:');
  console.log('========================');

  const packages = [];

  // Find all packages with dist folders
  function findDistDirectories(dir) {
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });

      for (const entry of entries) {
        if (entry.name === 'node_modules') continue;

        const fullPath = path.join(dir, entry.name);

        if (entry.isDirectory()) {
          if (entry.name === 'dist') {
            const packageJsonPath = path.join(path.dirname(fullPath), 'package.json');
            let packageName = path.basename(path.dirname(fullPath));

            if (fs.existsSync(packageJsonPath)) {
              try {
                const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
                packageName = packageJson.name || packageName;
              } catch (error) {
                // Use directory name as fallback
              }
            }

            const size = getDirectorySize(fullPath);
            packages.push({
              name: packageName,
              path: fullPath,
              size,
              relativeSize: size
            });
          } else {
            findDistDirectories(fullPath);
          }
        }
      }
    } catch (error) {
      // Skip inaccessible directories
    }
  }

  findDistDirectories(projectRoot);

  // Sort by size (largest first)
  packages.sort((a, b) => b.size - a.size);

  let totalSize = 0;
  packages.forEach(pkg => totalSize += pkg.size);

  console.log(`Total bundle size: ${formatBytes(totalSize)}\n`);

  // Show top 15 packages
  console.log('Largest packages:');
  packages.slice(0, 15).forEach((pkg, index) => {
    const percentage = ((pkg.size / totalSize) * 100).toFixed(1);
    console.log(`${(index + 1).toString().padStart(2)}. ${pkg.name.padEnd(30)} ${formatBytes(pkg.size).padStart(8)} (${percentage}%)`);
  });

  return { packages, totalSize };
}

/**
 * Analyze dependencies
 */
function analyzeDependencies() {
  console.log('\n📦 Dependency Analysis:');
  console.log('========================');

  const packageJsons = [];

  function findPackageJsons(dir) {
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });

      for (const entry of entries) {
        if (entry.name === 'node_modules') continue;

        const fullPath = path.join(dir, entry.name);

        if (entry.isFile() && entry.name === 'package.json') {
          packageJsons.push(fullPath);
        } else if (entry.isDirectory()) {
          findPackageJsons(fullPath);
        }
      }
    } catch (error) {
      // Skip inaccessible directories
    }
  }

  findPackageJsons(projectRoot);

  const allDependencies = new Set();
  const heavyDependencies = new Set();

  packageJsons.forEach(packagePath => {
    try {
      const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
      const deps = {
        ...packageJson.dependencies,
        ...packageJson.devDependencies
      };

      Object.keys(deps).forEach(dep => {
        allDependencies.add(dep);

        // Flag potentially heavy dependencies
        if (dep.includes('typescript') || dep.includes('webpack') ||
            dep.includes('babel') || dep.includes('eslint') ||
            dep.includes('rollup') || dep.includes('vite')) {
          heavyDependencies.add(dep);
        }
      });
    } catch (error) {
      // Skip invalid package.json files
    }
  });

  console.log(`Total unique dependencies: ${allDependencies.size}`);
  console.log(`Heavy dependencies: ${heavyDependencies.size}`);

  if (heavyDependencies.size > 0) {
    console.log('\nHeavy dependencies detected:');
    Array.from(heavyDependencies).slice(0, 10).forEach(dep => {
      console.log(`  - ${dep}`);
    });
  }

  return { allDependencies, heavyDependencies };
}

/**
 * Generate optimization recommendations
 */
function generateRecommendations(bundleAnalysis, depAnalysis) {
  console.log('\n🚀 Optimization Recommendations:');
  console.log('=================================');

  const recommendations = [];

  // Bundle size recommendations
  if (bundleAnalysis.totalSize > 10 * 1024 * 1024) { // > 10MB
    recommendations.push('⚠️  Large bundle size detected. Consider code splitting.');
  }

  // Check for duplicate dependencies
  if (depAnalysis.allDependencies.size > 100) {
    recommendations.push('📦 High dependency count. Review for duplicates and unused packages.');
  }

  // Heavy dependency recommendations
  if (depAnalysis.heavyDependencies.size > 10) {
    recommendations.push('🏋️  Many heavy dependencies. Consider lighter alternatives.');
  }

  // Specific recommendations
  recommendations.push('✅ Enable tree shaking in all builds');
  recommendations.push('✅ Implement code splitting for routes');
  recommendations.push('✅ Use dynamic imports for large libraries');
  recommendations.push('✅ Enable gzip/brotli compression');
  recommendations.push('✅ Optimize images and assets');
  recommendations.push('✅ Consider using smaller bundle alternatives');

  recommendations.forEach(rec => console.log(rec));

  return recommendations;
}

/**
 * Generate webpack bundle analyzer config
 */
function generateAnalyzerConfig() {
  const config = `
const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer');

module.exports = {
  plugins: [
    new BundleAnalyzerPlugin({
      analyzerMode: 'static',
      openAnalyzer: false,
      reportFilename: 'bundle-report.html',
      generateStatsFile: true,
      statsFilename: 'bundle-stats.json'
    })
  ]
};
`;

  fs.writeFileSync(path.join(projectRoot, 'webpack.analyzer.js'), config);
  console.log('\n📈 Generated webpack.analyzer.js for detailed analysis');
}

/**
 * Main analysis
 */
function main() {
  const bundleAnalysis = analyzeBundles();
  const depAnalysis = analyzeDependencies();
  const recommendations = generateRecommendations(bundleAnalysis, depAnalysis);

  generateAnalyzerConfig();

  // Summary
  console.log('\n📋 Summary:');
  console.log('===========');
  console.log(`Total bundle size: ${formatBytes(bundleAnalysis.totalSize)}`);
  console.log(`Packages analyzed: ${bundleAnalysis.packages.length}`);
  console.log(`Unique dependencies: ${depAnalysis.allDependencies.size}`);
  console.log(`Optimization opportunities: ${recommendations.length}`);

  // Performance targets
  console.log('\n🎯 Performance Targets:');
  console.log('=======================');
  console.log('✅ Initial load: <100KB (Current: Need analysis)');
  console.log('✅ Time to interactive: <2s');
  console.log('✅ Bundle per route: <50KB');
  console.log('✅ Images optimized: WebP/AVIF');
  console.log('✅ Code splitting: Enabled');

  console.log('\n🚀 Analysis complete! Run webpack.analyzer.js for detailed visualization.');
}

main();