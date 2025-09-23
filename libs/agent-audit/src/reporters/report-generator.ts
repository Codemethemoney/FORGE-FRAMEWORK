/**
 * @fileoverview Report generator for multiple output formats
 * @module @forge/agent-audit/reporters
 * @version 1.0.0
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { marked } from 'marked';
import {
  AuditReport,
  AuditFinding,
  ReporterType,
  ReporterConfig,
  Severity,
  FindingCategory,
  AuditType,
} from '../types';
import { ReportGenerationError } from '../errors';

/**
 * Base reporter interface
 */
export interface Reporter {
  generate(report: AuditReport, config?: ReporterConfig): Promise<string>;
}

/**
 * Console reporter for terminal output
 */
export class ConsoleReporter implements Reporter {
  private colors = {
    critical: '\x1b[91m', // Bright red
    high: '\x1b[31m',     // Red
    medium: '\x1b[33m',   // Yellow
    low: '\x1b[34m',      // Blue
    info: '\x1b[90m',     // Gray
    reset: '\x1b[0m',
    bold: '\x1b[1m',
    dim: '\x1b[2m',
    green: '\x1b[32m',
  };

  public async generate(report: AuditReport, config?: ReporterConfig): Promise<string> {
    const lines: string[] = [];
    
    // Header
    lines.push(this.formatHeader(report));
    lines.push('');
    
    // Summary
    lines.push(this.formatSummary(report));
    lines.push('');
    
    // Findings by severity
    if (report.findings.length > 0) {
      lines.push(this.formatFindings(report.findings, config));
      lines.push('');
    }
    
    // Metrics
    if (report.metrics && config?.includeMetrics !== false) {
      lines.push(this.formatMetrics(report.metrics));
      lines.push('');
    }
    
    // Recommendations
    if (report.recommendations.length > 0 && config?.includeRecommendations !== false) {
      lines.push(this.formatRecommendations(report.recommendations));
      lines.push('');
    }
    
    // Footer
    lines.push(this.formatFooter(report));
    
    return lines.join('\n');
  }

  private formatHeader(report: AuditReport): string {
    const header = [
      '═══════════════════════════════════════════════════',
      `${this.colors.bold}📊 AUDIT REPORT${this.colors.reset}`,
      '═══════════════════════════════════════════════════',
      `ID: ${report.id}`,
      `Date: ${new Date(report.timestamp).toISOString()}`,
      `Duration: ${report.duration}ms`,
      `Score: ${this.formatScore(report.score)}`,
    ];
    
    return header.join('\n');
  }

  private formatSummary(report: AuditReport): string {
    const summary = report.summary;
    const lines = [
      `${this.colors.bold}SUMMARY${this.colors.reset}`,
      '───────────────────────────────────────────────────',
      `Total Findings: ${summary.totalFindings}`,
      '',
      'By Severity:',
      `  ${this.colors.critical}● Critical: ${summary.bySeverity[Severity.CRITICAL] || 0}${this.colors.reset}`,
      `  ${this.colors.high}● High: ${summary.bySeverity[Severity.HIGH] || 0}${this.colors.reset}`,
      `  ${this.colors.medium}● Medium: ${summary.bySeverity[Severity.MEDIUM] || 0}${this.colors.reset}`,
      `  ${this.colors.low}● Low: ${summary.bySeverity[Severity.LOW] || 0}${this.colors.reset}`,
      `  ${this.colors.info}● Info: ${summary.bySeverity[Severity.INFO] || 0}${this.colors.reset}`,
      '',
      `Files Analyzed: ${summary.filesAnalyzed}`,
      `Lines Analyzed: ${summary.linesAnalyzed}`,
      `Auto-fix Available: ${summary.autoFixAvailable}`,
    ];
    
    if (summary.newFindings !== undefined) {
      lines.push(`New Findings: ${summary.newFindings}`);
    }
    
    if (summary.fixedFindings !== undefined) {
      lines.push(`Fixed Findings: ${summary.fixedFindings}`);
    }
    
    return lines.join('\n');
  }

