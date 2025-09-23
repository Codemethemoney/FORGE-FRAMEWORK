/**
 * Compliance Validator - Main Implementation
 * Orchestrates all compliance checks for US-A contracts
 */

import {
  ComplianceResult,
  ComplianceOptions,
  ComplianceCategory,
  ComplianceViolation,
  ComplianceWarning,
  ComplianceReport
} from './types';
import { USAContract } from '@forge/usa-contracts';
import { LintingValidator } from './validators/linting-validator';
import { TestingValidator } from './validators/testing-validator';
import { TypingValidator } from './validators/typing-validator';
import { LicenseValidator } from './validators/license-validator';
import { DocumentationValidator } from './validators/documentation-validator';
import { SecurityValidator } from './validators/security-validator';
import { ComplianceReporter } from './reporters/compliance-reporter';
import { ComplianceFixer } from './fixers/compliance-fixer';
import * as path from 'path';
import * as fs from 'fs/promises';
import chalk from 'chalk';
import ora from 'ora';

export class ComplianceValidator {
  private options: ComplianceOptions;
  private lintingValidator: LintingValidator;
  private testingValidator: TestingValidator;
  private typingValidator: TypingValidator;
  private licenseValidator: LicenseValidator;
  private documentationValidator: DocumentationValidator;
  private securityValidator: SecurityValidator;
  private reporter: ComplianceReporter;
  private fixer: ComplianceFixer;
  private cache: Map<string, any> = new Map();

  constructor(options: ComplianceOptions = {}) {
    this.options = {
      parallel: true,
      timeout: 60000,
      fix: false,
      cache: true,
      quiet: false,
      verbose: false,
      reporters: ['console'],
      outputDir: './compliance-reports',
      ...options
    };

    // Initialize validators
    this.lintingValidator = new LintingValidator();
    this.testingValidator = new TestingValidator();
    this.typingValidator = new TypingValidator();
    this.licenseValidator = new LicenseValidator();
    this.documentationValidator = new DocumentationValidator();
    this.securityValidator = new SecurityValidator();
    this.reporter = new ComplianceReporter();
    this.fixer = new ComplianceFixer();
  }

  /**
   * Validate compliance for a contract
   */
  async validate(
    contract: USAContract,
    projectPath: string = process.cwd()
  ): Promise<ComplianceResult> {
    const startTime = performance.now();
    const spinner = this.options.quiet ? null : ora('Running compliance validation...').start();

    try {
      // Check cache if enabled
      const cacheKey = `${contract.id}:${contract.version}`;
      if (this.options.cache && this.cache.has(cacheKey)) {
        if (!this.options.quiet) {
          spinner?.succeed('Using cached compliance results');
        }
        return this.cache.get(cacheKey);
      }

      // Run all category validations
      const categories = await this.runCategoryValidations(contract, projectPath);

      // Collect violations and warnings
      const violations = this.collectViolations(categories);
      const warnings = this.collectWarnings(categories);

      // Calculate overall score
      const score = this.calculateScore(categories);

      // Generate suggestions
      const suggestions = this.generateSuggestions(violations, warnings);

      // Check if issues are fixable
      const fixable = violations.some(v => v.fixable) || 
                     categories.some(c => c.details.files?.some(f => 
                       f.issues.some(i => i.fixable)
                     ));

      // Generate report if requested
      const report = await this.generateReport(categories, violations, warnings);

      const result: ComplianceResult = {
        contractId: contract.id,
        timestamp: Date.now(),
        passed: violations.filter(v => v.severity === 'critical' || v.severity === 'high').length === 0,
        score,
        categories,
        violations,
        warnings,
        suggestions,
        fixable,
        report
      };

      // Cache result
      if (this.options.cache) {
        this.cache.set(cacheKey, result);
      }

      // Apply fixes if requested
      if (this.options.fix && fixable) {
        await this.applyFixes(result, projectPath);
      }

      const duration = performance.now() - startTime;

      if (!this.options.quiet) {
        if (result.passed) {
          spinner?.succeed(chalk.green(`✓ Compliance validation passed (score: ${score}/100) in ${(duration/1000).toFixed(2)}s`));
        } else {
          spinner?.fail(chalk.red(`✗ Compliance validation failed (score: ${score}/100) in ${(duration/1000).toFixed(2)}s`));
        }

        this.printSummary(result);
      }

      return result;
    } catch (error) {
      spinner?.fail(chalk.red('Compliance validation failed'));
      throw error;
    }
  }

