/**
 * Compliance Reporter
 * Generates compliance reports in various formats
 */

import {
  ComplianceCategory,
  ComplianceViolation,
  ComplianceWarning,
  ComplianceReport,
  ReportSummary
} from '../types';
import { table } from 'table';
import chalk from 'chalk';

export class ComplianceReporter {
  /**
   * Generate compliance report
   */
  async generate(
    categories: ComplianceCategory[],
    violations: ComplianceViolation[],
    warnings: ComplianceWarning[],
    format: 'json' | 'html' | 'markdown' | 'junit' | 'sarif' | 'console'
  ): Promise<ComplianceReport> {
    const summary = this.createSummary(categories, violations, warnings);

    let content: string;
    switch (format) {
      case 'json':
        content = this.generateJSON(categories, violations, warnings, summary);
        break;
      case 'html':
        content = this.generateHTML(categories, violations, warnings, summary);
        break;
      case 'markdown':
        content = this.generateMarkdown(categories, violations, warnings, summary);
        break;
      case 'junit':
        content = this.generateJUnit(categories, violations, warnings, summary);
        break;
      case 'sarif':
        content = this.generateSARIF(categories, violations, warnings, summary);
        break;
      case 'console':
      default:
        content = this.generateConsole(categories, violations, warnings, summary);
        break;
    }

    return {
      format,
      content,
      summary
    };
  }

  /**
   * Create report summary
   */
  private createSummary(
    categories: ComplianceCategory[],
    violations: ComplianceViolation[],
    warnings: ComplianceWarning[]
  ): ReportSummary {
    const totalFiles = categories.reduce((sum, c) => 
      sum + (c.details.files?.length || 0), 0
    );
    
    const checkedFiles = categories.reduce((sum, c) =>
      sum + c.details.totalChecks, 0
    );

    const passedFiles = categories.reduce((sum, c) =>
      sum + c.details.passedChecks, 0
    );

    const failedFiles = categories.reduce((sum, c) =>
      sum + c.details.failedChecks, 0
    );

    const fixableIssues = violations.filter(v => v.fixable).length;

    const overallScore = categories.length > 0
      ? Math.round(categories.reduce((sum, c) => sum + c.score, 0) / categories.length)
      : 0;

    return {
      totalFiles,
      checkedFiles,
      passedFiles,
      failedFiles,
      totalViolations: violations.length,
      totalWarnings: warnings.length,
      fixableIssues,
      overallScore,
      duration: 0 // Will be set by the validator
    };
  }

  /**
   * Generate JSON report
   */
  private generateJSON(
    categories: ComplianceCategory[],
    violations: ComplianceViolation[],
    warnings: ComplianceWarning[],
    summary: ReportSummary
  ): string {
    return JSON.stringify({
      summary,
      categories,
      violations,
      warnings,
      timestamp: new Date().toISOString()
    }, null, 2);
  }

