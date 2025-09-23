/**
 * Tests for Contract Generator
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { ContractGenerator, GeneratorOptions } from '../src/generator/contract-generator';
import { USAContract } from '@forge/usa-contracts';

describe('ContractGenerator', () => {
  let generator: ContractGenerator;
  const defaultAuthor = {
    name: 'Test Author',
    email: 'test@example.com',
  };

  beforeEach(() => {
    generator = new ContractGenerator({
      author: defaultAuthor,
      defaultPriority: 'medium',
      defaultStatus: 'draft',
    });
  });

  describe('Basic Generation', () => {
    it('should generate contract from simple problem statement', async () => {
      const text = 'The authentication system is broken and needs to be fixed. Users cannot login.';
      const result = await generator.generate(text);
      
      expect(result.contract).toBeDefined();
      expect(result.contract.metadata).toBeDefined();
      expect(result.contract.intent).toBeDefined();
      expect(result.contract.scope).toBeDefined();
      expect(result.contract.acceptanceCriteria).toBeDefined();
    });

    it('should include author information', async () => {
      const text = 'Fix the memory leak in the indexing system.';
      const result = await generator.generate(text);
      
      expect(result.contract.metadata.author.name).toBe(defaultAuthor.name);
      expect(result.contract.metadata.author.email).toBe(defaultAuthor.email);
    });

    it('should generate unique contract ID', async () => {
      const text = 'Implement new feature';
      const result1 = await generator.generate(text);
      const result2 = await generator.generate(text);
      
      expect(result1.contract.metadata.id).not.toBe(result2.contract.metadata.id);
    });

    it('should add content hash', async () => {
      const text = 'Implement caching';
      const result = await generator.generate(text);
      
      expect(result.contract.metadata.contentHash).toBeDefined();
      expect(result.contract.metadata.contentHash).toHaveLength(64);
    });
  });

  describe('Intent Generation', () => {
    it('should generate problem statement', async () => {
      const text = 'The system crashes when processing large files due to memory leaks.';
      const result = await generator.generate(text);
      
      expect(result.contract.intent.problem.summary).toBeDefined();
      expect(result.contract.intent.problem.description).toContain('memory leak');
    });

    it('should generate solution statement', async () => {
      const text = 'Fix the memory leak by implementing proper cleanup and garbage collection.';
      const result = await generator.generate(text);
      
      expect(result.contract.intent.solution.summary).toBeDefined();
      expect(result.contract.intent.solution.approach).toContain('cleanup');
    });

    it('should extract metrics', async () => {
      const text = 'Improve performance by 50% and reduce memory usage to 500MB.';
      const result = await generator.generate(text);
      
      expect(result.contract.intent.metrics).toBeDefined();
      expect(result.contract.intent.metrics!.length).toBeGreaterThan(0);
      const perfMetric = result.contract.intent.metrics!.find(m => m.name.includes('Performance'));
      expect(perfMetric?.target).toBe(50);
    });

    it('should identify affected entities', async () => {
      const text = 'The authentication service and user management system are affected.';
      const result = await generator.generate(text);
      
      expect(result.contract.intent.problem.affectedEntities).toBeDefined();
      expect(result.contract.intent.problem.affectedEntities).toContain('authentication service');
    });
  });

  describe('Scope Generation', () => {
    it('should extract file scope', async () => {
      const text = 'Update the index.ts and UserController.ts files.';
      const result = await generator.generate(text);
      
      expect(result.contract.scope.included.files).toBeDefined();
      expect(result.contract.scope.included.files!.some(f => f.includes('index.ts'))).toBe(true);
    });

    it('should extract directory scope', async () => {
      const text = 'Include all files in the src directory and tests folder.';
      const result = await generator.generate(text);
      
      expect(result.contract.scope.included.directories).toBeDefined();
      expect(result.contract.scope.included.directories!.some(d => d.includes('src'))).toBe(true);
    });

    it('should map technologies to languages', async () => {
      const text = 'Build using TypeScript and React.';
      const result = await generator.generate(text);
      
      expect(result.contract.scope.included.languages).toBeDefined();
      expect(result.contract.scope.included.languages).toContain('typescript');
    });

    it('should add default scope if none found', async () => {
      const text = 'Fix the bug';
      const result = await generator.generate(text);
      
      expect(result.contract.scope.included).toBeDefined();
      expect(Object.keys(result.contract.scope.included).length).toBeGreaterThan(0);
    });
  });

  describe('Acceptance Criteria Generation', () => {
    it('should convert requirements to criteria', async () => {
      const text = 'The API must validate all inputs. Response time should be under 200ms.';
      const result = await generator.generate(text);
      
      expect(result.contract.acceptanceCriteria.length).toBeGreaterThan(0);
      const validationCriteria = result.contract.acceptanceCriteria.find(c => 
        c.description.includes('validate')
      );
      expect(validationCriteria).toBeDefined();
      expect(validationCriteria?.required).toBe(true);
    });

    it('should convert metrics to criteria', async () => {
      const text = 'Achieve 95% code coverage and 100ms response time.';
      const result = await generator.generate(text);
      
      const coverageCriteria = result.contract.acceptanceCriteria.find(c => 
        c.description.includes('Coverage')
      );
      expect(coverageCriteria).toBeDefined();
      expect(coverageCriteria?.validation.expected).toBe(95);
    });

    it('should add default criteria if none found', async () => {
      const text = 'Fix the issue';
      const result = await generator.generate(text);
      
      expect(result.contract.acceptanceCriteria.length).toBeGreaterThan(0);
      expect(result.contract.acceptanceCriteria.some(c => c.id === 'default-1')).toBe(true);
    });

    it('should set appropriate test commands', async () => {
      const text = 'Run performance tests and security audits.';
      const result = await generator.generate(text);
      
      const hasPerfTest = result.contract.acceptanceCriteria.some(c => 
        c.validation.command?.includes('performance')
      );
      const hasSecurityTest = result.contract.acceptanceCriteria.some(c => 
        c.validation.command?.includes('security')
      );
      
      expect(hasPerfTest || hasSecurityTest).toBe(true);
    });
  });

  describe('Compliance Generation', () => {
    it('should add default compliance based on project type', async () => {
      const apiGenerator = new ContractGenerator({
        author: defaultAuthor,
        projectType: 'api',
        addDefaultCompliance: true,
      });
      
      const text = 'Build REST API';
      const result = await apiGenerator.generate(text);
      
      expect(result.contract.compliance).toBeDefined();
      expect(result.contract.compliance?.security?.auditEnabled).toBe(true);
    });

    it('should extract coverage requirements', async () => {
      const text = 'Achieve 90% code coverage for all modules.';
      const result = await generator.generate(text);
      
      expect(result.contract.compliance?.coverage).toBeDefined();
      expect(result.contract.compliance?.coverage?.statements).toBe(90);
    });

    it('should extract security requirements', async () => {
      const text = 'Implement security audit with no critical vulnerabilities. Enable OWASP checks.';
      const result = await generator.generate(text);
      
      expect(result.contract.compliance?.security).toBeDefined();
      expect(result.contract.compliance?.security?.maxCritical).toBe(0);
      expect(result.contract.compliance?.security?.owaspEnabled).toBe(true);
    });

    it('should extract performance requirements', async () => {
      const text = 'Response time must be under 100ms.';
      const result = await generator.generate(text);
      
      expect(result.contract.compliance?.performance).toBeDefined();
      expect(result.contract.compliance?.performance?.maxLatency).toBe(100);
    });
  });

  describe('Execution Generation', () => {
    it('should add default execution config', async () => {
      const text = 'Deploy the application';
      const result = await generator.generate(text);
      
      expect(result.contract.execution).toBeDefined();
      expect(result.contract.execution?.rollback?.enabled).toBe(true);
    });

    it('should configure Node.js environment', async () => {
      const text = 'Build Node.js application with TypeScript.';
      const result = await generator.generate(text);
      
      expect(result.contract.execution?.environment?.nodeVersion).toBe('>=18.0.0');
    });

    it('should adjust timeouts for large projects', async () => {
      const text = `
        Update these files: file1.ts, file2.ts, file3.ts, file4.ts, file5.ts,
        file6.ts, file7.ts, file8.ts, file9.ts, file10.ts, file11.ts, file12.ts,
        file13.ts, file14.ts, file15.ts, file16.ts, file17.ts, file18.ts,
        file19.ts, file20.ts, file21.ts
      `;
      const result = await generator.generate(text);
      
      expect(result.contract.execution?.timeout?.total).toBeGreaterThan(600);
    });
  });

  describe('Priority Detection', () => {
    it('should detect critical priority', async () => {
      const text = 'URGENT: Critical security vulnerability needs immediate fix!';
      const result = await generator.generate(text);
      
      expect(result.contract.metadata.priority).toBe('critical');
    });

    it('should detect high priority', async () => {
      const text = 'This is an important issue that needs high priority attention.';
      const result = await generator.generate(text);
      
      expect(result.contract.metadata.priority).toBe('high');
    });

    it('should detect low priority', async () => {
      const text = 'Nice to have feature with low priority.';
      const result = await generator.generate(text);
      
      expect(result.contract.metadata.priority).toBe('low');
    });
  });

  describe('Confidence Scoring', () => {
    it('should calculate high confidence for detailed input', async () => {
      const text = `
        The authentication system is broken. Users cannot login.
        Fix the OAuth implementation in src/auth/oauth.ts.
        The system must handle 1000 concurrent users.
        Response time should be under 200ms.
        Achieve 95% test coverage.
      `;
      const result = await generator.generate(text);
      
      expect(result.confidence.overall).toBeGreaterThan(0.6);
      expect(result.confidence.intent).toBeGreaterThan(0.5);
      expect(result.confidence.scope).toBeGreaterThan(0.3);
      expect(result.confidence.criteria).toBeGreaterThan(0.4);
    });

    it('should calculate low confidence for vague input', async () => {
      const text = 'Fix the thing';
      const result = await generator.generate(text);
      
      expect(result.confidence.overall).toBeLessThan(0.5);
    });
  });

  describe('Warnings and Suggestions', () => {
    it('should generate warnings for low confidence', async () => {
      const text = 'Do something';
      const result = await generator.generate(text);
      
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings.some(w => w.includes('confidence'))).toBe(true);
    });

    it('should generate suggestions for missing information', async () => {
      const text = 'Fix bug';
      const result = await generator.generate(text);
      
      expect(result.suggestions.length).toBeGreaterThan(0);
      expect(result.suggestions.some(s => s.includes('problem statement'))).toBe(true);
    });
  });

  describe('Contract Refinement', () => {
    it('should refine existing contract with additional context', async () => {
      const text = 'Fix authentication bug';
      const result = await generator.generate(text);
      
      const originalMetricsCount = result.contract.intent.metrics?.length || 0;
      
      const refined = generator.refine(
        result.contract,
        'Response time should be under 150ms. Add JWT token support.'
      );
      
      expect(refined.intent.metrics).toBeDefined();
      expect(refined.intent.metrics!.length).toBeGreaterThan(originalMetricsCount);
    });
  });

  describe('Generation Request', () => {
    it('should handle generation request object', async () => {
      const request = {
        description: 'Build authentication API',
        context: {
          projectType: 'api' as const,
          language: 'typescript',
          framework: 'express',
        },
        hints: {
          priority: 'high' as const,
          scope: {
            included: {
              directories: ['src/auth/'],
            },
          },
        },
      };
      
      const result = await generator.generate(request);
      
      expect(result.contract.metadata.priority).toBe('high');
      expect(result.contract.scope.included.directories).toContain('src/auth/');
    });
  });
});
