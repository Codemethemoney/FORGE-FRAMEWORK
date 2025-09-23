/**
 * B-MAD Validation Report Generator Types
 * @module bmad-reports/types
 */

import { BMadTask, BMadResult, BMadExecution } from '@forge/bmad-core';
import { ValidationReport as BaseValidationReport } from '@forge/bmad-validator';
import { ConfidenceScore } from '@forge/bmad-confidence';

/**
 * Report format types
 */
export enum ReportFormat {
  HTML = 'html',
  PDF = 'pdf',
  JSON = 'json',
  MARKDOWN = 'markdown',
  XML = 'xml',
  CSV = 'csv',
  EXCEL = 'excel'
}

/**
 * Report type categories
 */
export enum ReportType {
  EXECUTIVE = 'executive',
  TECHNICAL = 'technical',
  VALIDATION = 'validation',
  PERFORMANCE = 'performance',
  IMPROVEMENT = 'improvement',
  COMPREHENSIVE = 'comprehensive',
  SUMMARY = 'summary',
  DETAILED = 'detailed'
}

/**
 * Report severity levels
 */
export enum ReportSeverity {
  SUCCESS = 'success',
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
  CRITICAL = 'critical'
}

/**
 * Visualization types
 */
export enum VisualizationType {
  TASK_GRAPH = 'task-graph',
  CONFIDENCE_CHART = 'confidence-chart',
  TIMELINE = 'timeline',
  METRICS_DASHBOARD = 'metrics-dashboard',
  HEATMAP = 'heatmap',
  DEPENDENCY_TREE = 'dependency-tree',
  PERFORMANCE_CHART = 'performance-chart',
  VALIDATION_MATRIX = 'validation-matrix'
}

/**
 * Report section interface
 */
export interface ReportSection {
  id: string;
  title: string;
  type: string;
  content: any;
  severity?: ReportSeverity;
  metadata?: Record<string, any>;
  subsections?: ReportSection[];
}

/**
 * Executive summary structure
 */
export interface ExecutiveSummary {
  projectName: string;
  executionId: string;
  timestamp: number;
  duration: number;
  overallStatus: 'success' | 'partial' | 'failed';
  successRate: number;
  keyMetrics: {
    tasksTotal: number;
    tasksCompleted: number;
    tasksFailed: number;
    validationsPassed: number;
    validationsFailed: number;
    averageConfidence: number;
    totalDuration: number;
  };
  highlights: string[];
  concerns: string[];
  recommendations: string[];
}

/**
 * Technical deep-dive report
 */
export interface TechnicalReport {
  execution: BMadExecution;
  taskBreakdown: TaskBreakdown[];
  validationDetails: ValidationDetail[];
  performanceAnalysis: PerformanceAnalysis;
  errorAnalysis: ErrorAnalysis;
  dependencies: DependencyAnalysis;
  codeMetrics?: CodeMetrics;
}

/**
 * Task breakdown details
 */
export interface TaskBreakdown {
  taskId: string;
  taskName: string;
  level: number;
  status: string;
  startTime: number;
  endTime: number;
  duration: number;
  childTasks: TaskBreakdown[];
  validations: ValidationSummary[];
  outputs: any[];
  errors: Error[];
  confidence: number;
}

/**
 * Validation detail structure
 */
export interface ValidationDetail {
  checkpointId: string;
  checkpointName: string;
  taskId: string;
  timestamp: number;
  passed: boolean;
  criteria: ValidationCriterion[];
  confidence: number;
  impact: 'low' | 'medium' | 'high' | 'critical';
  remediation?: string;
}

/**
 * Validation criterion result
 */
export interface ValidationCriterion {
  name: string;
  description: string;
  passed: boolean;
  actual?: any;
  expected?: any;
  message?: string;
  severity: ReportSeverity;
}

/**
 * Validation summary
 */
export interface ValidationSummary {
  totalChecks: number;
  passed: number;
  failed: number;
  warnings: number;
  passRate: number;
  criticalIssues: number;
}

/**
 * Performance analysis
 */
export interface PerformanceAnalysis {
  totalDuration: number;
  decompositionTime: number;
  mappingTime: number;
  validationTime: number;
  executionTime: number;
  aggregationTime: number;
  reportingTime: number;
  bottlenecks: Bottleneck[];
  optimizationOpportunities: OptimizationOpportunity[];
  resourceUsage: ResourceUsage;
}

/**
 * Performance bottleneck
 */
export interface Bottleneck {
  component: string;
  duration: number;
  percentage: number;
  taskId?: string;
  description: string;
  impact: 'low' | 'medium' | 'high';
}

/**
 * Optimization opportunity
 */
export interface OptimizationOpportunity {
  area: string;
  currentPerformance: number;
  potentialImprovement: number;
  recommendation: string;
  priority: number;
  estimatedEffort: 'low' | 'medium' | 'high';
}

/**
 * Resource usage metrics
 */
export interface ResourceUsage {
  peakMemory: number;
  averageMemory: number;
  cpuPeak: number;
  cpuAverage: number;
  networkCalls: number;
  diskIO: number;
}

/**
 * Error analysis
 */
export interface ErrorAnalysis {
  totalErrors: number;
  errorsByType: Record<string, number>;
  errorsByComponent: Record<string, number>;
  criticalErrors: ErrorDetail[];
  recoveredErrors: ErrorDetail[];
  errorTrends: ErrorTrend[];
}

/**
 * Error detail
 */