  private formatFindings(findings: AuditFinding[], config?: ReporterConfig): string {
    const lines = [
      `${this.colors.bold}FINDINGS${this.colors.reset}`,
      '───────────────────────────────────────────────────',
    ];
    
    // Group findings by severity
    const grouped = this.groupFindingsBySeverity(findings);
    
    for (const [severity, severityFindings] of Object.entries(grouped)) {
      if (severityFindings.length === 0) continue;
      
      lines.push('');
      lines.push(`${this.getSeverityColor(severity as Severity)}▶ ${severity.toUpperCase()} (${severityFindings.length})${this.colors.reset}`);
      lines.push('');
      
      for (const finding of severityFindings.slice(0, config?.format === 'compact' ? 3 : undefined)) {
        lines.push(this.formatFinding(finding, config?.format === 'compact'));
      }
      
      if (config?.format === 'compact' && severityFindings.length > 3) {
        lines.push(`  ... and ${severityFindings.length - 3} more ${severity} findings`);
      }
    }
    
    return lines.join('\n');
  }

  private formatFinding(finding: AuditFinding, compact: boolean = false): string {
    const lines = [];
    
    if (compact) {
      lines.push(`  • [${finding.rule}] ${finding.message}`);
      lines.push(`    ${this.colors.dim}${finding.location.file}:${finding.location.line}:${finding.location.column}${this.colors.reset}`);
    } else {
      lines.push(`  ${this.colors.bold}[${finding.rule}]${this.colors.reset} ${finding.message}`);
      lines.push(`  File: ${finding.location.file}:${finding.location.line}:${finding.location.column}`);
      
      if (finding.description) {
        lines.push(`  ${this.colors.dim}${finding.description}${this.colors.reset}`);
      }
      
      if (finding.suggestion) {
        lines.push(`  💡 ${finding.suggestion}`);
      }
      
      if (finding.autoFixAvailable) {
        lines.push(`  ✅ Auto-fix available`);
      }
      
      if (finding.location.snippet) {
        lines.push(`  ${this.colors.dim}Code: ${finding.location.snippet}${this.colors.reset}`);
      }
      
      lines.push('');
    }
    
    return lines.join('\n');
  }

  private formatMetrics(metrics: any): string {
    const lines = [
      `${this.colors.bold}METRICS${this.colors.reset}`,
      '───────────────────────────────────────────────────',
    ];
    
    if (metrics.complexity) {
      lines.push('Complexity:');
      lines.push(`  Cyclomatic: ${metrics.complexity.cyclomatic}`);
      lines.push(`  Cognitive: ${metrics.complexity.cognitive}`);
    }
    
    if (metrics.maintainability) {
      lines.push('Maintainability:');
      lines.push(`  Index: ${metrics.maintainability.index}`);
      lines.push(`  Rating: ${metrics.maintainability.rating}`);
    }
    
    if (metrics.documentation) {
      lines.push('Documentation:');
      lines.push(`  Coverage: ${metrics.documentation.coverage}%`);
      lines.push(`  Quality: ${metrics.documentation.quality}/10`);
    }
    
    if (metrics.technicalDebt) {
      lines.push('Technical Debt:');
      lines.push(`  Ratio: ${metrics.technicalDebt.ratio}%`);
      lines.push(`  Time: ${metrics.technicalDebt.days} days`);
    }
    
    return lines.join('\n');
  }

  private formatRecommendations(recommendations: string[]): string {
    const lines = [
      `${this.colors.bold}RECOMMENDATIONS${this.colors.reset}`,
      '───────────────────────────────────────────────────',
      ...recommendations.map(r => `• ${r}`),
    ];
    
    return lines.join('\n');
  }

  private formatFooter(report: AuditReport): string {
    const status = report.passed ? 
      `${this.colors.green}✅ PASSED${this.colors.reset}` : 
      `${this.colors.high}❌ FAILED${this.colors.reset}`;
    
    const trend = report.trend ? 
      `Trend: ${this.formatTrend(report.trend)}` : '';
    
    return [
      '═══════════════════════════════════════════════════',
      `Status: ${status}`,
      trend,
      '═══════════════════════════════════════════════════',
    ].filter(Boolean).join('\n');
  }

  private formatScore(score: number): string {
    const color = score >= 80 ? this.colors.green :
                  score >= 60 ? this.colors.medium :
                  this.colors.high;
    
    return `${color}${score}/100${this.colors.reset}`;
  }

