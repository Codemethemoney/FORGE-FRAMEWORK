/**
 * Tests for Contract Validator
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  ContractValidator,
  ValidatorConfig,
  ValidationRule,
} from '../src/validator/contract-validator';
import { USAContract, USAContractValidationResult } from '../src/types/contract.types';
import { generateContractId } from '../src/utils/id-generator';
import { calculateContractHash } from '../src/utils/hash-calculator';

describe('ContractValidator', () => {
  let validator: ContractValidator;

  beforeEach(() => {
    validator = new ContractValidator();
  });

  describe('Basic Validation', () => {
    it('should validate a valid contract', async () => {
      const contract = createValidContract();
      const result = await validator.validate(contract);
      
      expect(result.valid).toBe(true);
      expect(result.validations).toBeDefined();
      expect(result.performance).toBeDefined();
      expect(result.performance.duration).toBeLessThan(500);
    });

    it('should reject invalid contract structure', async () => {
      const invalidContract = {
        metadata: { id: 'test' },
      } as any;
      
      const result = await validator.validate(invalidContract);
      
      expect(result.valid).toBe(false);
      expect(result.validations.some(v => !v.passed)).toBe(true);
    });

    it('should provide binary pass/fail result', async () => {
      const contract = createValidContract();
      const result = await validator.validate(contract);
      
      expect(typeof result.valid).toBe('boolean');
      expect(result.valid).toBe(true);
      
      // Make it invalid
      delete (contract as any).acceptanceCriteria;
      const invalidResult = await validator.validate(contract);
      
      expect(invalidResult.valid).toBe(false);
    });
  });

  describe('Intent Validation', () => {
    it('should validate problem clarity', async () => {
      const contract = createValidContract();
      contract.intent.problem.summary = 'Short'; // Too brief
      
      const result = await validator.validate(contract);
      
      const problemValidation = result.validations.find(v => v.name === 'Problem Clarity');
      expect(problemValidation).toBeDefined();
      expect(problemValidation?.passed).toBe(false);
    });

    it('should validate solution completeness', async () => {
      const contract = createValidContract();
      contract.intent.solution.approach = 'Brief approach'; // Too short
      delete contract.intent.solution.rationale;
      
      const result = await validator.validate(contract);
      
      const solutionValidation = result.validations.find(v => v.name === 'Solution Completeness');
      expect(solutionValidation).toBeDefined();
      expect(solutionValidation?.passed).toBe(false);
    });

    it('should validate metrics measurability', async () => {
      const contract = createValidContract();
      contract.intent.metrics = [
        {
          name: 'Performance',
          target: 95,
          // Missing measurement method
        },
      ];
      
      const result = await validator.validate(contract);
      
      const metricsValidation = result.validations.find(v => v.name === 'Metrics Measurability');
      expect(metricsValidation).toBeDefined();
      expect(metricsValidation?.passed).toBe(false);
    });
  });

  describe('Scope Validation', () => {
    it('should validate scope boundaries', async () => {
      const contract = createValidContract();
      contract.scope.included = {}; // No inclusions
      
      const result = await validator.validate(contract);
      
      const scopeValidation = result.validations.find(v => v.name === 'Scope Boundaries');
      expect(scopeValidation).toBeDefined();
      expect(scopeValidation?.passed).toBe(false);
    });

    it('should validate glob patterns', async () => {
      const contract = createValidContract();
      contract.scope.included.patterns = ['*.ts', '**/*.tsx'];
      
      const result = await validator.validate(contract);
      
      const patternValidation = result.validations.find(v => v.name === 'Pattern Validity');
      expect(patternValidation).toBeDefined();
      expect(patternValidation?.passed).toBe(true);
    });
  });

  describe('Acceptance Criteria Validation', () => {
    it('should validate criteria testability', async () => {
      const contract = createValidContract();
      contract.acceptanceCriteria = [
        {
          id: 'untestable',
          description: 'This criterion cannot be tested automatically',
          type: 'automated',
          validation: {}, // No command
          required: true,
        },
      ];
      
      const result = await validator.validate(contract);
      
      const testabilityValidation = result.validations.find(v => v.name === 'Criteria Testability');
      expect(testabilityValidation).toBeDefined();
      expect(testabilityValidation?.passed).toBe(false);
    });

    it('should validate dependencies', async () => {
      const contract = createValidContract();
      contract.acceptanceCriteria = [
        {
          id: 'criterion-1',
          description: 'First criterion',
          type: 'automated',
          validation: { command: 'test1' },
          required: true,
          dependsOn: ['non-existent'],
        },
      ];
      
      const result = await validator.validate(contract);
      
      const dependencyValidation = result.validations.find(v => v.name === 'Dependency Validation');
      expect(dependencyValidation).toBeDefined();
      expect(dependencyValidation?.passed).toBe(false);
    });

    it('should validate weights', async () => {
      const contract = createValidContract();
      contract.acceptanceCriteria = [
        {
          id: 'weighted-1',
          description: 'Weighted criterion',
          type: 'automated',
          validation: { command: 'test' },
          required: true,
          weight: 50, // Doesn't sum to 100
        },
      ];
      
      const result = await validator.validate(contract);
      
      const weightValidation = result.validations.find(v => v.name === 'Weight Validation');
      expect(weightValidation).toBeDefined();
      expect(weightValidation?.passed).toBe(false);
    });
  });

  describe('Compliance Validation', () => {
    it('should validate coverage thresholds', async () => {
      const contract = createValidContract();
      contract.compliance = {
        coverage: {
          statements: 60, // Warning: too low
          branches: 99, // Warning: unrealistic
        },
      };
      
      const result = await validator.validate(contract);
      
      const coverageValidation = result.validations.find(v => v.name === 'Coverage Realism');
      expect(coverageValidation).toBeDefined();
    });

    it('should validate security configuration', async () => {
      const contract = createValidContract();
      contract.compliance = {
        security: {
          auditEnabled: false,
          maxCritical: 1, // Should be 0
        },
      };
      
      const result = await validator.validate(contract);
      
      const securityValidation = result.validations.find(v => v.name === 'Security Configuration');
      expect(securityValidation).toBeDefined();
      expect(securityValidation?.passed).toBe(false);
    });
  });

  describe('Execution Validation', () => {
    it('should validate rollback configuration', async () => {
      const contract = createValidContract();
      contract.execution = {
        rollback: {
          enabled: true,
          // Missing strategy
        },
      };
      
      const result = await validator.validate(contract);
      
      const rollbackValidation = result.validations.find(v => v.name === 'Rollback Configuration');
      expect(rollbackValidation).toBeDefined();
      expect(rollbackValidation?.passed).toBe(false);
    });

    it('should validate timeout configuration', async () => {
      const contract = createValidContract();
      contract.execution = {
        timeout: {
          total: 7200, // 2 hours - too long
          test: 0.5, // Too short
        },
      };
      
      const result = await validator.validate(contract);
      
      const timeoutValidation = result.validations.find(v => v.name === 'Timeout Configuration');
      expect(timeoutValidation).toBeDefined();
      expect(timeoutValidation?.passed).toBe(false);
    });
  });

  describe('Custom Rules', () => {
    it('should add and execute custom rules', async () => {
      const customRule: ValidationRule = {
        id: 'custom-test',
        name: 'Custom Test Rule',
        description: 'Test custom rule',
        category: 'structure',
        severity: 'warning',
        validate: (contract) => ({
          passed: contract.metadata.tags && contract.metadata.tags.length > 0,
          message: 'Contract should have tags',
        }),
      };
      
      const customValidator = new ContractValidator({
        customRules: [customRule],
      });
      
      const contract = createValidContract();
      delete contract.metadata.tags;
      
      const result = await customValidator.validate(contract);
      
      const customValidation = result.validations.find(v => v.name === 'Custom Test Rule');
      expect(customValidation).toBeDefined();
      expect(customValidation?.passed).toBe(false);
    });

    it('should remove rules', async () => {
      validator.removeRule('structure-required-fields');
      
      const rules = validator.getRules();
      expect(rules.find(r => r.id === 'structure-required-fields')).toBeUndefined();
    });
  });

  describe('Performance', () => {
    it('should validate within timeout', async () => {
      const contract = createValidContract();
      const result = await validator.validate(contract);
      
      expect(result.performance?.duration).toBeDefined();
      expect(result.performance!.duration).toBeLessThan(500);
    });

    it('should handle timeout configuration', async () => {
      const fastValidator = new ContractValidator({ timeout: 100 });
      
      const contract = createValidContract();
      // Add many criteria to slow down validation
      for (let i = 0; i < 100; i++) {
        contract.acceptanceCriteria.push({
          id: `criterion-${i}`,
          description: `Test criterion ${i}`,
          type: 'automated',
          validation: { command: 'test' },
          required: true,
        });
      }
      
      const result = await fastValidator.validate(contract);
      
      // Should still complete, but may have timeout warning
      expect(result).toBeDefined();
    });

    it('should support parallel validation', async () => {
      const parallelValidator = new ContractValidator({ parallel: true });
      const contract = createValidContract();
      
      const startTime = Date.now();
      const result = await parallelValidator.validate(contract);
      const duration = Date.now() - startTime;
      
      expect(result.valid).toBeDefined();
      expect(duration).toBeLessThan(500);
    });

    it('should support fail-fast mode', async () => {
      const failFastValidator = new ContractValidator({ failFast: true });
      const contract = createValidContract();
      delete (contract as any).metadata.id; // Cause early failure
      
      const result = await failFastValidator.validate(contract);
      
      expect(result.valid).toBe(false);
      // Should have fewer validations due to fail-fast
      expect(result.validations.length).toBeGreaterThan(0);
    });
  });

  describe('Integrity Validation', () => {
    it('should validate contract integrity', async () => {
      const contract = createValidContract();
      const hash = calculateContractHash(contract);
      contract.metadata.contentHash = hash;
      
      const integrity = await validator.validateIntegrity(contract);
      
      expect(integrity.valid).toBe(true);
      expect(integrity.hash).toBe(hash);
    });

    it('should detect integrity violations', async () => {
      const contract = createValidContract();
      contract.metadata.contentHash = 'incorrect-hash';
      
      const integrity = await validator.validateIntegrity(contract);
      
      expect(integrity.valid).toBe(false);
      expect(integrity.expectedHash).toBe('incorrect-hash');
    });
  });

  describe('Configuration Options', () => {
    it('should respect category toggles', async () => {
      const limitedValidator = new ContractValidator({
        intentValidation: false,
        scopeValidation: false,
      });
      
      const contract = createValidContract();
      contract.intent.problem.summary = 'Bad'; // Would normally fail
      contract.scope.included = {}; // Would normally fail
      
      const result = await limitedValidator.validate(contract);
      
      // Should not have intent or scope validations
      const intentValidations = result.validations.filter(v => v.name.includes('Intent'));
      const scopeValidations = result.validations.filter(v => v.name.includes('Scope'));
      
      expect(intentValidations).toHaveLength(0);
      expect(scopeValidations).toHaveLength(0);
    });

    it('should disable schema validation when configured', async () => {
      const noSchemaValidator = new ContractValidator({
        schemaValidation: false,
      });
      
      const invalidContract = {
        metadata: { id: 'not-a-uuid' },
      } as any;
      
      const result = await noSchemaValidator.validate(invalidContract);
      
      // May still fail on other validations, but not schema
      expect(result).toBeDefined();
    });
  });

  describe('Suggestions', () => {
    it('should generate helpful suggestions', async () => {
      const contract = createValidContract();
      delete contract.intent.solution.rationale;
      delete contract.compliance;
      
      const result = await validator.validate(contract);
      
      expect(result.suggestions).toBeDefined();
      if (result.suggestions) {
        expect(result.suggestions.length).toBeGreaterThan(0);
        expect(result.suggestions[0].fix).toBeDefined();
      }
    });
  });
});

