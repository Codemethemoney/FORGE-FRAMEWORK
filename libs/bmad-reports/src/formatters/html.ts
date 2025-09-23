/**
 * HTML Report Formatter
 * @module bmad-reports/formatters/html
 */

import {
  ValidationReport,
  ReportSection,
  ReportVisualization,
  ExecutiveSummary,
  ReportSeverity
} from '../../types';

/**
 * HTML report formatter
 */
export class HTMLFormatter {
  private readonly cssStyles = `
    <style>
      * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
      }
      
      body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
        line-height: 1.6;
        color: #1f2937;
        background: #f9fafb;
      }
      
      .container {
        max-width: 1200px;
        margin: 0 auto;
        padding: 2rem;
      }
      
      .header {
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        padding: 3rem 2rem;
        border-radius: 12px;
        margin-bottom: 2rem;
        box-shadow: 0 10px 30px rgba(0,0,0,0.1);
      }
      
      .header h1 {
        font-size: 2.5rem;
        margin-bottom: 0.5rem;
      }
      
      .header .subtitle {
        opacity: 0.9;
        font-size: 1.1rem;
      }
      
      .summary-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 1.5rem;
        margin: 2rem 0;
      }
      
      .metric-card {
        background: white;
        padding: 1.5rem;
        border-radius: 8px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.05);
        text-align: center;
        transition: transform 0.2s, box-shadow 0.2s;
      }
      
      .metric-card:hover {
        transform: translateY(-2px);
        box-shadow: 0 4px 12px rgba(0,0,0,0.1);
      }
      
      .metric-value {
        font-size: 2.5rem;
        font-weight: bold;
        color: #4f46e5;
        margin-bottom: 0.5rem;
      }
      
      .metric-label {
        color: #6b7280;
        font-size: 0.9rem;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }
      
      .section {
        background: white;
        border-radius: 8px;
        padding: 2rem;
        margin-bottom: 2rem;
        box-shadow: 0 2px 8px rgba(0,0,0,0.05);
      }
      
      .section-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 1.5rem;
        padding-bottom: 1rem;
        border-bottom: 2px solid #e5e7eb;
      }
      
      .section-title {
        font-size: 1.5rem;
        font-weight: 600;
        color: #1f2937;
      }
      
      .severity-badge {
        padding: 0.25rem 0.75rem;
        border-radius: 9999px;
        font-size: 0.875rem;
        font-weight: 500;
      }
      
      .severity-success {
        background: #d1fae5;
        color: #065f46;
      }
      
      .severity-info {
        background: #dbeafe;
        color: #1e40af;
      }
      
      .severity-warning {
        background: #fed7aa;
        color: #92400e;
      }
      
      .severity-error {
        background: #fee2e2;
        color: #991b1b;
      }
      
      .severity-critical {
        background: #7c2d12;
        color: white;
      }
      
      .progress-bar {
        width: 100%;
        height: 24px;
        background: #e5e7eb;
        border-radius: 12px;
        overflow: hidden;
        margin: 1rem 0;
      }
      
      .progress-fill {
        height: 100%;
        background: linear-gradient(90deg, #10b981 0%, #34d399 100%);
        transition: width 0.3s ease;
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: 500;
        font-size: 0.875rem;
      }
      
      .list-item {
        padding: 0.75rem 0;
        border-bottom: 1px solid #f3f4f6;
      }
      
      .list-item:last-child {
        border-bottom: none;
      }
      
      .highlight {
        background: #fef3c7;
        padding: 1rem;
        border-left: 4px solid #f59e0b;
        margin: 1rem 0;
        border-radius: 4px;
      }
      
      .concern {
        background: #fee2e2;
        padding: 1rem;
        border-left: 4px solid #ef4444;
        margin: 1rem 0;
        border-radius: 4px;
      }
      
      .recommendation {
        background: #ede9fe;
        padding: 1rem;
        border-left: 4px solid #8b5cf6;
        margin: 1rem 0;
        border-radius: 4px;
      }
      
      .visualization {
        margin: 2rem 0;
        padding: 1.5rem;
        background: #f9fafb;
        border-radius: 8px;
        min-height: 400px;
        display: flex;
        align-items: center;
        justify-content: center;
        position: relative;
      }
      
      .visualization-title {
        position: absolute;
        top: 1rem;
        left: 1rem;
        font-weight: 600;
        color: #4b5563;
      }
      
      .chart-container {
        width: 100%;
        height: 100%;
        position: relative;
      }
      
      .table {
        width: 100%;
        border-collapse: collapse;
        margin: 1rem 0;
      }
      
      .table th {
        background: #f3f4f6;
        padding: 0.75rem;
        text-align: left;
        font-weight: 600;
        color: #4b5563;
        border-bottom: 2px solid #e5e7eb;
      }
      
      .table td {
        padding: 0.75rem;
        border-bottom: 1px solid #f3f4f6;
      }
      
      .table tr:hover {
        background: #f9fafb;
      }
      
      .footer {
        text-align: center;
        padding: 2rem;
        color: #6b7280;
        font-size: 0.875rem;
      }
      
      @media print {
        .container {
          max-width: 100%;
        }
        
        .section {
          page-break-inside: avoid;
        }
        
        .header {
          background: #4f46e5 !important;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
      }
    </style>
  `;

