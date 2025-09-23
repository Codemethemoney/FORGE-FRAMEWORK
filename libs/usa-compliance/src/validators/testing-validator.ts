/**
 * Testing Validator
 * Validates test coverage and test existence
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import * as path from 'path';
import * as fs from 'fs/promises';
import { glob } from 'glob';
import {
  TestingConfig,
  CategoryDetails,
  FileCompliance,
  ComplianceIssue,
  CoverageReport,
  FileCoverage,
  CoverageMetric
} from '../types';

const execAsync = promisify(exec);

export class TestingValidator {
  /**
   * Validate testing compliance
   */
  async validate(
    projectPath: string,
    config: TestingConfig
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
      // Check for test files
      const testFiles = await this.findTestFiles(projectPath, config);
      
      // Check minimum test files requirement
      if (config.requireTests && testFiles.length === 0) {
        return {
          passed: false,
          score: 0,
          details: {
            totalChecks: 1,
            passedChecks: 0,
            failedChecks: 1,
            skippedChecks: 0,
            metrics: { error: 'No test files found' }
          }
        };
      }

      if (config.minTestFiles && testFiles.length < config.minTestFiles) {
        return {
          passed: false,
          score: (testFiles.length / config.minTestFiles) * 100,
          details: {
            totalChecks: config.minTestFiles,
            passedChecks: testFiles.length,
            failedChecks: config.minTestFiles - testFiles.length,
            skippedChecks: 0,
            metrics: { 
              testFiles: testFiles.length,
              required: config.minTestFiles
            }
          }
        };
      }

      // Run coverage analysis if thresholds are defined
      let coverageReport: CoverageReport | null = null;
      if (config.coverageThresholds) {
        coverageReport = await this.runCoverage(projectPath, config);
      }

      // Analyze results
      const fileCompliance: FileCompliance[] = [];
      let passed = true;
      let score = 100;

      if (coverageReport) {
        const thresholds = config.coverageThresholds;
        const summary = coverageReport.summary;
        
        // Check each threshold
        const checks = [
          { name: 'statements', actual: summary.statements, required: thresholds.statements },
          { name: 'branches', actual: summary.branches, required: thresholds.branches },
          { name: 'functions', actual: summary.functions, required: thresholds.functions },
          { name: 'lines', actual: summary.lines, required: thresholds.lines }
        ];

        for (const check of checks) {
          if (check.actual < check.required) {
            passed = false;
            fileCompliance.push({
              path: 'coverage',
              passed: false,
              issues: [{
                type: 'error',
                rule: `coverage-${check.name}`,
                message: `${check.name} coverage (${check.actual.toFixed(1)}%) is below threshold (${check.required}%)`
              }]
            });
          }
        }

        // Calculate score based on coverage
        const avgCoverage = (
          summary.statements + 
          summary.branches + 
          summary.functions + 
          summary.lines
        ) / 4;
        score = Math.round(avgCoverage);

        // Add file-level coverage details
        for (const file of coverageReport.files) {
          const issues: ComplianceIssue[] = [];
          
          if (file.statements.percentage < thresholds.statements) {
            issues.push({
              type: 'warning',
              rule: 'coverage-statements',
              message: `Statement coverage ${file.statements.percentage.toFixed(1)}% below threshold`
            });
          }

          if (file.branches.percentage < thresholds.branches) {
            issues.push({
              type: 'warning',
              rule: 'coverage-branches',
              message: `Branch coverage ${file.branches.percentage.toFixed(1)}% below threshold`
            });
          }

          fileCompliance.push({
            path: file.path,
            passed: issues.length === 0,
            issues,
            metrics: {
              statements: file.statements.percentage,
              branches: file.branches.percentage,
              functions: file.functions.percentage,
              lines: file.lines.percentage
            }
          });
        }
      }

      return {
        passed,
        score,
        details: {
          totalChecks: testFiles.length,
          passedChecks: passed ? testFiles.length : 0,
          failedChecks: passed ? 0 : 1,
          skippedChecks: 0,
          metrics: {
            testFiles: testFiles.length,
            coverage: coverageReport?.summary
          },
          files: fileCompliance
        }
      };
    } catch (error) {
      console.error('Testing validation failed:', error);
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
   * Find test files in the project
   */
  private async findTestFiles(projectPath: string, config: TestingConfig): Promise<string[]> {
    const patterns = config.testMatch || [
      '**/*.test.{js,jsx,ts,tsx}',
      '**/*.spec.{js,jsx,ts,tsx}',
      '**/test/**/*.{js,jsx,ts,tsx}',
      '**/tests/**/*.{js,jsx,ts,tsx}',
      '**/__tests__/**/*.{js,jsx,ts,tsx}'
    ];

    const ignore = config.testPathIgnorePatterns || [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/coverage/**'
    ];

    const files: string[] = [];
    
    for (const pattern of patterns) {
      const matches = await glob(pattern, {
        cwd: projectPath,
        absolute: true,
        ignore
      });
      files.push(...matches);
    }

    return [...new Set(files)];
  }

  /**
   * Run test coverage analysis
   */
  private async runCoverage(
    projectPath: string,
    config: TestingConfig
  ): Promise<CoverageReport> {
    const framework = config.framework || await this.detectTestFramework(projectPath);
    
    // Try to get coverage from existing report first
    const existingReport = await this.readCoverageReport(projectPath);
    if (existingReport) {
      return existingReport;
    }

    // Run coverage command based on framework
    try {
      const command = this.getCoverageCommand(framework);
      await execAsync(command, { cwd: projectPath });
      
      // Read the generated coverage report
      const report = await this.readCoverageReport(projectPath);
      if (report) {
        return report;
      }
    } catch (error) {
      console.warn('Failed to run coverage:', error);
    }

    // Return empty report if coverage couldn't be determined
    return {
      summary: {
        statements: 0,
        branches: 0,
        functions: 0,
        lines: 0
      },
      files: [],
      uncoveredFiles: []
    };
  }

  /**
   * Detect test framework from package.json
   */
  private async detectTestFramework(projectPath: string): Promise<string> {
    try {
      const packageJson = await fs.readFile(
        path.join(projectPath, 'package.json'),
        'utf-8'
      );
      const pkg = JSON.parse(packageJson);
      
      const devDeps = { ...pkg.dependencies, ...pkg.devDependencies };
      
      if (devDeps.vitest) return 'vitest';
      if (devDeps.jest) return 'jest';
      if (devDeps.mocha) return 'mocha';
      if (devDeps.jasmine) return 'jasmine';
      
      // Check scripts
      const scripts = pkg.scripts || {};
      if (scripts.test?.includes('vitest')) return 'vitest';
      if (scripts.test?.includes('jest')) return 'jest';
      if (scripts.test?.includes('mocha')) return 'mocha';
      
      return 'jest'; // Default
    } catch {
      return 'jest';
    }
  }

  /**
   * Get coverage command for framework
   */
  private getCoverageCommand(framework: string): string {
    switch (framework) {
      case 'vitest':
        return 'npx vitest run --coverage --reporter=json';
      case 'jest':
        return 'npx jest --coverage --coverageReporters=json';
      case 'mocha':
        return 'npx nyc --reporter=json mocha';
      default:
        return 'npm test -- --coverage';
    }
  }

  /**
   * Read coverage report from file
   */
  private async readCoverageReport(projectPath: string): Promise<CoverageReport | null> {
    const possiblePaths = [
      'coverage/coverage-summary.json',
      'coverage/coverage-final.json',
      '.nyc_output/coverage-summary.json',
      'coverage-final.json'
    ];

    for (const reportPath of possiblePaths) {
      const fullPath = path.join(projectPath, reportPath);
      try {
        const content = await fs.readFile(fullPath, 'utf-8');
        const data = JSON.parse(content);
        
        // Parse coverage data based on format
        if (data.total) {
          // coverage-summary.json format
          return {
            summary: {
              statements: data.total.statements.pct,
              branches: data.total.branches.pct,
              functions: data.total.functions.pct,
              lines: data.total.lines.pct
            },
            files: this.parseFileCoverage(data),
            uncoveredFiles: []
          };
        } else {
          // coverage-final.json format
          return this.parseCoverageFinal(data);
        }
      } catch {
        // File doesn't exist or can't be parsed
        continue;
      }
    }

    return null;
  }

  /**
   * Parse file coverage from summary
   */
  private parseFileCoverage(data: any): FileCoverage[] {
    const files: FileCoverage[] = [];
    
    for (const [filepath, coverage] of Object.entries(data)) {
      if (filepath === 'total') continue;
      
      const cov = coverage as any;
      files.push({
        path: filepath,
        statements: {
          total: cov.statements.total,
          covered: cov.statements.covered,
          skipped: cov.statements.skipped || 0,
          percentage: cov.statements.pct
        },
        branches: {
          total: cov.branches.total,
          covered: cov.branches.covered,
          skipped: cov.branches.skipped || 0,
          percentage: cov.branches.pct
        },
        functions: {
          total: cov.functions.total,
          covered: cov.functions.covered,
          skipped: cov.functions.skipped || 0,
          percentage: cov.functions.pct
        },
        lines: {
          total: cov.lines.total,
          covered: cov.lines.covered,
          skipped: cov.lines.skipped || 0,
          percentage: cov.lines.pct
        }
      });
    }

    return files;
  }

  /**
   * Parse coverage-final.json format
   */
  private parseCoverageFinal(data: any): CoverageReport {
    let totalStatements = 0;
    let coveredStatements = 0;
    let totalBranches = 0;
    let coveredBranches = 0;
    let totalFunctions = 0;
    let coveredFunctions = 0;
    let totalLines = 0;
    let coveredLines = 0;

    const files: FileCoverage[] = [];

    for (const [filepath, fileData] of Object.entries(data)) {
      const cov = fileData as any;
      
      // Count statements
      const stmts = Object.values(cov.s || {}) as number[];
      const stmtTotal = stmts.length;
      const stmtCovered = stmts.filter(c => c > 0).length;
      
      // Count branches
      const branches = Object.values(cov.b || {}) as number[][];
      const branchTotal = branches.reduce((sum, b) => sum + b.length, 0);
      const branchCovered = branches.reduce((sum, b) => sum + b.filter(c => c > 0).length, 0);
      
      // Count functions
      const funcs = Object.values(cov.f || {}) as number[];
      const funcTotal = funcs.length;
      const funcCovered = funcs.filter(c => c > 0).length;
      
      // Count lines (approximate from statement map)
      const lineNums = Object.keys(cov.statementMap || {}).length;
      
      totalStatements += stmtTotal;
      coveredStatements += stmtCovered;
      totalBranches += branchTotal;
      coveredBranches += branchCovered;
      totalFunctions += funcTotal;
      coveredFunctions += funcCovered;
      totalLines += lineNums;
      coveredLines += stmtCovered;

      files.push({
        path: filepath,
        statements: {
          total: stmtTotal,
          covered: stmtCovered,
          skipped: 0,
          percentage: stmtTotal > 0 ? (stmtCovered / stmtTotal) * 100 : 100
        },
        branches: {
          total: branchTotal,
          covered: branchCovered,
          skipped: 0,
          percentage: branchTotal > 0 ? (branchCovered / branchTotal) * 100 : 100
        },
        functions: {
          total: funcTotal,
          covered: funcCovered,
          skipped: 0,
          percentage: funcTotal > 0 ? (funcCovered / funcTotal) * 100 : 100
        },
        lines: {
          total: lineNums,
          covered: stmtCovered,
          skipped: 0,
          percentage: lineNums > 0 ? (stmtCovered / lineNums) * 100 : 100
        }
      });
    }

    return {
      summary: {
        statements: totalStatements > 0 ? (coveredStatements / totalStatements) * 100 : 0,
        branches: totalBranches > 0 ? (coveredBranches / totalBranches) * 100 : 0,
        functions: totalFunctions > 0 ? (coveredFunctions / totalFunctions) * 100 : 0,
        lines: totalLines > 0 ? (coveredLines / totalLines) * 100 : 0
      },
      files,
      uncoveredFiles: []
    };
  }
}