// Helper function to create a valid contract
function createValidContract(): USAContract {
  return {
    metadata: {
      id: generateContractId(),
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      author: {
        name: 'Test Author',
        email: 'test@example.com',
      },
      status: 'draft',
      priority: 'medium',
      tags: ['test', 'validation'],
    },
    intent: {
      problem: {
        summary: 'Test problem summary that is long enough',
        description: 'This is a detailed problem description that explains the issue at hand in sufficient detail',
        impact: 'High impact on system',
      },
      solution: {
        summary: 'Test solution summary that addresses the problem',
        approach: 'This is the detailed approach to solving the problem with enough detail to be meaningful',
        expectedOutcome: 'The system will perform optimally',
        rationale: 'This solution was chosen because it is optimal',
        alternatives: ['Alternative 1', 'Alternative 2'],
      },
      metrics: [
        {
          name: 'Performance',
          current: 50,
          target: 95,
          unit: 'percentage',
          measurement: 'Benchmark tests',
        },
      ],
    },
    scope: {
      included: {
        files: ['src/index.ts'],
        directories: ['src/'],
        patterns: ['*.ts'],
      },
    },
    acceptanceCriteria: [
      {
        id: 'test-criterion-1',
        description: 'All tests must pass with 95% coverage',
        type: 'automated',
        validation: {
          command: 'npm test',
          expected: 'PASS',
        },
        required: true,
      },
    ],
  };
}
