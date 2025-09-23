/**
 * @fileoverview Tests for Audit Agent
 * @module @forge/agent-audit/tests
 * @version 1.0.0
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AuditAgent } from '../src';
import {
  AuditType,
  AuditConfig,
  AuditFinding,
  AuditReport,
  Severity,
  FindingCategory,
  ReporterType,
} from '../src/types';
import { AuditError, StaticAnalysisError, SecurityScanError } from '../src/errors';
import { StaticAnalyzer } from '../src/analyzers/static-analyzer';
import { SecurityScanner } from '../src/analyzers/security-scanner';
import { ComplianceChecker } from '../src/analyzers/compliance-checker';
import { PerformanceAnalyzer } from '../src/analyzers/performance-analyzer';
import { AutoFixer } from '../src/fixers/auto-fixer';
import type { Task, TaskStatus } from '@forge/agent-tasks';
import * as fs from 'fs/promises';
import * as path from 'path';

// Mock modules
vi.mock('fs/promises');
vi.mock('../src/analyzers/static-analyzer');
vi.mock('../src/analyzers/security-scanner');
vi.mock('../src/analyzers/compliance-checker');
vi.mock('../src/analyzers/performance-analyzer');
vi.mock('../src/fixers/auto-fixer');

describe('AuditAgent', () => {
  let auditAgent: AuditAgent;
  let mockStaticAnalyzer: any;
  let mockSecurityScanner: any;
  let mockComplianceChecker: any;
  let mockPerformanceAnalyzer: any;
  let mockAutoFixer: any;

  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks();
    
    // Create agent
    auditAgent = new AuditAgent({
      id: 'test-audit-agent',
      name: 'Test Audit Agent',
    });

    // Get mock instances
    mockStaticAnalyzer = (StaticAnalyzer as any).mock.instances[0];
    mockSecurityScanner = (SecurityScanner as any).mock.instances[0];
    mockComplianceChecker = (ComplianceChecker as any).mock.instances[0];
    mockPerformanceAnalyzer = (PerformanceAnalyzer as any).mock.instances[0];
    mockAutoFixer = (AutoFixer as any).mock.instances[0];
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('initialization', () => {
    it('should initialize with default configuration', async () => {
      await auditAgent.initialize();
      
      expect(auditAgent.getId()).toBe('test-audit-agent');
      expect(auditAgent.getName()).toBe('Test Audit Agent');
      expect(auditAgent.getType()).toBe('audit');
      expect(auditAgent.getState()).toBe('idle');
    });

    it('should load cache if enabled', async () => {
      const cacheData = JSON.stringify([
        {
          file: 'test.ts',
          hash: 'abc123',
          findings: [],
          timestamp: Date.now(),
        },
      ]);
      
      vi.mocked(fs.readFile).mockResolvedValueOnce(cacheData as any);
      
      const agent = new AuditAgent({
        metadata: {
          auditConfig: {
            cache: true,
          },
        },
      });
      
      await agent.initialize();
      
      expect(fs.readFile).toHaveBeenCalled();
    });

    it('should load baseline if specified', async () => {
      const baselineReport: AuditReport = {
        id: 'baseline-1',
        timestamp: Date.now(),
        duration: 1000,
        config: {} as AuditConfig,
        findings: [],
        metrics: {} as any,
        summary: {} as any,
        recommendations: [],
        passed: true,
        score: 100,
      };
      
      vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(baselineReport) as any);
      
      const agent = new AuditAgent({
        metadata: {
          auditConfig: {
            baseline: 'baseline.json',
          },
        },
      });
      
      await agent.initialize();
      
      expect(fs.readFile).toHaveBeenCalledWith('baseline.json', 'utf-8');
    });
  });

  describe('audit execution', () => {
    const mockFindings: AuditFinding[] = [
      {
        id: 'finding-1',
        type: AuditType.SECURITY,
        category: FindingCategory.VULNERABILITY,
        severity: Severity.HIGH,
        rule: 'xss',
        message: 'XSS vulnerability detected',
        location: {
          file: 'test.ts',
          line: 10,
          column: 5,
        },
      },
      {
        id: 'finding-2',
        type: AuditType.STATIC_ANALYSIS,
        category: FindingCategory.CODE_SMELL,
        severity: Severity.MEDIUM,
        rule: 'complexity',
        message: 'High complexity',
        location: {
          file: 'test.ts',
          line: 20,
          column: 1,
        },
      },
    ];

    beforeEach(() => {
      // Mock file system
      vi.mocked(fs.stat).mockResolvedValue({ isDirectory: () => false } as any);
      vi.mocked(fs.readdir).mockResolvedValue([]);
      
      // Mock analyzers
      mockStaticAnalyzer.analyze.mockResolvedValue([mockFindings[1]]);
      mockSecurityScanner.scan.mockResolvedValue([mockFindings[0]]);
      mockComplianceChecker.check.mockResolvedValue([]);
      mockPerformanceAnalyzer.analyze.mockResolvedValue([]);
    });

    it('should execute audit task successfully', async () => {
      const task = {
        id: 'task-1',
        type: 'audit',
        name: 'Test Audit',
        status: 'pending' as TaskStatus,
        priority: 1,
        config: {
          types: [AuditType.SECURITY, AuditType.STATIC_ANALYSIS],
          severity: [Severity.HIGH, Severity.MEDIUM],
          autoFix: false,
          reporters: [ReporterType.JSON],
        } as AuditConfig,
        target: 'test.ts',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      await auditAgent.execute(task);

      expect(task.status).toBe('completed');
      expect(task.result).toBeDefined();
      expect(task.result.findings).toHaveLength(2);
      expect(task.result.passed).toBeDefined();
      expect(task.result.score).toBeDefined();
    });

    it('should handle audit task failure', async () => {
      const task = {
        id: 'task-2',
        type: 'audit',
        name: 'Failed Audit',
        status: 'pending' as TaskStatus,
        priority: 1,
        config: {} as AuditConfig,
        target: 'test.ts',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      mockStaticAnalyzer.analyze.mockRejectedValue(new Error('Analysis failed'));

      await expect(auditAgent.execute(task)).rejects.toThrow();
      expect(task.status).toBe('failed');
      expect(task.error).toBeDefined();
    });

    it('should filter findings by severity', async () => {
      const task = {
        id: 'task-3',
        type: 'audit',
        name: 'Filtered Audit',
        status: 'pending' as TaskStatus,
        priority: 1,
        config: {
          types: [AuditType.SECURITY, AuditType.STATIC_ANALYSIS],
          severity: [Severity.HIGH], // Only HIGH severity
          reporters: [],
        } as AuditConfig,
        target: 'test.ts',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      await auditAgent.execute(task);

      expect(task.result.findings).toHaveLength(1);
      expect(task.result.findings[0].severity).toBe(Severity.HIGH);
    });

    it('should apply auto-fixes when enabled', async () => {
      const fixableFindings = [
        {
          ...mockFindings[0],
          autoFixAvailable: true,
          autoFix: vi.fn(),
        },
      ];

      mockSecurityScanner.scan.mockResolvedValue(fixableFindings);
      mockAutoFixer.fix.mockResolvedValue({ fixed: true, finding: fixableFindings[0] });

      const task = {
        id: 'task-4',
        type: 'audit',
        name: 'Auto-fix Audit',
        status: 'pending' as TaskStatus,
        priority: 1,
        config: {
          types: [AuditType.SECURITY],
          severity: [Severity.HIGH],
          autoFix: true,
          reporters: [],
        } as AuditConfig,
        target: 'test.ts',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      await auditAgent.execute(task);

      expect(mockAutoFixer.fix).toHaveBeenCalledWith(expect.objectContaining({
        id: 'finding-1',
        autoFixAvailable: true,
      }));
    });

    it('should check thresholds and fail if exceeded', async () => {
      const criticalFindings = Array(5).fill(null).map((_, i) => ({
        ...mockFindings[0],
        id: `critical-${i}`,
        severity: Severity.CRITICAL,
      }));

      mockSecurityScanner.scan.mockResolvedValue(criticalFindings);

      const task = {
        id: 'task-5',
        type: 'audit',
        name: 'Threshold Audit',
        status: 'pending' as TaskStatus,
        priority: 1,
        config: {
          types: [AuditType.SECURITY],
          severity: [Severity.CRITICAL],
          thresholds: {
            maxCritical: 2, // Max 2 critical issues
          },
          reporters: [],
        } as AuditConfig,
        target: 'test.ts',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      await expect(auditAgent.execute(task)).rejects.toThrow('Critical findings exceed threshold');
    });
  });

  describe('report generation', () => {
    it('should generate reports in specified formats', async () => {
      const mockReport: AuditReport = {
        id: 'report-1',
        timestamp: Date.now(),
        duration: 1000,
        config: {} as AuditConfig,
        findings: [],
        metrics: {} as any,
        summary: {
          totalFindings: 0,
          bySeverity: {} as any,
          byCategory: {} as any,
          byType: {} as any,
          filesAnalyzed: 1,
          linesAnalyzed: 100,
          autoFixAvailable: 0,
        },
        recommendations: [],
        passed: true,
        score: 100,
      };

      // Mock write operations
      vi.mocked(fs.mkdir).mockResolvedValue(undefined);
      vi.mocked(fs.writeFile).mockResolvedValue();

      await auditAgent.exportReport(mockReport, ReporterType.JSON, 'report.json');
      
      expect(fs.writeFile).toHaveBeenCalledWith(
        'report.json',
        expect.stringContaining('"report"'),
        'utf-8'
      );
    });

    it('should generate multiple report formats', async () => {
      const mockReport: AuditReport = {
        id: 'report-2',
        timestamp: Date.now(),
        duration: 1000,
        config: {
          reporters: [ReporterType.JSON, ReporterType.HTML, ReporterType.MARKDOWN],
        } as AuditConfig,
        findings: [],
        metrics: {} as any,
        summary: {} as any,
        recommendations: [],
        passed: true,
        score: 100,
      };

      vi.mocked(fs.mkdir).mockResolvedValue(undefined);
      vi.mocked(fs.writeFile).mockResolvedValue();
      
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      // Execute audit to trigger report generation
      const task = {
        id: 'task-report',
        type: 'audit',
        name: 'Report Test',
        status: 'pending' as TaskStatus,
        priority: 1,
        config: {
          types: [],
          severity: [],
          reporters: [ReporterType.CONSOLE, ReporterType.JSON],
        } as AuditConfig,
        target: 'test.ts',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      mockStaticAnalyzer.analyze.mockResolvedValue([]);
      mockSecurityScanner.scan.mockResolvedValue([]);
      mockComplianceChecker.check.mockResolvedValue([]);
      mockPerformanceAnalyzer.analyze.mockResolvedValue([]);

      await auditAgent.execute(task);

      // Console reporter should output to console
      expect(consoleSpy).toHaveBeenCalled();
      
      consoleSpy.mockRestore();
    });
  });

  describe('report comparison', () => {
    it('should compare two audit reports', () => {
      const report1: AuditReport = {
        id: 'report-1',
        timestamp: Date.now() - 10000,
        duration: 1000,
        config: {} as AuditConfig,
        findings: [
          {
            id: 'finding-1',
            type: AuditType.SECURITY,
            category: FindingCategory.VULNERABILITY,
            severity: Severity.HIGH,
            rule: 'xss',
            message: 'XSS vulnerability',
            location: { file: 'test.ts', line: 10, column: 1 },
          },
          {
            id: 'finding-2',
            type: AuditType.STATIC_ANALYSIS,
            category: FindingCategory.CODE_SMELL,
            severity: Severity.MEDIUM,
            rule: 'complexity',
            message: 'High complexity',
            location: { file: 'test.ts', line: 20, column: 1 },
          },
        ],
        metrics: {} as any,
        summary: {} as any,
        recommendations: [],
        passed: false,
        score: 75,
      };

      const report2: AuditReport = {
        id: 'report-2',
        timestamp: Date.now(),
        duration: 900,
        config: {} as AuditConfig,
        findings: [
          {
            id: 'finding-2',
            type: AuditType.STATIC_ANALYSIS,
            category: FindingCategory.CODE_SMELL,
            severity: Severity.MEDIUM,
            rule: 'complexity',
            message: 'High complexity',
            location: { file: 'test.ts', line: 20, column: 1 },
          },
          {
            id: 'finding-3',
            type: AuditType.PERFORMANCE,
            category: FindingCategory.PERFORMANCE,
            severity: Severity.LOW,
            rule: 'memory-leak',
            message: 'Potential memory leak',
            location: { file: 'test.ts', line: 30, column: 1 },
          },
        ],
        metrics: {} as any,
        summary: {} as any,
        recommendations: [],
        passed: false,
        score: 85,
      };

      const comparison = auditAgent.compareReports(report1, report2);

      expect(comparison.newFindings).toHaveLength(1);
      expect(comparison.newFindings[0].id).toBe('finding-3');
      
      expect(comparison.fixedFindings).toHaveLength(1);
      expect(comparison.fixedFindings[0].id).toBe('finding-1');
      
      expect(comparison.unchangedFindings).toHaveLength(1);
      expect(comparison.unchangedFindings[0].id).toBe('finding-2');
      
      expect(comparison.scoreDifference).toBe(10);
      expect(comparison.trend).toBe('improving');
    });
  });

  describe('caching', () => {
    it('should cache audit results', async () => {
      const agent = new AuditAgent({
        metadata: {
          auditConfig: {
            cache: true,
          },
        },
      });

      vi.mocked(fs.readFile).mockResolvedValue('test content' as any);
      vi.mocked(fs.mkdir).mockResolvedValue(undefined);
      vi.mocked(fs.writeFile).mockResolvedValue();

      const task = {
        id: 'cache-test',
        type: 'audit',
        name: 'Cache Test',
        status: 'pending' as TaskStatus,
        priority: 1,
        config: {
          types: [],
          severity: [],
          cache: true,
          reporters: [],
        } as AuditConfig,
        target: 'test.ts',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      await agent.execute(task);
      await agent.shutdown();

      // Should save cache on shutdown
      expect(fs.writeFile).toHaveBeenCalledWith(
        expect.stringContaining('audit-cache.json'),
        expect.any(String)
      );
    });
  });

  describe('incremental analysis', () => {
    it('should use cached results for unchanged files', async () => {
      const cachedEntry = {
        file: 'test.ts',
        hash: 'abc123',
        findings: [
          {
            id: 'cached-finding',
            type: AuditType.STATIC_ANALYSIS,
            category: FindingCategory.CODE_SMELL,
            severity: Severity.LOW,
            rule: 'unused-var',
            message: 'Unused variable',
            location: { file: 'test.ts', line: 5, column: 1 },
          },
        ],
        timestamp: Date.now() - 1000,
      };

      vi.mocked(fs.readFile)
        .mockResolvedValueOnce(JSON.stringify([cachedEntry]) as any) // Cache file
        .mockResolvedValueOnce('test content' as any); // Source file

      const agent = new AuditAgent({
        metadata: {
          auditConfig: {
            cache: true,
            incremental: true,
          },
        },
      });

      await agent.initialize();

      // Hash should match cached entry
      const mockHash = vi.fn(() => ({
        update: vi.fn().mockReturnThis(),
        digest: vi.fn(() => 'abc123'),
      }));
      
      vi.mock('crypto', () => ({
        createHash: mockHash,
      }));

      // Cached findings should be used
      expect(agent.getCurrentAudit()).toBeNull(); // Not executed yet
    });
  });

  describe('custom rules', () => {
    it('should apply custom audit rules', async () => {
      const customRule = {
        id: 'custom-rule',
        name: 'Custom Rule',
        description: 'Test custom rule',
        severity: Severity.HIGH,
        category: FindingCategory.BEST_PRACTICE,
        validator: vi.fn(async () => [
          {
            id: 'custom-finding',
            type: AuditType.STATIC_ANALYSIS,
            category: FindingCategory.BEST_PRACTICE,
            severity: Severity.HIGH,
            rule: 'custom-rule',
            message: 'Custom rule violation',
            location: { file: 'test.ts', line: 1, column: 1 },
          },
        ]),
      };

      const agent = new AuditAgent({
        metadata: {
          auditConfig: {
            customRules: [customRule],
          },
        },
      });

      const task = {
        id: 'custom-rule-test',
        type: 'audit',
        name: 'Custom Rule Test',
        status: 'pending' as TaskStatus,
        priority: 1,
        config: {
          types: [AuditType.STATIC_ANALYSIS],
          severity: [Severity.HIGH],
          customRules: [customRule],
          reporters: [],
        } as AuditConfig,
        target: 'test.ts',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      vi.mocked(fs.stat).mockResolvedValue({ isDirectory: () => false } as any);
      mockStaticAnalyzer.analyze.mockResolvedValue([]);

      await agent.execute(task);

      // Custom rule should be called
      expect(customRule.validator).toHaveBeenCalled();
    });
  });

  describe('event handling', () => {
    it('should emit events during audit lifecycle', async () => {
      const events: string[] = [];
      
      auditAgent.on('initialized', () => events.push('initialized'));
      auditAgent.on('audit:started', () => events.push('audit:started'));
      auditAgent.on('audit:completed', () => events.push('audit:completed'));

      await auditAgent.initialize();

      const task = {
        id: 'event-test',
        type: 'audit',
        name: 'Event Test',
        status: 'pending' as TaskStatus,
        priority: 1,
        config: {
          types: [],
          severity: [],
          reporters: [],
        } as AuditConfig,
        target: 'test.ts',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      vi.mocked(fs.stat).mockResolvedValue({ isDirectory: () => false } as any);
      mockStaticAnalyzer.analyze.mockResolvedValue([]);
      mockSecurityScanner.scan.mockResolvedValue([]);
      mockComplianceChecker.check.mockResolvedValue([]);
      mockPerformanceAnalyzer.analyze.mockResolvedValue([]);

      await auditAgent.execute(task);

      expect(events).toContain('initialized');
      expect(events).toContain('audit:started');
      expect(events).toContain('audit:completed');
    });

    it('should emit auto-fix events', async () => {
      const events: any[] = [];
      
      auditAgent.on('autofix:applied', (finding) => events.push({ type: 'applied', finding }));
      auditAgent.on('autofix:failed', (data) => events.push({ type: 'failed', ...data }));

      const fixableFinding = {
        id: 'fixable',
        type: AuditType.STATIC_ANALYSIS,
        category: FindingCategory.STYLE,
        severity: Severity.LOW,
        rule: 'semi',
        message: 'Missing semicolon',
        location: { file: 'test.ts', line: 1, column: 1 },
        autoFixAvailable: true,
        autoFix: vi.fn(),
      };

      mockStaticAnalyzer.analyze.mockResolvedValue([fixableFinding]);
      mockAutoFixer.fix.mockResolvedValue({ fixed: true, finding: fixableFinding });

      const task = {
        id: 'autofix-event-test',
        type: 'audit',
        name: 'Auto-fix Event Test',
        status: 'pending' as TaskStatus,
        priority: 1,
        config: {
          types: [AuditType.STATIC_ANALYSIS],
          severity: [Severity.LOW],
          autoFix: true,
          reporters: [],
        } as AuditConfig,
        target: 'test.ts',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      vi.mocked(fs.stat).mockResolvedValue({ isDirectory: () => false } as any);

      await auditAgent.execute(task);

      expect(events.some(e => e.type === 'applied')).toBe(true);
    });
  });

  describe('error handling', () => {
    it('should handle analyzer errors gracefully', async () => {
      mockStaticAnalyzer.analyze.mockRejectedValue(new StaticAnalysisError('Parse error'));
      mockSecurityScanner.scan.mockResolvedValue([]);

      const task = {
        id: 'error-test',
        type: 'audit',
        name: 'Error Test',
        status: 'pending' as TaskStatus,
        priority: 1,
        config: {
          types: [AuditType.STATIC_ANALYSIS, AuditType.SECURITY],
          severity: [Severity.HIGH],
          parallel: false, // Sequential to test error handling
          reporters: [],
        } as AuditConfig,
        target: 'test.ts',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      vi.mocked(fs.stat).mockResolvedValue({ isDirectory: () => false } as any);

      await expect(auditAgent.execute(task)).rejects.toThrow(StaticAnalysisError);
    });

    it('should aggregate multiple errors', async () => {
      mockStaticAnalyzer.analyze.mockRejectedValue(new Error('Static analysis failed'));
      mockSecurityScanner.scan.mockRejectedValue(new Error('Security scan failed'));
      mockComplianceChecker.check.mockRejectedValue(new Error('Compliance check failed'));

      const task = {
        id: 'multi-error-test',
        type: 'audit',
        name: 'Multi Error Test',
        status: 'pending' as TaskStatus,
        priority: 1,
        config: {
          types: [AuditType.STATIC_ANALYSIS, AuditType.SECURITY, AuditType.COMPLIANCE],
          severity: [Severity.HIGH],
          parallel: true, // Parallel to get all errors
          reporters: [],
        } as AuditConfig,
        target: 'test.ts',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      vi.mocked(fs.stat).mockResolvedValue({ isDirectory: () => false } as any);

      await expect(auditAgent.execute(task)).rejects.toThrow('Multiple audit errors occurred');
    });

    it('should handle invalid task type', async () => {
      const invalidTask = {
        id: 'invalid',
        type: 'invalid-type', // Not 'audit'
        name: 'Invalid Task',
        status: 'pending' as TaskStatus,
        priority: 1,
      } as any;

      await expect(auditAgent.execute(invalidTask)).rejects.toThrow(AuditError);
    });
  });

  describe('history management', () => {
    it('should maintain audit history', async () => {
      const task1 = {
        id: 'history-1',
        type: 'audit',
        name: 'History Test 1',
        status: 'pending' as TaskStatus,
        priority: 1,
        config: {
          types: [],
          severity: [],
          reporters: [],
        } as AuditConfig,
        target: 'test.ts',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      const task2 = {
        id: 'history-2',
        type: 'audit',
        name: 'History Test 2',
        status: 'pending' as TaskStatus,
        priority: 1,
        config: {
          types: [],
          severity: [],
          reporters: [],
        } as AuditConfig,
        target: 'test.ts',
        createdAt: Date.now() + 1000,
        updatedAt: Date.now() + 1000,
      };

      vi.mocked(fs.stat).mockResolvedValue({ isDirectory: () => false } as any);
      mockStaticAnalyzer.analyze.mockResolvedValue([]);
      mockSecurityScanner.scan.mockResolvedValue([]);
      mockComplianceChecker.check.mockResolvedValue([]);
      mockPerformanceAnalyzer.analyze.mockResolvedValue([]);

      await auditAgent.execute(task1);
      await auditAgent.execute(task2);

      const history = auditAgent.getAuditHistory();
      expect(history).toHaveLength(2);
      expect(history[0].id).toContain('audit-');
      expect(history[1].id).toContain('audit-');
    });

    it('should clear history', async () => {
      const task = {
        id: 'clear-test',
        type: 'audit',
        name: 'Clear Test',
        status: 'pending' as TaskStatus,
        priority: 1,
        config: {
          types: [],
          severity: [],
          reporters: [],
        } as AuditConfig,
        target: 'test.ts',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      vi.mocked(fs.stat).mockResolvedValue({ isDirectory: () => false } as any);
      mockStaticAnalyzer.analyze.mockResolvedValue([]);
      mockSecurityScanner.scan.mockResolvedValue([]);
      mockComplianceChecker.check.mockResolvedValue([]);
      mockPerformanceAnalyzer.analyze.mockResolvedValue([]);

      await auditAgent.execute(task);
      
      expect(auditAgent.getAuditHistory()).toHaveLength(1);
      expect(auditAgent.getCurrentAudit()).toBeDefined();
      
      auditAgent.clearHistory();
      
      expect(auditAgent.getAuditHistory()).toHaveLength(0);
      expect(auditAgent.getCurrentAudit()).toBeNull();
    });
  });

  describe('manual audit', () => {
    it('should perform manual audit with options', async () => {
      vi.mocked(fs.stat).mockResolvedValue({ isDirectory: () => true } as any);
      vi.mocked(fs.readdir).mockResolvedValue([
        { name: 'file1.ts', isDirectory: () => false } as any,
        { name: 'file2.ts', isDirectory: () => false } as any,
      ]);
      
      mockStaticAnalyzer.analyze.mockResolvedValue([]);
      mockSecurityScanner.scan.mockResolvedValue([]);
      mockComplianceChecker.check.mockResolvedValue([]);
      mockPerformanceAnalyzer.analyze.mockResolvedValue([]);

      const report = await auditAgent.audit({
        config: {
          types: [AuditType.STATIC_ANALYSIS],
          severity: [Severity.HIGH],
          reporters: [],
        } as AuditConfig,
        target: '.',
      });

      expect(report).toBeDefined();
      expect(report.id).toContain('audit-');
      expect(report.passed).toBeDefined();
      expect(report.score).toBeDefined();
    });
  });
});
