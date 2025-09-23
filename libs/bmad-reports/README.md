# B-MAD Validation Report Generator 📊

## Overview

The B-MAD Validation Report Generator is a comprehensive reporting system for the FORGE Framework's B-MAD (Break-down, Map, Assemble, Deliver) integration. It provides detailed execution analysis, performance metrics, visualizations, and improvement recommendations.

## Features

### 🎯 Report Types
- **Executive Summary** - High-level overview for stakeholders
- **Technical Deep-Dive** - Detailed analysis for developers
- **Validation Report** - Comprehensive validation results
- **Performance Analysis** - Performance bottlenecks and optimization opportunities
- **Comprehensive Report** - Complete analysis with all sections

### 📈 Visualizations
- **Task Graphs** - Hierarchical task structure visualization
- **Confidence Charts** - Confidence score trends and distribution
- **Execution Timelines** - Gantt charts and parallel execution views
- **Performance Dashboards** - Resource usage and bottleneck analysis
- **Validation Matrices** - Heatmaps of validation results
- **Dependency Graphs** - Network visualization of task dependencies

### 📝 Output Formats
- **HTML** - Interactive web-based reports with styling
- **Markdown** - Documentation-friendly format
- **JSON** - Machine-readable format (full, compact, or flat)
- **PDF** - Print-ready reports (via HTML export)
- **XML** - Structured data format

### 💡 Intelligent Recommendations
- Performance optimization suggestions
- Quality improvement recommendations
- Architecture refactoring advice
- Process enhancement proposals
- Error mitigation strategies

## Installation

```bash
npm install @forge/bmad-reports
```

## Usage

### Basic Report Generation

```typescript
import { BMadReportGenerator, ReportType, ReportFormat } from '@forge/bmad-reports';
import { BMadExecution } from '@forge/bmad-core';

// Initialize generator
const reportGenerator = new BMadReportGenerator('production');

// Generate report
const execution: BMadExecution = // ... your execution data
const report = await reportGenerator.generateReport(execution, {
  type: ReportType.COMPREHENSIVE,
  format: ReportFormat.HTML,
  includeVisualizations: true,
  includeRecommendations: true
});

// Format report to HTML
const html = reportGenerator.formatReport(report, ReportFormat.HTML);
```

### Custom Report Configuration

```typescript
import { ReportGenerationOptions, ReportType } from '@forge/bmad-reports';

const options: ReportGenerationOptions = {
  type: ReportType.TECHNICAL,
  format: ReportFormat.MARKDOWN,
  includeVisualizations: true,
  includeRecommendations: true,
  includeTechnicalDetails: true,
  includeCodeMetrics: true,
  maxDepth: 10,
  filters: {
    minSeverity: ReportSeverity.WARNING,
    components: ['validator', 'executor'],
    excludeSuccessful: false
  },
  customSections: [
    {
      id: 'custom-metrics',
      title: 'Custom Metrics',
      type: 'custom',
      content: customMetricsData
    }
  ]
};

const report = await reportGenerator.generateReport(execution, options);
```

### Export Reports

```typescript
import { ReportExportOptions } from '@forge/bmad-reports';

// Export to file
await reportGenerator.exportReport(report, {
  format: ReportFormat.HTML,
  destination: 'file',
  path: './reports/validation-report.html',
  compress: true,
  includeAttachments: true
});

// Export to API
await reportGenerator.exportReport(report, {
  format: ReportFormat.JSON,
  destination: 'api',
  url: 'https://api.example.com/reports',
  credentials: { apiKey: 'xxx' }
});

// Export to webhook
await reportGenerator.exportReport(report, {
  format: ReportFormat.MARKDOWN,
  destination: 'webhook',
  url: 'https://hooks.slack.com/services/xxx'
});
```

### Generate Visualizations

