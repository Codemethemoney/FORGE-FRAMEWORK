/**
 * Linting Validator
 * Validates code style and quality using ESLint
 */

import { ESLint } from 'eslint';
import * as path from 'path';
import * as fs from 'fs/promises';
import { glob } from 'glob';
import {
  LintingConfig,
  CategoryDetails,
  FileCompliance,
  ComplianceIssue
} from '../types';

export class LintingValidator {
  private eslint: ESLint | null = null;

  /**
   * Validate linting compliance
   */
  async validate(
    projectPath: string,
    config: LintingConfig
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
      // Initialize ESLint
      await this.initializeESLint(projectPath, config);

      // Find files to lint
      const files = await this.findFiles(projectPath, config.ignorePatterns);
      
      if (files.length === 0) {
        return {
          passed: true,
          score: 100,
          details: {
            totalChecks: 0,
            passedChecks: 0,
            failedChecks: 0,
            skippedChecks: 0,
            metrics: { message: 'No files to lint' }
          }
        };
      }

      // Run linting
      const results = await this.eslint!.lintFiles(files);

      // Apply fixes if requested
      if (config.fix) {
        await ESLint.outputFixes(results);
      }

      // Process results
      const fileCompliance: FileCompliance[] = [];
      let totalErrors = 0;
      let totalWarnings = 0;
      let fixableErrors = 0;
      let fixableWarnings = 0;

      for (const result of results) {
        const issues: ComplianceIssue[] = [];
        
        for (const message of result.messages) {
          issues.push({
            type: message.severity === 2 ? 'error' : 'warning',
            rule: message.ruleId || 'unknown',
            message: message.message,
            line: message.line,
            column: message.column,
            endLine: message.endLine,
            endColumn: message.endColumn,
            fixable: message.fix !== undefined,
            suggestion: message.suggestions?.[0]?.desc
          });

          if (message.severity === 2) {
            totalErrors++;
            if (message.fix) fixableErrors++;
          } else {
            totalWarnings++;
            if (message.fix) fixableWarnings++;
          }
        }

        fileCompliance.push({
          path: path.relative(projectPath, result.filePath),
          passed: result.errorCount === 0,
          issues
        });
      }

      // Check against thresholds
      const maxErrors = config.maxErrors ?? Infinity;
      const maxWarnings = config.maxWarnings ?? Infinity;
      const passed = totalErrors <= maxErrors && totalWarnings <= maxWarnings;

      // Calculate score
      const errorWeight = 5;
      const warningWeight = 1;
      const maxDeductions = 100;
      const deductions = Math.min(
        (totalErrors * errorWeight) + (totalWarnings * warningWeight),
        maxDeductions
      );
      const score = Math.max(0, 100 - deductions);

      return {
        passed,
        score,
        details: {
          totalChecks: files.length,
          passedChecks: fileCompliance.filter(f => f.passed).length,
          failedChecks: fileCompliance.filter(f => !f.passed).length,
          skippedChecks: 0,
          metrics: {
            totalErrors,
            totalWarnings,
            fixableErrors,
            fixableWarnings
          },
          files: fileCompliance
        }
      };
    } catch (error) {
      console.error('Linting validation failed:', error);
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
   * Initialize ESLint with configuration
   */
  private async initializeESLint(projectPath: string, config: LintingConfig): Promise<void> {
    const options: ESLint.Options = {
      cwd: projectPath,
      fix: config.fix,
      cache: true,
      cacheLocation: path.join(projectPath, 'node_modules/.cache/eslint/')
    };

    // Check for existing config file
    const configFile = config.configFile || await this.findConfigFile(projectPath);
    if (configFile) {
      options.overrideConfigFile = configFile;
    } else {
      // Use default configuration
      options.overrideConfig = {
        extends: config.extends || ['eslint:recommended'],
        plugins: config.plugins || [],
        rules: config.rules || this.getDefaultRules(),
        parserOptions: {
          ecmaVersion: 2022,
          sourceType: 'module',
          ecmaFeatures: {
            jsx: true
          }
        },
        env: {
          browser: true,
          node: true,
          es2022: true
        }
      };
    }

    this.eslint = new ESLint(options);
  }

  /**
   * Find ESLint config file
   */
  private async findConfigFile(projectPath: string): Promise<string | null> {
    const configFiles = [
      '.eslintrc.js',
      '.eslintrc.cjs',
      '.eslintrc.json',
      '.eslintrc.yaml',
      '.eslintrc.yml',
      'eslint.config.js',
      'eslint.config.mjs'
    ];

    for (const file of configFiles) {
      const filepath = path.join(projectPath, file);
      try {
        await fs.access(filepath);
        return filepath;
      } catch {
        // File doesn't exist, continue
      }
    }

    return null;
  }

  /**
   * Find files to lint
   */
  private async findFiles(projectPath: string, ignorePatterns?: string[]): Promise<string[]> {
    const defaultPatterns = [
      '**/*.js',
      '**/*.jsx',
      '**/*.ts',
      '**/*.tsx',
      '**/*.mjs',
      '**/*.cjs'
    ];

    const defaultIgnore = [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/coverage/**',
      '**/.next/**',
      '**/.cache/**',
      '**/*.min.js'
    ];

    const ignore = [...defaultIgnore, ...(ignorePatterns || [])];

    const files: string[] = [];
    
    for (const pattern of defaultPatterns) {
      const matches = await glob(pattern, {
        cwd: projectPath,
        absolute: true,
        ignore
      });
      files.push(...matches);
    }

    return [...new Set(files)]; // Remove duplicates
  }

  /**
   * Get default ESLint rules
   */
  private getDefaultRules(): Record<string, any> {
    return {
      'no-console': 'warn',
      'no-debugger': 'error',
      'no-unused-vars': ['error', { 
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_'
      }],
      'no-undef': 'error',
      'semi': ['error', 'always'],
      'quotes': ['error', 'single', { avoidEscape: true }],
      'indent': ['error', 2, { SwitchCase: 1 }],
      'comma-dangle': ['error', 'never'],
      'arrow-parens': ['error', 'as-needed'],
      'no-trailing-spaces': 'error',
      'eol-last': ['error', 'always'],
      'no-multiple-empty-lines': ['error', { max: 1 }],
      'object-curly-spacing': ['error', 'always'],
      'array-bracket-spacing': ['error', 'never'],
      'keyword-spacing': 'error',
      'space-before-blocks': 'error',
      'space-infix-ops': 'error',
      'prefer-const': 'error',
      'no-var': 'error',
      'prefer-template': 'warn',
      'prefer-arrow-callback': 'warn',
      'no-duplicate-imports': 'error'
    };
  }
}
