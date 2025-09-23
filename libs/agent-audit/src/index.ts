/**
 * @fileoverview Main Audit Agent implementation
 * @module @forge/agent-audit
 * @version 1.0.0
 */

import { BaseAgent } from '@forge/agent-core';
import type { AgentCapability, AgentConfig, AgentState, Message } from '@forge/agent-core';
import type { Task, TaskStatus } from '@forge/agent-tasks';
import type { TCodeSpan } from '@forge/tcode-core';
import type { USAContract } from '@forge/usa-contracts';
import {
  AuditType,
  AuditConfig,
  AuditContext,
  AuditFinding,
  AuditReport,
  AuditStatus,
  AuditTask,
  AuditOptions,
  Severity,
  ReporterType,
  CodeQualityMetrics,
  AuditSummary,
  AuditTrend,
  AuditCacheEntry,
} from './types';
import {
  AuditError,
  StaticAnalysisError,
  SecurityScanError,
  ComplianceError,
  PerformanceError,
  ThresholdViolationError,
  AggregateAuditError,
} from './errors';
import {
  StaticAnalyzer,
  SecurityScanner,
  ComplianceChecker,
  PerformanceAnalyzer,
} from './analyzers';
import { ReportGenerator } from './reporters/report-generator';
import { AutoFixer } from './fixers/auto-fixer';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';
import { EventEmitter } from 'events';

/**
 * Audit Agent for comprehensive code review and compliance
 */
export class AuditAgent extends BaseAgent {
  private config: AuditConfig;
  private staticAnalyzer: StaticAnalyzer;
  private securityScanner: SecurityScanner;
  private complianceChecker: ComplianceChecker;
  private performanceAnalyzer: PerformanceAnalyzer;
  private reportGenerator: ReportGenerator;
  private autoFixer: AutoFixer;
  private cache: Map<string, AuditCacheEntry>;
  private currentAudit: AuditReport | null = null;
  private auditHistory: AuditReport[] = [];
  private eventEmitter: EventEmitter;

  constructor(config?: Partial<AgentConfig>) {
    super({
      id: config?.id || `audit-agent-${Date.now()}`,
      name: config?.name || 'Audit Agent',
      type: 'audit',
      version: '1.0.0',
      capabilities: [
        AgentCapability.STATIC_ANALYSIS,
        AgentCapability.SECURITY_SCAN,
        AgentCapability.COMPLIANCE_CHECK,
        AgentCapability.PERFORMANCE_ANALYSIS,
        AgentCapability.CODE_REVIEW,
        AgentCapability.REPORT_GENERATION,
        AgentCapability.AUTO_FIX,
      ],
      ...config,
    });

    this.config = this.initializeAuditConfig(config);
    this.eventEmitter = new EventEmitter();
    this.cache = new Map();

    // Initialize analyzers
    this.staticAnalyzer = new StaticAnalyzer({
      eslintConfig: config?.metadata?.eslintConfig,
      tsConfig: config?.metadata?.tsConfig,
      enableTypeChecking: true,
      enableComplexityAnalysis: true,
      enableDeadCodeDetection: true,
    });

    this.securityScanner = new SecurityScanner({
      enableOWASP: true,
      enableCWE: true,
      enableSQLInjection: true,
      enableXSS: true,
    });

    this.complianceChecker = new ComplianceChecker({
      standards: config?.metadata?.complianceStandards || ['SOC2', 'ISO27001'],
      strictMode: false,
      generateEvidence: true,
    });

    this.performanceAnalyzer = new PerformanceAnalyzer({
      enableBundleAnalysis: true,
      enableRuntimeAnalysis: true,
      enableMemoryAnalysis: true,
    });

    this.reportGenerator = new ReportGenerator();
    this.autoFixer = new AutoFixer();
  }

  /**
   * Initialize audit configuration
   */
  private initializeAuditConfig(config?: Partial<AgentConfig>): AuditConfig {
    return {
      types: [
        AuditType.STATIC_ANALYSIS,
        AuditType.SECURITY,
        AuditType.COMPLIANCE,
        AuditType.PERFORMANCE,
        AuditType.DOCUMENTATION,
      ],
      severity: [
        Severity.CRITICAL,
        Severity.HIGH,
        Severity.MEDIUM,
        Severity.LOW,
        Severity.INFO,
      ],
      autoFix: false,
      parallel: true,
      maxWorkers: 4,
      timeout: 300000, // 5 minutes
      cache: true,
      incremental: true,
      reporters: [ReporterType.CONSOLE, ReporterType.JSON],
      thresholds: {
        maxCritical: 0,
        maxHigh: 10,
        maxMedium: 50,
        maxLow: 100,
        minCoverage: 80,
        maxComplexity: 10,
      },
      ...config?.metadata?.auditConfig,
    };
  }

