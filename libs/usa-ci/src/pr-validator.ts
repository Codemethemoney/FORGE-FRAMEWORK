import { USAContract } from '@forge/usa-contracts';
import { ComplianceValidator } from '@forge/usa-compliance';
import { ScopeCalculator } from '@forge/usa-scope';
import { PRValidationResult, FileChange, Violation } from './types';
import { EventEmitter } from 'events';
import * as path from 'path';

export interface PRValidatorOptions {
  workDir?: string;
  strictMode?: boolean;
  autoComment?: boolean;
  blockOnWarnings?: boolean;
  requireTests?: boolean;
  requireDocs?: boolean;
}

export class PRValidator extends EventEmitter {
  private workDir: string;
  private options: PRValidatorOptions;
  private complianceValidator: ComplianceValidator;
  private scopeCalculator: ScopeCalculator;

  constructor(options: PRValidatorOptions = {}) {
    super();
    
    this.workDir = options.workDir || process.cwd();
    this.options = {
      strictMode: false,
      autoComment: true,
      blockOnWarnings: false,
      requireTests: true,
      requireDocs: true,
      ...options
    };

    this.complianceValidator = new ComplianceValidator({ workDir: this.workDir });
    this.scopeCalculator = new ScopeCalculator({ workDir: this.workDir });
  }

  /**
   * Validate PR against contract
   */
  async validate(
    contract: USAContract,
    prData: {
      number: number;
      title: string;
      description: string;
      branch: string;
      baseBranch: string;
      files: FileChange[];
      author: string;
    }
  ): Promise<PRValidationResult> {
    this.emit('validation:start', prData);

    const violations: Violation[] = [];
    const suggestions: string[] = [];

    // 1. Validate PR metadata
    this.validatePRMetadata(prData, contract, violations, suggestions);

    // 2. Check file changes against scope
    await this.validateFileScope(prData.files, contract, violations, suggestions);

    // 3. Validate code changes
    await this.validateCodeChanges(prData.files, contract, violations, suggestions);

    // 4. Check for tests
    if (this.options.requireTests) {
      this.validateTestCoverage(prData.files, violations, suggestions);
    }

    // 5. Check for documentation
    if (this.options.requireDocs) {
      this.validateDocumentation(prData.files, violations, suggestions);
    }

    // 6. Run compliance checks
    const complianceReport = await this.complianceValidator.validate({
      files: prData.files.map(f => f.path),
      contract
    });

    if (!complianceReport.passed) {
      complianceReport.issues.forEach(issue => {
        violations.push({
          type: 'compliance',
          severity: issue.severity,
          message: issue.message,
          file: issue.file,
          line: issue.line,
          fixable: issue.fixable,
          suggestion: issue.suggestion
        });
      });
    }

    // 7. Check for security issues
    await this.validateSecurity(prData.files, violations, suggestions);

    // 8. Validate commit messages
    await this.validateCommitMessages(prData.branch, contract, violations, suggestions);

    // Determine pass/fail
    const passed = this.determinePassed(violations);
    const canMerge = this.canMerge(violations);

    // Generate comprehensive report
    const result: PRValidationResult = {
      id: `pr-${prData.number}-${Date.now()}`,
      prNumber: prData.number,
      branch: prData.branch,
      contractId: contract.id,
      passed,
      validation: {
        valid: passed,
        errors: violations.filter(v => v.severity === 'critical').map(v => ({
          message: v.message,
          file: v.file,
          line: v.line
        })),
        warnings: violations.filter(v => v.severity === 'high' || v.severity === 'medium').map(v => ({
          message: v.message,
          file: v.file,
          line: v.line
        }))
      } as any,
      compliance: complianceReport,
      scopeAnalysis: await this.scopeCalculator.analyze(
        contract.scope,
        prData.files.map(f => f.path)
      ),
      filesChanged: prData.files,
      violations,
      suggestions,
      canMerge,
      timestamp: new Date()
    };

    this.emit('validation:complete', result);
    return result;
  }