```typescript
import { ChartGenerator, TimelineGenerator, GraphGenerator } from '@forge/bmad-reports';

const chartGen = new ChartGenerator();
const timelineGen = new TimelineGenerator();
const graphGen = new GraphGenerator();

// Generate confidence chart
const confidenceChart = chartGen.generateConfidenceChart(execution, {
  width: 800,
  height: 400,
  theme: 'light',
  animations: true
});

// Generate execution timeline
const timeline = timelineGen.generateExecutionTimeline(execution, {
  showLegend: true,
  showTooltips: true,
  exportable: true
});

// Generate task graph
const taskGraph = graphGen.generateTaskGraph(execution, {
  theme: 'dark',
  interactive: true
});
```

### Generate Recommendations

```typescript
import { RecommendationEngine } from '@forge/bmad-reports';

const engine = new RecommendationEngine();
const recommendations = await engine.generateRecommendations(
  execution,
  executiveSummary,
  technicalReport
);

// Filter high-priority recommendations
const criticalRecs = recommendations.filter(r => r.priority <= 3);
```

## Report Structure

### Executive Summary
- Project overview
- Key metrics dashboard
- Success rate and confidence scores
- Highlights and concerns
- Quick recommendations

### Technical Report
- Task breakdown analysis
- Validation details by component
- Performance profiling
- Error analysis and stack traces
- Dependency analysis

### Visualizations
- Interactive charts and graphs
- Zoomable timelines
- Network dependency graphs
- Performance heatmaps

### Recommendations
- Categorized by impact and effort
- Prioritized action items
- Implementation steps
- Risk assessments
- Expected improvements

## Configuration

### Report Types

```typescript
enum ReportType {
  EXECUTIVE = 'executive',      // High-level summary
  TECHNICAL = 'technical',      // Developer-focused
  VALIDATION = 'validation',    // Validation-centric
  PERFORMANCE = 'performance',  // Performance analysis
  COMPREHENSIVE = 'comprehensive' // All sections
}
```

### Severity Levels

```typescript
enum ReportSeverity {
  SUCCESS = 'success',
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
  CRITICAL = 'critical'
}
```

### Visualization Types

```typescript
enum VisualizationType {
  TASK_GRAPH = 'task-graph',
  CONFIDENCE_CHART = 'confidence-chart',
  TIMELINE = 'timeline',
  METRICS_DASHBOARD = 'metrics-dashboard',
  HEATMAP = 'heatmap',
  DEPENDENCY_TREE = 'dependency-tree',
  PERFORMANCE_CHART = 'performance-chart',
  VALIDATION_MATRIX = 'validation-matrix'
}
```

## Performance Metrics

- **Report Generation**: <100ms for standard reports
- **Visualization Rendering**: <50ms per chart
- **Recommendation Analysis**: <200ms for full analysis
- **Export Processing**: <500ms for HTML/Markdown
- **Memory Usage**: <50MB for typical reports

## API Reference

### `BMadReportGenerator`

Main report generation class.

```typescript
class BMadReportGenerator {
  constructor(environment?: string);
  
  generateReport(
    execution: BMadExecution,
    options?: Partial<ReportGenerationOptions>
  ): Promise<ValidationReport>;
  
  formatReport(
    report: ValidationReport,
    format: ReportFormat
  ): string;
  
  exportReport(
    report: ValidationReport,
    options: ReportExportOptions
  ): Promise<void>;
  
  generateAndExport(
    execution: BMadExecution,
    generateOptions?: Partial<ReportGenerationOptions>,
    exportOptions?: Partial<ReportExportOptions>
  ): Promise<ValidationReport>;
}
```

### `ReportGenerator`

Core report generation engine.

```typescript
class ReportGenerator extends EventEmitter {
  generate(
    execution: BMadExecution,
    options: ReportGenerationOptions
  ): Promise<ValidationReport>;
  
  export(
    report: ValidationReport,
    options: ReportExportOptions
  ): Promise<void>;
  
  getHistory(executionId?: string): Promise<ReportHistoryEntry[]>;
}
```

### Formatters

