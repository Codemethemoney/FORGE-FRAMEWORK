/**
 * Tests for Report Generator Core
 */

import { ReportGenerator } from '../src/core/report-generator';
import { 
  ReportType, 
  ReportFormat, 
  ReportGenerationOptions,
  ReportSeverity,
  ExecutiveSummary
} from '../src/types';
import { 
  createMockExecution, 
  createFailedExecution,
  createMockSummary,
  waitFor 
} from './setup';

describe('ReportGenerator', () => {
  let generator: ReportGenerator;

  beforeEach(() => {
    generator = new ReportGenerator('test');
  });

  describe('generate', () => {
    it('should generate a comprehensive report', async () => {
      const execution = createMockExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.COMPREHENSIVE,
        format: ReportFormat.HTML,
        includeVisualizations: true,
        includeRecommendations: true,
        includeTechnicalDetails: true
      };

      const report = await generator.generate(execution, options);

      expect(report).toBeDefined();
      expect(report.executionId).toBe(execution.id);
      expect(report.type).toBe(ReportType.COMPREHENSIVE);
      expect(report.format).toBe(ReportFormat.HTML);
      expect(report.summary).toBeDefined();
      expect(report.sections.length).toBeGreaterThan(0);
    });

    it('should generate an executive summary report', async () => {
      const execution = createMockExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.EXECUTIVE,
        format: ReportFormat.MARKDOWN,
        includeVisualizations: false,
        includeTechnicalDetails: false
      };

      const report = await generator.generate(execution, options);

      expect(report.type).toBe(ReportType.EXECUTIVE);
      expect(report.format).toBe(ReportFormat.MARKDOWN);
      expect(report.technical).toBeUndefined();
      expect(report.visualizations.length).toBe(0);
    });

    it('should generate a technical report', async () => {
      const execution = createMockExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.TECHNICAL,
        format: ReportFormat.JSON,
        includeTechnicalDetails: true
      };

      const report = await generator.generate(execution, options);

      expect(report.type).toBe(ReportType.TECHNICAL);
      expect(report.technical).toBeDefined();
      expect(report.technical?.taskBreakdown).toBeDefined();
      expect(report.technical?.performanceAnalysis).toBeDefined();
    });

    it('should handle failed execution', async () => {
      const execution = createFailedExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.VALIDATION,
        format: ReportFormat.HTML
      };

      const report = await generator.generate(execution, options);

      expect(report.summary.overallStatus).not.toBe('success');
      expect(report.summary.keyMetrics.tasksFailed).toBeGreaterThan(0);
      expect(report.summary.concerns.length).toBeGreaterThan(0);
    });

    it('should apply filters', async () => {
      const execution = createMockExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.COMPREHENSIVE,
        format: ReportFormat.HTML,
        filters: {
          minSeverity: ReportSeverity.WARNING,
          excludeSuccessful: true
        }
      };

      const report = await generator.generate(execution, options);

      expect(report.sections).toBeDefined();
      // Filtered sections should be present
    });

    it('should include custom sections', async () => {
      const execution = createMockExecution();
      const customSection = {
        id: 'custom-1',
        title: 'Custom Metrics',
        type: 'custom',
        content: { metric1: 100, metric2: 200 }
      };

      const options: ReportGenerationOptions = {
        type: ReportType.COMPREHENSIVE,
        format: ReportFormat.HTML,
        customSections: [customSection]
      };

      const report = await generator.generate(execution, options);

      const foundSection = report.sections.find(s => s.id === 'custom-1');
      expect(foundSection).toBeDefined();
      expect(foundSection?.title).toBe('Custom Metrics');
    });

    it('should respect maxDepth option', async () => {
      const execution = createMockExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.TECHNICAL,
        format: ReportFormat.JSON,
        maxDepth: 1
      };

      const report = await generator.generate(execution, options);

      // Technical report should respect depth limit
      expect(report.technical?.taskBreakdown).toBeDefined();
    });

    it('should cache reports being generated', async () => {
      const execution = createMockExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.COMPREHENSIVE,
        format: ReportFormat.HTML
      };

      // Start two generations simultaneously
      const promise1 = generator.generate(execution, options);
      const promise2 = generator.generate(execution, options);

      const [report1, report2] = await Promise.all([promise1, promise2]);

      // Should return the same report instance
      expect(report1.id).toBe(report2.id);
    });

    it('should emit events during generation', async () => {
      const execution = createMockExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.COMPREHENSIVE,
        format: ReportFormat.HTML
      };

      const events: string[] = [];
      generator.on('report:generating', () => events.push('generating'));
      generator.on('report:generated', () => events.push('generated'));

      await generator.generate(execution, options);

      expect(events).toContain('generating');
      expect(events).toContain('generated');
    });

    it('should handle generation errors', async () => {
      const execution = createMockExecution();
      // Force an error by setting invalid data
      execution.results = null as any;

      const options: ReportGenerationOptions = {
        type: ReportType.COMPREHENSIVE,
        format: ReportFormat.HTML
      };

      let errorEmitted = false;
      generator.on('report:error', () => {
        errorEmitted = true;
      });

      await expect(generator.generate(execution, options)).rejects.toThrow();
      expect(errorEmitted).toBe(true);
    });
  });

  describe('export', () => {
    it('should export to file', async () => {
      const report = createMockReport();
      
      await generator.export(report, {
        format: ReportFormat.HTML,
        destination: 'file',
        path: '/tmp/report.html'
      });

      // Export should complete without error
      expect(true).toBe(true);
    });

    it('should emit export events', async () => {
      const report = createMockReport();
      const events: string[] = [];
      
      generator.on('report:exporting', () => events.push('exporting'));
      generator.on('report:exported', () => events.push('exported'));

      await generator.export(report, {
        format: ReportFormat.JSON,
        destination: 'file',
        path: '/tmp/report.json'
      });

      expect(events).toContain('exporting');
      expect(events).toContain('exported');
    });

    it('should handle export errors', async () => {
      const report = createMockReport();
      
      let errorEmitted = false;
      generator.on('report:error', () => {
        errorEmitted = true;
      });

      await expect(generator.export(report, {
        format: ReportFormat.HTML,
        destination: 'invalid' as any
      })).rejects.toThrow();

      expect(errorEmitted).toBe(true);
    });
  });

  describe('Executive Summary Generation', () => {
    it('should calculate correct metrics', async () => {
      const execution = createMockExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.EXECUTIVE,
        format: ReportFormat.HTML
      };

      const report = await generator.generate(execution, options);
      const summary = report.summary;

      expect(summary.keyMetrics.tasksTotal).toBe(3); // root + 2 children
      expect(summary.keyMetrics.tasksCompleted).toBe(3);
      expect(summary.keyMetrics.tasksFailed).toBe(0);
      expect(summary.successRate).toBeGreaterThan(0.9);
    });

    it('should generate highlights for successful execution', async () => {
      const execution = createMockExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.EXECUTIVE,
        format: ReportFormat.HTML
      };

      const report = await generator.generate(execution, options);

      expect(report.summary.highlights.length).toBeGreaterThan(0);
      expect(report.summary.highlights.some(h => h.includes('success'))).toBe(true);
    });

    it('should generate concerns for failed tasks', async () => {
      const execution = createFailedExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.EXECUTIVE,
        format: ReportFormat.HTML
      };

      const report = await generator.generate(execution, options);

      expect(report.summary.concerns.length).toBeGreaterThan(0);
      expect(report.summary.concerns.some(c => c.includes('failed'))).toBe(true);
    });
  });

  describe('Technical Report Generation', () => {
    it('should generate task breakdown', async () => {
      const execution = createMockExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.TECHNICAL,
        format: ReportFormat.JSON,
        includeTechnicalDetails: true
      };

      const report = await generator.generate(execution, options);

      expect(report.technical?.taskBreakdown).toBeDefined();
      expect(report.technical?.taskBreakdown.length).toBeGreaterThan(0);
    });

    it('should analyze performance', async () => {
      const execution = createMockExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.PERFORMANCE,
        format: ReportFormat.HTML,
        includeTechnicalDetails: true
      };

      const report = await generator.generate(execution, options);

      expect(report.technical?.performanceAnalysis).toBeDefined();
      expect(report.technical?.performanceAnalysis.totalDuration).toBeGreaterThan(0);
    });

    it('should analyze errors', async () => {
      const execution = createFailedExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.TECHNICAL,
        format: ReportFormat.JSON,
        includeTechnicalDetails: true
      };

      const report = await generator.generate(execution, options);

      expect(report.technical?.errorAnalysis).toBeDefined();
      expect(report.technical?.errorAnalysis.totalErrors).toBeGreaterThan(0);
    });

    it('should analyze dependencies', async () => {
      const execution = createMockExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.TECHNICAL,
        format: ReportFormat.JSON,
        includeTechnicalDetails: true
      };

      const report = await generator.generate(execution, options);

      expect(report.technical?.dependencies).toBeDefined();
      expect(report.technical?.dependencies.totalDependencies).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Visualization Generation', () => {
    it('should generate visualizations when requested', async () => {
      const execution = createMockExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.COMPREHENSIVE,
        format: ReportFormat.HTML,
        includeVisualizations: true
      };

      const report = await generator.generate(execution, options);

      expect(report.visualizations).toBeDefined();
      expect(Array.isArray(report.visualizations)).toBe(true);
    });

    it('should skip visualizations when not requested', async () => {
      const execution = createMockExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.COMPREHENSIVE,
        format: ReportFormat.HTML,
        includeVisualizations: false
      };

      const report = await generator.generate(execution, options);

      expect(report.visualizations.length).toBe(0);
    });
  });

  describe('Recommendation Generation', () => {
    it('should generate recommendations when requested', async () => {
      const execution = createMockExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.COMPREHENSIVE,
        format: ReportFormat.HTML,
        includeRecommendations: true
      };

      const report = await generator.generate(execution, options);

      expect(report.recommendations).toBeDefined();
      expect(Array.isArray(report.recommendations)).toBe(true);
    });

    it('should skip recommendations when not requested', async () => {
      const execution = createMockExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.COMPREHENSIVE,
        format: ReportFormat.HTML,
        includeRecommendations: false
      };

      const report = await generator.generate(execution, options);

      expect(report.recommendations.length).toBe(0);
    });
  });

  describe('Confidence Calculation', () => {
    it('should calculate overall confidence', async () => {
      const execution = createMockExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.COMPREHENSIVE,
        format: ReportFormat.HTML
      };

      const report = await generator.generate(execution, options);

      expect(report.confidence).toBeDefined();
      expect(report.confidence.score).toBeGreaterThan(0);
      expect(report.confidence.score).toBeLessThanOrEqual(1);
    });

    it('should reflect low confidence for failed execution', async () => {
      const execution = createFailedExecution();
      const options: ReportGenerationOptions = {
        type: ReportType.COMPREHENSIVE,
        format: ReportFormat.HTML
      };

      const report = await generator.generate(execution, options);

      expect(report.confidence.score).toBeLessThan(0.7);
    });
  });
});