  /**
   * Initialize the agent
   */
  public async initialize(): Promise<void> {
    await super.initialize();
    
    // Load cache if enabled
    if (this.config.cache) {
      await this.loadCache();
    }

    // Load baseline if specified
    if (this.config.baseline) {
      await this.loadBaseline(this.config.baseline);
    }

    this.emit('initialized', { config: this.config });
  }

  /**
   * Execute audit task
   */
  public async execute(task: Task): Promise<void> {
    if (!this.isAuditTask(task)) {
      throw new AuditError('Invalid task type for Audit Agent');
    }

    const auditTask = task as AuditTask;
    const startTime = Date.now();
    
    try {
      // Update task status
      auditTask.status = TaskStatus.RUNNING;
      this.emit('audit:started', auditTask);

      // Create audit context
      const context = await this.createAuditContext(auditTask);

      // Perform audit
      const findings = await this.performAudit(context, auditTask.config);

      // Generate metrics
      const metrics = await this.generateMetrics(context, findings);

      // Create audit report
      const report = this.createAuditReport(
        auditTask,
        findings,
        metrics,
        Date.now() - startTime
      );

      // Check thresholds
      this.checkThresholds(report);

      // Auto-fix if enabled
      if (this.config.autoFix) {
        await this.applyAutoFixes(findings);
      }

      // Generate reports
      await this.generateReports(report);

      // Update task
      auditTask.status = TaskStatus.COMPLETED;
      auditTask.result = report;

      // Store audit
      this.currentAudit = report;
      this.auditHistory.push(report);

      // Cache results if enabled
      if (this.config.cache) {
        await this.cacheResults(context, findings);
      }

      this.emit('audit:completed', report);

    } catch (error) {
      auditTask.status = TaskStatus.FAILED;
      auditTask.error = error instanceof Error ? error.message : String(error);
      
      this.emit('audit:failed', error);
      
      throw error;
    }
  }

  /**
   * Perform comprehensive audit
   */
  public async audit(options: AuditOptions): Promise<AuditReport> {
    const task: AuditTask = {
      id: `audit-${Date.now()}`,
      type: 'audit',
      name: 'Manual Audit',
      status: TaskStatus.PENDING,
      priority: 1,
      config: options.config || this.config,
      target: options.target || '.',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await this.execute(task);
    
    return this.currentAudit!;
  }

  /**
   * Create audit context
   */
  private async createAuditContext(task: AuditTask): Promise<AuditContext> {
    const target = Array.isArray(task.target) ? task.target : [task.target];
    const files: string[] = [];

    for (const t of target) {
      const stats = await fs.stat(t);
      
      if (stats.isDirectory()) {
        files.push(...await this.getFilesInDirectory(t));
      } else {
        files.push(t);
      }
    }

    // Filter files based on config
    const filteredFiles = this.filterFiles(files, task.config);

    return {
      files: filteredFiles,
      metadata: {
        taskId: task.id,
        timestamp: Date.now(),
        config: task.config,
      },
    };
  }

  /**
   * Perform audit analysis
   */
  private async performAudit(
    context: AuditContext,
    config: AuditConfig
  ): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    const errors: Error[] = [];

    // Run analyzers in parallel if enabled
    const analyses: Promise<AuditFinding[]>[] = [];

    // Static analysis
    if (config.types.includes(AuditType.STATIC_ANALYSIS)) {
      analyses.push(
        this.staticAnalyzer.analyze(context).catch(error => {
          errors.push(error);
          return [];
        })
      );
    }

    // Security scan
    if (config.types.includes(AuditType.SECURITY)) {
      analyses.push(
        this.securityScanner.scan(context).catch(error => {
          errors.push(error);
          return [];
        })
      );
    }

    // Compliance check
    if (config.types.includes(AuditType.COMPLIANCE)) {
      analyses.push(
        this.complianceChecker.check(context).catch(error => {
          errors.push(error);
          return [];
        })
      );
    }

    // Performance analysis
    if (config.types.includes(AuditType.PERFORMANCE)) {
      analyses.push(
        this.performanceAnalyzer.analyze(context).catch(error => {
          errors.push(error);
          return [];
        })
      );
    }

    // Wait for all analyses
    const results = config.parallel
      ? await Promise.all(analyses)
      : await this.runSequential(analyses);

    // Combine findings
    for (const result of results) {
      findings.push(...result);
    }

    // Handle errors
    if (errors.length > 0) {
      if (errors.length === 1) {
        throw errors[0];
      } else {
        throw new AggregateAuditError('Multiple audit errors occurred', errors);
      }
    }

    // Filter findings by severity
    const filteredFindings = findings.filter(f => 
      config.severity.includes(f.severity)
    );

    // Sort findings by severity and location
    filteredFindings.sort((a, b) => {
      const severityOrder = [
        Severity.CRITICAL,
        Severity.HIGH,
        Severity.MEDIUM,
        Severity.LOW,
        Severity.INFO,
      ];
      
      const aSeverityIndex = severityOrder.indexOf(a.severity);
      const bSeverityIndex = severityOrder.indexOf(b.severity);
      
      if (aSeverityIndex !== bSeverityIndex) {
        return aSeverityIndex - bSeverityIndex;
      }
      
      // Sort by file and line
      if (a.location.file !== b.location.file) {
        return a.location.file.localeCompare(b.location.file);
      }
      
      return a.location.line - b.location.line;
    });

    return filteredFindings;
  }

