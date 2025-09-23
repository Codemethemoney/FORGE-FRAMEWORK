/**
 * B-MAD Validation Report Generator
 * @module bmad-reports
 */

// Core
export * from './types';
export { ReportGenerator } from './core/report-generator';

// Formatters
export { HTMLFormatter } from './formatters/html';
export { MarkdownFormatter } from './formatters/markdown';
export { JSONFormatter } from './formatters/json';

// Visualizations
export { ChartGenerator } from './visualizations/charts';
export { TimelineGenerator } from './visualizations/timeline';
export { GraphGenerator } from './visualizations/graphs';

// Generators
export { RecommendationEngine } from './generators/improvement/recommendation-engine';

// Main API
import { ReportGenerator } from './core/report-generator';
import { HTMLFormatter } from './formatters/html';
import { MarkdownFormatter } from './formatters/markdown';
import { JSONFormatter } from './formatters/json';
import {
  ReportGenerationOptions,
  ReportExportOptions,
  ReportFormat,
  ReportType,
  ValidationReport
} from './types';
import { BMadExecution } from '@forge/bmad-core';

/**
 * Main report generation API
 */
export class BMadReportGenerator {
  private generator: ReportGenerator;
  private htmlFormatter: HTMLFormatter;
  private markdownFormatter: MarkdownFormatter;
  private jsonFormatter: JSONFormatter;

  constructor(environment: string = 'production') {
    this.generator = new ReportGenerator(environment);
    this.htmlFormatter = new HTMLFormatter();
    this.markdownFormatter = new MarkdownFormatter();
    this.jsonFormatter = new JSONFormatter();
  }

  /**
   * Generate a validation report
   */
  async generateReport(
    execution: BMadExecution,
    options?: Partial<ReportGenerationOptions>
  ): Promise<ValidationReport> {
    const defaultOptions: ReportGenerationOptions = {
      type: options?.type || ReportType.COMPREHENSIVE,
      format: options?.format || ReportFormat.HTML,
      includeVisualizations: true,
      includeRecommendations: true,
      includeTechnicalDetails: true,
      includeCodeMetrics: false,
      maxDepth: 10,
      ...options
    };

    return this.generator.generate(execution, defaultOptions);
  }

  /**
   * Format a report to a specific format
   */
  formatReport(
    report: ValidationReport,
    format: ReportFormat
  ): string {
    switch (format) {
      case ReportFormat.HTML:
        return this.htmlFormatter.format(report);
      case ReportFormat.MARKDOWN:
        return this.markdownFormatter.format(report);
      case ReportFormat.JSON:
        return this.jsonFormatter.format(report);
      default:
        throw new Error(`Unsupported format: ${format}`);
    }
  }

  /**
   * Export a report
   */
  async exportReport(
    report: ValidationReport,
    options: ReportExportOptions
  ): Promise<void> {
    return this.generator.export(report, options);
  }

  /**
   * Generate and export a report in one step
   */
  async generateAndExport(
    execution: BMadExecution,
    generateOptions?: Partial<ReportGenerationOptions>,
    exportOptions?: Partial<ReportExportOptions>
  ): Promise<ValidationReport> {
    const report = await this.generateReport(execution, generateOptions);
    
    if (exportOptions) {
      const fullExportOptions: ReportExportOptions = {
        format: report.format,
        destination: 'file',
        ...exportOptions
      };
      await this.exportReport(report, fullExportOptions);
    }
    
    return report;
  }
}

// Default export
export default BMadReportGenerator;