  /**
   * Validate PR metadata
   */
  private validatePRMetadata(
    prData: any,
    contract: USAContract,
    violations: Violation[],
    suggestions: string[]
  ): void {
    // Check PR title format
    const titlePattern = contract.metadata?.prTitlePattern || /^(feat|fix|docs|style|refactor|test|chore)(\(.+\))?: .+/;
    if (typeof titlePattern === 'string' && !new RegExp(titlePattern).test(prData.title)) {
      violations.push({
        type: 'contract',
        severity: 'medium',
        message: `PR title doesn't match required pattern: ${titlePattern}`,
        fixable: true,
        suggestion: 'Update PR title to follow conventional commit format'
      });
    }

    // Check PR description
    if (!prData.description || prData.description.length < 50) {
      violations.push({
        type: 'contract',
        severity: 'low',
        message: 'PR description is too short or missing',
        fixable: true,
        suggestion: 'Add a detailed description explaining the changes'
      });
      suggestions.push('Include: What changed, Why it changed, How to test');
    }

    // Check for linked issues
    const issuePattern = /#\d+|[A-Z]+-\d+/g;
    if (!issuePattern.test(prData.description)) {
      suggestions.push('Consider linking related issues or tickets');
    }
  }

  /**
   * Validate file scope
   */
  private async validateFileScope(
    files: FileChange[],
    contract: USAContract,
    violations: Violation[],
    suggestions: string[]
  ): Promise<void> {
    const analysis = await this.scopeCalculator.analyze(
      contract.scope,
      files.map(f => f.path)
    );

    analysis.violations.forEach(violation => {
      violations.push({
        type: 'scope',
        severity: 'high',
        message: violation.message,
        file: violation.file,
        fixable: false,
        suggestion: violation.suggestion || 'Update contract scope or revert changes to this file'
      });
    });

    if (analysis.violations.length > 0) {
      suggestions.push('Consider splitting this PR into smaller, scoped changes');
    }
  }

  /**
   * Validate code changes
   */
  private async validateCodeChanges(
    files: FileChange[],
    contract: USAContract,
    violations: Violation[],
    suggestions: string[]
  ): Promise<void> {
    // Check for large files
    const largeFiles = files.filter(f => 
      (f.additions + f.deletions) > (contract.validation?.maxFileChanges || 500)
    );

    largeFiles.forEach(file => {
      violations.push({
        type: 'contract',
        severity: 'medium',
        message: `File ${file.path} has too many changes (${file.additions + file.deletions} lines)`,
        file: file.path,
        fixable: false,
        suggestion: 'Consider breaking this into smaller commits'
      });
    });

    // Check for deleted files without deprecation
    const deletedFiles = files.filter(f => f.status === 'deleted');
    if (deletedFiles.length > 0) {
      suggestions.push('Ensure deleted files are properly deprecated first');
    }

    // Check for sensitive files
    const sensitivePatterns = [
      /\.env/,
      /secrets?/i,
      /password/i,
      /private.*key/i,
      /\.pem$/,
      /\.key$/
    ];

    files.forEach(file => {
      if (sensitivePatterns.some(pattern => pattern.test(file.path))) {
        violations.push({
          type: 'security',
          severity: 'critical',
          message: `Potentially sensitive file detected: ${file.path}`,
          file: file.path,
          fixable: false,
          suggestion: 'Remove sensitive data and use environment variables'
        });
      }
    });
  }

  /**
   * Validate test coverage
   */
  private validateTestCoverage(
    files: FileChange[],
    violations: Violation[],
    suggestions: string[]
  ): void {
    // Check if source files have corresponding test files
    const sourceFiles = files.filter(f => 
      (f.path.endsWith('.ts') || f.path.endsWith('.js')) &&
      !f.path.includes('test') &&
      !f.path.includes('spec') &&
      f.status !== 'deleted'
    );

    const testFiles = files.filter(f => 
      f.path.includes('test') || f.path.includes('spec')
    );

    if (sourceFiles.length > 0 && testFiles.length === 0) {
      violations.push({
        type: 'contract',
        severity: 'high',
        message: 'No test files found for changed source files',
        fixable: false,
        suggestion: 'Add tests for all modified code'
      });
      
      suggestions.push('Add unit tests for new/modified functions');
      suggestions.push('Add integration tests for new features');
    }

    // Check test-to-source ratio
    const ratio = testFiles.length / (sourceFiles.length || 1);
    if (ratio < 0.5) {
      suggestions.push('Consider adding more test coverage');
    }
  }