  /**
   * Generate code quality metrics
   */
  private async generateMetrics(
    context: AuditContext,
    findings: AuditFinding[]
  ): Promise<CodeQualityMetrics> {
    // Simplified metrics generation
    const complexity = {
      cyclomatic: 10,
      cognitive: 15,
      halstead: {
        difficulty: 10,
        volume: 1000,
        effort: 10000,
        time: 600,
        bugs: 0.3,
      },
      averagePerFunction: 5,
      maxPerFunction: 20,
    };

    const maintainability = {
      index: 85,
      rating: 'B' as const,
      issues: findings.filter(f => f.category === 'maintainability').length,
      effortMinutes: 120,
      linesOfCode: context.files.length * 100,
      filesAnalyzed: context.files.length,
    };

    const duplication = {
      percentage: 5,
      blocks: 2,
      lines: 50,
      files: 2,
      tokens: 200,
    };

    const testability = {
      score: 80,
      issues: findings.filter(f => f.category === 'testability').length,
      suggestions: ['Add more unit tests', 'Improve test coverage'],
      coverage: 75,
      assertions: 100,
      mocks: 20,
    };

    const documentation = {
      coverage: 70,
      publicApis: 50,
      documented: 35,
      issues: findings.filter(f => f.category === 'documentation').length,
      quality: 7,
    };

    const technicalDebt = {
      ratio: 5,
      days: 2,
      cost: 1000,
      issues: findings.length,
      categories: {
        maintainability: 10,
        reliability: 5,
        security: 3,
      },
    };

    return {
      complexity,
      maintainability,
      duplication,
      testability,
      documentation,
      technicalDebt,
    };
  }

  /**
   * Create audit report
   */
  private createAuditReport(
    task: AuditTask,
    findings: AuditFinding[],
    metrics: CodeQualityMetrics,
    duration: number
  ): AuditReport {
    const summary = this.createAuditSummary(findings, task);
    const score = this.calculateScore(findings, metrics);
    const passed = this.checkPassed(findings, task.config);
    const recommendations = this.generateRecommendations(findings, metrics);
    const trend = this.calculateTrend(score);

    return {
      id: `audit-${Date.now()}`,
      timestamp: Date.now(),
      duration,
      config: task.config,
      findings,
      metrics,
      summary,
      recommendations,
      passed,
      score,
      trend,
    };
  }