export interface ErrorDetail {
  id: string;
  timestamp: number;
  component: string;
  taskId?: string;
  type: string;
  message: string;
  stack?: string;
  impact: string;
  resolution?: string;
  recovered: boolean;
}

/**
 * Error trend analysis
 */
export interface ErrorTrend {
  period: string;
  errorCount: number;
  errorRate: number;
  topErrors: string[];
  trend: 'increasing' | 'stable' | 'decreasing';
}

/**
 * Dependency analysis
 */
export interface DependencyAnalysis {
  totalDependencies: number;
  satisfiedDependencies: number;
  unsatisfiedDependencies: number;
  circularDependencies: string[][];
  dependencyGraph: DependencyNode[];
  criticalPath: string[];
  parallelizationOpportunities: number;
}

/**
 * Dependency node
 */
export interface DependencyNode {
  id: string;
  dependencies: string[];
  dependents: string[];
  status: 'satisfied' | 'pending' | 'failed';
  criticalPath: boolean;
}

/**
 * Code metrics
 */
export interface CodeMetrics {
  linesOfCode: number;
  testCoverage: number;
  complexity: number;
  duplications: number;
  technicalDebt: number;
  qualityScore: number;
}

/**
 * Report visualization
 */
export interface ReportVisualization {
  type: VisualizationType;
  title: string;
  data: any;
  options?: VisualizationOptions;
  interactive?: boolean;
}

/**
 * Visualization options
 */
export interface VisualizationOptions {
  width?: number;
  height?: number;
  theme?: 'light' | 'dark' | 'auto';
  colors?: string[];
  animations?: boolean;
  showLegend?: boolean;
  showTooltips?: boolean;
  exportable?: boolean;
}

/**
 * Improvement recommendation
 */
export interface ImprovementRecommendation {
  id: string;
  category: 'performance' | 'quality' | 'security' | 'process' | 'architecture';
  title: string;
  description: string;
  impact: 'low' | 'medium' | 'high';
  effort: 'low' | 'medium' | 'high';
  priority: number;
  metrics: {
    currentValue: number;
    targetValue: number;
    improvement: number;
  };
  steps: string[];
  risks?: string[];
  dependencies?: string[];
}

/**
 * Main validation report structure
 */
export interface ValidationReport extends BaseValidationReport {
  id: string;
  executionId: string;
  timestamp: number;
  type: ReportType;
  format: ReportFormat;
  summary: ExecutiveSummary;
  technical?: TechnicalReport;
  sections: ReportSection[];
  visualizations: ReportVisualization[];
  recommendations: ImprovementRecommendation[];
  metadata: ReportMetadata;
  confidence: ConfidenceScore;
}

/**
 * Report metadata
 */
export interface ReportMetadata {
  version: string;
  generatedAt: number;
  generatedBy: string;
  environment: string;
  tags: string[];
  customFields?: Record<string, any>;
}

/**
 * Report generation options
 */
export interface ReportGenerationOptions {
  type: ReportType;
  format: ReportFormat;
  includeVisualizations?: boolean;
  includeRecommendations?: boolean;
  includeTechnicalDetails?: boolean;
  includeCodeMetrics?: boolean;
  maxDepth?: number;
  filters?: ReportFilters;
  customSections?: ReportSection[];
  template?: string;
  locale?: string;
}

/**
 * Report filters
 */
export interface ReportFilters {
  minSeverity?: ReportSeverity;
  components?: string[];
  timeRange?: {
    start: number;
    end: number;
  };
  taskTypes?: string[];
  excludeSuccessful?: boolean;
  includeOnlyFailed?: boolean;
}

/**
 * Report export options
 */
export interface ReportExportOptions {
  format: ReportFormat;
  destination: 'file' | 'api' | 'webhook' | 'email' | 's3';
  path?: string;
  url?: string;
  credentials?: any;
  compress?: boolean;
  encrypt?: boolean;
  includeAttachments?: boolean;
}

/**
 * Report history entry
 */
export interface ReportHistoryEntry {
  id: string;
  executionId: string;
  timestamp: number;
  type: ReportType;
  format: ReportFormat;
  status: 'generated' | 'exported' | 'archived';
  size: number;
  location: string;
  metadata: Record<string, any>;
}

/**
 * Report configuration
 */
export interface ReportConfiguration {
  defaultType: ReportType;
  defaultFormat: ReportFormat;
  autoGenerate: boolean;
  autoExport: boolean;
  retentionDays: number;
  compressionEnabled: boolean;
  encryptionEnabled: boolean;
  webhooks?: string[];
  notifications?: NotificationConfig[];
}

/**
 * Notification configuration
 */
export interface NotificationConfig {
  channel: 'email' | 'slack' | 'webhook' | 'sms';
  recipients: string[];
  conditions: {
    onSuccess?: boolean;
    onFailure?: boolean;
    onWarning?: boolean;
    severityThreshold?: ReportSeverity;
  };
  template?: string;
}

/**
 * Report generator interface
 */
export interface IReportGenerator {
  generate(
    execution: BMadExecution,
    options: ReportGenerationOptions
  ): Promise<ValidationReport>;
  
  export(
    report: ValidationReport,
    options: ReportExportOptions
  ): Promise<void>;
  
  getHistory(
    executionId?: string
  ): Promise<ReportHistoryEntry[]>;
}

/**
 * Report events
 */
export interface ReportEvents {
  'report:generating': { executionId: string; type: ReportType };
  'report:generated': { report: ValidationReport };
  'report:exporting': { reportId: string; format: ReportFormat };
  'report:exported': { reportId: string; location: string };
  'report:error': { error: Error; context: any };
}
