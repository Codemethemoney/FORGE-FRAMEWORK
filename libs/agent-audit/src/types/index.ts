/**
 * @fileoverview Type definitions for Audit Agent
 * @module @forge/agent-audit/types
 * @version 1.0.0
 */

import type { Task, TaskStatus } from '@forge/agent-tasks';
import type { TCodeSpan } from '@forge/tcode-core';
import type { USAContract } from '@forge/usa-contracts';

/**
 * Audit type enumeration
 */
export enum AuditType {
  STATIC_ANALYSIS = 'static-analysis',
  SECURITY = 'security',
  COMPLIANCE = 'compliance',
  PERFORMANCE = 'performance',
  DOCUMENTATION = 'documentation',
  DEPENDENCY = 'dependency',
  LICENSING = 'licensing',
  ACCESSIBILITY = 'accessibility',
  INTERNATIONALIZATION = 'i18n',
  MAINTAINABILITY = 'maintainability',
  TESTABILITY = 'testability',
  ARCHITECTURE = 'architecture',
}

/**
 * Severity levels for audit findings
 */
export enum Severity {
  CRITICAL = 'critical',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
  INFO = 'info',
}

/**
 * Audit finding category
 */
export enum FindingCategory {
  BUG = 'bug',
  VULNERABILITY = 'vulnerability',
  CODE_SMELL = 'code-smell',
  PERFORMANCE = 'performance',
  MAINTAINABILITY = 'maintainability',
  DOCUMENTATION = 'documentation',
  STYLE = 'style',
  BEST_PRACTICE = 'best-practice',
  ACCESSIBILITY = 'accessibility',
  SECURITY = 'security',
  COMPLIANCE = 'compliance',
}

/**
 * Audit status
 */
export enum AuditStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in-progress',
  COMPLETED = 'completed',
  FAILED = 'failed',
  SKIPPED = 'skipped',
  CANCELLED = 'cancelled',
}

/**
 * Code location interface
 */
export interface CodeLocation {
  file: string;
  line: number;
  column: number;
  endLine?: number;
  endColumn?: number;
  snippet?: string;
  context?: string[];
}

/**
 * Audit finding interface
 */
export interface AuditFinding {
  id: string;
  type: AuditType;
  category: FindingCategory;
  severity: Severity;
  rule: string;
  message: string;
  description?: string;
  location: CodeLocation;
  suggestion?: string;
  autoFixAvailable?: boolean;
  autoFix?: () => Promise<void>;
  documentation?: string;
  examples?: {
    bad?: string;
    good?: string;
  };
  metadata?: Record<string, any>;
  confidence?: number;
  impact?: string;
  effort?: 'trivial' | 'easy' | 'medium' | 'hard';
  tags?: string[];
}

/**
 * Audit configuration
 */
export interface AuditConfig {
  types: AuditType[];
  severity: Severity[];
  rules?: string[];
  exclude?: string[];
  include?: string[];
  autoFix?: boolean;
  parallel?: boolean;
  maxWorkers?: number;
  timeout?: number;
  cache?: boolean;
  incremental?: boolean;
  baseline?: string;
  reporters?: ReporterType[];
  customRules?: CustomRule[];
  thresholds?: AuditThresholds;
  integrations?: AuditIntegrations;
}

/**
 * Audit thresholds
 */
export interface AuditThresholds {
  maxCritical?: number;
  maxHigh?: number;
  maxMedium?: number;
  maxLow?: number;
  maxTotal?: number;
  minCoverage?: number;
  maxComplexity?: number;
  maxDuplication?: number;
  maxTechnicalDebt?: number;
  performanceBudget?: {
    buildTime?: number;
    bundleSize?: number;
    memoryUsage?: number;
    cpuUsage?: number;
  };
}

/**
 * Audit integrations
 */
export interface AuditIntegrations {
  eslint?: boolean;
  prettier?: boolean;
  sonarqube?: boolean;
  snyk?: boolean;
  dependabot?: boolean;
  codeql?: boolean;
  semgrep?: boolean;
  trivy?: boolean;
}

/**
 * Custom audit rule
 */
