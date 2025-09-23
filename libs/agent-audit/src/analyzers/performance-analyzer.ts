/**
 * @fileoverview Performance analyzer for detecting bottlenecks and optimization opportunities
 * @module @forge/agent-audit/analyzers
 * @version 1.0.0
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import {
  AuditFinding,
  AuditContext,
  AuditType,
  Severity,
  FindingCategory,
  PerformanceMetrics,
  PerformanceRule,
} from '../types';
import { PerformanceError } from '../errors';

/**
 * Performance analyzer configuration
 */
export interface PerformanceAnalyzerConfig {
  enableBundleAnalysis?: boolean;
  enableRuntimeAnalysis?: boolean;
  enableMemoryAnalysis?: boolean;
  enableNetworkAnalysis?: boolean;
  enableRenderAnalysis?: boolean;
  thresholds?: PerformanceThresholds;
  customRules?: PerformanceRule[];
  profiling?: boolean;
  benchmarks?: PerformanceBenchmarks;
}

/**
 * Performance thresholds
 */
export interface PerformanceThresholds {
  buildTime?: number; // ms
  bundleSize?: number; // bytes
  memoryUsage?: number; // bytes
  cpuUsage?: number; // percentage
  loadTime?: number; // ms
  renderTime?: number; // ms
  ttfb?: number; // Time to First Byte (ms)
  fcp?: number; // First Contentful Paint (ms)
  lcp?: number; // Largest Contentful Paint (ms)
  cls?: number; // Cumulative Layout Shift
  fid?: number; // First Input Delay (ms)
  functionComplexity?: number;
  asyncOperations?: number;
}

/**
 * Performance benchmarks
 */
export interface PerformanceBenchmarks {
  baseline?: PerformanceMetrics;
  target?: PerformanceMetrics;
  historical?: PerformanceMetrics[];
}

/**
 * Bundle analysis result
 */
export interface BundleAnalysisResult {
  totalSize: number;
  gzippedSize: number;
  modules: ModuleInfo[];
  duplicates: DuplicateModule[];
  unusedExports: string[];
  largeModules: ModuleInfo[];
  recommendations: string[];
}

/**
 * Module information
 */
export interface ModuleInfo {
  name: string;
  size: number;
  gzippedSize: number;
  dependencies: string[];
  reasons: string[];
}

/**
 * Duplicate module
 */
export interface DuplicateModule {
  name: string;
  versions: string[];
  locations: string[];
  totalSize: number;
}

/**
 * Performance analyzer
 */
export class PerformanceAnalyzer {
  private config: PerformanceAnalyzerConfig;
  private customRules: Map<string, PerformanceRule>;
  private metricsCache: Map<string, PerformanceMetrics>;

  constructor(config: PerformanceAnalyzerConfig = {}) {
    this.config = this.initializeConfig(config);
    this.customRules = new Map(config.customRules?.map(r => [r.id, r]) || []);
    this.metricsCache = new Map();
  }

  /**
   * Initialize configuration
   */
  private initializeConfig(config: PerformanceAnalyzerConfig): PerformanceAnalyzerConfig {
    return {
      enableBundleAnalysis: true,
      enableRuntimeAnalysis: true,
      enableMemoryAnalysis: true,
      enableNetworkAnalysis: true,
      enableRenderAnalysis: true,
      profiling: false,
      thresholds: {
        buildTime: 30000, // 30 seconds
        bundleSize: 5 * 1024 * 1024, // 5MB
        memoryUsage: 512 * 1024 * 1024, // 512MB
        cpuUsage: 80, // 80%
        loadTime: 3000, // 3 seconds
        renderTime: 100, // 100ms
        ttfb: 200, // 200ms
        fcp: 1800, // 1.8 seconds
        lcp: 2500, // 2.5 seconds
        cls: 0.1, // 0.1
        fid: 100, // 100ms
        functionComplexity: 20,
        asyncOperations: 10,
        ...config.thresholds,
      },
      ...config,
    };
  }