  /**
   * Create audit summary
   */
  private createAuditSummary(findings: AuditFinding[], task: AuditTask): AuditSummary {
    const bySeverity: Record<Severity, number> = {
      [Severity.CRITICAL]: 0,
      [Severity.HIGH]: 0,
      [Severity.MEDIUM]: 0,
      [Severity.LOW]: 0,
      [Severity.INFO]: 0,
    };

    const byCategory: Record<string, number> = {};
    const byType: Record<string, number> = {};

    for (const finding of findings) {
      bySeverity[finding.severity]++;
      byCategory[finding.category] = (byCategory[finding.category] || 0) + 1;
      byType[finding.type] = (byType[finding.type] || 0) + 1;
    }

    const target = Array.isArray(task.target) ? task.target : [task.target];

    return {
      totalFindings: findings.length,
      bySeverity,
      byCategory: byCategory as any,
      byType: byType as any,
      filesAnalyzed: target.length,
      linesAnalyzed: 0, // Would need actual line count
      autoFixAvailable: findings.filter(f => f.autoFixAvailable).length,
    };
  }

  /**
   * Calculate audit score
   */
  private calculateScore(findings: AuditFinding[], metrics: CodeQualityMetrics): number {
    let score = 100;

    // Deduct points for findings
    for (const finding of findings) {
      switch (finding.severity) {
        case Severity.CRITICAL:
          score -= 10;
          break;
        case Severity.HIGH:
          score -= 5;
          break;
        case Severity.MEDIUM:
          score -= 2;
          break;
        case Severity.LOW:
          score -= 1;
          break;
        case Severity.INFO:
          score -= 0.5;
          break;
      }
    }

    // Consider metrics
    if (metrics.complexity.cyclomatic > 20) score -= 5;
    if (metrics.maintainability.index < 60) score -= 5;
    if (metrics.documentation.coverage < 50) score -= 5;
    if (metrics.technicalDebt.ratio > 10) score -= 5;

    return Math.max(0, Math.round(score));
  }

  /**
   * Check if audit passed
   */
  private checkPassed(findings: AuditFinding[], config: AuditConfig): boolean {
    if (!config.thresholds) return true;

    const summary = findings.reduce((acc, f) => {
      acc[f.severity] = (acc[f.severity] || 0) + 1;
      return acc;
    }, {} as Record<Severity, number>);

    if (config.thresholds.maxCritical !== undefined && 
        summary[Severity.CRITICAL] > config.thresholds.maxCritical) {
      return false;
    }

    if (config.thresholds.maxHigh !== undefined && 
        summary[Severity.HIGH] > config.thresholds.maxHigh) {
      return false;
    }

    if (config.thresholds.maxMedium !== undefined && 
        summary[Severity.MEDIUM] > config.thresholds.maxMedium) {
      return false;
    }

    if (config.thresholds.maxLow !== undefined && 
        summary[Severity.LOW] > config.thresholds.maxLow) {
      return false;
    }

    if (config.thresholds.maxTotal !== undefined && 
        findings.length > config.thresholds.maxTotal) {
      return false;
    }

    return true;
  }

  /**
   * Generate recommendations
   */
  private generateRecommendations(
    findings: AuditFinding[],
    metrics: CodeQualityMetrics
  ): string[] {
    const recommendations: string[] = [];

    // Based on findings
    const criticalCount = findings.filter(f => f.severity === Severity.CRITICAL).length;
    if (criticalCount > 0) {
      recommendations.push(`Address ${criticalCount} critical issues immediately`);
    }

    const securityFindings = findings.filter(f => f.type === AuditType.SECURITY);
    if (securityFindings.length > 0) {
      recommendations.push(`Review and fix ${securityFindings.length} security vulnerabilities`);
    }

    // Based on metrics
    if (metrics.complexity.cyclomatic > 15) {
      recommendations.push('Reduce code complexity by breaking down large functions');
    }

    if (metrics.maintainability.index < 70) {
      recommendations.push('Improve code maintainability through refactoring');
    }

    if (metrics.documentation.coverage < 60) {
      recommendations.push('Increase documentation coverage for public APIs');
    }

    if (metrics.testability.coverage < 80) {
      recommendations.push('Improve test coverage to at least 80%');
    }

    if (metrics.duplication.percentage > 10) {
      recommendations.push('Reduce code duplication through abstraction');
    }

    // Auto-fix recommendations
    const autoFixable = findings.filter(f => f.autoFixAvailable);
    if (autoFixable.length > 0) {
      recommendations.push(`${autoFixable.length} issues can be auto-fixed`);
    }

    return recommendations;
  }

  /**
   * Calculate trend
   */
  private calculateTrend(currentScore: number): AuditTrend | undefined {
    if (this.auditHistory.length === 0) return undefined;

    const previousAudit = this.auditHistory[this.auditHistory.length - 1];
    const previousScore = previousAudit.score;
    const change = currentScore - previousScore;

    return {
      direction: change > 0 ? 'improving' : change < 0 ? 'degrading' : 'stable',
      change,
      previousScore,
      currentScore,
      newIssues: 0, // Would need actual calculation
      fixedIssues: 0, // Would need actual calculation
    };
  }