```typescript
interface IFormatter {
  format(report: ValidationReport): string;
}

class HTMLFormatter implements IFormatter;
class MarkdownFormatter implements IFormatter;
class JSONFormatter implements IFormatter;
```

### Visualization Generators

```typescript
class ChartGenerator {
  generateConfidenceChart(execution: BMadExecution, options?: VisualizationOptions): ReportVisualization;
  generatePerformanceChart(performance: PerformanceAnalysis, options?: VisualizationOptions): ReportVisualization;
  generateMetricsDashboard(summary: ExecutiveSummary, options?: VisualizationOptions): ReportVisualization;
}

class TimelineGenerator {
  generateExecutionTimeline(execution: BMadExecution, options?: VisualizationOptions): ReportVisualization;
  generateValidationTimeline(validations: any[], options?: VisualizationOptions): ReportVisualization;
  generateParallelTimeline(execution: BMadExecution, options?: VisualizationOptions): ReportVisualization;
}

class GraphGenerator {
  generateTaskGraph(execution: BMadExecution, options?: VisualizationOptions): ReportVisualization;
  generateDependencyGraph(dependencies: DependencyAnalysis, options?: VisualizationOptions): ReportVisualization;
  generateDataFlowGraph(execution: BMadExecution, options?: VisualizationOptions): ReportVisualization;
}
```

## Events

The ReportGenerator emits the following events:

```typescript
interface ReportEvents {
  'report:generating': { executionId: string; type: ReportType };
  'report:generated': { report: ValidationReport };
  'report:exporting': { reportId: string; format: ReportFormat };
  'report:exported': { reportId: string; location: string };
  'report:error': { error: Error; context: any };
}
```

## Best Practices

1. **Report Type Selection**
   - Use Executive reports for stakeholder communication
   - Use Technical reports for debugging and development
   - Use Comprehensive reports for audit trails

2. **Performance Optimization**
   - Limit visualization count for large reports
   - Use compact JSON format for API transmission
   - Enable caching for frequently generated reports

3. **Customization**
   - Add custom sections for domain-specific metrics
   - Use filters to focus on specific components
   - Customize visualization themes for branding

4. **Export Strategy**
   - Use HTML for interactive viewing
   - Use Markdown for documentation integration
   - Use JSON for programmatic processing
   - Use webhooks for real-time notifications

## Examples

### Generate Weekly Performance Report

```typescript
const weeklyReport = await reportGenerator.generateReport(execution, {
  type: ReportType.PERFORMANCE,
  format: ReportFormat.HTML,
  filters: {
    timeRange: {
      start: Date.now() - 7 * 24 * 60 * 60 * 1000,
      end: Date.now()
    }
  },
  customSections: [
    {
      id: 'weekly-trends',
      title: 'Weekly Performance Trends',
      type: 'custom',
      content: weeklyTrendsData
    }
  ]
});
```

### Generate CI/CD Report

```typescript
const ciReport = await reportGenerator.generateReport(execution, {
  type: ReportType.VALIDATION,
  format: ReportFormat.JSON,
  filters: {
    components: ['build', 'test', 'deploy'],
    minSeverity: ReportSeverity.WARNING
  }
});

// Check for failures
if (ciReport.summary.overallStatus === 'failed') {
  console.error('CI/CD validation failed:', ciReport.summary.concerns);
  process.exit(1);
}
```

### Generate Executive Dashboard

```typescript
const dashboard = await reportGenerator.generateReport(execution, {
  type: ReportType.EXECUTIVE,
  format: ReportFormat.HTML,
  includeVisualizations: true,
  includeRecommendations: true,
  includeTechnicalDetails: false
});

// Export to shared location
await reportGenerator.exportReport(dashboard, {
  format: ReportFormat.HTML,
  destination: 'file',
  path: '/shared/dashboards/executive-report.html'
});
```

## Testing

```bash
# Run tests
npm test

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:watch
```

## Contributing

See [CONTRIBUTING.md](../../CONTRIBUTING.md) for guidelines.

## License

MIT © FORGE Framework Team
