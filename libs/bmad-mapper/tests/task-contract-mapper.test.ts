/**
 * @fileoverview Tests for Task-to-Contract Mapper
 * @module @forge/bmad-mapper/tests
 */

import { TaskContractMapper } from '../src/engine/task-contract-mapper';
import { BMadTask } from '@forge/bmad-core';
import { ClarificationResult } from '@forge/bmad-clarifier';
import { 
  MappingMode, 
  TemplateStrategy,
  MappingDirection,
  ConfidenceLevel 
} from '../src/types/mapper.types';

describe('TaskContractMapper', () => {
  let mapper: TaskContractMapper;
  let mockTask: BMadTask;
  let mockClarification: ClarificationResult;

  beforeEach(() => {
    mapper = new TaskContractMapper({
      mode: MappingMode.ADAPTIVE,
      strategy: TemplateStrategy.HYBRID,
      cache: true,
      validateOutput: true,
      traceability: true,
      optimization: true,
      learning: true,
      telemetry: false
    });

    mockTask = {
      id: 'task-123',
      name: 'Implement user authentication',
      description: 'Add OAuth2 authentication to the application with Google and GitHub providers',
      type: 'feature',
      complexity: 3,
      level: 0,
      dependencies: ['task-100', 'task-101'],
      children: [],
      validation: {
        criteria: [
          {
            name: 'OAuth2 Implementation',
            description: 'OAuth2 flow must be correctly implemented'
          },
          {
            name: 'Provider Support',
            description: 'Both Google and GitHub providers must work'
          }
        ]
      },
      metadata: {
        priority: 'high',
        deadline: Date.now() + 7 * 24 * 60 * 60 * 1000,
        owner: 'dev-team',
        tags: ['security', 'authentication']
      },
      status: 'pending',
      confidence: 0.8
    };

    mockClarification = {
      originalPrompt: 'Add authentication',
      clarifiedPrompt: 'Implement OAuth2 authentication with Google and GitHub providers, including user session management and token refresh',
      questions: [],
      answers: {},
      requirements: {
        functional: [
          'User can login with Google account',
          'User can login with GitHub account',
          'Session management with JWT tokens',
          'Automatic token refresh'
        ],
        nonFunctional: [
          'Response time under 200ms',
          'Support 1000 concurrent users',
          'OWASP security compliance'
        ],
        constraints: [
          'Must use OAuth2 standard',
          'Must support latest provider APIs'
        ]
      },
      confidence: 0.9,
      ambiguityScore: 0.1,
      metadata: {
        domain: 'authentication',
        category: 'security'
      }
    };
  });

  afterEach(async () => {
    await mapper.shutdown();
  });

  describe('mapTaskToContract', () => {
    it('should successfully map a task to contract', async () => {
      const result = await mapper.mapTaskToContract(mockTask, mockClarification);

      expect(result.success).toBe(true);
      expect(result.contract).toBeDefined();
      expect(result.contract?.id).toContain('contract-task-123');
      expect(result.contract?.intent?.primary).toBeTruthy();
      expect(result.contract?.scope).toBeDefined();
      expect(result.confidence).toBeGreaterThan(0.5);
    });

    it('should map task without clarification', async () => {
      const result = await mapper.mapTaskToContract(mockTask);

      expect(result.success).toBe(true);
      expect(result.contract).toBeDefined();
      expect(result.confidence).toBeGreaterThan(0.3);
    });

    it('should include traceability records', async () => {
      const result = await mapper.mapTaskToContract(mockTask, mockClarification);

      expect(result.mappings).toBeDefined();
      expect(result.mappings.length).toBeGreaterThan(0);
      expect(result.mappings[0].source).toBeDefined();
      expect(result.mappings[0].target).toBeDefined();
      expect(result.mappings[0].timestamp).toBeDefined();
    });

    it('should validate mapping output', async () => {
      const result = await mapper.mapTaskToContract(mockTask, mockClarification);

      expect(result.validations).toBeDefined();
      expect(result.validations.length).toBeGreaterThan(0);
      
      const structureValidation = result.validations.find(v => v.validator === 'structure');
      expect(structureValidation?.valid).toBe(true);
    });

    it('should apply optimizations', async () => {
      const result = await mapper.mapTaskToContract(mockTask, mockClarification);

      expect(result.contract?.metadata?.optimizations).toBeDefined();
      if (result.contract?.metadata?.optimizations?.length > 0) {
        expect(result.contract.metadata.optimizations[0].type).toBeDefined();
        expect(result.contract.metadata.optimizations[0].confidence).toBeGreaterThan(0);
      }
    });

    it('should handle complex task correctly', async () => {
      const complexTask = {
        ...mockTask,
        complexity: 5,
        children: [
          { ...mockTask, id: 'child-1' },
          { ...mockTask, id: 'child-2' }
        ]
      };

      const result = await mapper.mapTaskToContract(complexTask, mockClarification);

      expect(result.success).toBe(true);
      expect(result.contract?.scope?.boundaries?.length).toBeGreaterThan(3);
    });

    it('should cache successful mappings', async () => {
      // First call
      const result1 = await mapper.mapTaskToContract(mockTask, mockClarification);
      
      // Second call (should hit cache)
      const result2 = await mapper.mapTaskToContract(mockTask, mockClarification);

      const stats = mapper.getStats();
      expect(stats.cacheHits).toBeGreaterThan(0);
      expect(result1.contract?.id).toBe(result2.contract?.id);
    });

    it('should handle mapping errors gracefully', async () => {
      const invalidTask = {
        ...mockTask,
        id: undefined as any // Force error
      };

      const result = await mapper.mapTaskToContract(invalidTask);

      expect(result.success).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0].code).toBe('MAPPING_ERROR');
    });
  });

  describe('mapContractToTask', () => {
    it('should successfully map contract to task', async () => {
      // First create a contract
      const mappingResult = await mapper.mapTaskToContract(mockTask, mockClarification);
      expect(mappingResult.contract).toBeDefined();

      // Then reverse map it
      const result = await mapper.mapContractToTask(mappingResult.contract!);

      expect(result.success).toBe(true);
      expect(result.task).toBeDefined();
      expect(result.task?.name).toBeTruthy();
      expect(result.task?.type).toBeDefined();
    });

    it('should preserve contract metadata in task', async () => {
      const mappingResult = await mapper.mapTaskToContract(mockTask, mockClarification);
      const result = await mapper.mapContractToTask(mappingResult.contract!);

      expect(result.task?.metadata?.contractId).toBe(mappingResult.contract?.id);
      expect(result.task?.contract).toBe(mappingResult.contract);
    });
  });

  describe('batchMapTasks', () => {
    it('should map multiple tasks in batch', async () => {
      const tasks = [
        mockTask,
        { ...mockTask, id: 'task-124', name: 'Task 2' },
        { ...mockTask, id: 'task-125', name: 'Task 3' }
      ];

      const clarifications = new Map([
        ['task-123', mockClarification],
        ['task-124', mockClarification]
      ]);

      const results = await mapper.batchMapTasks(tasks, clarifications);

      expect(results.length).toBe(3);
      expect(results.every(r => r.success)).toBe(true);
      expect(results.every(r => r.contract)).toBe(true);
    });

    it('should handle batch with some failures', async () => {
      const tasks = [
        mockTask,
        { ...mockTask, id: undefined as any }, // Force error
        { ...mockTask, id: 'task-125', name: 'Task 3' }
      ];

      const results = await mapper.batchMapTasks(tasks);

      expect(results.length).toBe(3);
      expect(results[0].success).toBe(true);
      expect(results[1].success).toBe(false);
      expect(results[2].success).toBe(true);
    });
  });

  describe('Statistics and Management', () => {
    it('should track mapping statistics', async () => {
      await mapper.mapTaskToContract(mockTask);
      await mapper.mapTaskToContract(mockTask); // Cache hit
      await mapper.mapTaskToContract({ ...mockTask, id: 'task-999' });

      const stats = mapper.getStats();

      expect(stats.totalMappings).toBe(3);
      expect(stats.successfulMappings).toBe(3);
      expect(stats.averageConfidence).toBeGreaterThan(0);
      expect(stats.averageDuration).toBeGreaterThan(0);
      expect(stats.cacheHits).toBeGreaterThan(0);
      expect(stats.cacheMisses).toBeGreaterThan(0);
    });

    it('should reset statistics', async () => {
      await mapper.mapTaskToContract(mockTask);
      
      const statsBefore = mapper.getStats();
      expect(statsBefore.totalMappings).toBeGreaterThan(0);

      mapper.resetStats();

      const statsAfter = mapper.getStats();
      expect(statsAfter.totalMappings).toBe(0);
      expect(statsAfter.successfulMappings).toBe(0);
    });

    it('should clear cache', async () => {
      await mapper.mapTaskToContract(mockTask);
      
      const statsBefore = mapper.getStats();
      expect(statsBefore.cacheHits + statsBefore.cacheMisses).toBeGreaterThan(0);

      await mapper.clearCache();
      
      // Next call should be cache miss
      await mapper.mapTaskToContract(mockTask);
      
      const statsAfter = mapper.getStats();
      expect(statsAfter.cacheMisses).toBeGreaterThan(statsBefore.cacheMisses);
    });
  });

  describe('Compliance and Standards', () => {
    it('should map compliance requirements', async () => {
      const taskWithCompliance = {
        ...mockTask,
        metadata: {
          ...mockTask.metadata,
          security: true,
          privacy: true,
          industry: 'healthcare'
        }
      };

      const result = await mapper.mapTaskToContract(taskWithCompliance);

      expect(result.contract?.compliance).toBeDefined();
      expect(result.contract?.compliance?.standards).toContain('OWASP Top 10');
      expect(result.contract?.compliance?.standards).toContain('GDPR');
      expect(result.contract?.compliance?.regulations).toContain('HIPAA');
    });

    it('should generate compliance validations', async () => {
      const taskWithCompliance = {
        ...mockTask,
        metadata: {
          ...mockTask.metadata,
          standards: ['ISO 27001', 'SOC 2']
        }
      };

      const result = await mapper.mapTaskToContract(taskWithCompliance);

      expect(result.contract?.compliance?.validations).toBeDefined();
      expect(result.contract?.compliance?.validations?.length).toBeGreaterThan(0);
      expect(result.contract?.compliance?.validations?.[0].frequency).toBeDefined();
    });
  });

  describe('Performance', () => {
    it('should complete mapping within performance threshold', async () => {
      const startTime = Date.now();
      const result = await mapper.mapTaskToContract(mockTask, mockClarification);
      const duration = Date.now() - startTime;

      expect(duration).toBeLessThan(1000); // Should complete within 1 second
      expect(result.metrics.duration).toBeLessThan(1000);
    });

    it('should handle large task efficiently', async () => {
      const largeTask = {
        ...mockTask,
        description: 'x'.repeat(10000), // Large description
        validation: {
          criteria: Array(100).fill(null).map((_, i) => ({
            name: `Criterion ${i}`,
            description: `Description ${i}`
          }))
        }
      };

      const startTime = Date.now();
      const result = await mapper.mapTaskToContract(largeTask);
      const duration = Date.now() - startTime;

      expect(result.success).toBe(true);
      expect(duration).toBeLessThan(5000); // Should handle large task within 5 seconds
    });
  });
});