  /**
   * Generate HTML report
   */
  private generateHTML(
    categories: ComplianceCategory[],
    violations: ComplianceViolation[],
    warnings: ComplianceWarning[],
    summary: ReportSummary
  ): string {
    return `<!DOCTYPE html>
<html>
<head>
  <title>Compliance Report</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 20px; }
    h1 { color: #333; }
    h2 { color: #666; border-bottom: 1px solid #eee; padding-bottom: 10px; }
    .summary { background: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0; }
    .category { margin: 20px 0; padding: 15px; border: 1px solid #ddd; border-radius: 5px; }
    .passed { background: #d4edda; }
    .failed { background: #f8d7da; }
    .score { font-size: 24px; font-weight: bold; }
    .violation { background: #f8d7da; padding: 10px; margin: 10px 0; border-radius: 3px; }
    .warning { background: #fff3cd; padding: 10px; margin: 10px 0; border-radius: 3px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 8px; text-align: left; border-bottom: 1px solid #ddd; }
    th { background: #f5f5f5; }
  </style>
</head>
<body>
  <h1>Compliance Report</h1>
  <div class="summary">
    <h2>Summary</h2>
    <div class="score">Overall Score: ${summary.overallScore}/100</div>
    <table>
      <tr><th>Metric</th><th>Value</th></tr>
      <tr><td>Files Checked</td><td>${summary.checkedFiles}</td></tr>
      <tr><td>Files Passed</td><td>${summary.passedFiles}</td></tr>
      <tr><td>Files Failed</td><td>${summary.failedFiles}</td></tr>
      <tr><td>Total Violations</td><td>${summary.totalViolations}</td></tr>
      <tr><td>Total Warnings</td><td>${summary.totalWarnings}</td></tr>
      <tr><td>Fixable Issues</td><td>${summary.fixableIssues}</td></tr>
    </table>
  </div>

  <h2>Categories</h2>
  ${categories.map(c => `
    <div class="category ${c.passed ? 'passed' : 'failed'}">
      <h3>${c.name} ${c.required ? '(Required)' : '(Optional)'}</h3>
      <p>Score: ${c.score}/100</p>
      <p>Checks: ${c.details.passedChecks}/${c.details.totalChecks} passed</p>
    </div>
  `).join('')}

  ${violations.length > 0 ? `
    <h2>Violations</h2>
    ${violations.map(v => `
      <div class="violation">
        <strong>${v.category} - ${v.rule}</strong> (${v.severity})
        <p>${v.message}</p>
        ${v.file ? `<p>File: ${v.file}</p>` : ''}
        ${v.fixable ? '<p>✓ Auto-fixable</p>' : ''}
      </div>
    `).join('')}
  ` : ''}

  ${warnings.length > 0 ? `
    <h2>Warnings</h2>
    ${warnings.map(w => `
      <div class="warning">
        <strong>${w.category} - ${w.rule}</strong>
        <p>${w.message}</p>
        ${w.file ? `<p>File: ${w.file}</p>` : ''}
      </div>
    `).join('')}
  ` : ''}
</body>
</html>`;
  }

  /**
   * Generate Markdown report
   */
  private generateMarkdown(
    categories: ComplianceCategory[],
    violations: ComplianceViolation[],
    warnings: ComplianceWarning[],
    summary: ReportSummary
  ): string {
    const lines: string[] = [];
    
    lines.push('# Compliance Report');
    lines.push('');
    lines.push(`Generated: ${new Date().toISOString()}`);
    lines.push('');
    
    lines.push('## Summary');
    lines.push('');
    lines.push(`**Overall Score:** ${summary.overallScore}/100`);
    lines.push('');
    lines.push('| Metric | Value |');
    lines.push('|--------|-------|');
    lines.push(`| Files Checked | ${summary.checkedFiles} |`);
    lines.push(`| Files Passed | ${summary.passedFiles} |`);
    lines.push(`| Files Failed | ${summary.failedFiles} |`);
    lines.push(`| Total Violations | ${summary.totalViolations} |`);
    lines.push(`| Total Warnings | ${summary.totalWarnings} |`);
    lines.push(`| Fixable Issues | ${summary.fixableIssues} |`);
    lines.push('');

    lines.push('## Categories');
    lines.push('');
    for (const category of categories) {
      const status = category.passed ? '✅' : '❌';
      const required = category.required ? ' *(Required)*' : ' *(Optional)*';
      lines.push(`### ${status} ${category.name}${required}`);
      lines.push('');
      lines.push(`- **Score:** ${category.score}/100`);
      lines.push(`- **Checks:** ${category.details.passedChecks}/${category.details.totalChecks} passed`);
      lines.push('');
    }

    if (violations.length > 0) {
      lines.push('## Violations');
      lines.push('');
      for (const violation of violations) {
        lines.push(`### ${violation.category} - ${violation.rule}`);
        lines.push('');
        lines.push(`- **Severity:** ${violation.severity}`);
        lines.push(`- **Message:** ${violation.message}`);
        if (violation.file) {
          lines.push(`- **File:** ${violation.file}`);
        }
        if (violation.fixable) {
          lines.push(`- **Auto-fixable:** Yes`);
        }
        lines.push('');
      }
    }

    if (warnings.length > 0) {
      lines.push('## Warnings');
      lines.push('');
      for (const warning of warnings) {
        lines.push(`- **${warning.category} - ${warning.rule}:** ${warning.message}`);
        if (warning.file) {
          lines.push(`  - File: ${warning.file}`);
        }
      }
      lines.push('');
    }

    return lines.join('\n');
  }