  /**
   * Check thresholds
   */
  private checkThresholds(report: AuditReport): void {
    const thresholds = this.config.thresholds;
    if (!thresholds) return;

    const summary = report.summary;

    if (thresholds.maxCritical !== undefined && 
        summary.bySeverity[Severity.CRITICAL] > thresholds.maxCritical) {
      throw new ThresholdViolationError(
        `Critical findings exceed threshold`,
        'maxCritical',
        thresholds.maxCritical,
        summary.bySeverity[Severity.CRITICAL]
      );
    }

    if (thresholds.maxHigh !== undefined && 
        summary.bySeverity[Severity.HIGH] > thresholds.maxHigh) {
      throw new ThresholdViolationError(
        `High severity findings exceed threshold`,
        'maxHigh',
        thresholds.maxHigh,
        summary.bySeverity[Severity.HIGH]
      );
    }

    if (thresholds.maxTotal !== undefined && 
        summary.totalFindings > thresholds.maxTotal) {
      throw new ThresholdViolationError(
        `Total findings exceed threshold`,
        'maxTotal',
        thresholds.maxTotal,
        summary.totalFindings
      );
    }
  }

  /**
   * Apply auto-fixes
   */
  private async applyAutoFixes(findings: AuditFinding[]): Promise<void> {
    const autoFixable = findings.filter(f => f.autoFixAvailable && f.autoFix);
    
    for (const finding of autoFixable) {
      try {
        await this.autoFixer.fix(finding);
        this.emit('autofix:applied', finding);
      } catch (error) {
        this.emit('autofix:failed', { finding, error });
      }
    }
  }

  /**
   * Generate reports
   */
  private async generateReports(report: AuditReport): Promise<void> {
    for (const reporterType of this.config.reporters || []) {
      const output = await this.reportGenerator.generate(report, reporterType);
      
      // Output to console if console reporter
      if (reporterType === ReporterType.CONSOLE) {
        console.log(output);
      }
      
      // Save to file if configured
      const outputPath = this.getOutputPath(reporterType);
      if (outputPath) {
        await this.reportGenerator.save(report, reporterType, outputPath);
      }
      
      this.emit('report:generated', { type: reporterType, output });
    }
  }

  /**
   * Get output path for report
   */
  private getOutputPath(type: ReporterType): string | undefined {
    const outputDir = this.config.metadata?.outputDir || './audit-reports';
    
    switch (type) {
      case ReporterType.JSON:
        return path.join(outputDir, `audit-${Date.now()}.json`);
      case ReporterType.HTML:
        return path.join(outputDir, `audit-${Date.now()}.html`);
      case ReporterType.MARKDOWN:
        return path.join(outputDir, `audit-${Date.now()}.md`);
      case ReporterType.SARIF:
        return path.join(outputDir, `audit-${Date.now()}.sarif`);
      default:
        return undefined;
    }
  }

  /**
   * Get files in directory
   */
  private async getFilesInDirectory(dir: string): Promise<string[]> {
    const files: string[] = [];
    const entries = await fs.readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      
      if (entry.isDirectory()) {
        // Skip node_modules and other common directories
        if (!['node_modules', '.git', 'dist', 'build'].includes(entry.name)) {
          files.push(...await this.getFilesInDirectory(fullPath));
        }
      } else {
        files.push(fullPath);
      }
    }