  /**
   * Format report to HTML
   */
  format(report: ValidationReport): string {
    return `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>B-MAD Validation Report - ${report.executionId}</title>
        ${this.cssStyles}
      </head>
      <body>
        <div class="container">
          ${this.renderHeader(report)}
          ${this.renderSummaryMetrics(report.summary)}
          ${this.renderSections(report.sections)}
          ${this.renderVisualizations(report.visualizations)}
          ${this.renderRecommendations(report.recommendations)}
          ${this.renderFooter(report)}
        </div>
        ${this.renderScripts()}
      </body>
      </html>
    `;
  }

  /**
   * Render report header
   */
  private renderHeader(report: ValidationReport): string {
    const statusIcon = report.summary.overallStatus === 'success' ? '✓' : 
                      report.summary.overallStatus === 'partial' ? '⚠' : '✗';
    
    return `
      <div class="header">
        <h1>${statusIcon} ${report.summary.projectName}</h1>
        <div class="subtitle">
          Validation Report - ${new Date(report.timestamp).toLocaleString()}
        </div>
        <div style="margin-top: 1rem;">
          <span style="background: rgba(255,255,255,0.2); padding: 0.5rem 1rem; border-radius: 20px;">
            Execution ID: ${report.executionId}
          </span>
        </div>
      </div>
    `;
  }

  /**
   * Render summary metrics
   */
  private renderSummaryMetrics(summary: ExecutiveSummary): string {
    const metrics = summary.keyMetrics;
    
    return `
      <div class="summary-grid">
        <div class="metric-card">
          <div class="metric-value">${(summary.successRate * 100).toFixed(1)}%</div>
          <div class="metric-label">Success Rate</div>
        </div>
        <div class="metric-card">
          <div class="metric-value">${metrics.tasksCompleted}/${metrics.tasksTotal}</div>
          <div class="metric-label">Tasks Completed</div>
        </div>
        <div class="metric-card">
          <div class="metric-value">${metrics.validationsPassed}/${metrics.validationsPassed + metrics.validationsFailed}</div>
          <div class="metric-label">Validations Passed</div>
        </div>
        <div class="metric-card">
          <div class="metric-value">${(metrics.averageConfidence * 100).toFixed(1)}%</div>
          <div class="metric-label">Avg Confidence</div>
        </div>
        <div class="metric-card">
          <div class="metric-value">${this.formatDuration(metrics.totalDuration)}</div>
          <div class="metric-label">Total Duration</div>
        </div>
        <div class="metric-card">
          <div class="metric-value">${summary.overallStatus.toUpperCase()}</div>
          <div class="metric-label">Overall Status</div>
        </div>
      </div>
    `;
  }

  /**
   * Render report sections
   */
  private renderSections(sections: ReportSection[]): string {
    return sections.map(section => `
      <div class="section">
        <div class="section-header">
          <h2 class="section-title">${section.title}</h2>
          ${section.severity ? this.renderSeverityBadge(section.severity) : ''}
        </div>
        <div class="section-content">
          ${this.renderSectionContent(section)}
        </div>
      </div>
    `).join('');
  }

  /**
   * Render section content based on type
   */
  private renderSectionContent(section: ReportSection): string {
    switch (section.type) {
      case 'highlights':
        return this.renderHighlights(section.content);
      case 'concerns':
        return this.renderConcerns(section.content);
      case 'metrics':
        return this.renderMetricsTable(section.content);
      case 'validation-summary':
        return this.renderValidationSummary(section.content);
      case 'performance':
        return this.renderPerformanceBreakdown(section.content);
      case 'errors':
        return this.renderErrorAnalysis(section.content);
      default:
        return this.renderGenericContent(section.content);
    }
  }

