/**
 * Compliance Validator - Core Types
 * Defines all types for compliance validation and enforcement
 */

import { USAContract } from '@forge/usa-contracts';

/**
 * Overall compliance validation result
 */
export interface ComplianceResult {
  contractId: string;
  timestamp: number;
  passed: boolean;
  score: number; // 0-100
  categories: ComplianceCategory[];
  violations: ComplianceViolation[];
  warnings: ComplianceWarning[];
  suggestions: string[];
  fixable: boolean;
  report?: ComplianceReport;
}

/**
 * Individual compliance category result
 */
export interface ComplianceCategory {
  name: 'linting' | 'testing' | 'typing' | 'licensing' | 'documentation' | 'security';
  passed: boolean;
  score: number; // 0-100
  required: boolean;
  details: CategoryDetails;
}

/**
 * Category-specific details
 */
export interface CategoryDetails {
  totalChecks: number;
  passedChecks: number;
  failedChecks: number;
  skippedChecks: number;
  metrics?: Record<string, any>;
  files?: FileCompliance[];
}

/**
 * File-level compliance information
 */
export interface FileCompliance {
  path: string;
  passed: boolean;
  issues: ComplianceIssue[];
  metrics?: FileMetrics;
}

/**
 * Individual compliance issue
 */
export interface ComplianceIssue {
  type: 'error' | 'warning' | 'info';
  rule: string;
  message: string;
  line?: number;
  column?: number;
  endLine?: number;
  endColumn?: number;
  fixable?: boolean;
  suggestion?: string;
}

/**
 * Compliance violation (error level)
 */
export interface ComplianceViolation {
  category: string;
  rule: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  message: string;
  file?: string;
  location?: CodeLocation;
  impact: string;
  fixable: boolean;
  fixCommand?: string;
}

/**
 * Compliance warning
 */
export interface ComplianceWarning {
  category: string;
  rule: string;
  message: string;
  file?: string;
  suggestion?: string;
}

/**
 * Code location information
 */
export interface CodeLocation {
  start: { line: number; column: number };
  end?: { line: number; column: number };
}

/**
 * Linting configuration
 */
export interface LintingConfig {
  enabled: boolean;
  configFile?: string;
  rules?: Record<string, any>;
  extends?: string[];
  plugins?: string[];
  ignorePatterns?: string[];
  maxErrors?: number;
  maxWarnings?: number;
  fix?: boolean;
}

/**
 * Testing configuration
 */
export interface TestingConfig {
  enabled: boolean;
  framework?: 'jest' | 'vitest' | 'mocha' | 'jasmine';
  coverageThresholds?: CoverageThresholds;
  testMatch?: string[];
  testPathIgnorePatterns?: string[];
  requireTests?: boolean;
  minTestFiles?: number;
}

/**
 * Coverage thresholds
 */
export interface CoverageThresholds {
  statements: number;
  branches: number;
  functions: number;
  lines: number;
}

/**
 * Coverage report
 */
export interface CoverageReport {
  summary: CoverageThresholds;
  files: FileCoverage[];
  uncoveredFiles: string[];
}

/**
 * File-level coverage
 */
export interface FileCoverage {
  path: string;
  statements: CoverageMetric;
  branches: CoverageMetric;
  functions: CoverageMetric;
  lines: CoverageMetric;
  uncoveredLines?: number[];
}

/**
 * Coverage metric
 */
export interface CoverageMetric {
  total: number;
  covered: number;
  skipped: number;
  percentage: number;
}

/**
 * Typing configuration
 */
export interface TypingConfig {
  enabled: boolean;
  strict?: boolean;
  checkJs?: boolean;
  noImplicitAny?: boolean;
  strictNullChecks?: boolean;
  noUnusedLocals?: boolean;
  noUnusedParameters?: boolean;
  skipLibCheck?: boolean;
}

/**
 * License configuration
 */
export interface LicenseConfig {
  enabled: boolean;
  allowedLicenses?: string[];
  prohibitedLicenses?: string[];
  requireLicense?: boolean;
  licenseFile?: string;
  checkDependencies?: boolean;
  checkDevDependencies?: boolean;
  excludePackages?: string[];
}

