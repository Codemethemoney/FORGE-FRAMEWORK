#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🔒 FORGE Framework Security Audit');
console.log('==================================\n');

const auditResults = {
  vulnerabilities: 0,
  criticalIssues: [],
  recommendations: [],
  passed: [],
};

// 1. Package Vulnerability Scan
console.log('1. 📦 Package Vulnerability Scan');
try {
  const auditOutput = execSync('pnpm audit', { encoding: 'utf8', stdio: 'pipe' });

  // Parse the text output for vulnerability counts
  const criticalMatch = auditOutput.match(/(\d+)\s+critical/i);
  const highMatch = auditOutput.match(/(\d+)\s+high/i);
  const moderateMatch = auditOutput.match(/(\d+)\s+moderate/i);
  const lowMatch = auditOutput.match(/(\d+)\s+low/i);

  const critical = criticalMatch ? parseInt(criticalMatch[1]) : 0;
  const high = highMatch ? parseInt(highMatch[1]) : 0;
  const moderate = moderateMatch ? parseInt(moderateMatch[1]) : 0;
  const low = lowMatch ? parseInt(lowMatch[1]) : 0;

  const total = critical + high + moderate + low;
  auditResults.vulnerabilities = total;

  if (critical > 0) {
    auditResults.criticalIssues.push(`${critical} critical vulnerabilities found`);
  }
  if (high > 0) {
    auditResults.recommendations.push(`${high} high vulnerabilities found - should be fixed`);
  }

  if (total === 0) {
    console.log('   ✅ No vulnerabilities found');
    auditResults.passed.push('Package security');
  } else {
    console.log(`   ⚠️  Found ${total} vulnerabilities (${critical} critical, ${high} high)`);
  }
} catch (error) {
  // If audit fails, it might be because there are vulnerabilities (exit code 1)
  const errorOutput = error.stdout ? error.stdout.toString() : '';
  if (errorOutput.includes('vulnerabilities found')) {
    console.log('   ⚠️  Vulnerabilities found (check pnpm audit output)');
    auditResults.recommendations.push('Review and fix package vulnerabilities');
  } else {
    console.log('   ❌ Package audit failed to run');
    auditResults.criticalIssues.push('Package audit failed');
  }
}

// 2. Dependency License Check
console.log('\n2. 📜 Dependency License Check');
try {
  const licenses = execSync('npx license-checker --summary --onlyAllow "MIT;Apache-2.0;BSD-3-Clause;BSD-2-Clause;ISC"',
    { encoding: 'utf8', stdio: 'pipe' });
  console.log('   ✅ All dependencies use approved licenses');
  auditResults.passed.push('License compliance');
} catch (error) {
  console.log('   ⚠️  Some dependencies may have incompatible licenses');
  auditResults.recommendations.push('Review dependency licenses');
}

// 3. TypeScript Configuration Security
console.log('\n3. 🛡️  TypeScript Security Configuration');
const tsConfigs = [
  'tsconfig.json',
  'tsconfig.base.json',
  'packages/forge-cli/tsconfig.json'
];

let tsSecure = true;
tsConfigs.forEach(config => {
  const configPath = path.join(process.cwd(), config);
  if (fs.existsSync(configPath)) {
    try {
      let tsConfigContent = fs.readFileSync(configPath, 'utf8');
      // Remove comments from JSON
      tsConfigContent = tsConfigContent.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      const tsConfig = JSON.parse(tsConfigContent);
      const opts = tsConfig.compilerOptions || {};

      // Check for security-relevant settings
      if (!opts.strict) {
        auditResults.recommendations.push(`Enable strict mode in ${config}`);
        tsSecure = false;
      }
      if (opts.allowJs && !opts.checkJs) {
        auditResults.recommendations.push(`Enable checkJs in ${config} when allowJs is true`);
      }
    } catch (error) {
      console.log(`   ⚠️  Could not parse ${config}: ${error.message}`);
      auditResults.recommendations.push(`Fix JSON syntax in ${config}`);
      tsSecure = false;
    }
  }
});

if (tsSecure) {
  console.log('   ✅ TypeScript security settings configured');
  auditResults.passed.push('TypeScript security');
}

