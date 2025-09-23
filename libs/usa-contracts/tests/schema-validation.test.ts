/**
 * Schema validation tests for US-A Contracts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import {
  USAContract,
  USAContractMetadata,
  USAContractIntent,
  USAContractScope,
  USAContractAcceptanceCriteria,
  isUSAContract,
  isValidContractStatus,
  isValidPriority,
} from '../src/types/contract.types';
import {
  generateContractId,
  isValidContractId,
  getShortRef,
} from '../src/utils/id-generator';
import {
  calculateContractHash,
  verifyContractIntegrity,
} from '../src/utils/hash-calculator';

describe('US-A Contract Schema Validation', () => {
  let ajv: Ajv;
  let jsonSchema: any;
  let validateContract: any;

  beforeEach(() => {
    // Initialize AJV with formats
    ajv = new Ajv({
      allErrors: true,
      strict: false,
      validateFormats: true,
    });
    addFormats(ajv);

    // Load JSON schema
    const schemaPath = path.join(__dirname, '../../../contracts/schemas/usa-contract.schema.json');
    jsonSchema = JSON.parse(fs.readFileSync(schemaPath, 'utf-8'));
    validateContract = ajv.compile(jsonSchema);
  });

  describe('Type Guards', () => {
    it('should validate contract status correctly', () => {
      expect(isValidContractStatus('draft')).toBe(true);
      expect(isValidContractStatus('proposed')).toBe(true);
      expect(isValidContractStatus('approved')).toBe(true);
      expect(isValidContractStatus('active')).toBe(true);
      expect(isValidContractStatus('completed')).toBe(true);
      expect(isValidContractStatus('rejected')).toBe(true);
      expect(isValidContractStatus('invalid')).toBe(false);
    });

    it('should validate priority correctly', () => {
      expect(isValidPriority('critical')).toBe(true);
      expect(isValidPriority('high')).toBe(true);
      expect(isValidPriority('medium')).toBe(true);
      expect(isValidPriority('low')).toBe(true);
      expect(isValidPriority('invalid')).toBe(false);
    });

    it('should validate contract object correctly', () => {
      const validContract: USAContract = createValidContract();
      expect(isUSAContract(validContract)).toBe(true);
      expect(isUSAContract({})).toBe(false);
      expect(isUSAContract(null)).toBe(false);
    });
  });

  describe('ID Generation', () => {
    it('should generate valid UUID v4 IDs', () => {
      const id = generateContractId();
      expect(isValidContractId(id)).toBe(true);
    });

    it('should generate unique IDs', () => {
      const ids = new Set();
      for (let i = 0; i < 1000; i++) {
        ids.add(generateContractId());
      }
      expect(ids.size).toBe(1000);
    });

    it('should extract short reference correctly', () => {
      const id = generateContractId();
      const shortRef = getShortRef(id);
      expect(shortRef).toHaveLength(8);
      expect(id.startsWith(shortRef)).toBe(true);
    });
  });

  describe('JSON Schema Validation', () => {
    it('should validate a complete valid contract', () => {
      const contract = createValidContract();
      const valid = validateContract(contract);
      
      if (!valid) {
        console.error('Validation errors:', validateContract.errors);
      }
      
      expect(valid).toBe(true);
    });

    it('should reject contract without required fields', () => {
      const invalidContract = {
        metadata: {
          id: generateContractId(),
          version: '1.0.0',
          // Missing required fields: timestamp, author, status
        },
      };
      
      const valid = validateContract(invalidContract);
      expect(valid).toBe(false);
      expect(validateContract.errors).toBeDefined();
    });

    it('should validate metadata correctly', () => {
      const contract = createValidContract();
      
      // Test invalid UUID
      contract.metadata.id = 'invalid-uuid';
      expect(validateContract(contract)).toBe(false);
      
      // Reset to valid UUID
      contract.metadata.id = generateContractId();
      
      // Test invalid version
      contract.metadata.version = 'invalid-version';
      expect(validateContract(contract)).toBe(false);
      
      // Reset to valid version
      contract.metadata.version = '1.0.0';
      
      // Test invalid status
      (contract.metadata as any).status = 'invalid-status';
      expect(validateContract(contract)).toBe(false);
    });

    it('should validate intent structure', () => {
      const contract = createValidContract();
      
      // Remove required field
      delete (contract.intent.problem as any).summary;
      expect(validateContract(contract)).toBe(false);
      
      // Add it back
      contract.intent.problem.summary = 'Test problem summary';
      
      // Test string length constraints
      contract.intent.problem.summary = 'short'; // Less than 10 chars
      expect(validateContract(contract)).toBe(false);
      
      contract.intent.problem.summary = 'A valid problem summary that is long enough';
      expect(validateContract(contract)).toBe(true);
    });

    it('should validate scope boundaries', () => {
      const contract = createValidContract();
      
      // Test valid scope
      expect(validateContract(contract)).toBe(true);
      
      // Test invalid file pattern
      contract.scope.included.files = ['../../../etc/passwd'];
      expect(validateContract(contract)).toBe(false);
      
      // Reset to valid pattern
      contract.scope.included.files = ['src/index.ts'];
      expect(validateContract(contract)).toBe(true);
      
      // Test invalid language
      (contract.scope.included as any).languages = ['invalid-language'];
      expect(validateContract(contract)).toBe(false);
    });

    it('should validate acceptance criteria', () => {
      const contract = createValidContract();
      
      // Test with no criteria (should fail - minItems: 1)
      contract.acceptanceCriteria = [];
      expect(validateContract(contract)).toBe(false);
      
      // Add valid criterion
      contract.acceptanceCriteria = [createValidAcceptanceCriterion()];
      expect(validateContract(contract)).toBe(true);
      
      // Test invalid type
      (contract.acceptanceCriteria[0] as any).type = 'invalid';
      expect(validateContract(contract)).toBe(false);
    });

    it('should validate compliance rules', () => {
      const contract = createValidContract();
      
      contract.compliance = {
        coverage: {
          statements: 95,
          branches: 90,
          functions: 95,
          lines: 95,
        },
        linting: {
          eslint: {
            enabled: true,
            maxErrors: 0,
            maxWarnings: 10,
          },
        },
        security: {
          auditEnabled: true,
          maxCritical: 0,
          maxHigh: 0,
        },
      };
      
      expect(validateContract(contract)).toBe(true);
      
      // Test invalid coverage percentage
      contract.compliance.coverage.statements = 150; // > 100
      expect(validateContract(contract)).toBe(false);
      
      // Reset to valid
      contract.compliance.coverage.statements = 95;
      
      // Test negative values
      contract.compliance.linting.eslint!.maxErrors = -1;
      expect(validateContract(contract)).toBe(false);
    });

    it('should validate execution configuration', () => {
      const contract = createValidContract();
      
      contract.execution = {
        environment: {
          nodeVersion: '>=18.0.0',
          variables: {
            NODE_ENV: 'production',
            API_KEY: 'secret',
          },
          os: ['linux', 'darwin'],
        },
        timeout: {
          total: 300,
          test: 60,
          build: 180,
        },
        rollback: {
          enabled: true,
          triggers: ['test-failure', 'build-failure'],
          strategy: 'git-revert',
        },
      };
      
      expect(validateContract(contract)).toBe(true);
      
      // Test invalid OS
      (contract.execution.environment!.os as any) = ['windows']; // Should be 'win32'
      expect(validateContract(contract)).toBe(false);
      
      // Reset
      contract.execution.environment!.os = ['win32'];
      expect(validateContract(contract)).toBe(true);
      
      // Test invalid rollback strategy
      (contract.execution.rollback as any).strategy = 'invalid';
      expect(validateContract(contract)).toBe(false);
    });
  });

  describe('YAML Schema Validation', () => {
    it('should load and parse YAML schema', () => {
      const yamlPath = path.join(__dirname, '../../../contracts/schemas/usa-contract.schema.yaml');
      const yamlContent = fs.readFileSync(yamlPath, 'utf-8');
      const yamlSchema = yaml.load(yamlContent) as any;
      
      expect(yamlSchema).toBeDefined();
      expect(yamlSchema.$schema).toBe('http://json-schema.org/draft-07/schema#');
      expect(yamlSchema.title).toBe('US-A Contract Schema');
    });

    it('should validate contracts with YAML schema', () => {
      const yamlPath = path.join(__dirname, '../../../contracts/schemas/usa-contract.schema.yaml');
      const yamlContent = fs.readFileSync(yamlPath, 'utf-8');
      const yamlSchema = yaml.load(yamlContent) as any;
      
      const yamlValidator = ajv.compile(yamlSchema);
      const contract = createValidContract();
      
      expect(yamlValidator(contract)).toBe(true);
    });

    it('should produce same validation results as JSON schema', () => {
      const yamlPath = path.join(__dirname, '../../../contracts/schemas/usa-contract.schema.yaml');
      const yamlContent = fs.readFileSync(yamlPath, 'utf-8');
      const yamlSchema = yaml.load(yamlContent) as any;
      const yamlValidator = ajv.compile(yamlSchema);
      
      const validContract = createValidContract();
      const invalidContract = { metadata: { id: 'invalid' } };
      
      // Both should validate the same
      expect(validateContract(validContract)).toBe(yamlValidator(validContract));
      expect(validateContract(invalidContract)).toBe(yamlValidator(invalidContract));
    });
  });

  describe('Hash Calculation', () => {
    it('should calculate contract hash consistently', () => {
      const contract = createValidContract();
      const hash1 = calculateContractHash(contract);
      const hash2 = calculateContractHash(contract);
      
      expect(hash1).toBe(hash2);
      expect(hash1).toHaveLength(64); // SHA-256 produces 64 hex chars
    });

    it('should produce different hashes for different contracts', () => {
      const contract1 = createValidContract();
      const contract2 = createValidContract();
      contract2.metadata.id = generateContractId(); // Change ID
      
      const hash1 = calculateContractHash(contract1);
      const hash2 = calculateContractHash(contract2);
      
      expect(hash1).not.toBe(hash2);
    });

    it('should verify contract integrity correctly', () => {
      const contract = createValidContract();
      const hash = calculateContractHash(contract);
      
      expect(verifyContractIntegrity(contract, hash)).toBe(true);
      
      // Modify contract
      contract.metadata.version = '2.0.0';
      expect(verifyContractIntegrity(contract, hash)).toBe(false);
    });
  });
});

// Helper function to create a valid contract for testing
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
        description: 'This is a detailed problem description that explains the issue at hand',
        currentState: 'The current state is suboptimal',
        impact: 'High impact on system performance',
        affectedEntities: ['system-a', 'system-b'],
      },
      solution: {
        summary: 'Test solution summary that addresses the problem',
        approach: 'This is the detailed approach to solving the problem at hand',
        expectedOutcome: 'The system will perform optimally',
        alternatives: ['Alternative approach 1'],
        rationale: 'This approach is chosen because it is the most efficient',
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
        files: ['src/index.ts', 'src/types.ts'],
        directories: ['src/', 'tests/'],
        patterns: ['*.ts', '*.tsx'],
        languages: ['typescript'],
        extensions: ['.ts', '.tsx'],
      },
      excluded: {
        directories: ['node_modules/', 'dist/'],
        patterns: ['*.test.ts'],
      },
      dependencies: {
        direct: true,
        transitive: false,
        packages: ['ajv', 'js-yaml'],
      },
      maxDepth: 5,
    },
    acceptanceCriteria: [
      createValidAcceptanceCriterion(),
    ],
  };
}

// Helper function to create a valid acceptance criterion
function createValidAcceptanceCriterion(): USAContractAcceptanceCriteria {
  return {
    id: 'test-criterion-1',
    description: 'All tests must pass with 95% coverage',
    type: 'automated',
    validation: {
      command: 'npm test',
      expected: 'PASS',
      tolerance: 0.05,
    },
    required: true,
    weight: 100,
    dependsOn: [],
  };
}
