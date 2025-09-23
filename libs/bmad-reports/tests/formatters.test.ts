/**
 * Tests for Report Formatters
 */

import { HTMLFormatter } from '../src/formatters/html';
import { MarkdownFormatter } from '../src/formatters/markdown';
import { JSONFormatter } from '../src/formatters/json';
import { createMockReport, createMockSummary } from './setup';
import { ReportSeverity } from '../src/types';

describe('HTMLFormatter', () => {
  let formatter: HTMLFormatter;

  beforeEach(() => {
    formatter = new HTMLFormatter();
  });

  it('should format report to HTML', () => {
    const report = createMockReport();
    const html = formatter.format(report);

    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('<html');
    expect(html).toContain('</html>');
    expect(html).toContain(report.summary.projectName);
    expect(html).toContain(report.executionId);
  });

  it('should include CSS styles', () => {
    const report = createMockReport();
    const html = formatter.format(report);

    expect(html).toContain('<style>');
    expect(html).toContain('</style>');
    expect(html).toContain('.container');
    expect(html).toContain('.header');
  });

  it('should render summary metrics', () => {
    const report = createMockReport();
    const html = formatter.format(report);

    expect(html).toContain('Success Rate');
    expect(html).toContain('Tasks Completed');
    expect(html).toContain('Validations Passed');
    expect(html).toContain('Avg Confidence');
  });

  it('should render sections', () => {
    const report = createMockReport();
    report.sections.push({
      id: 'test-section',
      title: 'Test Section',
      type: 'test',
      content: 'Test content',
      severity: ReportSeverity.INFO
    });

    const html = formatter.format(report);

    expect(html).toContain('Test Section');
    expect(html).toContain('Test content');
    expect(html).toContain('severity-info');
  });

  it('should render highlights', () => {
    const report = createMockReport();
    report.sections.push({
      id: 'highlights',
      title: 'Highlights',
      type: 'highlights',
      content: ['Achievement 1', 'Achievement 2']
    });

    const html = formatter.format(report);

    expect(html).toContain('Achievement 1');
    expect(html).toContain('Achievement 2');
    expect(html).toContain('highlight');
  });

  it('should render concerns', () => {
    const report = createMockReport();
    report.sections.push({
      id: 'concerns',
      title: 'Concerns',
      type: 'concerns',
      content: ['Issue 1', 'Issue 2']
    });

    const html = formatter.format(report);

    expect(html).toContain('Issue 1');
    expect(html).toContain('Issue 2');
    expect(html).toContain('concern');
  });

  it('should render recommendations', () => {
    const report = createMockReport();
    report.recommendations = [
      {
        id: 'rec-1',
        category: 'performance',
        title: 'Optimize Performance',
        description: 'Improve system performance',
        impact: 'high',
        effort: 'medium',
        priority: 1,
        metrics: {
          currentValue: 100,
          targetValue: 50,
          improvement: 50
        },
        steps: ['Step 1', 'Step 2'],
        risks: ['Risk 1']
      }
    ];

    const html = formatter.format(report);

    expect(html).toContain('Optimize Performance');
    expect(html).toContain('Improve system performance');
    expect(html).toContain('Step 1');
    expect(html).toContain('Step 2');
  });

  it('should include interactivity scripts', () => {
    const report = createMockReport();
    const html = formatter.format(report);

    expect(html).toContain('<script>');
    expect(html).toContain('</script>');
    expect(html).toContain('addEventListener');
  });
});

describe('MarkdownFormatter', () => {
  let formatter: MarkdownFormatter;

  beforeEach(() => {
    formatter = new MarkdownFormatter();
  });

  it('should format report to Markdown', () => {
    const report = createMockReport();
    const markdown = formatter.format(report);

    expect(markdown).toContain('# ');
    expect(markdown).toContain('## ');
    expect(markdown).toContain(report.summary.projectName);
    expect(markdown).toContain(report.executionId);
  });

  it('should include table of contents', () => {
    const report = createMockReport();
    const markdown = formatter.format(report);

    expect(markdown).toContain('## 📋 Table of Contents');
    expect(markdown).toContain('[Executive Summary](#executive-summary)');
    expect(markdown).toContain('[Key Metrics](#key-metrics)');
  });

  it('should render metrics table', () => {
    const report = createMockReport();
    const markdown = formatter.format(report);

    expect(markdown).toContain('| Metric | Value | Status |');
    expect(markdown).toContain('|--------|-------|--------|');
    expect(markdown).toContain('**Tasks Completed**');
    expect(markdown).toContain('**Average Confidence**');
  });

  it('should render sections with icons', () => {
    const report = createMockReport();
    report.sections.push({
      id: 'performance',
      title: 'Performance',
      type: 'performance',
      content: { duration: 1000 }
    });

    const markdown = formatter.format(report);

    expect(markdown).toContain('## ⚡ Performance');
  });

  it('should render lists properly', () => {
    const report = createMockReport();
    report.summary.highlights = ['Item 1', 'Item 2', 'Item 3'];

    const markdown = formatter.format(report);

    expect(markdown).toContain('- ✅ Item 1');
    expect(markdown).toContain('- ✅ Item 2');
    expect(markdown).toContain('- ✅ Item 3');
  });

  it('should render code blocks for JSON content', () => {
    const report = createMockReport();
    report.sections.push({
      id: 'data',
      title: 'Data',
      type: 'data',
      content: { key: 'value', number: 123 }
    });

    const markdown = formatter.format(report);

    expect(markdown).toContain('```json');
    expect(markdown).toContain('```');
    expect(markdown).toContain('"key": "value"');
  });

  it('should render recommendations with priority', () => {
    const report = createMockReport();
    report.recommendations = [
      {
        id: 'rec-1',
        category: 'quality',
        title: 'Improve Quality',
        description: 'Quality improvement',
        impact: 'high',
        effort: 'low',
        priority: 2,
        metrics: {
          currentValue: 70,
          targetValue: 90,
          improvement: 20
        },
        steps: ['Do this', 'Then that'],
        risks: ['Some risk']
      }
    ];

    const markdown = formatter.format(report);

    expect(markdown).toContain('## 💡 Recommendations');
    expect(markdown).toContain('### 1. Improve Quality 🔴');
    expect(markdown).toContain('**Implementation Steps:**');
    expect(markdown).toContain('1. Do this');
    expect(markdown).toContain('2. Then that');
  });

  it('should render metadata section', () => {
    const report = createMockReport();
    const markdown = formatter.format(report);

    expect(markdown).toContain('## 📋 Metadata');
    expect(markdown).toContain('**Report ID:**');
    expect(markdown).toContain('**Environment:**');
  });
});