  private formatTrend(trend: any): string {
    const arrow = trend.direction === 'improving' ? '↑' :
                  trend.direction === 'degrading' ? '↓' : '→';
    
    const color = trend.direction === 'improving' ? this.colors.green :
                  trend.direction === 'degrading' ? this.colors.high :
                  this.colors.medium;
    
    return `${color}${arrow} ${trend.change > 0 ? '+' : ''}${trend.change}%${this.colors.reset}`;
  }

  private getSeverityColor(severity: Severity): string {
    return this.colors[severity] || this.colors.reset;
  }

  private groupFindingsBySeverity(findings: AuditFinding[]): Record<Severity, AuditFinding[]> {
    const grouped: Record<Severity, AuditFinding[]> = {
      [Severity.CRITICAL]: [],
      [Severity.HIGH]: [],
      [Severity.MEDIUM]: [],
      [Severity.LOW]: [],
      [Severity.INFO]: [],
    };
    
    for (const finding of findings) {
      grouped[finding.severity].push(finding);
    }
    
    return grouped;
  }
}

/**
 * JSON reporter for structured output
 */
export class JSONReporter implements Reporter {
  public async generate(report: AuditReport, config?: ReporterConfig): Promise<string> {
    const output = {
      report: {
        id: report.id,
        timestamp: report.timestamp,
        duration: report.duration,
        score: report.score,
        passed: report.passed,
      },
      summary: report.summary,
      findings: report.findings.map(f => ({
        id: f.id,
        type: f.type,
        category: f.category,
        severity: f.severity,
        rule: f.rule,
        message: f.message,
        description: f.description,
        location: f.location,
        suggestion: f.suggestion,
        autoFixAvailable: f.autoFixAvailable,
        metadata: f.metadata,
      })),
      metrics: config?.includeMetrics !== false ? report.metrics : undefined,
      recommendations: config?.includeRecommendations !== false ? report.recommendations : undefined,
      trend: config?.includeTrend !== false ? report.trend : undefined,
    };
    
    return JSON.stringify(output, null, 2);
  }
}

/**
 * HTML reporter for web-based viewing
 */
export class HTMLReporter implements Reporter {
  public async generate(report: AuditReport, config?: ReporterConfig): Promise<string> {
    const template = await this.getTemplate(config?.template);
    
    return template
      .replace('{{TITLE}}', `Audit Report - ${report.id}`)
      .replace('{{REPORT_ID}}', report.id)
      .replace('{{TIMESTAMP}}', new Date(report.timestamp).toISOString())
      .replace('{{DURATION}}', report.duration.toString())
      .replace('{{SCORE}}', report.score.toString())
      .replace('{{SCORE_COLOR}}', this.getScoreColor(report.score))
      .replace('{{STATUS}}', report.passed ? 'PASSED' : 'FAILED')
      .replace('{{STATUS_COLOR}}', report.passed ? '#4ade80' : '#f87171')
      .replace('{{TOTAL_FINDINGS}}', report.summary.totalFindings.toString())
      .replace('{{FINDINGS_TABLE}}', this.generateFindingsTable(report.findings))
      .replace('{{METRICS_SECTION}}', config?.includeMetrics !== false ? this.generateMetricsSection(report.metrics) : '')
      .replace('{{RECOMMENDATIONS_SECTION}}', config?.includeRecommendations !== false ? this.generateRecommendationsSection(report.recommendations) : '')
      .replace('{{SEVERITY_CHART}}', this.generateSeverityChart(report.summary))
      .replace('{{CATEGORY_CHART}}', this.generateCategoryChart(report.summary));
  }

