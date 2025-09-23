/**
 * Markdown Report Formatter
 * @module bmad-reports/formatters/markdown
 */

import {
  ValidationReport,
  ReportSection,
  ReportVisualization,
  ExecutiveSummary,
  ReportSeverity,
  ImprovementRecommendation
} from '../../types';

/**
 * Markdown report formatter
 */
export class MarkdownFormatter {
  /**
   * Format report to Markdown
   */
  format(report: ValidationReport): string {
    const sections = [
      this.renderHeader(report),
      this.renderTableOfContents(report),
      this.renderExecutiveSummary(report.summary),
      this.renderKeyMetrics(report.summary),
      ...this.renderSections(report.sections),
      this.renderRecommendations(report.recommendations),
      this.renderMetadata(report)
    ];
    
    return sections.join('\n\n---\n\n');
  }

  /**
   * Render report header
   */
  private renderHeader(report: ValidationReport): string {
    const status = report.summary.overallStatus;
    const statusEmoji = status === 'success' ? '✅' : status === 'partial' ? '⚠️' : '❌';
    
    return `# ${statusEmoji} B-MAD Validation Report

**Project:** ${report.summary.projectName}  
**Execution ID:** \`${report.executionId}\`  
**Generated:** ${new Date(report.timestamp).toLocaleString()}  
**Status:** ${status.toUpperCase()}  
**Success Rate:** ${(report.summary.successRate * 100).toFixed(1)}%
`;
  }

  /**
   * Render table of contents
   */
  private renderTableOfContents(report: ValidationReport): string {
    const toc = [
      '## 📋 Table of Contents\n',
      '1. [Executive Summary](#executive-summary)',
      '2. [Key Metrics](#key-metrics)'
    ];
    
    report.sections.forEach((section, index) => {
      const anchor = section.title.toLowerCase().replace(/\s+/g, '-');
      toc.push(`${index + 3}. [${section.title}](#${anchor})`);
    });
    
    if (report.recommendations.length > 0) {
      toc.push(`${report.sections.length + 3}. [Recommendations](#recommendations)`);
    }
    
    toc.push(`${report.sections.length + 4}. [Metadata](#metadata)`);
    
    return toc.join('\n');
  }

  /**
   * Render executive summary
   */
  private renderExecutiveSummary(summary: ExecutiveSummary): string {
    const sections = ['## 🎯 Executive Summary\n'];
    
    // Overview
    sections.push(`### Overview
    
The ${summary.projectName} execution completed with a **${(summary.successRate * 100).toFixed(1)}%** success rate.
The process took **${this.formatDuration(summary.duration)}** to complete, processing **${summary.keyMetrics.tasksTotal}** tasks.
`);
    
    // Highlights
    if (summary.highlights.length > 0) {
      sections.push(`### ✨ Highlights\n`);
      summary.highlights.forEach(h => {
        sections.push(`- ✅ ${h}`);
      });
    }
    
    // Concerns
    if (summary.concerns.length > 0) {
      sections.push(`\n### ⚠️ Areas of Concern\n`);
      summary.concerns.forEach(c => {
        sections.push(`- ⚠️ ${c}`);
      });
    }
    
    // Quick Recommendations
    if (summary.recommendations.length > 0) {
      sections.push(`\n### 💡 Quick Recommendations\n`);
      summary.recommendations.forEach(r => {
        sections.push(`- ${r}`);
      });
    }
    
    return sections.join('\n');
  }

  /**
   * Render key metrics
   */
  private renderKeyMetrics(summary: ExecutiveSummary): string {
    const metrics = summary.keyMetrics;
    
    return `## 📊 Key Metrics

| Metric | Value | Status |
|--------|-------|--------|
| **Tasks Completed** | ${metrics.tasksCompleted}/${metrics.tasksTotal} | ${this.getStatusEmoji(metrics.tasksCompleted / metrics.tasksTotal)} |
| **Validations Passed** | ${metrics.validationsPassed}/${metrics.validationsPassed + metrics.validationsFailed} | ${this.getStatusEmoji(metrics.validationsPassed / (metrics.validationsPassed + metrics.validationsFailed))} |
| **Average Confidence** | ${(metrics.averageConfidence * 100).toFixed(1)}% | ${this.getConfidenceEmoji(metrics.averageConfidence)} |
| **Total Duration** | ${this.formatDuration(metrics.totalDuration)} | ⏱️ |
| **Tasks Failed** | ${metrics.tasksFailed} | ${metrics.tasksFailed === 0 ? '✅' : '❌'} |
`;
  }