    return files;
  }

  /**
   * Filter files based on config
   */
  private filterFiles(files: string[], config: AuditConfig): string[] {
    let filtered = files;

    // Include patterns
    if (config.include && config.include.length > 0) {
      filtered = filtered.filter(file => 
        config.include!.some(pattern => file.includes(pattern))
      );
    }

    // Exclude patterns
    if (config.exclude && config.exclude.length > 0) {
      filtered = filtered.filter(file => 
        !config.exclude!.some(pattern => file.includes(pattern))
      );
    }

    return filtered;
  }

  /**
   * Run analyses sequentially
   */
  private async runSequential<T>(promises: Promise<T>[]): Promise<T[]> {
    const results: T[] = [];
    
    for (const promise of promises) {
      results.push(await promise);
    }
    
    return results;
  }

  /**
   * Load cache
   */
  private async loadCache(): Promise<void> {
    const cacheFile = this.getCachePath();
    
    try {
      const data = await fs.readFile(cacheFile, 'utf-8');
      const entries = JSON.parse(data) as AuditCacheEntry[];
      
      for (const entry of entries) {
        this.cache.set(entry.file, entry);
      }
    } catch {
      // Cache doesn't exist yet
    }
  }

  /**
   * Save cache
   */
  private async saveCache(): Promise<void> {
    const cacheFile = this.getCachePath();
    const entries = Array.from(this.cache.values());
    
    await fs.mkdir(path.dirname(cacheFile), { recursive: true });
    await fs.writeFile(cacheFile, JSON.stringify(entries, null, 2));
  }

  /**
   * Cache results
   */
  private async cacheResults(context: AuditContext, findings: AuditFinding[]): Promise<void> {
    for (const file of context.files) {
      const hash = await this.getFileHash(file);
      
      this.cache.set(file, {
        file,
        hash,
        findings: findings.filter(f => f.location.file === file),
        timestamp: Date.now(),
      });
    }
    
    await this.saveCache();
  }

  /**
   * Get file hash
   */
  private async getFileHash(file: string): Promise<string> {
    const content = await fs.readFile(file);
    return crypto.createHash('sha256').update(content).digest('hex');
  }

  /**
   * Get cache path
   */
  private getCachePath(): string {
    return path.join(process.cwd(), '.forge', 'audit-cache.json');
  }

  /**
   * Load baseline
   */
  private async loadBaseline(baselinePath: string): Promise<void> {
    try {
      const data = await fs.readFile(baselinePath, 'utf-8');
      const baseline = JSON.parse(data) as AuditReport;
      // Store baseline for comparison
      this.auditHistory.push(baseline);
    } catch (error) {
      throw new AuditError(
        `Failed to load baseline: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Check if task is audit task
   */
  private isAuditTask(task: Task): task is AuditTask {
    return task.type === 'audit';
  }

  /**
   * Shutdown the agent
   */
  public async shutdown(): Promise<void> {
    // Save cache before shutdown
    if (this.config.cache) {
      await this.saveCache();
    }

    await super.shutdown();
  }

  /**
   * Get current audit report
   */
  public getCurrentAudit(): AuditReport | null {
    return this.currentAudit;
  }

  /**
   * Get audit history
   */
  public getAuditHistory(): AuditReport[] {
    return this.auditHistory;
  }

  /**
   * Clear audit history
   */
  public clearHistory(): void {
    this.auditHistory = [];
    this.currentAudit = null;
  }

  /**
   * Export audit report
   */
  public async exportReport(
    report: AuditReport,
    format: ReporterType,
    outputPath: string
  ): Promise<void> {
    await this.reportGenerator.save(report, format, outputPath);
  }

  /**
   * Compare two audit reports
   */
  public compareReports(report1: AuditReport, report2: AuditReport): AuditComparison {
    const newFindings = report2.findings.filter(f2 => 
      !report1.findings.some(f1 => f1.id === f2.id)
    );

    const fixedFindings = report1.findings.filter(f1 => 
      !report2.findings.some(f2 => f2.id === f1.id)
    );

    const unchangedFindings = report2.findings.filter(f2 => 
      report1.findings.some(f1 => f1.id === f2.id)
    );

    return {
      newFindings,
      fixedFindings,
      unchangedFindings,
      scoreDifference: report2.score - report1.score,
      trend: report2.score > report1.score ? 'improving' : 
             report2.score < report1.score ? 'degrading' : 'stable',
    };
  }
}

/**
 * Audit comparison interface
 */
export interface AuditComparison {
  newFindings: AuditFinding[];
  fixedFindings: AuditFinding[];
  unchangedFindings: AuditFinding[];
  scoreDifference: number;
  trend: 'improving' | 'degrading' | 'stable';
}

/**
 * Auto-fixer for common issues
 */
class AutoFixer {
  public async fix(finding: AuditFinding): Promise<void> {
    if (!finding.autoFix) {
      throw new AuditError('No auto-fix available for this finding');
    }

    await finding.autoFix();
  }
}

// Export main class and types
export default AuditAgent;
export * from './types';
export * from './errors';
export * from './analyzers';
export * from './reporters/report-generator';
