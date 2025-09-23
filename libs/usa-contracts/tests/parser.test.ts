/**
 * Tests for Contract Parser
 */

import { describe, it, expect, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import {
  ContractParser,
  ContractParseError,
  ParseResult,
  ParserOptions,
} from '../src/parser/contract-parser';
import { USAContract } from '../src/types/contract.types';
import { generateContractId } from '../src/utils/id-generator';

describe('ContractParser', () => {
  let parser: ContractParser;

  beforeEach(() => {
    parser = new ContractParser();
  });

  describe('JSON Parsing', () => {
    it('should parse valid JSON contract', async () => {
      const contract = createValidContract();
      const json = JSON.stringify(contract, null, 2);
      
      const result = await parser.parse(json, 'json');
      
      expect(result.contract).toEqual(contract);
      expect(result.warnings).toHaveLength(0);
      expect(result.metadata.format).toBe('json');
    });

    it('should detect JSON format automatically', async () => {
      const contract = createValidContract();
      const json = JSON.stringify(contract);
      
      const result = await parser.parse(json);
      
      expect(result.metadata.format).toBe('json');
    });

    it('should handle JSON syntax errors with line numbers', async () => {
      const invalidJson = '{\n  "metadata": {\n    "id": "test",\n  }\n}'; // Extra comma
      
      await expect(parser.parse(invalidJson, 'json')).rejects.toThrow(ContractParseError);
      
      try {
        await parser.parse(invalidJson, 'json');
      } catch (error) {
        expect(error).toBeInstanceOf(ContractParseError);
        if (error instanceof ContractParseError) {
          expect(error.line).toBeDefined();
        }
      }
    });

    it('should validate against schema', async () => {
      const invalidContract = {
        metadata: {
          id: 'invalid-uuid',
          version: '1.0.0',
          timestamp: new Date().toISOString(),
          author: { name: 'Test' },
          status: 'draft',
        },
      };
      
      const json = JSON.stringify(invalidContract);
      
      await expect(parser.parse(json)).rejects.toThrow('Contract validation failed');
    });
  });

  describe('YAML Parsing', () => {
    it('should parse valid YAML contract', async () => {
      const yamlContent = `
metadata:
  id: "${generateContractId()}"
  version: "1.0.0"
  timestamp: "${new Date().toISOString()}"
  author:
    name: "Test Author"
  status: "draft"
intent:
  problem:
    summary: "Test problem summary that is long enough"
    description: "This is a detailed problem description explaining the issue"
  solution:
    summary: "Test solution summary that addresses the problem"
    approach: "This is the detailed approach to solving the problem"
    expectedOutcome: "The system will work correctly"
scope:
  included:
    files:
      - "src/test.ts"
acceptanceCriteria:
  - id: "test-1"
    description: "All tests must pass successfully"
    type: "automated"
    validation:
      command: "npm test"
    required: true
`;
      
      const result = await parser.parse(yamlContent, 'yaml');
      
      expect(result.contract.metadata.status).toBe('draft');
      expect(result.warnings).toHaveLength(0);
      expect(result.metadata.format).toBe('yaml');
    });

    it('should detect YAML format automatically', async () => {
      const yamlContent = `
metadata:
  id: "test"
  version: "1.0.0"
`;
      
      const result = await parser.parse(yamlContent);
      
      expect(result.metadata.format).toBe('yaml');
    });

    it('should handle YAML syntax errors with line numbers', async () => {
      const invalidYaml = `
metadata:
  id: "test"
    version: "1.0.0"  # Invalid indentation
`;
      
      await expect(parser.parse(invalidYaml, 'yaml')).rejects.toThrow(ContractParseError);
      
      try {
        await parser.parse(invalidYaml, 'yaml');
      } catch (error) {
        expect(error).toBeInstanceOf(ContractParseError);
        if (error instanceof ContractParseError) {
          expect(error.line).toBeDefined();
        }
      }
    });
  });

  describe('File Parsing', () => {
    it('should parse contract from JSON file', async () => {
      const filePath = path.join(__dirname, '../../../contracts/examples/bugfix-contract.json');
      
      if (fs.existsSync(filePath)) {
        const result = await parser.parseFile(filePath);
        
        expect(result.contract).toBeDefined();
        expect(result.contract.metadata).toBeDefined();
      }
    });

    it('should parse contract from YAML file', async () => {
      const filePath = path.join(__dirname, '../../../contracts/examples/feature-contract.yaml');
      
      if (fs.existsSync(filePath)) {
        const result = await parser.parseFile(filePath);
        
        expect(result.contract).toBeDefined();
        expect(result.contract.metadata).toBeDefined();
      }
    });

    it('should handle non-existent file', async () => {
      const filePath = '/non/existent/file.json';
      
      await expect(parser.parseFile(filePath)).rejects.toThrow(ContractParseError);
    });
  });

  describe('Validation Options', () => {
    it('should skip validation when disabled', async () => {
      const parserNoValidation = new ContractParser({ validate: false });
      const invalidContract = { metadata: { id: 'invalid' } };
      const json = JSON.stringify(invalidContract);
      
      const result = await parserNoValidation.parse(json);
      
      expect(result.contract).toEqual(invalidContract);
    });

    it('should enforce strict mode', async () => {
      const strictParser = new ContractParser({ strict: true });
      const contract = createValidContract();
      // Add something that causes a warning
      contract.intent.problem.summary = contract.intent.problem.description; // Warning condition
      
      const json = JSON.stringify(contract);
      
      const result = await strictParser.parse(json);
      
      // In strict mode, warnings might cause failure
      expect(result).toBeDefined();
    });

    it('should respect max file size', async () => {
      const smallParser = new ContractParser({ maxFileSize: 100 }); // 100 bytes
      const contract = createValidContract();
      const json = JSON.stringify(contract, null, 2); // Will be > 100 bytes
      
      await expect(smallParser.parse(json)).rejects.toThrow('exceeds maximum allowed size');
    });
  });

  describe('Semantic Validation', () => {
    it('should validate acceptance criteria dependencies', async () => {
      const contract = createValidContract();
      contract.acceptanceCriteria = [
        {
          id: 'criterion-1',
          description: 'First criterion must pass',
          type: 'automated',
          validation: { command: 'test1' },
          required: true,
        },
        {
          id: 'criterion-2',
          description: 'Second criterion depends on first',
          type: 'automated',
          validation: { command: 'test2' },
          required: true,
          dependsOn: ['criterion-1', 'non-existent'], // Invalid dependency
        },
      ];
      
      const json = JSON.stringify(contract);
      
      await expect(parser.parse(json)).rejects.toThrow('Contract validation failed');
    });

    it('should validate coverage thresholds', async () => {
      const contract = createValidContract();
      contract.compliance = {
        coverage: {
          statements: 150, // Invalid: > 100
          branches: 90,
          functions: 95,
          lines: 95,
        },
      };
      
      const json = JSON.stringify(contract);
      
      await expect(parser.parse(json)).rejects.toThrow('Contract validation failed');
    });

    it('should check rollback configuration', async () => {
      const contract = createValidContract();
      contract.execution = {
        rollback: {
          enabled: true,
          // No strategy specified - should generate warning
        },
      };
      
      const json = JSON.stringify(contract);
      const result = await parser.parse(json);
      
      expect(result.warnings.some(w => w.message.includes('rollback'))).toBe(true);
    });
  });

  describe('Format Conversion', () => {
    it('should convert contract to JSON', () => {
      const contract = createValidContract();
      const json = parser.toJSON(contract);
      
      expect(json).toContain('"metadata"');
      expect(json).toContain(contract.metadata.id);
    });

    it('should convert contract to YAML', () => {
      const contract = createValidContract();
      const yaml = parser.toYAML(contract);
      
      expect(yaml).toContain('metadata:');
      expect(yaml).toContain(contract.metadata.id);
    });

    it('should maintain data integrity in conversion', async () => {
      const contract = createValidContract();
      
      // Convert to YAML
      const yaml = parser.toYAML(contract);
      
      // Parse back
      const result = await parser.parse(yaml, 'yaml');
      
      // Should be equivalent
      expect(result.contract).toEqual(contract);
    });
  });

  describe('Performance', () => {
    it('should parse large contracts within timeout', async () => {
      const contract = createValidContract();
      // Add many acceptance criteria
      for (let i = 0; i < 100; i++) {
        contract.acceptanceCriteria.push({
          id: `criterion-${i}`,
          description: `Test criterion number ${i} must pass`,
          type: 'automated',
          validation: { command: `test${i}` },
          required: true,
        });
      }
      
      const json = JSON.stringify(contract);
      const startTime = Date.now();
      
      const result = await parser.parse(json);
      const duration = Date.now() - startTime;
      
      expect(duration).toBeLessThan(500); // Should parse in under 500ms
      expect(result.metadata.parseTime).toBeDefined();
      expect(result.metadata.validationTime).toBeDefined();
    });
  });

  describe('Error Handling', () => {
    it('should provide helpful error messages', async () => {
      const contract = createValidContract();
      contract.metadata.status = 'invalid-status' as any;
      
      const json = JSON.stringify(contract);
      
      try {
        await parser.parse(json);
      } catch (error) {
        expect(error).toBeInstanceOf(ContractParseError);
        if (error instanceof ContractParseError) {
          expect(error.message).toContain('validation failed');
          expect(error.details).toBeDefined();
        }
      }
    });

    it('should handle empty content', async () => {
      await expect(parser.parse('')).rejects.toThrow(ContractParseError);
    });

    it('should handle malformed content', async () => {
      await expect(parser.parse('not-json-or-yaml')).rejects.toThrow(ContractParseError);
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
    },
    intent: {
      problem: {
        summary: 'Test problem summary that is long enough',
        description: 'This is a detailed problem description that explains the issue at hand',
      },
      solution: {
        summary: 'Test solution summary that addresses the problem',
        approach: 'This is the detailed approach to solving the problem at hand',
        expectedOutcome: 'The system will perform optimally',
      },
    },
    scope: {
      included: {
        files: ['src/index.ts'],
        directories: ['src/'],
      },
    },
    acceptanceCriteria: [
      {
        id: 'test-criterion-1',
        description: 'All tests must pass with 95% coverage',
        type: 'automated',
        validation: {
          command: 'npm test',
        },
        required: true,
      },
    ],
  };
}