  /**
   * Render sections
   */
  private renderSections(sections: ReportSection[]): string[] {
    return sections.map(section => this.renderSection(section));
  }

  /**
   * Render individual section
   */
  private renderSection(section: ReportSection): string {
    const parts = [`## ${this.getSectionIcon(section.type)} ${section.title}\n`];
    
    if (section.severity) {
      parts.push(`**Severity:** ${this.renderSeverityBadge(section.severity)}\n`);
    }
    
    parts.push(this.renderSectionContent(section));
    
    if (section.subsections && section.subsections.length > 0) {
      section.subsections.forEach(sub => {
        parts.push(`\n### ${sub.title}\n`);
        parts.push(this.renderSectionContent(sub));
      });
    }
    
    return parts.join('\n');
  }

  /**
   * Render section content based on type
   */
  private renderSectionContent(section: ReportSection): string {
    const content = section.content;
    
    switch (section.type) {
      case 'highlights':
        return this.renderList(content, '✅');
        
      case 'concerns':
        return this.renderList(content, '⚠️');
        
      case 'metrics':
        return this.renderMetricsTable(content);
        
      case 'validation-summary':
        return this.renderValidationSummary(content);
        
      case 'performance':
        return this.renderPerformanceTable(content);
        
      case 'errors':
        return this.renderErrorAnalysis(content);
        
      case 'technical':
        return this.renderTechnicalDetails(content);
        
      case 'dependencies':
        return this.renderDependencies(content);
        
      default:
        return this.renderGenericContent(content);
    }
  }

  /**
   * Render list with icons
   */
  private renderList(items: string[], icon: string): string {
    if (!Array.isArray(items)) return this.renderGenericContent(items);
    return items.map(item => `- ${icon} ${item}`).join('\n');
  }

  /**
   * Render metrics table
   */
  private renderMetricsTable(metrics: any): string {
    if (!metrics.metrics) return this.renderGenericContent(metrics);
    
    const table = ['| Metric | Value | Trend |', '|--------|-------|-------|'];
    
    Object.entries(metrics.metrics).forEach(([key, value]) => {
      const trend = metrics.trends?.[key] || 'stable';
      const trendIcon = trend === 'improving' ? '📈' : trend === 'declining' ? '📉' : '➡️';
      table.push(`| ${this.formatMetricName(key)} | ${this.formatMetricValue(value)} | ${trendIcon} |`);
    });
    
    return table.join('\n');
  }

  /**
   * Render validation summary
   */
  private renderValidationSummary(summary: any): string {
    const passRate = summary.passRate || 0;
    const progressBar = this.renderProgressBar(passRate);
    
    return `### Validation Results

${progressBar}

- **Total Checks:** ${summary.totalChecks}
- **Passed:** ${summary.passed} ✅
- **Failed:** ${summary.failed} ❌
- **Warnings:** ${summary.warnings || 0} ⚠️
- **Pass Rate:** ${(passRate * 100).toFixed(1)}%
${summary.criticalIssues > 0 ? `\n> ⚠️ **Critical Issues:** ${summary.criticalIssues}` : ''}
`;
  }