  /**
   * Render highlights
   */
  private renderHighlights(highlights: string[]): string {
    return highlights.map(h => `
      <div class="highlight">
        <strong>✓</strong> ${h}
      </div>
    `).join('');
  }

  /**
   * Render concerns
   */
  private renderConcerns(concerns: string[]): string {
    if (concerns.length === 0) {
      return '<p style="color: #10b981;">No concerns identified</p>';
    }
    return concerns.map(c => `
      <div class="concern">
        <strong>⚠</strong> ${c}
      </div>
    `).join('');
  }

  /**
   * Render metrics table
   */
  private renderMetricsTable(metrics: any): string {
    const metricsData = metrics.metrics || metrics;
    return `
      <table class="table">
        <thead>
          <tr>
            <th>Metric</th>
            <th>Value</th>
            <th>Trend</th>
          </tr>
        </thead>
        <tbody>
          ${Object.entries(metricsData).map(([key, value]) => `
            <tr>
              <td>${this.formatMetricName(key)}</td>
              <td>${this.formatMetricValue(value)}</td>
              <td>${this.renderTrend(metrics.trends?.[key])}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  /**
   * Render validation summary
   */
  private renderValidationSummary(summary: any): string {
    const passRate = summary.passRate || 0;
    
    return `
      <div>
        <div class="progress-bar">
          <div class="progress-fill" style="width: ${passRate * 100}%">
            ${(passRate * 100).toFixed(1)}% Pass Rate
          </div>
        </div>
        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; margin-top: 1rem;">
          <div>
            <strong>${summary.totalChecks}</strong> Total Checks
          </div>
          <div style="color: #10b981;">
            <strong>${summary.passed}</strong> Passed
          </div>
          <div style="color: #ef4444;">
            <strong>${summary.failed}</strong> Failed
          </div>
          <div style="color: #f59e0b;">
            <strong>${summary.warnings || 0}</strong> Warnings
          </div>
        </div>
        ${summary.criticalIssues > 0 ? `
          <div class="concern" style="margin-top: 1rem;">
            <strong>Critical Issues: ${summary.criticalIssues}</strong>
          </div>
        ` : ''}
      </div>
    `;
  }

  /**
   * Render performance breakdown
   */
  private renderPerformanceBreakdown(performance: any): string {
    const breakdown = performance.breakdown || performance;
    const total = performance.totalDuration || Object.values(breakdown).reduce((a: any, b: any) => a + b, 0);
    
    return `
      <div>
        <div style="margin-bottom: 1rem;">
          <strong>Total Duration:</strong> ${this.formatDuration(total as number)}
        </div>
        ${Object.entries(breakdown).map(([phase, duration]) => {
          const percentage = ((duration as number) / total) * 100;
          return `
            <div style="margin-bottom: 0.5rem;">
              <div style="display: flex; justify-content: space-between; margin-bottom: 0.25rem;">
                <span>${this.formatPhaseName(phase)}</span>
                <span>${this.formatDuration(duration as number)} (${percentage.toFixed(1)}%)</span>
              </div>
              <div class="progress-bar" style="height: 8px;">
                <div class="progress-fill" style="width: ${percentage}%; background: #3b82f6;"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  /**
   * Render error analysis
   */
  private renderErrorAnalysis(errorAnalysis: any): string {
    if (errorAnalysis.totalErrors === 0) {
      return '<p style="color: #10b981;">No errors detected</p>';
    }
    
    return `
      <div>
        <div style="margin-bottom: 1rem;">
          <strong>Total Errors:</strong> ${errorAnalysis.totalErrors}
        </div>
        ${errorAnalysis.criticalErrors?.length > 0 ? `
          <div class="concern">
            <strong>Critical Errors:</strong>
            <ul style="margin-top: 0.5rem; margin-left: 1.5rem;">
              ${errorAnalysis.criticalErrors.map((e: any) => `
                <li>${e.message} (${e.component})</li>
              `).join('')}
            </ul>
          </div>
        ` : ''}
        <div style="margin-top: 1rem;">
          <strong>Errors by Type:</strong>
          <table class="table" style="margin-top: 0.5rem;">
            <tbody>
              ${Object.entries(errorAnalysis.errorsByType || {}).map(([type, count]) => `
                <tr>
                  <td>${type}</td>
                  <td>${count}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /**
   * Render generic content
   */
  private renderGenericContent(content: any): string {
    if (typeof content === 'string') {
      return `<p>${content}</p>`;
    }
    if (Array.isArray(content)) {
      return `<ul>${content.map(item => `<li>${JSON.stringify(item)}</li>`).join('')}</ul>`;
    }
    return `<pre>${JSON.stringify(content, null, 2)}</pre>`;
  }

  /**
   * Render visualizations
   */
  private renderVisualizations(visualizations: ReportVisualization[]): string {
    if (visualizations.length === 0) return '';
    
    return `
      <div class="section">
        <h2 class="section-title">Visualizations</h2>
        ${visualizations.map(viz => `
          <div class="visualization">
            <div class="visualization-title">${viz.title}</div>
            <div class="chart-container" id="viz-${viz.type}">
              <!-- Chart would be rendered here with Chart.js or similar -->
              <p style="color: #6b7280;">Interactive visualization: ${viz.type}</p>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  /**
   * Render recommendations
   */
  private renderRecommendations(recommendations: any[]): string {
    if (recommendations.length === 0) return '';
    
    return `
      <div class="section">
        <h2 class="section-title">Recommendations</h2>
        ${recommendations.map(rec => `
          <div class="recommendation">
            <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
              <strong>${rec.title}</strong>
              <span class="severity-badge severity-${rec.priority <= 3 ? 'error' : rec.priority <= 6 ? 'warning' : 'info'}">
                Priority ${rec.priority}
              </span>
            </div>
            <p>${rec.description}</p>
            ${rec.steps ? `
              <div style="margin-top: 0.5rem;">
                <strong>Steps:</strong>
                <ol style="margin-left: 1.5rem; margin-top: 0.25rem;">
                  ${rec.steps.map((step: string) => `<li>${step}</li>`).join('')}
                </ol>
              </div>
            ` : ''}
            <div style="margin-top: 0.5rem; display: flex; gap: 1rem; font-size: 0.875rem; color: #6b7280;">
              <span>Impact: ${rec.impact}</span>
              <span>Effort: ${rec.effort}</span>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  /**
   * Render footer
   */
  private renderFooter(report: ValidationReport): string {
    return `
      <div class="footer">
        <p>Generated by B-MAD Report Generator v${report.metadata.version}</p>
        <p>${new Date(report.metadata.generatedAt).toLocaleString()}</p>
        <p>Environment: ${report.metadata.environment}</p>
      </div>
    `;
  }

  /**
   * Render severity badge
   */
  private renderSeverityBadge(severity: ReportSeverity): string {
    return `<span class="severity-badge severity-${severity}">${severity.toUpperCase()}</span>`;
  }

  /**
   * Render trend indicator
   */
  private renderTrend(trend?: string): string {
    if (!trend) return '-';
    if (trend === 'improving') return '<span style="color: #10b981;">↑</span>';
    if (trend === 'declining') return '<span style="color: #ef4444;">↓</span>';
    return '<span style="color: #6b7280;">→</span>';
  }

  /**
   * Format metric name
   */
  private formatMetricName(name: string): string {
    return name
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, str => str.toUpperCase())
      .trim();
  }

  /**
   * Format metric value
   */
  private formatMetricValue(value: any): string {
    if (typeof value === 'number') {
      if (value < 1 && value > 0) {
        return `${(value * 100).toFixed(1)}%`;
      }
      return value.toLocaleString();
    }
    return String(value);
  }

  /**
   * Format phase name
   */
  private formatPhaseName(phase: string): string {
    return phase.charAt(0).toUpperCase() + phase.slice(1).replace(/([A-Z])/g, ' $1');
  }

  /**
   * Format duration
   */
  private formatDuration(ms: number): string {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    if (ms < 3600000) return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
    return `${Math.floor(ms / 3600000)}h ${Math.floor((ms % 3600000) / 60000)}m`;
  }

  /**
   * Render scripts for interactivity
   */
  private renderScripts(): string {
    return `
      <script>
        // Add interactivity scripts here
        document.addEventListener('DOMContentLoaded', function() {
          // Add click handlers for expandable sections
          document.querySelectorAll('.section-header').forEach(header => {
            header.style.cursor = 'pointer';
            header.addEventListener('click', () => {
              const content = header.nextElementSibling;
              if (content) {
                content.style.display = content.style.display === 'none' ? 'block' : 'none';
              }
            });
          });
        });
      </script>
    `;
  }
}

export default HTMLFormatter;