  private async getTemplate(customTemplate?: string): Promise<string> {
    if (customTemplate) {
      return await fs.readFile(customTemplate, 'utf-8');
    }
    
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{TITLE}}</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            line-height: 1.6;
            color: #1f2937;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            padding: 2rem;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
            background: white;
            border-radius: 12px;
            box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
            overflow: hidden;
        }
        .header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 2rem;
        }
        .header h1 { font-size: 2.5rem; margin-bottom: 1rem; }
        .meta {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 1rem;
            margin-top: 1rem;
        }
        .meta-item {
            background: rgba(255, 255, 255, 0.1);
            padding: 1rem;
            border-radius: 8px;
            backdrop-filter: blur(10px);
        }
        .meta-label { font-size: 0.875rem; opacity: 0.9; }
        .meta-value { font-size: 1.5rem; font-weight: bold; }
        .score {
            font-size: 3rem;
            font-weight: bold;
            color: {{SCORE_COLOR}};
        }
        .status {
            display: inline-block;
            padding: 0.5rem 1rem;
            border-radius: 9999px;
            background: {{STATUS_COLOR}};
            color: white;
            font-weight: bold;
        }
        .content { padding: 2rem; }
        .section {
            margin-bottom: 2rem;
            padding: 1.5rem;
            background: #f9fafb;
            border-radius: 8px;
        }
        .section h2 {
            margin-bottom: 1rem;
            color: #4b5563;
            border-bottom: 2px solid #e5e7eb;
            padding-bottom: 0.5rem;
        }
        .findings-table {
            width: 100%;
            border-collapse: collapse;
        }
        .findings-table th,
        .findings-table td {
            padding: 1rem;
            text-align: left;
            border-bottom: 1px solid #e5e7eb;
        }
        .findings-table th {
            background: #f3f4f6;
            font-weight: 600;
            text-transform: uppercase;
            font-size: 0.875rem;
            letter-spacing: 0.05em;
        }
        .severity {
            display: inline-block;
            padding: 0.25rem 0.75rem;
            border-radius: 9999px;
            font-weight: 600;
            font-size: 0.875rem;
        }
        .severity-critical { background: #fef2f2; color: #991b1b; }
        .severity-high { background: #fef2f2; color: #dc2626; }
        .severity-medium { background: #fef3c7; color: #d97706; }
        .severity-low { background: #dbeafe; color: #1e40af; }
        .severity-info { background: #f3f4f6; color: #6b7280; }
        .chart-container {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 2rem;
            margin: 2rem 0;
        }
        .chart {
            background: white;
            padding: 1.5rem;
            border-radius: 8px;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
        }
        .recommendation {
            padding: 1rem;
            background: #eff6ff;
            border-left: 4px solid #3b82f6;
            margin-bottom: 0.5rem;
            border-radius: 4px;
        }
        .metric-card {
            display: inline-block;
            background: white;
            padding: 1rem;
            border-radius: 8px;
            margin: 0.5rem;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
            min-width: 150px;
        }
        .metric-label {
            font-size: 0.875rem;
            color: #6b7280;
            margin-bottom: 0.25rem;
        }
        .metric-value {
            font-size: 1.5rem;
            font-weight: bold;
            color: #1f2937;
        }
        .code-location {
            font-family: 'Monaco', 'Menlo', monospace;
            font-size: 0.875rem;
            color: #6b7280;
        }
        .footer {
            text-align: center;
            padding: 2rem;
            background: #f9fafb;
            color: #6b7280;
            font-size: 0.875rem;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🔍 Audit Report</h1>
            <div class="meta">
                <div class="meta-item">
                    <div class="meta-label">Report ID</div>
                    <div class="meta-value">{{REPORT_ID}}</div>
                </div>
                <div class="meta-item">
                    <div class="meta-label">Score</div>
                    <div class="score">{{SCORE}}/100</div>
                </div>
                <div class="meta-item">
                    <div class="meta-label">Status</div>
                    <div class="status">{{STATUS}}</div>
                </div>
                <div class="meta-item">
                    <div class="meta-label">Duration</div>
                    <div class="meta-value">{{DURATION}}ms</div>
                </div>
            </div>
        </div>
        
        <div class="content">
            <div class="section">
                <h2>Summary</h2>
                <p>Total findings: <strong>{{TOTAL_FINDINGS}}</strong></p>
                <div class="chart-container">
                    {{SEVERITY_CHART}}
                    {{CATEGORY_CHART}}
                </div>
            </div>
            
            <div class="section">
                <h2>Findings</h2>
                {{FINDINGS_TABLE}}
            </div>
            
            {{METRICS_SECTION}}
            {{RECOMMENDATIONS_SECTION}}
        </div>
        
        <div class="footer">
            Generated on {{TIMESTAMP}} | Duration: {{DURATION}}ms
        </div>
    </div>
</body>
</html>`;
  }

  private generateFindingsTable(findings: AuditFinding[]): string {
    if (findings.length === 0) {
      return '<p>No findings detected. Great job! 🎉</p>';
    }
    
    const rows = findings.map(f => `
        <tr>
            <td><span class="severity severity-${f.severity}">${f.severity.toUpperCase()}</span></td>
            <td>${f.category}</td>
            <td><strong>${f.rule}</strong></td>
            <td>
                ${f.message}
                ${f.description ? `<br><small>${f.description}</small>` : ''}
                ${f.suggestion ? `<br><em>💡 ${f.suggestion}</em>` : ''}
            </td>
            <td class="code-location">${f.location.file}:${f.location.line}:${f.location.column}</td>
        </tr>
    `).join('');
    
    return `
        <table class="findings-table">
            <thead>
                <tr>
                    <th>Severity</th>
                    <th>Category</th>
                    <th>Rule</th>
                    <th>Description</th>
                    <th>Location</th>
                </tr>
            </thead>
            <tbody>
                ${rows}
            </tbody>
        </table>
    `;
  }

  private generateMetricsSection(metrics: any): string {
    if (!metrics) return '';
    
    const cards = [];
    
    if (metrics.complexity) {
      cards.push(`
        <div class="metric-card">
            <div class="metric-label">Cyclomatic Complexity</div>
            <div class="metric-value">${metrics.complexity.cyclomatic}</div>
        </div>
        <div class="metric-card">
            <div class="metric-label">Cognitive Complexity</div>
            <div class="metric-value">${metrics.complexity.cognitive}</div>
        </div>
      `);
    }
    
    if (metrics.maintainability) {
      cards.push(`
        <div class="metric-card">
            <div class="metric-label">Maintainability Index</div>
            <div class="metric-value">${metrics.maintainability.index}</div>
        </div>
        <div class="metric-card">
            <div class="metric-label">Rating</div>
            <div class="metric-value">${metrics.maintainability.rating}</div>
        </div>
      `);
    }
    
    if (metrics.documentation) {
      cards.push(`
        <div class="metric-card">
            <div class="metric-label">Doc Coverage</div>
            <div class="metric-value">${metrics.documentation.coverage}%</div>
        </div>
      `);
    }
    
    return `
        <div class="section">
            <h2>Metrics</h2>
            ${cards.join('')}
        </div>
    `;
  }

  private generateRecommendationsSection(recommendations: string[]): string {
    if (!recommendations || recommendations.length === 0) return '';
    
    const items = recommendations.map(r => `
        <div class="recommendation">${r}</div>
    `).join('');
    
    return `
        <div class="section">
            <h2>Recommendations</h2>
            ${items}
        </div>
    `;
  }

  private generateSeverityChart(summary: any): string {
    const total = summary.totalFindings || 1;
    const data = [
      { label: 'Critical', value: summary.bySeverity[Severity.CRITICAL] || 0, color: '#991b1b' },
      { label: 'High', value: summary.bySeverity[Severity.HIGH] || 0, color: '#dc2626' },
      { label: 'Medium', value: summary.bySeverity[Severity.MEDIUM] || 0, color: '#d97706' },
      { label: 'Low', value: summary.bySeverity[Severity.LOW] || 0, color: '#1e40af' },
      { label: 'Info', value: summary.bySeverity[Severity.INFO] || 0, color: '#6b7280' },
    ];
    
    return this.generatePieChart('Findings by Severity', data, total);
  }

  private generateCategoryChart(summary: any): string {
    const total = summary.totalFindings || 1;
    const categories = Object.entries(summary.byCategory || {})
      .map(([key, value]) => ({
        label: key,
        value: value as number,
        color: this.getCategoryColor(key as FindingCategory),
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
    
    return this.generatePieChart('Findings by Category', categories, total);
  }

  private generatePieChart(title: string, data: any[], total: number): string {
    const items = data.map(d => {
      const percentage = total > 0 ? ((d.value / total) * 100).toFixed(1) : '0';
      return `
        <div style="display: flex; align-items: center; margin-bottom: 0.5rem;">
            <div style="width: 20px; height: 20px; background: ${d.color}; border-radius: 4px; margin-right: 0.5rem;"></div>
            <div style="flex: 1;">${d.label}</div>
            <div style="font-weight: bold;">${d.value} (${percentage}%)</div>
        </div>
      `;
    }).join('');
    
    return `
        <div class="chart">
            <h3 style="margin-bottom: 1rem; color: #4b5563;">${title}</h3>
            ${items}
        </div>
    `;
  }

  private getScoreColor(score: number): string {
    if (score >= 80) return '#4ade80';
    if (score >= 60) return '#facc15';
    if (score >= 40) return '#fb923c';
    return '#f87171';
  }

  private getCategoryColor(category: FindingCategory): string {
    const colors: Record<FindingCategory, string> = {
      [FindingCategory.BUG]: '#dc2626',
      [FindingCategory.VULNERABILITY]: '#991b1b',
      [FindingCategory.CODE_SMELL]: '#d97706',
      [FindingCategory.PERFORMANCE]: '#059669',
      [FindingCategory.MAINTAINABILITY]: '#7c3aed',
      [FindingCategory.DOCUMENTATION]: '#2563eb',
      [FindingCategory.STYLE]: '#0891b2',
      [FindingCategory.BEST_PRACTICE]: '#0d9488',
      [FindingCategory.ACCESSIBILITY]: '#c026d3',
      [FindingCategory.SECURITY]: '#dc2626',
      [FindingCategory.COMPLIANCE]: '#7c2d12',
    };
    
    return colors[category] || '#6b7280';
  }
}

/**
 * Markdown reporter for documentation
 */
export class MarkdownReporter implements Reporter {
  public async generate(report: AuditReport, config?: ReporterConfig): Promise<string> {
    const lines: string[] = [];
    
    // Header
    lines.push(`# Audit Report`);
    lines.push('');
    lines.push(`> Generated: ${new Date(report.timestamp).toISOString()}`);
    lines.push(`> Report ID: ${report.id}`);
    lines.push(`> Duration: ${report.duration}ms`);
    lines.push('');
    
    // Score badge
    lines.push(`![Score](https://img.shields.io/badge/Score-${report.score}%25-${this.getScoreBadgeColor(report.score)})`);
    lines.push(`![Status](https://img.shields.io/badge/Status-${report.passed ? 'PASSED' : 'FAILED'}-${report.passed ? 'success' : 'critical'})`);
    lines.push('');
    
    // Summary
    lines.push('## Summary');
    lines.push('');
    lines.push(`- **Total Findings**: ${report.summary.totalFindings}`);
    lines.push(`- **Files Analyzed**: ${report.summary.filesAnalyzed}`);
    lines.push(`- **Lines Analyzed**: ${report.summary.linesAnalyzed}`);
    lines.push(`- **Auto-fix Available**: ${report.summary.autoFixAvailable}`);
    lines.push('');
    
    // Severity breakdown
    lines.push('### Severity Breakdown');
    lines.push('');
    lines.push('| Severity | Count |');
    lines.push('|----------|-------|');
    lines.push(`| 🔴 Critical | ${report.summary.bySeverity[Severity.CRITICAL] || 0} |`);
    lines.push(`| 🟠 High | ${report.summary.bySeverity[Severity.HIGH] || 0} |`);
    lines.push(`| 🟡 Medium | ${report.summary.bySeverity[Severity.MEDIUM] || 0} |`);
    lines.push(`| 🔵 Low | ${report.summary.bySeverity[Severity.LOW] || 0} |`);
    lines.push(`| ⚪ Info | ${report.summary.bySeverity[Severity.INFO] || 0} |`);
    lines.push('');
    
    // Findings
    if (report.findings.length > 0) {
      lines.push('## Findings');
      lines.push('');
      
      // Group by severity
      const grouped = this.groupFindingsBySeverity(report.findings);
      
      for (const [severity, findings] of Object.entries(grouped)) {
        if (findings.length === 0) continue;
        
        lines.push(`### ${this.getSeverityEmoji(severity as Severity)} ${severity}`);
        lines.push('');
        
        for (const finding of findings) {
          lines.push(this.formatMarkdownFinding(finding));
        }
      }
    }
    
    // Metrics
    if (report.metrics && config?.includeMetrics !== false) {
      lines.push('## Metrics');
      lines.push('');
      lines.push(this.formatMarkdownMetrics(report.metrics));
    }
    
    // Recommendations
    if (report.recommendations.length > 0 && config?.includeRecommendations !== false) {
      lines.push('## Recommendations');
      lines.push('');
      report.recommendations.forEach(r => {
        lines.push(`- ${r}`);
      });
      lines.push('');
    }
    
    // Footer
    lines.push('---');
    lines.push('');
    lines.push(`*Generated by FORGE Audit Agent v1.0.0*`);
    
    return lines.join('\n');
  }

  private formatMarkdownFinding(finding: AuditFinding): string {
    const lines = [];
    
    lines.push(`#### [${finding.rule}] ${finding.message}`);
    lines.push('');
    
    if (finding.description) {
      lines.push(`> ${finding.description}`);
      lines.push('');
    }
    
    lines.push(`- **File**: \`${finding.location.file}:${finding.location.line}:${finding.location.column}\``);
    lines.push(`- **Category**: ${finding.category}`);
    lines.push(`- **Type**: ${finding.type}`);
    
    if (finding.suggestion) {
      lines.push(`- **Suggestion**: ${finding.suggestion}`);
    }
    
    if (finding.autoFixAvailable) {
      lines.push(`- **Auto-fix**: ✅ Available`);
    }
    
    if (finding.location.snippet) {
      lines.push('');
      lines.push('```typescript');
      lines.push(finding.location.snippet);
      lines.push('```');
    }
    
    lines.push('');
    
    return lines.join('\n');
  }

  private formatMarkdownMetrics(metrics: any): string {
    const lines = [];
    
    if (metrics.complexity) {
      lines.push('### Complexity');
      lines.push(`- Cyclomatic: ${metrics.complexity.cyclomatic}`);
      lines.push(`- Cognitive: ${metrics.complexity.cognitive}`);
      lines.push('');
    }
    
    if (metrics.maintainability) {
      lines.push('### Maintainability');
      lines.push(`- Index: ${metrics.maintainability.index}`);
      lines.push(`- Rating: ${metrics.maintainability.rating}`);
      lines.push('');
    }
    
    if (metrics.documentation) {
      lines.push('### Documentation');
      lines.push(`- Coverage: ${metrics.documentation.coverage}%`);
      lines.push(`- Quality: ${metrics.documentation.quality}/10`);
      lines.push('');
    }
    
    return lines.join('\n');
  }

  private getSeverityEmoji(severity: Severity): string {
    const emojis: Record<Severity, string> = {
      [Severity.CRITICAL]: '🔴',
      [Severity.HIGH]: '🟠',
      [Severity.MEDIUM]: '🟡',
      [Severity.LOW]: '🔵',
      [Severity.INFO]: '⚪',
    };
    
    return emojis[severity] || '⚪';
  }

  private getScoreBadgeColor(score: number): string {
    if (score >= 80) return 'brightgreen';
    if (score >= 60) return 'yellow';
    if (score >= 40) return 'orange';
    return 'red';
  }

  private groupFindingsBySeverity(findings: AuditFinding[]): Record<Severity, AuditFinding[]> {
    const grouped: Record<Severity, AuditFinding[]> = {
      [Severity.CRITICAL]: [],
      [Severity.HIGH]: [],
      [Severity.MEDIUM]: [],
      [Severity.LOW]: [],
      [Severity.INFO]: [],
    };
    
    for (const finding of findings) {
      grouped[finding.severity].push(finding);
    }
    
    return grouped;
  }
}

/**
 * SARIF reporter for IDE integration
 */
export class SARIFReporter implements Reporter {
  public async generate(report: AuditReport): Promise<string> {
    const sarif = {
      version: '2.1.0',
      runs: [
        {
          tool: {
            driver: {
              name: 'FORGE Audit Agent',
              version: '1.0.0',
              informationUri: 'https://github.com/forge-framework/forge',
              rules: this.generateRules(report.findings),
            },
          },
          results: this.generateResults(report.findings),
          invocations: [
            {
              executionSuccessful: report.passed,
              startTimeUtc: new Date(report.timestamp).toISOString(),
              endTimeUtc: new Date(report.timestamp + report.duration).toISOString(),
            },
          ],
        },
      ],
    };
    
    return JSON.stringify(sarif, null, 2);
  }

  private generateRules(findings: AuditFinding[]): any[] {
    const rulesMap = new Map<string, any>();
    
    for (const finding of findings) {
      if (!rulesMap.has(finding.rule)) {
        rulesMap.set(finding.rule, {
          id: finding.rule,
          name: finding.rule,
          shortDescription: {
            text: finding.message,
          },
          fullDescription: {
            text: finding.description || finding.message,
          },
          help: {
            text: finding.suggestion || '',
            markdown: finding.documentation || '',
          },
          defaultConfiguration: {
            level: this.mapSeverityToLevel(finding.severity),
          },
          properties: {
            category: finding.category,
            type: finding.type,
          },
        });
      }
    }
    
    return Array.from(rulesMap.values());
  }

  private generateResults(findings: AuditFinding[]): any[] {
    return findings.map(finding => ({
      ruleId: finding.rule,
      level: this.mapSeverityToLevel(finding.severity),
      message: {
        text: finding.message,
      },
      locations: [
        {
          physicalLocation: {
            artifactLocation: {
              uri: finding.location.file,
            },
            region: {
              startLine: finding.location.line,
              startColumn: finding.location.column,
              endLine: finding.location.endLine,
              endColumn: finding.location.endColumn,
              snippet: {
                text: finding.location.snippet,
              },
            },
          },
        },
      ],
      fixes: finding.autoFixAvailable ? [
        {
          description: {
            text: finding.suggestion || 'Apply auto-fix',
          },
        },
      ] : undefined,
    }));
  }

  private mapSeverityToLevel(severity: Severity): string {
    const mapping: Record<Severity, string> = {
      [Severity.CRITICAL]: 'error',
      [Severity.HIGH]: 'error',
      [Severity.MEDIUM]: 'warning',
      [Severity.LOW]: 'note',
      [Severity.INFO]: 'note',
    };
    
    return mapping[severity] || 'note';
  }
}

/**
 * Report generator factory
 */
export class ReportGenerator {
  private reporters: Map<ReporterType, Reporter>;

  constructor() {
    this.reporters = new Map([
      [ReporterType.CONSOLE, new ConsoleReporter()],
      [ReporterType.JSON, new JSONReporter()],
      [ReporterType.HTML, new HTMLReporter()],
      [ReporterType.MARKDOWN, new MarkdownReporter()],
      [ReporterType.SARIF, new SARIFReporter()],
    ]);
  }

  /**
   * Generate report in specified format
   */
  public async generate(
    report: AuditReport,
    type: ReporterType,
    config?: ReporterConfig
  ): Promise<string> {
    const reporter = this.reporters.get(type);
    
    if (!reporter) {
      throw new ReportGenerationError(
        `Unsupported report type: ${type}`,
        type
      );
    }
    
    try {
      return await reporter.generate(report, config);
    } catch (error) {
      throw new ReportGenerationError(
        `Failed to generate ${type} report: ${error instanceof Error ? error.message : String(error)}`,
        type,
        config?.output
      );
    }
  }

  /**
   * Save report to file
   */
  public async save(
    report: AuditReport,
    type: ReporterType,
    outputPath: string,
    config?: ReporterConfig
  ): Promise<void> {
    const content = await this.generate(report, type, config);
    
    try {
      await fs.mkdir(path.dirname(outputPath), { recursive: true });
      await fs.writeFile(outputPath, content, 'utf-8');
    } catch (error) {
      throw new ReportGenerationError(
        `Failed to save report to ${outputPath}: ${error instanceof Error ? error.message : String(error)}`,
        type,
        outputPath
      );
    }
  }

  /**
   * Generate multiple report formats
   */
  public async generateMultiple(
    report: AuditReport,
    types: ReporterType[],
    config?: ReporterConfig
  ): Promise<Map<ReporterType, string>> {
    const results = new Map<ReporterType, string>();
    
    for (const type of types) {
      const content = await this.generate(report, type, config);
      results.set(type, content);
    }
    
    return results;
  }

  /**
   * Register custom reporter
   */
  public registerReporter(type: ReporterType, reporter: Reporter): void {
    this.reporters.set(type, reporter);
  }
}