  /**
   * Render performance table
   */
  private renderPerformanceTable(performance: any): string {
    const breakdown = performance.breakdown || performance;
    const total = performance.totalDuration || 
                 Object.values(breakdown).reduce((a: any, b: any) => a + b, 0);
    
    const table = [
      '| Phase | Duration | Percentage |',
      '|-------|----------|------------|'
    ];
    
    Object.entries(breakdown).forEach(([phase, duration]) => {
      const percentage = ((duration as number) / total) * 100;
      table.push(`| ${this.formatPhaseName(phase)} | ${this.formatDuration(duration as number)} | ${percentage.toFixed(1)}% |`);
    });
    
    table.push(`| **Total** | **${this.formatDuration(total as number)}** | **100%** |`);
    
    return table.join('\n');
  }

  /**
   * Render error analysis
   */
  private renderErrorAnalysis(errorAnalysis: any): string {
    if (errorAnalysis.totalErrors === 0) {
      return '✅ No errors detected';
    }
    
    const parts = [`**Total Errors:** ${errorAnalysis.totalErrors}\n`];
    
    if (errorAnalysis.criticalErrors?.length > 0) {
      parts.push('### Critical Errors\n');
      errorAnalysis.criticalErrors.forEach((error: any) => {
        parts.push(`- **${error.type}:** ${error.message} (${error.component})`);
      });
    }
    
    if (errorAnalysis.errorsByType) {
      parts.push('\n### Errors by Type\n');
      parts.push('| Type | Count |');
      parts.push('|------|-------|');
      Object.entries(errorAnalysis.errorsByType).forEach(([type, count]) => {
        parts.push(`| ${type} | ${count} |`);
      });
    }
    
    return parts.join('\n');
  }

  /**
   * Render technical details
   */
  private renderTechnicalDetails(details: any): string {
    const parts = [];
    
    if (details.breakdown) {
      parts.push('### Task Breakdown\n');
      parts.push(`- Total Tasks: ${details.breakdown.length}`);
      parts.push(`- Average Duration: ${this.formatDuration(details.summary?.averageDuration || 0)}`);
    }
    
    if (details.summary) {
      parts.push('\n### Summary Statistics\n');
      Object.entries(details.summary).forEach(([key, value]) => {
        parts.push(`- **${this.formatMetricName(key)}:** ${value}`);
      });
    }
    
    return parts.join('\n');
  }

  /**
   * Render dependencies
   */
  private renderDependencies(deps: any): string {
    const parts = [
      `- **Total Dependencies:** ${deps.totalDependencies}`,
      `- **Satisfied:** ${deps.satisfiedDependencies} ✅`,
      `- **Unsatisfied:** ${deps.unsatisfiedDependencies} ❌`,
      `- **Parallelization Opportunities:** ${deps.parallelizationOpportunities}`
    ];
    
    if (deps.circularDependencies?.length > 0) {
      parts.push('\n> ⚠️ **Warning:** Circular dependencies detected');
      deps.circularDependencies.forEach((cycle: string[]) => {
        parts.push(`> - ${cycle.join(' → ')}`);
      });
    }
    
    return parts.join('\n');
  }

  /**
   * Render generic content
   */
  private renderGenericContent(content: any): string {
    if (typeof content === 'string') {
      return content;
    }
    if (Array.isArray(content)) {
      return content.map(item => `- ${JSON.stringify(item)}`).join('\n');
    }
    if (typeof content === 'object') {
      return '```json\n' + JSON.stringify(content, null, 2) + '\n```';
    }
    return String(content);
  }

  /**
   * Render recommendations
   */
  private renderRecommendations(recommendations: ImprovementRecommendation[]): string {
    if (recommendations.length === 0) return '';
    
    const parts = ['## 💡 Recommendations\n'];
    
    recommendations.forEach((rec, index) => {
      const priorityEmoji = rec.priority <= 3 ? '🔴' : rec.priority <= 6 ? '🟡' : '🟢';
      
      parts.push(`### ${index + 1}. ${rec.title} ${priorityEmoji}\n`);
      parts.push(`**Category:** ${rec.category} | **Impact:** ${rec.impact} | **Effort:** ${rec.effort} | **Priority:** ${rec.priority}/10\n`);
      parts.push(rec.description + '\n');
      
      if (rec.metrics) {
        parts.push('**Expected Improvement:**');
        parts.push(`- Current: ${rec.metrics.currentValue}`);
        parts.push(`- Target: ${rec.metrics.targetValue}`);
        parts.push(`- Improvement: ${rec.metrics.improvement}%\n`);
      }
      
      if (rec.steps.length > 0) {
        parts.push('**Implementation Steps:**');
        rec.steps.forEach((step, i) => {
          parts.push(`${i + 1}. ${step}`);
        });
        parts.push('');
      }
      
      if (rec.risks && rec.risks.length > 0) {
        parts.push('**Risks:**');
        rec.risks.forEach(risk => {
          parts.push(`- ⚠️ ${risk}`);
        });
        parts.push('');
      }
    });
    
    return parts.join('\n');
  }

