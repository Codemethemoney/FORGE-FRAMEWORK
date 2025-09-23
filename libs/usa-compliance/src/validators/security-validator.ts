/**
 * Security Validator
 * Validates security compliance and vulnerability scanning
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';
import * as fs from 'fs/promises';
import { glob } from 'glob';
import {
  SecurityConfig,
  CategoryDetails,
  FileCompliance,
  ComplianceIssue
} from '../types';

const execAsync = promisify(exec);

interface SecurityVulnerability {
  package: string;
  severity: 'low' | 'moderate' | 'high' | 'critical';
  vulnerability: string;
  description: string;
  fixAvailable: boolean;
  path: string[];
}

interface SecurityScanResult {
  vulnerabilities: SecurityVulnerability[];
  summary: {
    total: number;
    low: number;
    moderate: number;
    high: number;
    critical: number;
  };
}

export class SecurityValidator {
  /**
   * Validate security compliance
   */
  async validate(
    projectPath: string,
    config: SecurityConfig
  ): Promise<{
    passed: boolean;
    score: number;
    details: CategoryDetails;
  }> {
    if (!config.enabled) {
      return {
        passed: true,
        score: 100,
        details: {
          totalChecks: 0,
          passedChecks: 0,
          failedChecks: 0,
          skippedChecks: 0
        }
      };
    }

    try {
      const fileCompliance: FileCompliance[] = [];
      const issues: ComplianceIssue[] = [];

      // Run dependency vulnerability scan
      let scanResult: SecurityScanResult | null = null;
      if (config.checkDependencies !== false) {
        scanResult = await this.runSecurityAudit(projectPath);
        
        // Process vulnerabilities
        for (const vuln of scanResult.vulnerabilities) {
          if (this.shouldReportVulnerability(vuln, config.auditLevel)) {
            issues.push({
              type: vuln.severity === 'critical' || vuln.severity === 'high' ? 'error' : 'warning',
              rule: `security-${vuln.severity}`,
              message: `${vuln.package}: ${vuln.vulnerability} - ${vuln.description}`,
              fixable: vuln.fixAvailable,
              suggestion: vuln.fixAvailable ? 
                `Run "npm audit fix" to resolve` : 
                `Manual review required for ${vuln.package}`
            });
          }
        }
      }

      // Scan for security patterns in code
      const codeIssues = await this.scanCodePatterns(projectPath, config);
      for (const [file, fileIssues] of codeIssues) {
        fileCompliance.push({
          path: file,
          passed: fileIssues.filter(i => i.type === 'error').length === 0,
          issues: fileIssues
        });
      }

      // Check for security headers and configurations
      const configIssues = await this.checkSecurityConfigurations(projectPath);
      issues.push(...configIssues);

      // Add main compliance entry if there are issues
      if (issues.length > 0) {
        fileCompliance.push({
          path: 'package.json',
          passed: issues.filter(i => i.type === 'error').length === 0,
          issues
        });
      }

      // Calculate metrics
      const criticalCount = scanResult?.summary.critical || 0;
      const highCount = scanResult?.summary.high || 0;
      const moderateCount = scanResult?.summary.moderate || 0;
      const lowCount = scanResult?.summary.low || 0;
      
      // Determine pass/fail based on audit level
      let passed = true;
      if (config.auditLevel === 'critical' && criticalCount > 0) {
        passed = false;
      } else if (config.auditLevel === 'high' && (criticalCount + highCount) > 0) {
        passed = false;
      } else if (config.auditLevel === 'moderate' && (criticalCount + highCount + moderateCount) > 0) {
        passed = false;
      } else if (config.auditLevel === 'low' && scanResult && scanResult.summary.total > 0) {
        passed = false;
      }

      // Calculate score
      let score = 100;
      if (scanResult) {
        const weightedVulns = 
          (criticalCount * 20) +
          (highCount * 10) +
          (moderateCount * 5) +
          (lowCount * 2);
        score = Math.max(0, 100 - weightedVulns);
      }

      return {
        passed,
        score,
        details: {
          totalChecks: (scanResult?.vulnerabilities.length || 0) + fileCompliance.length,
          passedChecks: fileCompliance.filter(f => f.passed).length,
          failedChecks: fileCompliance.filter(f => !f.passed).length + (scanResult?.summary.total || 0),
          skippedChecks: 0,
          metrics: {
            vulnerabilities: scanResult?.summary || { total: 0, critical: 0, high: 0, moderate: 0, low: 0 },
            codeIssues: fileCompliance.reduce((sum, f) => sum + f.issues.length, 0)
          },
          files: fileCompliance
        }
      };
    } catch (error) {
      console.error('Security validation failed:', error);
      return {
        passed: false,
        score: 0,
        details: {
          totalChecks: 0,
          passedChecks: 0,
          failedChecks: 0,
          skippedChecks: 0,
          metrics: { error: error.message }
        }
      };
    }
  }

  /**
   * Run security audit on dependencies
   */
  private async runSecurityAudit(projectPath: string): Promise<SecurityScanResult> {
    try {
      // Check which package manager is being used
      const hasPackageLock = await this.fileExists(path.join(projectPath, 'package-lock.json'));
      const hasYarnLock = await this.fileExists(path.join(projectPath, 'yarn.lock'));
      const hasPnpmLock = await this.fileExists(path.join(projectPath, 'pnpm-lock.yaml'));

      let auditCommand: string;
      if (hasPnpmLock) {
        auditCommand = 'pnpm audit --json';
      } else if (hasYarnLock) {
        auditCommand = 'yarn audit --json';
      } else {
        auditCommand = 'npm audit --json';
      }

      const { stdout } = await execAsync(auditCommand, { 
        cwd: projectPath,
        maxBuffer: 10 * 1024 * 1024 // 10MB buffer for large audit results
      });

      // Parse audit results
      if (hasYarnLock) {
        return this.parseYarnAudit(stdout);
      } else {
        return this.parseNpmAudit(stdout);
      }
    } catch (error: any) {
      // Audit commands return non-zero exit codes when vulnerabilities are found
      // Try to parse the output anyway
      if (error.stdout) {
        try {
          return this.parseNpmAudit(error.stdout);
        } catch {
          // Fall through to return empty result
        }
      }
      
      return {
        vulnerabilities: [],
        summary: { total: 0, low: 0, moderate: 0, high: 0, critical: 0 }
      };
    }
  }

  /**
   * Parse npm audit JSON output
   */
  private parseNpmAudit(output: string): SecurityScanResult {
    try {
      const data = JSON.parse(output);
      const vulnerabilities: SecurityVulnerability[] = [];

      // npm 7+ format
      if (data.vulnerabilities) {
        for (const [pkg, info] of Object.entries(data.vulnerabilities)) {
          const vulnInfo = info as any;
          vulnerabilities.push({
            package: pkg,
            severity: vulnInfo.severity,
            vulnerability: vulnInfo.via?.[0]?.title || 'Unknown vulnerability',
            description: vulnInfo.via?.[0]?.url || '',
            fixAvailable: vulnInfo.fixAvailable === true,
            path: vulnInfo.nodes || []
          });
        }
      }
      // npm 6 format
      else if (data.advisories) {
        for (const advisory of Object.values(data.advisories) as any[]) {
          vulnerabilities.push({
            package: advisory.module_name,
            severity: advisory.severity,
            vulnerability: advisory.title,
            description: advisory.overview,
            fixAvailable: advisory.patched_versions !== '<0.0.0',
            path: advisory.paths || []
          });
        }
      }

      const summary = data.metadata || {
        total: vulnerabilities.length,
        critical: vulnerabilities.filter(v => v.severity === 'critical').length,
        high: vulnerabilities.filter(v => v.severity === 'high').length,
        moderate: vulnerabilities.filter(v => v.severity === 'moderate').length,
        low: vulnerabilities.filter(v => v.severity === 'low').length
      };

      return { vulnerabilities, summary };
    } catch (error) {
      console.error('Failed to parse npm audit output:', error);
      return {
        vulnerabilities: [],
        summary: { total: 0, low: 0, moderate: 0, high: 0, critical: 0 }
      };
    }
  }

  /**
   * Parse yarn audit JSON output
   */
  private parseYarnAudit(output: string): SecurityScanResult {
    const vulnerabilities: SecurityVulnerability[] = [];
    const lines = output.split('\n').filter(line => line.trim());

    for (const line of lines) {
      try {
        const data = JSON.parse(line);
        if (data.type === 'auditAdvisory') {
          const advisory = data.data.advisory;
          vulnerabilities.push({
            package: advisory.module_name,
            severity: advisory.severity,
            vulnerability: advisory.title,
            description: advisory.overview,
            fixAvailable: advisory.patched_versions !== '<0.0.0',
            path: advisory.paths || []
          });
        }
      } catch {
        // Skip non-JSON lines
      }
    }

    const summary = {
      total: vulnerabilities.length,
      critical: vulnerabilities.filter(v => v.severity === 'critical').length,
      high: vulnerabilities.filter(v => v.severity === 'high').length,
      moderate: vulnerabilities.filter(v => v.severity === 'moderate').length,
      low: vulnerabilities.filter(v => v.severity === 'low').length
    };

    return { vulnerabilities, summary };
  }

  /**
   * Scan code for security patterns
   */
  private async scanCodePatterns(
    projectPath: string,
    config: SecurityConfig
  ): Promise<Map<string, ComplianceIssue[]>> {
    const issues = new Map<string, ComplianceIssue[]>();
    
    const patterns = config.scanPatterns || [
      '**/*.js',
      '**/*.jsx',
      '**/*.ts',
      '**/*.tsx'
    ];

    const exclude = config.excludePatterns || [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**'
    ];

    const files = await this.findFiles(projectPath, patterns, exclude);

    for (const file of files) {
      const content = await fs.readFile(file, 'utf-8');
      const fileIssues = this.scanFileForSecurityIssues(content);
      
      if (fileIssues.length > 0) {
        issues.set(path.relative(projectPath, file), fileIssues);
      }
    }

    return issues;
  }

  /**
   * Scan file content for security issues
   */
  private scanFileForSecurityIssues(content: string): ComplianceIssue[] {
    const issues: ComplianceIssue[] = [];
    const lines = content.split('\n');

    // Security patterns to check
    const securityPatterns = [
      {
        pattern: /eval\s*\(/,
        rule: 'no-eval',
        message: 'Avoid using eval() - it can execute arbitrary code',
        severity: 'error' as const
      },
      {
        pattern: /innerHTML\s*=/,
        rule: 'no-inner-html',
        message: 'Avoid using innerHTML - use textContent or sanitized HTML',
        severity: 'warning' as const
      },
      {
        pattern: /document\.write\s*\(/,
        rule: 'no-document-write',
        message: 'Avoid using document.write() - it can be exploited for XSS',
        severity: 'warning' as const
      },
      {
        pattern: /require\s*\(\s*[^'"]/,
        rule: 'no-dynamic-require',
        message: 'Avoid dynamic require() - it can load arbitrary modules',
        severity: 'warning' as const
      },
      {
        pattern: /process\.env\.\w+\s*\|\|/,
        rule: 'env-fallback',
        message: 'Environment variable has fallback - ensure secure defaults',
        severity: 'info' as const
      },
      {
        pattern: /password|secret|api[_-]?key|token/i,
        rule: 'potential-secret',
        message: 'Potential hardcoded secret detected',
        severity: 'error' as const,
        requiresValue: true
      }
    ];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      for (const check of securityPatterns) {
        if (check.pattern.test(line)) {
          // For potential secrets, check if it's actually a hardcoded value
          if (check.requiresValue) {
            if (!/=\s*["'][^"']+["']/.test(line) || line.includes('process.env')) {
              continue; // Skip if it's not a hardcoded string or uses env vars
            }
          }

          issues.push({
            type: check.severity === 'error' ? 'error' : 'warning',
            rule: check.rule,
            message: check.message,
            line: i + 1,
            fixable: false
          });
        }
      }
    }

    return issues;
  }

  /**
   * Check security configurations
   */
  private async checkSecurityConfigurations(projectPath: string): Promise<ComplianceIssue[]> {
    const issues: ComplianceIssue[] = [];

    // Check for .env file in repository
    if (await this.fileExists(path.join(projectPath, '.env'))) {
      const gitignore = await this.readFile(path.join(projectPath, '.gitignore'));
      if (!gitignore || !gitignore.includes('.env')) {
        issues.push({
          type: 'error',
          rule: 'env-in-repo',
          message: '.env file found - should be in .gitignore',
          fixable: true,
          suggestion: 'Add .env to .gitignore'
        });
      }
    }

    // Check for package-lock.json or yarn.lock
    const hasLockFile = 
      await this.fileExists(path.join(projectPath, 'package-lock.json')) ||
      await this.fileExists(path.join(projectPath, 'yarn.lock')) ||
      await this.fileExists(path.join(projectPath, 'pnpm-lock.yaml'));

    if (!hasLockFile) {
      issues.push({
        type: 'warning',
        rule: 'no-lock-file',
        message: 'No lock file found - dependencies may vary between installations',
        fixable: true,
        suggestion: 'Run npm/yarn/pnpm install to generate lock file'
      });
    }

    return issues;
  }

  /**
   * Check if vulnerability should be reported based on audit level
   */
  private shouldReportVulnerability(
    vuln: SecurityVulnerability,
    auditLevel?: string
  ): boolean {
    const severityOrder = ['low', 'moderate', 'high', 'critical'];
    const vulnIndex = severityOrder.indexOf(vuln.severity);
    const thresholdIndex = severityOrder.indexOf(auditLevel || 'low');
    
    return vulnIndex >= thresholdIndex;
  }

  /**
   * Find files matching patterns
   */
  private async findFiles(
    projectPath: string,
    patterns: string[],
    exclude: string[]
  ): Promise<string[]> {
    const files: string[] = [];
    
    for (const pattern of patterns) {
      const matches = await glob(pattern, {
        cwd: projectPath,
        absolute: true,
        ignore: exclude
      });
      files.push(...matches);
    }

    return [...new Set(files)];
  }

  /**
   * Check if file exists
   */
  private async fileExists(filepath: string): Promise<boolean> {
    try {
      await fs.access(filepath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Read file content
   */
  private async readFile(filepath: string): Promise<string | null> {
    try {
      return await fs.readFile(filepath, 'utf-8');
    } catch {
      return null;
    }
  }
}