export interface CustomRule {
  id: string;
  name: string;
  description: string;
  severity: Severity;
  category: FindingCategory;
  validator: (context: AuditContext) => Promise<AuditFinding[]>;
  autoFix?: (finding: AuditFinding) => Promise<void>;
}

/**
 * Audit context
 */
export interface AuditContext {
  files: string[];
  ast?: any;
  sourceCode?: string;
  metadata?: Record<string, any>;
  dependencies?: DependencyInfo[];
  testCoverage?: CoverageInfo;
  performance?: PerformanceMetrics;
  config?: AuditConfig;
}

/**
 * Dependency information
 */
export interface DependencyInfo {
  name: string;
  version: string;
  type: 'production' | 'development' | 'peer' | 'optional';
  vulnerabilities?: VulnerabilityInfo[];
  license?: string;
  outdated?: boolean;
  latestVersion?: string;
  breaking?: boolean;
}

/**
 * Vulnerability information
 */
export interface VulnerabilityInfo {
  id: string;
  title: string;
  severity: Severity;
  description: string;
  cve?: string;
  cwe?: string;
  cvss?: number;
  affectedVersions?: string;
  fixedVersion?: string;
  references?: string[];
  exploitAvailable?: boolean;
}

/**
 * Coverage information
 */
export interface CoverageInfo {
  statements: CoverageMetric;
  branches: CoverageMetric;
  functions: CoverageMetric;
  lines: CoverageMetric;
  overall: number;
}

/**
 * Coverage metric
 */
export interface CoverageMetric {
  covered: number;
  total: number;
  percentage: number;
  uncovered?: CodeLocation[];
}

/**
 * Performance metrics
 */
export interface PerformanceMetrics {
  buildTime: number;
  bundleSize: number;
  memoryUsage: number;
  cpuUsage: number;
  loadTime?: number;
  renderTime?: number;
  ttfb?: number;
  fcp?: number;
  lcp?: number;
  cls?: number;
  fid?: number;
}

/**
 * Code quality metrics
 */
export interface CodeQualityMetrics {
  complexity: ComplexityMetrics;
  maintainability: MaintainabilityMetrics;
  duplication: DuplicationMetrics;
  testability: TestabilityMetrics;
  documentation: DocumentationMetrics;
  technicalDebt: TechnicalDebtMetrics;
}

/**
 * Complexity metrics
 */
export interface ComplexityMetrics {
  cyclomatic: number;
  cognitive: number;
  halstead: {
    difficulty: number;
    volume: number;
    effort: number;
    time: number;
    bugs: number;
  };
  averagePerFunction: number;
  maxPerFunction: number;
}

/**
 * Maintainability metrics
 */
export interface MaintainabilityMetrics {
  index: number;
  rating: 'A' | 'B' | 'C' | 'D' | 'F';
  issues: number;
  effortMinutes: number;
  linesOfCode: number;
  filesAnalyzed: number;
}

/**
 * Duplication metrics
 */
export interface DuplicationMetrics {
  percentage: number;
  blocks: number;
  lines: number;
  files: number;
  tokens: number;
}

/**
 * Testability metrics
 */
export interface TestabilityMetrics {
  score: number;
  issues: number;
  suggestions: string[];
  coverage: number;
  assertions: number;
  mocks: number;
}

/**
 * Documentation metrics
 */
export interface DocumentationMetrics {
  coverage: number;
  publicApis: number;
  documented: number;
  issues: number;
  quality: number;
}

/**
 * Technical debt metrics
 */
export interface TechnicalDebtMetrics {
  ratio: number;
  days: number;
  cost: number;
  issues: number;
  categories: Record<string, number>;
}

/**
 * Audit report
 */
export interface AuditReport {
  id: string;
  timestamp: number;
  duration: number;
  config: AuditConfig;
  findings: AuditFinding[];
  metrics: CodeQualityMetrics;
  summary: AuditSummary;
  recommendations: string[];
  passed: boolean;
  score: number;
  trend?: AuditTrend;
}

/**
 * Audit summary
 */