  /**
   * Run all category validations
   */
  private async runCategoryValidations(
    contract: USAContract,
    projectPath: string
  ): Promise<ComplianceCategory[]> {
    const categories: ComplianceCategory[] = [];
    const compliance = contract.compliance;

    // Determine which categories to run
    const categoriesToRun = this.options.categories || [
      'linting',
      'testing',
      'typing',
      'licensing',
      'documentation',
      'security'
    ];

    const skipCategories = this.options.skipCategories || [];

    // Run validations based on contract requirements
    const validations: Promise<ComplianceCategory>[] = [];

    if (compliance.linting?.required && 
        categoriesToRun.includes('linting') && 
        !skipCategories.includes('linting')) {
      validations.push(this.validateLinting(contract, projectPath));
    }

    if (compliance.testing?.required && 
        categoriesToRun.includes('testing') && 
        !skipCategories.includes('testing')) {
      validations.push(this.validateTesting(contract, projectPath));
    }

    if (compliance.typing?.required && 
        categoriesToRun.includes('typing') && 
        !skipCategories.includes('typing')) {
      validations.push(this.validateTyping(contract, projectPath));
    }

    if (compliance.licensing?.required && 
        categoriesToRun.includes('licensing') && 
        !skipCategories.includes('licensing')) {
      validations.push(this.validateLicensing(contract, projectPath));
    }

    if (compliance.documentation?.required && 
        categoriesToRun.includes('documentation') && 
        !skipCategories.includes('documentation')) {
      validations.push(this.validateDocumentation(contract, projectPath));
    }

    if (compliance.security?.required && 
        categoriesToRun.includes('security') && 
        !skipCategories.includes('security')) {
      validations.push(this.validateSecurity(contract, projectPath));
    }

    if (this.options.parallel) {
      const results = await Promise.all(validations);
      categories.push(...results);
    } else {
      for (const validation of validations) {
        categories.push(await validation);
      }
    }

    return categories;
  }

  /**
   * Validate linting compliance
   */
  private async validateLinting(
    contract: USAContract,
    projectPath: string
  ): Promise<ComplianceCategory> {
    const config = contract.compliance.linting;
    const result = await this.lintingValidator.validate(projectPath, {
      enabled: config?.required || true,
      rules: config?.rules,
      maxErrors: config?.maxErrors,
      maxWarnings: config?.maxWarnings,
      fix: this.options.fix
    });

    return {
      name: 'linting',
      passed: result.passed,
      score: result.score,
      required: config?.required || true,
      details: result.details
    };
  }

  /**
   * Validate testing compliance
   */
  private async validateTesting(
    contract: USAContract,
    projectPath: string
  ): Promise<ComplianceCategory> {
    const config = contract.compliance.testing;
    const result = await this.testingValidator.validate(projectPath, {
      enabled: config?.required || true,
      coverageThresholds: config?.minCoverage,
      requireTests: config?.requireTests,
      minTestFiles: config?.minTestFiles
    });

    return {
      name: 'testing',
      passed: result.passed,
      score: result.score,
      required: config?.required || true,
      details: result.details
    };
  }

  /**
   * Validate typing compliance
   */
  private async validateTyping(
    contract: USAContract,
    projectPath: string
  ): Promise<ComplianceCategory> {
    const config = contract.compliance.typing;
    const result = await this.typingValidator.validate(projectPath, {
      enabled: config?.required || true,
      strict: config?.strict,
      checkJs: config?.checkJs,
      noImplicitAny: config?.noImplicitAny,
      strictNullChecks: config?.strictNullChecks
    });

    return {
      name: 'typing',
      passed: result.passed,
      score: result.score,
      required: config?.required || true,
      details: result.details
    };
  }

  /**
   * Validate licensing compliance
   */
  private async validateLicensing(
    contract: USAContract,
    projectPath: string
  ): Promise<ComplianceCategory> {
    const config = contract.compliance.licensing;
    const result = await this.licenseValidator.validate(projectPath, {
      enabled: config?.required || false,
      allowedLicenses: config?.allowed,
      prohibitedLicenses: config?.prohibited,
      requireLicense: config?.requireFile,
      checkDependencies: true
    });

    return {
      name: 'licensing',
      passed: result.passed,
      score: result.score,
      required: config?.required || false,
      details: result.details
    };
  }

  /**
   * Validate documentation compliance
   */
  private async validateDocumentation(
    contract: USAContract,
    projectPath: string
  ): Promise<ComplianceCategory> {
    const config = contract.compliance.documentation;
    const result = await this.documentationValidator.validate(projectPath, {
      enabled: config?.required || false,
      requireReadme: config?.requireReadme,
      requireChangelog: config?.requireChangelog,
      requireJsdoc: config?.requireJsdoc,
      minCoverage: config?.minCoverage
    });

    return {
      name: 'documentation',
      passed: result.passed,
      score: result.score,
      required: config?.required || false,
      details: result.details
    };
  }