  /**
   * Generate JUnit XML report
   */
  private generateJUnit(
    categories: ComplianceCategory[],
    violations: ComplianceViolation[],
    warnings: ComplianceWarning[],
    summary: ReportSummary
  ): string {
    const testsuites = categories.map(category => {
      const failures = category.details.failedChecks;
      const tests = category.details.totalChecks;
      
      const testcases = violations
        .filter(v => v.category === category.name)
        .map(v => `
      <testcase name="${v.rule}" classname="${v.category}">
        <failure message="${this.escapeXml(v.message)}" type="${v.severity}">
          ${this.escapeXml(v.message)}
          ${v.file ? `File: ${v.file}` : ''}
        </failure>
      </testcase>`).join('');

      return `
    <testsuite name="${category.name}" tests="${tests}" failures="${failures}">
      ${testcases}
    </testsuite>`;
    }).join('');

    return `<?xml version="1.0" encoding="UTF-8"?>
<testsuites name="Compliance" tests="${summary.checkedFiles}" failures="${summary.failedFiles}">
  ${testsuites}
</testsuites>`;
  }

  /**
   * Generate SARIF report
   */
  private generateSARIF(
    categories: ComplianceCategory[],
    violations: ComplianceViolation[],
    warnings: ComplianceWarning[],
    summary: ReportSummary
  ): string {
    const results = [...violations, ...warnings].map(issue => {
      const isViolation = 'severity' in issue;
      const level = isViolation
        ? (issue as ComplianceViolation).severity === 'critical' ? 'error' : 'warning'
        : 'note';

      return {
        ruleId: issue.rule,
        level,
        message: {
          text: issue.message
        },
        locations: issue.file ? [{
          physicalLocation: {
            artifactLocation: {
              uri: issue.file
            },
            region: 'location' in issue && issue.location ? {
              startLine: issue.location.start.line,
              startColumn: issue.location.start.column
            } : undefined
          }
        }] : []
      };
    });

    const sarif = {
      $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
      version: '2.1.0',
      runs: [{
        tool: {
          driver: {
            name: 'USA Compliance Validator',
            version: '1.0.0',
            informationUri: 'https://forge.ai/compliance'
          }
        },
        results
      }]
    };

    return JSON.stringify(sarif, null, 2);
  }

  /**
   * Generate console report
   */
  private generateConsole(
    categories: ComplianceCategory[],
    violations: ComplianceViolation[],
    warnings: ComplianceWarning[],
    summary: ReportSummary
  ): string {
    const lines: string[] = [];
    
    // Summary table
    const summaryData = [
      ['Metric', 'Value'],
      ['Overall Score', `${summary.overallScore}/100`],
      ['Files Checked', summary.checkedFiles.toString()],
      ['Files Passed', summary.passedFiles.toString()],
      ['Files Failed', summary.failedFiles.toString()],
      ['Violations', summary.totalViolations.toString()],
      ['Warnings', summary.totalWarnings.toString()],
      ['Fixable', summary.fixableIssues.toString()]
    ];

    lines.push(table(summaryData, {
      header: {
        alignment: 'center',
        content: 'COMPLIANCE SUMMARY'
      }
    }));

    // Categories table
    const categoryData = [
      ['Category', 'Required', 'Score', 'Status'],
      ...categories.map(c => [
        c.name,
        c.required ? 'Yes' : 'No',
        `${c.score}/100`,
        c.passed ? chalk.green('PASS') : chalk.red('FAIL')
      ])
    ];

    lines.push(table(categoryData, {
      header: {
        alignment: 'center',
        content: 'CATEGORY RESULTS'
      }
    }));

    // Violations
    if (violations.length > 0) {
      lines.push('\n' + chalk.red.bold('VIOLATIONS:'));
      for (const v of violations.slice(0, 10)) {
        lines.push(chalk.red(`  • [${v.severity}] ${v.category}/${v.rule}: ${v.message}`));
        if (v.file) {
          lines.push(chalk.gray(`    File: ${v.file}`));
        }
      }
      if (violations.length > 10) {
        lines.push(chalk.gray(`  ... and ${violations.length - 10} more`));
      }
    }

    // Warnings
    if (warnings.length > 0) {
      lines.push('\n' + chalk.yellow.bold('WARNINGS:'));
      for (const w of warnings.slice(0, 5)) {
        lines.push(chalk.yellow(`  • ${w.category}/${w.rule}: ${w.message}`));
      }
      if (warnings.length > 5) {
        lines.push(chalk.gray(`  ... and ${warnings.length - 5} more`));
      }
    }

    return lines.join('\n');
  }

  /**
   * Escape XML special characters
   */
  private escapeXml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
}