/**
 * License validation result
 */
export interface LicenseValidation {
  valid: boolean;
  packages: PackageLicense[];
  violations: LicenseViolation[];
  unknown: string[];
}

/**
 * Package license information
 */
export interface PackageLicense {
  name: string;
  version: string;
  license: string;
  licenseFile?: string;
  repository?: string;
  publisher?: string;
  allowed: boolean;
}

/**
 * License violation
 */
export interface LicenseViolation {
  package: string;
  license: string;
  reason: 'prohibited' | 'unknown' | 'missing' | 'incompatible';
  severity: 'critical' | 'high' | 'medium' | 'low';
  suggestion?: string;
}

/**
 * Documentation configuration
 */
export interface DocumentationConfig {
  enabled: boolean;
  requireReadme?: boolean;
  requireChangelog?: boolean;
  requireContributing?: boolean;
  requireLicense?: boolean;
  requireJsdoc?: boolean;
  jsdocConfig?: JsdocConfig;
  minCommentCoverage?: number;
}

/**
 * JSDoc configuration
 */
export interface JsdocConfig {
  requireReturn?: boolean;
  requireParam?: boolean;
  requireDescription?: boolean;
  checkTypes?: boolean;
  checkExamples?: boolean;
}

/**
 * Documentation validation result
 */
export interface DocumentationValidation {
  valid: boolean;
  coverage: number;
  missingDocs: MissingDocumentation[];
  invalidDocs: InvalidDocumentation[];
  files: FileDocumentation[];
}

/**
 * Missing documentation
 */
export interface MissingDocumentation {
  type: 'file' | 'function' | 'class' | 'method' | 'property';
  name: string;
  file: string;
  line?: number;
}

/**
 * Invalid documentation
 */
export interface InvalidDocumentation {
  file: string;
  line: number;
  message: string;
  rule?: string;
}

/**
 * File documentation metrics
 */
export interface FileDocumentation {
  path: string;
  documented: number;
  undocumented: number;
  coverage: number;
  issues: DocumentationIssue[];
}

/**
 * Documentation issue
 */
export interface DocumentationIssue {
  type: 'missing' | 'invalid' | 'incomplete';
  element: string;
  line: number;
  message: string;
}

/**
 * Security configuration
 */
export interface SecurityConfig {
  enabled: boolean;
  auditLevel?: 'low' | 'moderate' | 'high' | 'critical';
  checkDependencies?: boolean;
  scanPatterns?: string[];
  excludePatterns?: string[];
}

/**
 * File metrics
 */
export interface FileMetrics {
  linesOfCode: number;
  cyclomaticComplexity?: number;
  maintainabilityIndex?: number;
  testCoverage?: number;
  documentationCoverage?: number;
}

/**
 * Compliance report format
 */
export interface ComplianceReport {
  format: 'json' | 'html' | 'markdown' | 'junit' | 'sarif';
  content: string;
  summary: ReportSummary;
}

/**
 * Report summary
 */
export interface ReportSummary {
  totalFiles: number;
  checkedFiles: number;
  passedFiles: number;
  failedFiles: number;
  totalViolations: number;
  totalWarnings: number;
  fixableIssues: number;
  overallScore: number;
  duration: number;
}

/**
 * Compliance validator options
 */
export interface ComplianceOptions {
  parallel?: boolean;
  timeout?: number;
  fix?: boolean;
  cache?: boolean;
  quiet?: boolean;
  verbose?: boolean;
  reporters?: string[];
  outputDir?: string;
  categories?: string[];
  skipCategories?: string[];
}

/**
 * Compliance rule
 */
export interface ComplianceRule {
  id: string;
  category: string;
  name: string;
  description: string;
  severity: 'error' | 'warning' | 'info';
  enabled: boolean;
  fixable: boolean;
  options?: any;
}

/**
 * Fix result
 */
export interface FixResult {
  fixed: boolean;
  filesFixed: number;
  issuesFixed: number;
  remaining: number;
  errors?: string[];
}