  /**
   * Analyze performance
   */
  public async analyze(context: AuditContext): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];

    // Bundle analysis
    if (this.config.enableBundleAnalysis) {
      findings.push(...await this.analyzeBundleSize(context));
    }

    // Runtime analysis
    if (this.config.enableRuntimeAnalysis) {
      findings.push(...await this.analyzeRuntimePerformance(context));
    }

    // Memory analysis
    if (this.config.enableMemoryAnalysis) {
      findings.push(...await this.analyzeMemoryUsage(context));
    }

    // Network analysis
    if (this.config.enableNetworkAnalysis) {
      findings.push(...await this.analyzeNetworkPerformance(context));
    }

    // Render analysis
    if (this.config.enableRenderAnalysis) {
      findings.push(...await this.analyzeRenderPerformance(context));
    }

    // Code-level performance issues
    findings.push(...await this.analyzeCodePerformance(context));

    // Run custom rules
    findings.push(...await this.runCustomRules(context));

    // Compare with benchmarks if available
    if (this.config.benchmarks) {
      findings.push(...await this.compareBenchmarks(context));
    }

    return findings;
  }

  /**
   * Analyze bundle size
   */
  private async analyzeBundleSize(context: AuditContext): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    
    // Check for large files
    for (const file of context.files) {
      if (file.endsWith('.js') || file.endsWith('.css')) {
        try {
          const stats = await fs.stat(file);
          const sizeInMB = stats.size / (1024 * 1024);
          
          if (stats.size > this.config.thresholds!.bundleSize!) {
            findings.push({
              id: `perf-bundle-${file}`,
              type: AuditType.PERFORMANCE,
              category: FindingCategory.PERFORMANCE,
              severity: sizeInMB > 10 ? Severity.HIGH : Severity.MEDIUM,
              rule: 'bundle-size',
              message: `Large bundle size: ${sizeInMB.toFixed(2)}MB`,
              location: {
                file,
                line: 1,
                column: 1,
              },
              suggestion: 'Consider code splitting or lazy loading',
              metadata: {
                size: stats.size,
                sizeInMB,
                threshold: this.config.thresholds!.bundleSize,
              },
            });
          }
        } catch (error) {
          // File might not exist in build yet
        }
      }
    }

    // Check for duplicate dependencies
    const duplicates = await this.findDuplicateDependencies(context);
    for (const duplicate of duplicates) {
      findings.push({
        id: `perf-duplicate-${duplicate.name}`,
        type: AuditType.PERFORMANCE,
        category: FindingCategory.PERFORMANCE,
        severity: Severity.MEDIUM,
        rule: 'duplicate-dependencies',
        message: `Duplicate dependency: ${duplicate.name}`,
        description: `Found ${duplicate.versions.length} versions of ${duplicate.name}`,
        location: {
          file: 'package.json',
          line: 1,
          column: 1,
        },
        suggestion: 'Deduplicate dependencies to reduce bundle size',
        metadata: {
          versions: duplicate.versions,
          totalSize: duplicate.totalSize,
        },
      });
    }

    // Check for unused exports
    const unusedExports = await this.findUnusedExports(context);
    if (unusedExports.length > 0) {
      findings.push({
        id: 'perf-unused-exports',
        type: AuditType.PERFORMANCE,
        category: FindingCategory.PERFORMANCE,
        severity: Severity.LOW,
        rule: 'unused-exports',
        message: `Found ${unusedExports.length} unused exports`,
        location: {
          file: 'project',
          line: 1,
          column: 1,
        },
        suggestion: 'Remove unused exports to reduce bundle size',
        metadata: {
          unusedExports: unusedExports.slice(0, 10), // First 10
        },
      });
    }

    return findings;
  }

  /**
   * Analyze runtime performance
   */
  private async analyzeRuntimePerformance(context: AuditContext): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];

    for (const file of context.files) {
      if (!this.isAnalyzableFile(file)) continue;

      const content = await fs.readFile(file, 'utf-8');
      const lines = content.split('\n');

      // Check for synchronous operations
      findings.push(...this.detectSynchronousOperations(file, lines));

      // Check for inefficient loops
      findings.push(...this.detectInefficientLoops(file, lines));

      // Check for blocking operations
      findings.push(...this.detectBlockingOperations(file, lines));

      // Check for excessive recursion
      findings.push(...this.detectExcessiveRecursion(file, lines));

      // Check for memory leaks
      findings.push(...this.detectMemoryLeaks(file, lines));
    }

    return findings;
  }

  /**
   * Analyze memory usage
   */
  private async analyzeMemoryUsage(context: AuditContext): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];

    for (const file of context.files) {
      if (!this.isAnalyzableFile(file)) continue;

      const content = await fs.readFile(file, 'utf-8');
      const lines = content.split('\n');

      // Check for large arrays/objects
      findings.push(...this.detectLargeDataStructures(file, lines));

      // Check for retained references
      findings.push(...this.detectRetainedReferences(file, lines));

      // Check for circular references
      findings.push(...this.detectCircularReferences(file, lines));

      // Check for event listener leaks
      findings.push(...this.detectEventListenerLeaks(file, lines));
    }

    return findings;
  }

  /**
   * Analyze network performance
   */
  private async analyzeNetworkPerformance(context: AuditContext): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];

    for (const file of context.files) {
      if (!this.isAnalyzableFile(file)) continue;

      const content = await fs.readFile(file, 'utf-8');
      const lines = content.split('\n');

      // Check for N+1 queries
      findings.push(...this.detectNPlusOneQueries(file, lines));

      // Check for missing caching
      findings.push(...this.detectMissingCache(file, lines));

      // Check for excessive API calls
      findings.push(...this.detectExcessiveAPICalls(file, lines));

      // Check for missing pagination
      findings.push(...this.detectMissingPagination(file, lines));
    }

    return findings;
  }

  /**
   * Analyze render performance
   */
  private async analyzeRenderPerformance(context: AuditContext): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];

    for (const file of context.files) {
      if (file.endsWith('.tsx') || file.endsWith('.jsx')) {
        const content = await fs.readFile(file, 'utf-8');
        const lines = content.split('\n');

        // Check for excessive re-renders
        findings.push(...this.detectExcessiveRerenders(file, lines));

        // Check for missing memoization
        findings.push(...this.detectMissingMemoization(file, lines));

        // Check for expensive computations in render
        findings.push(...this.detectExpensiveRenderComputations(file, lines));

        // Check for large component trees
        findings.push(...this.detectLargeComponentTrees(file, lines));
      }
    }

    return findings;
  }

  /**
   * Analyze code performance
   */
  private async analyzeCodePerformance(context: AuditContext): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];

    for (const file of context.files) {
      if (!this.isAnalyzableFile(file)) continue;

      const content = await fs.readFile(file, 'utf-8');
      const lines = content.split('\n');

      // Check for inefficient algorithms
      findings.push(...this.detectInefficientAlgorithms(file, lines));

      // Check for expensive operations
      findings.push(...this.detectExpensiveOperations(file, lines));

      // Check for unoptimized images
      if (file.endsWith('.html') || file.endsWith('.jsx') || file.endsWith('.tsx')) {
        findings.push(...this.detectUnoptimizedImages(file, lines));
      }
    }

    return findings;
  }

  // Detection methods
  private detectSynchronousOperations(file: string, lines: string[]): AuditFinding[] {
    const findings: AuditFinding[] = [];
    const syncPatterns = [
      /readFileSync/,
      /writeFileSync/,
      /execSync/,
      /spawnSync/,
    ];

    for (let i = 0; i < lines.length; i++) {
      for (const pattern of syncPatterns) {
        if (pattern.test(lines[i])) {
          findings.push({
            id: `perf-sync-${file}-${i + 1}`,
            type: AuditType.PERFORMANCE,
            category: FindingCategory.PERFORMANCE,
            severity: Severity.HIGH,
            rule: 'no-sync-operations',
            message: 'Synchronous operation detected',
            description: 'Synchronous operations block the event loop',
            location: {
              file,
              line: i + 1,
              column: 1,
              snippet: lines[i].trim(),
            },
            suggestion: 'Use asynchronous alternatives',
          });
        }
      }
    }

    return findings;
  }

  private detectInefficientLoops(file: string, lines: string[]): AuditFinding[] {
    const findings: AuditFinding[] = [];

    for (let i = 0; i < lines.length; i++) {
      // Nested loops
      if (lines[i].includes('for') && lines[i + 1]?.includes('for')) {
        findings.push({
          id: `perf-nested-loop-${file}-${i + 1}`,
          type: AuditType.PERFORMANCE,
          category: FindingCategory.PERFORMANCE,
          severity: Severity.MEDIUM,
          rule: 'nested-loops',
          message: 'Nested loops detected',
          description: 'Nested loops can have O(n²) complexity',
          location: {
            file,
            line: i + 1,
            column: 1,
          },
          suggestion: 'Consider optimizing with maps or sets',
        });
      }

      // Array operations in loops
      if (lines[i].includes('for') || lines[i].includes('while')) {
        const loopBody = lines.slice(i, i + 10).join(' ');
        if (loopBody.includes('.push(') || loopBody.includes('.unshift(')) {
          findings.push({
            id: `perf-array-loop-${file}-${i + 1}`,
            type: AuditType.PERFORMANCE,
            category: FindingCategory.PERFORMANCE,
            severity: Severity.LOW,
            rule: 'array-operations-in-loop',
            message: 'Array operations in loop',
            location: {
              file,
              line: i + 1,
              column: 1,
            },
            suggestion: 'Consider pre-allocating array size',
          });
        }
      }
    }

    return findings;
  }

  private detectBlockingOperations(file: string, lines: string[]): AuditFinding[] {
    const findings: AuditFinding[] = [];
    const blockingPatterns = [
      /JSON\.parse\([^)]{1000,}\)/, // Large JSON parsing
      /JSON\.stringify\([^)]{1000,}\)/, // Large JSON stringification
      /crypto\.pbkdf2Sync/, // Synchronous crypto
    ];

    for (let i = 0; i < lines.length; i++) {
      for (const pattern of blockingPatterns) {
        if (pattern.test(lines[i])) {
          findings.push({
            id: `perf-blocking-${file}-${i + 1}`,
            type: AuditType.PERFORMANCE,
            category: FindingCategory.PERFORMANCE,
            severity: Severity.HIGH,
            rule: 'blocking-operations',
            message: 'Potentially blocking operation',
            location: {
              file,
              line: i + 1,
              column: 1,
            },
            suggestion: 'Consider using worker threads or streaming',
          });
        }
      }
    }

    return findings;
  }

  private detectExcessiveRecursion(file: string, lines: string[]): AuditFinding[] {
    const findings: AuditFinding[] = [];
    
    // Simple check for recursive function calls without proper base case
    const functionPattern = /function\s+(\w+)|const\s+(\w+)\s*=.*=>/;
    
    for (let i = 0; i < lines.length; i++) {
      const match = lines[i].match(functionPattern);
      if (match) {
        const functionName = match[1] || match[2];
        // Check if function calls itself
        const functionBody = lines.slice(i, i + 20).join('\n');
        if (functionBody.includes(`${functionName}(`)) {
          findings.push({
            id: `perf-recursion-${file}-${i + 1}`,
            type: AuditType.PERFORMANCE,
            category: FindingCategory.PERFORMANCE,
            severity: Severity.MEDIUM,
            rule: 'excessive-recursion',
            message: 'Recursive function detected',
            description: 'Ensure proper base case and tail call optimization',
            location: {
              file,
              line: i + 1,
              column: 1,
            },
            suggestion: 'Consider iterative approach or memoization',
          });
        }
      }
    }

    return findings;
  }

  private detectMemoryLeaks(file: string, lines: string[]): AuditFinding[] {
    const findings: AuditFinding[] = [];
    
    for (let i = 0; i < lines.length; i++) {
      // Global variables
      if (/^(var|let)\s+\w+\s*=/.test(lines[i]) && !lines[i].includes('const')) {
        findings.push({
          id: `perf-global-var-${file}-${i + 1}`,
          type: AuditType.PERFORMANCE,
          category: FindingCategory.PERFORMANCE,
          severity: Severity.LOW,
          rule: 'global-variables',
          message: 'Global variable detected',
          description: 'Global variables can cause memory leaks',
          location: {
            file,
            line: i + 1,
            column: 1,
          },
          suggestion: 'Use const or limit scope',
        });
      }

      // setInterval without clearInterval
      if (lines[i].includes('setInterval') && !lines.slice(i - 5, i + 5).join(' ').includes('clearInterval')) {
        findings.push({
          id: `perf-interval-${file}-${i + 1}`,
          type: AuditType.PERFORMANCE,
          category: FindingCategory.PERFORMANCE,
          severity: Severity.MEDIUM,
          rule: 'unclosed-interval',
          message: 'setInterval without clearInterval',
          location: {
            file,
            line: i + 1,
            column: 1,
          },
          suggestion: 'Always clear intervals when done',
        });
      }
    }

    return findings;
  }

  private detectLargeDataStructures(file: string, lines: string[]): AuditFinding[] {
    const findings: AuditFinding[] = [];
    
    for (let i = 0; i < lines.length; i++) {
      // Large arrays
      if (/\[[\s\S]{500,}\]/.test(lines[i])) {
        findings.push({
          id: `perf-large-array-${file}-${i + 1}`,
          type: AuditType.PERFORMANCE,
          category: FindingCategory.PERFORMANCE,
          severity: Severity.MEDIUM,
          rule: 'large-data-structures',
          message: 'Large array literal detected',
          location: {
            file,
            line: i + 1,
            column: 1,
          },
          suggestion: 'Consider lazy loading or pagination',
        });
      }
    }

    return findings;
  }

  private detectRetainedReferences(file: string, lines: string[]): AuditFinding[] {
    const findings: AuditFinding[] = [];
    
    // Check for closures that might retain references
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('return function') || lines[i].includes('return () =>')) {
        findings.push({
          id: `perf-closure-${file}-${i + 1}`,
          type: AuditType.PERFORMANCE,
          category: FindingCategory.PERFORMANCE,
          severity: Severity.LOW,
          rule: 'closure-references',
          message: 'Closure may retain references',
          location: {
            file,
            line: i + 1,
            column: 1,
          },
          suggestion: 'Be careful about retained references in closures',
        });
      }
    }

    return findings;
  }

  private detectCircularReferences(file: string, lines: string[]): AuditFinding[] {
    // Simplified detection - would need more complex analysis in practice
    return [];
  }

  private detectEventListenerLeaks(file: string, lines: string[]): AuditFinding[] {
    const findings: AuditFinding[] = [];
    
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('addEventListener') && 
          !lines.slice(i - 10, i + 10).join(' ').includes('removeEventListener')) {
        findings.push({
          id: `perf-listener-${file}-${i + 1}`,
          type: AuditType.PERFORMANCE,
          category: FindingCategory.PERFORMANCE,
          severity: Severity.MEDIUM,
          rule: 'event-listener-leak',
          message: 'Event listener without removal',
          location: {
            file,
            line: i + 1,
            column: 1,
          },
          suggestion: 'Remove event listeners when no longer needed',
        });
      }
    }

    return findings;
  }

  private detectNPlusOneQueries(file: string, lines: string[]): AuditFinding[] {
    const findings: AuditFinding[] = [];
    
    // Look for loops containing database queries
    for (let i = 0; i < lines.length; i++) {
      if ((lines[i].includes('for') || lines[i].includes('map') || lines[i].includes('forEach')) &&
          lines.slice(i, i + 5).some(l => l.includes('query') || l.includes('find') || l.includes('fetch'))) {
        findings.push({
          id: `perf-n-plus-one-${file}-${i + 1}`,
          type: AuditType.PERFORMANCE,
          category: FindingCategory.PERFORMANCE,
          severity: Severity.HIGH,
          rule: 'n-plus-one-queries',
          message: 'Potential N+1 query pattern',
          location: {
            file,
            line: i + 1,
            column: 1,
          },
          suggestion: 'Use joins or batch queries',
        });
      }
    }

    return findings;
  }

  private detectMissingCache(file: string, lines: string[]): AuditFinding[] {
    const findings: AuditFinding[] = [];
    
    // Check for repeated expensive operations without caching
    for (let i = 0; i < lines.length; i++) {
      if ((lines[i].includes('fetch') || lines[i].includes('query')) &&
          !lines.slice(i - 5, i + 5).join(' ').includes('cache')) {
        findings.push({
          id: `perf-no-cache-${file}-${i + 1}`,
          type: AuditType.PERFORMANCE,
          category: FindingCategory.PERFORMANCE,
          severity: Severity.MEDIUM,
          rule: 'missing-cache',
          message: 'API call without caching',
          location: {
            file,
            line: i + 1,
            column: 1,
          },
          suggestion: 'Consider caching frequently accessed data',
        });
      }
    }

    return findings;
  }

  private detectExcessiveAPICalls(file: string, lines: string[]): AuditFinding[] {
    const findings: AuditFinding[] = [];
    
    // Count API calls
    let apiCallCount = 0;
    for (const line of lines) {
      if (line.includes('fetch') || line.includes('axios') || line.includes('http')) {
        apiCallCount++;
      }
    }

    if (apiCallCount > 10) {
      findings.push({
        id: `perf-excessive-api-${file}`,
        type: AuditType.PERFORMANCE,
        category: FindingCategory.PERFORMANCE,
        severity: Severity.MEDIUM,
        rule: 'excessive-api-calls',
        message: `File contains ${apiCallCount} API calls`,
        location: {
          file,
          line: 1,
          column: 1,
        },
        suggestion: 'Consider batching or GraphQL',
      });
    }

    return findings;
  }

  private detectMissingPagination(file: string, lines: string[]): AuditFinding[] {
    const findings: AuditFinding[] = [];
    
    // Check for queries without limit/offset
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('findAll') || lines[i].includes('SELECT *')) {
        if (!lines[i].includes('limit') && !lines[i].includes('LIMIT')) {
          findings.push({
            id: `perf-no-pagination-${file}-${i + 1}`,
            type: AuditType.PERFORMANCE,
            category: FindingCategory.PERFORMANCE,
            severity: Severity.MEDIUM,
            rule: 'missing-pagination',
            message: 'Query without pagination',
            location: {
              file,
              line: i + 1,
              column: 1,
            },
            suggestion: 'Add pagination to large result sets',
          });
        }
      }
    }

    return findings;
  }

  private detectExcessiveRerenders(file: string, lines: string[]): AuditFinding[] {
    const findings: AuditFinding[] = [];
    
    // Check for inline functions in JSX
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('onClick={() =>') || lines[i].includes('onChange={() =>')) {
        findings.push({
          id: `perf-inline-handler-${file}-${i + 1}`,
          type: AuditType.PERFORMANCE,
          category: FindingCategory.PERFORMANCE,
          severity: Severity.LOW,
          rule: 'inline-handlers',
          message: 'Inline function in JSX',
          description: 'Inline functions cause re-renders',
          location: {
            file,
            line: i + 1,
            column: 1,
          },
          suggestion: 'Use useCallback for event handlers',
        });
      }
    }

    return findings;
  }

  private detectMissingMemoization(file: string, lines: string[]): AuditFinding[] {
    const findings: AuditFinding[] = [];
    const content = lines.join('\n');
    
    // Check for expensive computations without useMemo
    if (content.includes('map') && content.includes('filter') && !content.includes('useMemo')) {
      findings.push({
        id: `perf-no-memo-${file}`,
        type: AuditType.PERFORMANCE,
        category: FindingCategory.PERFORMANCE,
        severity: Severity.MEDIUM,
        rule: 'missing-memoization',
        message: 'Expensive computation without memoization',
        location: {
          file,
          line: 1,
          column: 1,
        },
        suggestion: 'Use useMemo for expensive computations',
      });
    }

    return findings;
  }

  private detectExpensiveRenderComputations(file: string, lines: string[]): AuditFinding[] {
    const findings: AuditFinding[] = [];
    
    // Check for complex operations in render
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('return (') || lines[i].includes('render()')) {
        const renderBody = lines.slice(i, i + 20).join(' ');
        if (renderBody.includes('.sort(') || renderBody.includes('.filter(')) {
          findings.push({
            id: `perf-render-compute-${file}-${i + 1}`,
            type: AuditType.PERFORMANCE,
            category: FindingCategory.PERFORMANCE,
            severity: Severity.MEDIUM,
            rule: 'expensive-render',
            message: 'Expensive operation in render',
            location: {
              file,
              line: i + 1,
              column: 1,
            },
            suggestion: 'Move computations outside render',
          });
        }
      }
    }

    return findings;
  }

  private detectLargeComponentTrees(file: string, lines: string[]): AuditFinding[] {
    const findings: AuditFinding[] = [];
    
    // Count JSX elements
    let jsxCount = 0;
    for (const line of lines) {
      jsxCount += (line.match(/</g) || []).length;
    }

    if (jsxCount > 100) {
      findings.push({
        id: `perf-large-component-${file}`,
        type: AuditType.PERFORMANCE,
        category: FindingCategory.PERFORMANCE,
        severity: Severity.MEDIUM,
        rule: 'large-component',
        message: `Large component with ${jsxCount} elements`,
        location: {
          file,
          line: 1,
          column: 1,
        },
        suggestion: 'Consider splitting into smaller components',
      });
    }

    return findings;
  }

  private detectInefficientAlgorithms(file: string, lines: string[]): AuditFinding[] {
    const findings: AuditFinding[] = [];
    
    // Check for bubble sort pattern
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('for') && 
          lines[i + 1]?.includes('for') && 
          lines.slice(i, i + 5).some(l => l.includes('swap') || l.includes('temp'))) {
        findings.push({
          id: `perf-inefficient-sort-${file}-${i + 1}`,
          type: AuditType.PERFORMANCE,
          category: FindingCategory.PERFORMANCE,
          severity: Severity.MEDIUM,
          rule: 'inefficient-algorithm',
          message: 'Potentially inefficient sorting algorithm',
          location: {
            file,
            line: i + 1,
            column: 1,
          },
          suggestion: 'Use built-in sort methods or efficient algorithms',
        });
      }
    }

    return findings;
  }

  private detectExpensiveOperations(file: string, lines: string[]): AuditFinding[] {
    const findings: AuditFinding[] = [];
    const expensivePatterns = [
      /Object\.keys.*\.length/, // Inefficient object size check
      /\.indexOf.*===\s*-1/, // Use includes instead
      /new RegExp.*for|while/, // RegExp in loop
    ];

    for (let i = 0; i < lines.length; i++) {
      for (const pattern of expensivePatterns) {
        if (pattern.test(lines[i])) {
          findings.push({
            id: `perf-expensive-${file}-${i + 1}`,
            type: AuditType.PERFORMANCE,
            category: FindingCategory.PERFORMANCE,
            severity: Severity.LOW,
            rule: 'expensive-operations',
            message: 'Potentially expensive operation',
            location: {
              file,
              line: i + 1,
              column: 1,
            },
            suggestion: 'Use more efficient alternatives',
          });
        }
      }
    }

    return findings;
  }

  private detectUnoptimizedImages(file: string, lines: string[]): AuditFinding[] {
    const findings: AuditFinding[] = [];
    
    for (let i = 0; i < lines.length; i++) {
      // Check for missing lazy loading
      if (lines[i].includes('<img') && !lines[i].includes('loading=')) {
        findings.push({
          id: `perf-img-lazy-${file}-${i + 1}`,
          type: AuditType.PERFORMANCE,
          category: FindingCategory.PERFORMANCE,
          severity: Severity.LOW,
          rule: 'image-optimization',
          message: 'Image without lazy loading',
          location: {
            file,
            line: i + 1,
            column: 1,
          },
          suggestion: 'Add loading="lazy" attribute',
        });
      }

      // Check for missing dimensions
      if (lines[i].includes('<img') && (!lines[i].includes('width=') || !lines[i].includes('height='))) {
        findings.push({
          id: `perf-img-dimensions-${file}-${i + 1}`,
          type: AuditType.PERFORMANCE,
          category: FindingCategory.PERFORMANCE,
          severity: Severity.LOW,
          rule: 'image-dimensions',
          message: 'Image without dimensions',
          description: 'Missing dimensions cause layout shift',
          location: {
            file,
            line: i + 1,
            column: 1,
          },
          suggestion: 'Add width and height attributes',
        });
      }
    }

    return findings;
  }

  // Helper methods
  private isAnalyzableFile(file: string): boolean {
    const ext = path.extname(file).toLowerCase();
    return ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'].includes(ext);
  }

  private async findDuplicateDependencies(context: AuditContext): Promise<DuplicateModule[]> {
    // Simplified - would need package-lock.json analysis
    return [];
  }

  private async findUnusedExports(context: AuditContext): Promise<string[]> {
    // Simplified - would need full project analysis
    return [];
  }

  private async runCustomRules(context: AuditContext): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];

    if (context.performance) {
      for (const rule of this.customRules.values()) {
        const value = context.performance[rule.metric as keyof PerformanceMetrics] as number;
        const threshold = rule.threshold;
        
        let violated = false;
        switch (rule.operator) {
          case '<':
            violated = value < threshold;
            break;
          case '<=':
            violated = value <= threshold;
            break;
          case '>':
            violated = value > threshold;
            break;
          case '>=':
            violated = value >= threshold;
            break;
          case '==':
            violated = value === threshold;
            break;
          case '!=':
            violated = value !== threshold;
            break;
        }

        if (violated) {
          findings.push({
            id: `perf-custom-${rule.id}`,
            type: AuditType.PERFORMANCE,
            category: FindingCategory.PERFORMANCE,
            severity: rule.severity,
            rule: rule.id,
            message: rule.name,
            description: rule.description,
            location: {
              file: 'performance',
              line: 1,
              column: 1,
            },
            metadata: {
              metric: rule.metric,
              actual: value,
              threshold,
              operator: rule.operator,
            },
          });
        }
      }
    }

    return findings;
  }

  private async compareBenchmarks(context: AuditContext): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];

    if (context.performance && this.config.benchmarks?.target) {
      const current = context.performance;
      const target = this.config.benchmarks.target;

      for (const [key, targetValue] of Object.entries(target)) {
        const currentValue = current[key as keyof PerformanceMetrics] as number;
        
        if (currentValue > targetValue) {
          findings.push({
            id: `perf-benchmark-${key}`,
            type: AuditType.PERFORMANCE,
            category: FindingCategory.PERFORMANCE,
            severity: Severity.MEDIUM,
            rule: 'benchmark-violation',
            message: `${key} exceeds benchmark`,
            location: {
              file: 'performance',
              line: 1,
              column: 1,
            },
            metadata: {
              metric: key,
              current: currentValue,
              target: targetValue,
              difference: currentValue - targetValue,
            },
          });
        }
      }
    }

    return findings;
  }

  /**
   * Get performance metrics
   */
  public async getMetrics(context: AuditContext): Promise<PerformanceMetrics> {
    // This would integrate with real performance monitoring tools
    return {
      buildTime: 0,
      bundleSize: 0,
      memoryUsage: 0,
      cpuUsage: 0,
      loadTime: 0,
      renderTime: 0,
      ttfb: 0,
      fcp: 0,
      lcp: 0,
      cls: 0,
      fid: 0,
    };
  }
}