  /**
   * Validate documentation
   */
  private validateDocumentation(
    files: FileChange[],
    violations: Violation[],
    suggestions: string[]
  ): void {
    // Check for README updates for new features
    const hasFeatureFiles = files.some(f => 
      f.path.includes('feature') || f.path.includes('lib')
    );
    
    const hasDocUpdates = files.some(f => 
      f.path.includes('README') || 
      f.path.includes('docs/') ||
      f.path.endsWith('.md')
    );

    if (hasFeatureFiles && !hasDocUpdates) {
      violations.push({
        type: 'contract',
        severity: 'low',
        message: 'Documentation not updated for new features',
        fixable: true,
        suggestion: 'Update README or add documentation'
      });
    }

    // Check for JSDoc in TypeScript files
    const tsFiles = files.filter(f => f.path.endsWith('.ts') && f.status !== 'deleted');
    if (tsFiles.length > 0) {
      suggestions.push('Ensure all public APIs have JSDoc comments');
    }
  }

  /**
   * Validate security
   */
  private async validateSecurity(
    files: FileChange[],
    violations: Violation[],
    suggestions: string[]
  ): Promise<void> {
    // Check for common security issues
    const securityPatterns = [
      { pattern: /eval\(/, message: 'Avoid using eval()' },
      { pattern: /innerHTML\s*=/, message: 'Avoid innerHTML, use textContent' },
      { pattern: /document\.write/, message: 'Avoid document.write' },
      { pattern: /localStorage\.(set|get)Item\(['"]password/, message: 'Never store passwords in localStorage' },
      { pattern: /console\.log\(.*(password|secret|token|key)/i, message: 'Remove sensitive data from console logs' }
    ];

    // This would normally read file contents
    // For now, just check file names
    files.forEach(file => {
      if (file.path.includes('test') || file.path.includes('spec')) {
        return; // Skip test files
      }

      // Check for SQL injection risks
      if (file.path.endsWith('.sql') || file.path.includes('query')) {
        suggestions.push('Ensure SQL queries use parameterized statements');
      }

      // Check for XSS risks
      if (file.path.endsWith('.tsx') || file.path.endsWith('.jsx')) {
        suggestions.push('Verify proper input sanitization for user data');
      }
    });
  }

  /**
   * Validate commit messages
   */
  private async validateCommitMessages(
    branch: string,
    contract: USAContract,
    violations: Violation[],
    suggestions: string[]
  ): Promise<void> {
    // This would normally get commit messages from git
    // Check for conventional commits format
    const pattern = contract.metadata?.commitPattern || 
      /^(feat|fix|docs|style|refactor|test|chore)(\(.+\))?: .+/;

    // Mock validation
    suggestions.push('Ensure all commits follow conventional commit format');
  }

  /**
   * Determine if validation passed
   */
  private determinePassed(violations: Violation[]): boolean {
    // Fail on any critical violations
    if (violations.some(v => v.severity === 'critical')) {
      return false;
    }

    // In strict mode, fail on high severity too
    if (this.options.strictMode && violations.some(v => v.severity === 'high')) {
      return false;
    }

    return true;
  }

  /**
   * Determine if PR can be merged
   */
  private canMerge(violations: Violation[]): boolean {
    // Cannot merge with critical violations
    if (violations.some(v => v.severity === 'critical')) {
      return false;
    }

    // Check if blocking on warnings
    if (this.options.blockOnWarnings) {
      if (violations.some(v => v.severity === 'high')) {
        return false;
      }
    }

    return true;
  }

  /**
   * Generate PR comment with validation results
   */
  generatePRComment(result: PRValidationResult): string {
    const status = result.passed ? '✅ **PASSED**' : '❌ **FAILED**';
    const emoji = result.passed ? '🎉' : '⚠️';
    
    let comment = `## ${emoji} US-A Contract Validation Report\n\n`;
    comment += `**Status:** ${status}\n`;
    comment += `**Contract:** \`${result.contractId}\`\n`;
    comment += `**Timestamp:** ${result.timestamp.toISOString()}\n\n`;

    // Summary
    comment += `### 📊 Summary\n`;
    comment += `- Files Changed: ${result.filesChanged.length}\n`;
    comment += `- Violations: ${result.violations.length}\n`;
    comment += `- Can Merge: ${result.canMerge ? 'Yes ✅' : 'No ❌'}\n\n`;

    // Violations
    if (result.violations.length > 0) {
      comment += `### ⚠️ Violations\n\n`;
      
      const grouped = this.groupViolationsBySeverity(result.violations);
      
      for (const [severity, violations] of Object.entries(grouped)) {
        if (violations.length === 0) continue;
        
        const icon = this.getSeverityIcon(severity);
        comment += `#### ${icon} ${severity.toUpperCase()} (${violations.length})\n\n`;
        
        violations.forEach(v => {
          comment += `- **[${v.type}]** ${v.message}`;
          if (v.file) comment += ` \`${v.file}\``;
          if (v.line) comment += `:${v.line}`;
          if (v.fixable) comment += ' 🔧';
          comment += '\n';
          if (v.suggestion) {
            comment += `  💡 ${v.suggestion}\n`;
          }
        });
        comment += '\n';
      }
    }

    // Suggestions
    if (result.suggestions.length > 0) {
      comment += `### 💡 Suggestions\n\n`;
      result.suggestions.forEach(s => {
        comment += `- ${s}\n`;
      });
      comment += '\n';
    }

    // Files Changed
    comment += `### 📁 Files Changed\n\n`;
    comment += '<details><summary>Click to expand</summary>\n\n';
    comment += '| Status | File | Changes |\n';
    comment += '|--------|------|----------|\n';
    result.filesChanged.forEach(f => {
      const statusIcon = this.getFileStatusIcon(f.status);
      comment += `| ${statusIcon} | \`${f.path}\` | +${f.additions} -${f.deletions} |\n`;
    });
    comment += '\n</details>\n\n';

    // Actions
    comment += `### 🔧 Actions\n\n`;
    if (result.canMerge) {
      comment += '✅ This PR can be merged once approved.\n';
    } else {
      comment += '❌ This PR cannot be merged until violations are resolved.\n\n';
      
      const fixable = result.violations.filter(v => v.fixable);
      if (fixable.length > 0) {
        comment += `**${fixable.length} violations can be auto-fixed:**\n`;
        comment += '```bash\n';
        comment += 'npx forge-ci fix --pr ' + result.prNumber + '\n';
        comment += '```\n';
      }
    }

    return comment;
  }

  /**
   * Group violations by severity
   */
  private groupViolationsBySeverity(violations: Violation[]): Record<string, Violation[]> {
    return {
      critical: violations.filter(v => v.severity === 'critical'),
      high: violations.filter(v => v.severity === 'high'),
      medium: violations.filter(v => v.severity === 'medium'),
      low: violations.filter(v => v.severity === 'low')
    };
  }

  /**
   * Get severity icon
   */
  private getSeverityIcon(severity: string): string {
    switch (severity) {
      case 'critical': return '🔴';
      case 'high': return '🟠';
      case 'medium': return '🟡';
      case 'low': return '🔵';
      default: return '⚪';
    }
  }

  /**
   * Get file status icon
   */
  private getFileStatusIcon(status: FileChange['status']): string {
    switch (status) {
      case 'added': return '➕';
      case 'modified': return '✏️';
      case 'deleted': return '❌';
      case 'renamed': return '📝';
      default: return '📄';
    }
  }
}