  /**
   * Validate security compliance
   */
  private async validateSecurity(
    contract: USAContract,
    projectPath: string
  ): Promise<ComplianceCategory> {
    const config = contract.compliance.security;
    const result = await this.securityValidator.validate(projectPath, {
      enabled: config?.required || false,
      auditLevel: config?.auditLevel,
      checkDependencies: config?.checkDependencies
    });

    return {
      name: 'security',
      passed: result.passed,
      score: result.score,
      required: config?.required || false,
      details: result.details
    };
  }

  /**
   * Collect all violations from categories
   */
  private collectViolations(categories: ComplianceCategory[]): ComplianceViolation[] {
    const violations: ComplianceViolation[] = [];

    for (const category of categories) {
      if (!category.passed && category.required) {
        // Add category-level violation
        violations.push({
          category: category.name,
          rule: `${category.name}-compliance`,
          severity: 'high',
          message: `${category.name} compliance check failed`,
          impact: `Score: ${category.score}/100, Failed: ${category.details.failedChecks}`,
          fixable: false
        });

        // Add file-level violations
        if (category.details.files) {
          for (const file of category.details.files) {
            if (!file.passed) {
              for (const issue of file.issues) {
                if (issue.type === 'error') {
                  violations.push({
                    category: category.name,
                    rule: issue.rule,
                    severity: 'medium',
                    message: issue.message,
                    file: file.path,
                    location: issue.line ? {
                      start: { line: issue.line, column: issue.column || 0 }
                    } : undefined,
                    impact: 'Code quality issue',
                    fixable: issue.fixable || false,
                    fixCommand: issue.fixable ? `npm run fix:${category.name}` : undefined
                  });
                }
              }
            }
          }
        }
      }
    }

    return violations;
  }

  /**
   * Collect all warnings from categories
   */
  private collectWarnings(categories: ComplianceCategory[]): ComplianceWarning[] {
    const warnings: ComplianceWarning[] = [];

    for (const category of categories) {
      if (category.details.files) {
        for (const file of category.details.files) {
          for (const issue of file.issues) {
            if (issue.type === 'warning') {
              warnings.push({
                category: category.name,
                rule: issue.rule,
                message: issue.message,
                file: file.path,
                suggestion: issue.suggestion
              });
            }
          }
        }
      }
    }

    return warnings;
  }

  /**
   * Calculate overall compliance score
   */
  private calculateScore(categories: ComplianceCategory[]): number {
    if (categories.length === 0) return 100;

    const requiredCategories = categories.filter(c => c.required);
    const optionalCategories = categories.filter(c => !c.required);

    // Required categories have 80% weight
    const requiredWeight = 0.8;
    const optionalWeight = 0.2;

    let requiredScore = 0;
    if (requiredCategories.length > 0) {
      requiredScore = requiredCategories.reduce((sum, c) => sum + c.score, 0) / requiredCategories.length;
    } else {
      requiredScore = 100;
    }

    let optionalScore = 0;
    if (optionalCategories.length > 0) {
      optionalScore = optionalCategories.reduce((sum, c) => sum + c.score, 0) / optionalCategories.length;
    } else {
      optionalScore = 100;
    }

    const totalScore = (requiredScore * requiredWeight) + (optionalScore * optionalWeight);
    return Math.round(totalScore);
  }

  /**
   * Generate suggestions based on violations and warnings
   */
  private generateSuggestions(
    violations: ComplianceViolation[],
    warnings: ComplianceWarning[]
  ): string[] {
    const suggestions: string[] = [];

    // Group violations by category
    const violationsByCategory = new Map<string, ComplianceViolation[]>();
    for (const violation of violations) {
      if (!violationsByCategory.has(violation.category)) {
        violationsByCategory.set(violation.category, []);
      }
      violationsByCategory.get(violation.category)!.push(violation);
    }

    // Generate category-specific suggestions
    for (const [category, categoryViolations] of violationsByCategory) {
      const fixableCount = categoryViolations.filter(v => v.fixable).length;
      
      if (fixableCount > 0) {
        suggestions.push(
          `Run 'npm run fix:${category}' to automatically fix ${fixableCount} ${category} issue(s)`
        );
      }

      switch (category) {
        case 'linting':
          suggestions.push('Review and update ESLint configuration to match project standards');
          break;
        case 'testing':
          suggestions.push('Add more tests to meet coverage requirements');
          suggestions.push('Ensure all critical paths have test coverage');
          break;
        case 'typing':
          suggestions.push('Enable strict TypeScript mode for better type safety');
          suggestions.push('Add explicit types to function parameters and return values');
          break;
        case 'licensing':
          suggestions.push('Review and update dependency licenses');
          suggestions.push('Ensure all dependencies have compatible licenses');
          break;
        case 'documentation':
          suggestions.push('Add JSDoc comments to public APIs');
          suggestions.push('Update README with current project information');
          break;
        case 'security':
          suggestions.push('Run npm audit fix to resolve security vulnerabilities');
          suggestions.push('Update dependencies to latest secure versions');
          break;
      }
    }

    // Add general suggestions based on warning count
    if (warnings.length > 10) {
      suggestions.push('Consider addressing warnings to improve code quality');
    }

    return [...new Set(suggestions)]; // Remove duplicates
  }