export interface AuditSummary {
  totalFindings: number;
  bySeverity: Record<Severity, number>;
  byCategory: Record<FindingCategory, number>;
  byType: Record<AuditType, number>;
  filesAnalyzed: number;
  linesAnalyzed: number;
  autoFixAvailable: number;
  newFindings?: number;
  fixedFindings?: number;
}

/**
 * Audit trend
 */
export interface AuditTrend {
  direction: 'improving' | 'degrading' | 'stable';
  change: number;
  previousScore: number;
  currentScore: number;
  newIssues: number;
  fixedIssues: number;
}

/**
 * Reporter type
 */
export enum ReporterType {
  CONSOLE = 'console',
  JSON = 'json',
  HTML = 'html',
  MARKDOWN = 'markdown',
  JUNIT = 'junit',
  SONARQUBE = 'sonarqube',
  SARIF = 'sarif',
  CHECKSTYLE = 'checkstyle',
}

/**
 * Reporter configuration
 */
export interface ReporterConfig {
  type: ReporterType;
  output?: string;
  format?: 'compact' | 'detailed' | 'summary';
  includeMetrics?: boolean;
  includeRecommendations?: boolean;
  includeTrend?: boolean;
  template?: string;
}

/**
 * Audit engine interface
 */
export interface AuditEngine {
  name: string;
  version: string;
  initialize(): Promise<void>;
  analyze(context: AuditContext): Promise<AuditFinding[]>;
  shutdown(): Promise<void>;
}

/**
 * Auto-fix result
 */
export interface AutoFixResult {
  finding: AuditFinding;
  fixed: boolean;
  error?: Error;
  changes?: CodeChange[];
}

/**
 * Code change
 */
export interface CodeChange {
  file: string;
  before: string;
  after: string;
  location: CodeLocation;
}

/**
 * Audit task
 */
export interface AuditTask extends Task {
  config: AuditConfig;
  target: string | string[];
  contract?: USAContract;
  tcode?: TCodeSpan;
}

/**
 * Audit cache entry
 */
export interface AuditCacheEntry {
  file: string;
  hash: string;
  findings: AuditFinding[];
  timestamp: number;
  metrics?: Partial<CodeQualityMetrics>;
}

/**
 * Audit options
 */
export interface AuditOptions {
  config?: Partial<AuditConfig>;
  watch?: boolean;
  fix?: boolean;
  format?: ReporterType;
  output?: string;
  baseline?: string;
  compareWith?: string;
  tags?: string[];
  profile?: 'fast' | 'balanced' | 'thorough';
}

/**
 * Security rule set
 */
export interface SecurityRuleSet {
  name: string;
  version: string;
  rules: SecurityRule[];
  profiles: Record<string, string[]>;
}

/**
 * Security rule
 */
export interface SecurityRule {
  id: string;
  name: string;
  description: string;
  severity: Severity;
  cwe?: number[];
  owasp?: string[];
  patterns?: string[];
  detector: (context: AuditContext) => Promise<AuditFinding[]>;
}

/**
 * Compliance standard
 */
export interface ComplianceStandard {
  id: string;
  name: string;
  version: string;
  requirements: ComplianceRequirement[];
}

/**
 * Compliance requirement
 */
export interface ComplianceRequirement {
  id: string;
  title: string;
  description: string;
  category: string;
  level: 'must' | 'should' | 'may';
  validator: (context: AuditContext) => Promise<boolean>;
  evidence?: () => Promise<string[]>;
}

/**
 * Performance rule
 */
export interface PerformanceRule {
  id: string;
  name: string;
  description: string;
  metric: keyof PerformanceMetrics;
  threshold: number;
  operator: '<' | '<=' | '>' | '>=' | '==' | '!=';
  severity: Severity;
}

/**
 * Architecture constraint
 */
export interface ArchitectureConstraint {
  id: string;
  name: string;
  description: string;
  type: 'dependency' | 'layering' | 'coupling' | 'cohesion';
  validator: (context: AuditContext) => Promise<boolean>;
  severity: Severity;
}

export type AuditPlugin = {
  name: string;
  version: string;
  engines?: AuditEngine[];
  rules?: CustomRule[];
  reporters?: ReporterConfig[];
  initialize?: () => Promise<void>;
  shutdown?: () => Promise<void>;
};