describe('JSONFormatter', () => {
  let formatter: JSONFormatter;

  beforeEach(() => {
    formatter = new JSONFormatter();
  });

  it('should format report to JSON', () => {
    const report = createMockReport();
    const json = formatter.format(report);
    const parsed = JSON.parse(json);

    expect(parsed).toBeDefined();
    expect(parsed.meta.id).toBe(report.id);
    expect(parsed.meta.executionId).toBe(report.executionId);
    expect(parsed.summary.project).toBe(report.summary.projectName);
  });

  it('should format compact JSON', () => {
    const report = createMockReport();
    const json = formatter.format(report, { style: 'compact' });
    const parsed = JSON.parse(json);

    expect(parsed.id).toBe(report.id);
    expect(parsed.executionId).toBe(report.executionId);
    expect(parsed.status).toBe(report.summary.overallStatus);
    expect(parsed.metrics).toBeDefined();
    expect(parsed.topRecommendations).toBeDefined();
  });

  it('should format flat JSON', () => {
    const report = createMockReport();
    const json = formatter.format(report, { style: 'flat' });
    const parsed = JSON.parse(json);

    expect(parsed['report.id']).toBe(report.id);
    expect(parsed['report.executionId']).toBe(report.executionId);
    expect(parsed['summary.project']).toBe(report.summary.projectName);
    expect(parsed['metrics.tasksTotal']).toBe(report.summary.keyMetrics.tasksTotal);
  });

  it('should handle custom indentation', () => {
    const report = createMockReport();
    const json = formatter.format(report, { indent: 4 });

    expect(json).toContain('    '); // 4 spaces
  });

  it('should include technical details in full format', () => {
    const report = createMockReport();
    report.technical = {
      execution: createMockExecution(),
      taskBreakdown: [],
      validationDetails: [],
      performanceAnalysis: {
        totalDuration: 3000,
        decompositionTime: 100,
        mappingTime: 200,
        validationTime: 300,
        executionTime: 2000,
        aggregationTime: 300,
        reportingTime: 100,
        bottlenecks: [],
        optimizationOpportunities: [],
        resourceUsage: {
          peakMemory: 100000000,
          averageMemory: 80000000,
          cpuPeak: 80,
          cpuAverage: 60,
          networkCalls: 10,
          diskIO: 1000000
        }
      },
      errorAnalysis: {
        totalErrors: 0,
        errorsByType: {},
        errorsByComponent: {},
        criticalErrors: [],
        recoveredErrors: [],
        errorTrends: []
      },
      dependencies: {
        totalDependencies: 5,
        satisfiedDependencies: 5,
        unsatisfiedDependencies: 0,
        circularDependencies: [],
        dependencyGraph: [],
        criticalPath: [],
        parallelizationOpportunities: 2
      }
    };

    const json = formatter.format(report);
    const parsed = JSON.parse(json);

    expect(parsed.technical).toBeDefined();
    expect(parsed.technical.performance).toBeDefined();
    expect(parsed.technical.errors).toBeDefined();
    expect(parsed.technical.dependencies).toBeDefined();
  });

  it('should handle recommendations in all formats', () => {
    const report = createMockReport();
    report.recommendations = [
      {
        id: 'rec-1',
        category: 'performance',
        title: 'Optimize',
        description: 'Optimization needed',
        impact: 'high',
        effort: 'medium',
        priority: 1,
        metrics: {
          currentValue: 100,
          targetValue: 50,
          improvement: 50
        },
        steps: ['Step 1'],
        risks: []
      }
    ];

    // Full format
    const fullJson = formatter.format(report);
    const fullParsed = JSON.parse(fullJson);
    expect(fullParsed.recommendations).toHaveLength(1);
    expect(fullParsed.recommendations[0].title).toBe('Optimize');

    // Compact format
    const compactJson = formatter.format(report, { style: 'compact' });
    const compactParsed = JSON.parse(compactJson);
    expect(compactParsed.topRecommendations).toHaveLength(1);

    // Flat format
    const flatJson = formatter.format(report, { style: 'flat' });
    const flatParsed = JSON.parse(flatJson);
    expect(flatParsed['recommendations.0.title']).toBe('Optimize');
  });
});