  /**
   * Generate compliance report
   */
  private async generateReport(
    categories: ComplianceCategory[],
    violations: ComplianceViolation[],
    warnings: ComplianceWarning[]
  ): Promise<ComplianceReport | undefined> {
    if (!this.options.reporters || this.options.reporters.length === 0) {
      return undefined;
    }

    const format = this.options.reporters[0] as any;
    const report = await this.reporter.generate(
      categories,
      violations,
      warnings,
      format
    );

    // Save report if output directory specified
    if (this.options.outputDir && format !== 'console') {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `compliance-report-${timestamp}.${format}`;
      const filepath = path.join(this.options.outputDir, filename);
      
      await fs.mkdir(this.options.outputDir, { recursive: true });
      await fs.writeFile(filepath, report.content);
      
      if (this.options.verbose) {
        console.log(chalk.gray(`Report saved to: ${filepath}`));
      }
    }

    return report;
  }

  /**
   * Apply automatic fixes
   */
  private async applyFixes(
    result: ComplianceResult,
    projectPath: string
  ): Promise<void> {
    if (!this.options.quiet) {
      console.log(chalk.yellow('\nApplying automatic fixes...'));
    }

    const fixResult = await this.fixer.fix(result, projectPath);

    if (!this.options.quiet) {
      if (fixResult.fixed) {
        console.log(chalk.green(`✓ Fixed ${fixResult.issuesFixed} issue(s) in ${fixResult.filesFixed} file(s)`));
        if (fixResult.remaining > 0) {
          console.log(chalk.yellow(`  ${fixResult.remaining} issue(s) require manual intervention`));
        }
      } else {
        console.log(chalk.red('✗ No automatic fixes could be applied'));
      }
    }
  }

  /**
   * Print compliance summary to console
   */
  private printSummary(result: ComplianceResult): void {
    if (this.options.quiet) return;

    console.log('\n' + chalk.bold('Compliance Summary:'));
    console.log('─'.repeat(50));

    // Print categories
    for (const category of result.categories) {
      const icon = category.passed ? '✓' : '✗';
      const color = category.passed ? chalk.green : chalk.red;
      const required = category.required ? ' (required)' : ' (optional)';
      
      console.log(
        color(`  ${icon} ${category.name}${required}: ${category.score}/100`)
      );
      
      if (this.options.verbose && category.details) {
        console.log(chalk.gray(`     Total: ${category.details.totalChecks}, ` +
          `Passed: ${category.details.passedChecks}, ` +
          `Failed: ${category.details.failedChecks}`));
      }
    }

    console.log('─'.repeat(50));
    console.log(chalk.bold(`Overall Score: ${result.score}/100`));

    // Print violation summary
    if (result.violations.length > 0) {
      console.log('\n' + chalk.red(`Violations: ${result.violations.length}`));
      if (!this.options.verbose) {
        const criticalCount = result.violations.filter(v => v.severity === 'critical').length;
        const highCount = result.violations.filter(v => v.severity === 'high').length;
        if (criticalCount > 0) {
          console.log(chalk.red(`  Critical: ${criticalCount}`));
        }
        if (highCount > 0) {
          console.log(chalk.red(`  High: ${highCount}`));
        }
      }
    }

    // Print warning summary
    if (result.warnings.length > 0) {
      console.log(chalk.yellow(`Warnings: ${result.warnings.length}`));
    }

    // Print suggestions
    if (result.suggestions.length > 0 && !this.options.quiet) {
      console.log('\n' + chalk.cyan('Suggestions:'));
      for (const suggestion of result.suggestions.slice(0, 3)) {
        console.log(chalk.cyan(`  • ${suggestion}`));
      }
    }

    // Print fix availability
    if (result.fixable) {
      console.log('\n' + chalk.yellow('💡 Some issues can be automatically fixed with --fix'));
    }
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Get validator version
   */
  getVersion(): string {
    return '1.0.0';
  }
}