  /**
   * Render metadata
   */
  private renderMetadata(report: ValidationReport): string {
    return `## 📋 Metadata

- **Report ID:** \`${report.id}\`
- **Report Type:** ${report.type}
- **Format:** ${report.format}
- **Version:** ${report.metadata.version}
- **Environment:** ${report.metadata.environment}
- **Generated At:** ${new Date(report.metadata.generatedAt).toISOString()}
- **Generated By:** ${report.metadata.generatedBy}
${report.metadata.tags.length > 0 ? `- **Tags:** ${report.metadata.tags.join(', ')}` : ''}
`;
  }

  // Utility methods

  private renderSeverityBadge(severity: ReportSeverity): string {
    const badges: Record<ReportSeverity, string> = {
      [ReportSeverity.SUCCESS]: '✅ SUCCESS',
      [ReportSeverity.INFO]: 'ℹ️ INFO',
      [ReportSeverity.WARNING]: '⚠️ WARNING',
      [ReportSeverity.ERROR]: '❌ ERROR',
      [ReportSeverity.CRITICAL]: '🔴 CRITICAL'
    };
    return badges[severity] || severity.toUpperCase();
  }

  private getSectionIcon(type: string): string {
    const icons: Record<string, string> = {
      'summary': '📝',
      'highlights': '✨',
      'concerns': '⚠️',
      'metrics': '📊',
      'technical': '🔧',
      'validation': '✅',
      'validation-summary': '✅',
      'validation-matrix': '📋',
      'performance': '⚡',
      'errors': '❌',
      'dependencies': '🔗',
      'bottlenecks': '🚧',
      'optimization': '🚀',
      'resources': '💾'
    };
    return icons[type] || '📄';
  }

  private getStatusEmoji(ratio: number): string {
    if (ratio >= 0.95) return '✅';
    if (ratio >= 0.8) return '🟢';
    if (ratio >= 0.6) return '🟡';
    if (ratio >= 0.4) return '🟠';
    return '🔴';
  }

  private getConfidenceEmoji(confidence: number): string {
    if (confidence >= 0.9) return '💚';
    if (confidence >= 0.7) return '💛';
    if (confidence >= 0.5) return '🧡';
    return '❤️';
  }

  private renderProgressBar(ratio: number): string {
    const filled = Math.round(ratio * 20);
    const empty = 20 - filled;
    const bar = '█'.repeat(filled) + '░'.repeat(empty);
    return `\`[${bar}] ${(ratio * 100).toFixed(1)}%\``;
  }

  private formatMetricName(name: string): string {
    return name
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, str => str.toUpperCase())
      .trim();
  }

  private formatMetricValue(value: any): string {
    if (typeof value === 'number') {
      if (value < 1 && value > 0) {
        return `${(value * 100).toFixed(1)}%`;
      }
      return value.toLocaleString();
    }
    return String(value);
  }

  private formatPhaseName(phase: string): string {
    return phase.charAt(0).toUpperCase() + phase.slice(1).replace(/([A-Z])/g, ' $1');
  }

  private formatDuration(ms: number): string {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    if (ms < 3600000) return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
    return `${Math.floor(ms / 3600000)}h ${Math.floor((ms % 3600000) / 60000)}m`;
  }
}

export default MarkdownFormatter;