// 4. Environment Variables Security
console.log('\n4. 🔐 Environment Variables Security');
const envFiles = ['.env', '.env.local', '.env.production'];
let envSecure = true;

envFiles.forEach(envFile => {
  if (fs.existsSync(envFile)) {
    const envContent = fs.readFileSync(envFile, 'utf8');
    const lines = envContent.split('\n');

    lines.forEach((line, index) => {
      // Skip comments and empty lines
      if (line.trim().startsWith('#') || !line.trim()) return;

      // Check for sensitive keys with actual values (not placeholders)
      const sensitivePatterns = [
        /^(.*password|.*secret|.*key|.*token)\s*=\s*([^$#\s][^#\n]*)/i
      ];

      sensitivePatterns.forEach(pattern => {
        const match = line.match(pattern);
        if (match && !match[2].startsWith('${') && match[2].trim() !== '') {
          auditResults.criticalIssues.push(`Potential exposed secret in ${envFile}:${index + 1}: ${match[1]}`);
          envSecure = false;
        }
      });
    });
  }
});

if (envSecure) {
  console.log('   ✅ No exposed secrets in environment files');
  auditResults.passed.push('Environment security');
}

// 5. Security Headers Configuration
console.log('\n5. 🔒 Security Headers Configuration');
const securityConfigPath = path.join(process.cwd(), 'configs/security.ts');
if (fs.existsSync(securityConfigPath)) {
  const securityConfig = fs.readFileSync(securityConfigPath, 'utf8');

  const requiredHeaders = ['helmet', 'cors', 'rateLimit', 'contentSecurityPolicy'];
  const hasAllHeaders = requiredHeaders.every(header => securityConfig.includes(header));

  if (hasAllHeaders) {
    console.log('   ✅ Security headers configuration found');
    auditResults.passed.push('Security headers');
  } else {
    auditResults.recommendations.push('Complete security headers configuration');
  }
} else {
  auditResults.recommendations.push('Create security headers configuration');
}

// 6. File Permissions Check
console.log('\n6. 📁 File Permissions Check');
try {
  const sensitiveFiles = [
    'package.json',
    'pnpm-lock.yaml',
    'configs/security.ts',
    '.env',
    '.env.production'
  ];

  let permissionsSecure = true;
  sensitiveFiles.forEach(file => {
    if (fs.existsSync(file)) {
      const stats = fs.statSync(file);
      const mode = (stats.mode & parseInt('777', 8)).toString(8);

      if (mode.endsWith('77') || mode.endsWith('66')) {
        auditResults.recommendations.push(`Restrict permissions for ${file} (currently ${mode})`);
        permissionsSecure = false;
      }
    }
  });

  if (permissionsSecure) {
    console.log('   ✅ File permissions are appropriate');
    auditResults.passed.push('File permissions');
  }
} catch (error) {
  console.log('   ⚠️  Could not check file permissions');
}

// Generate Report
console.log('\n' + '='.repeat(50));
console.log('📊 SECURITY AUDIT SUMMARY');
console.log('='.repeat(50));

console.log(`\n✅ Passed Checks: ${auditResults.passed.length}`);
auditResults.passed.forEach(check => console.log(`   • ${check}`));

if (auditResults.recommendations.length > 0) {
  console.log(`\n⚠️  Recommendations: ${auditResults.recommendations.length}`);
  auditResults.recommendations.forEach(rec => console.log(`   • ${rec}`));
}

if (auditResults.criticalIssues.length > 0) {
  console.log(`\n❌ Critical Issues: ${auditResults.criticalIssues.length}`);
  auditResults.criticalIssues.forEach(issue => console.log(`   • ${issue}`));
  process.exit(1);
} else {
  console.log('\n🎉 Security audit completed successfully!');
  console.log(`📈 Security Score: ${auditResults.passed.length}/${auditResults.passed.length + auditResults.recommendations.length} (${Math.round((auditResults.passed.length / (auditResults.passed.length + auditResults.recommendations.length)) * 100)}%)`);
}

// Save detailed report
const reportPath = path.join(process.cwd(), 'security-audit-report.json');
fs.writeFileSync(reportPath, JSON.stringify({
  timestamp: new Date().toISOString(),
  results: auditResults,
  version: '1.0.0'
}, null, 2));

console.log(`\n📄 Detailed report saved to: ${reportPath}`);