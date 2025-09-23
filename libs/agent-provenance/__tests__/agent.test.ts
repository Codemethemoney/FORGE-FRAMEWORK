/**
 * @fileoverview Tests for the ProvenanceAgent
 * @module @forge/agent-provenance/tests
 */

import { ProvenanceAgent } from '../src/agent';
import {
  ProvenanceType,
  ProvenanceStatus,
  ActorType,
  ComplianceStandard,
  ExportFormat
} from '../src/types';

describe('ProvenanceAgent', () => {
  let agent: ProvenanceAgent;

  beforeEach(async () => {
    agent = new ProvenanceAgent({
      storageBackend: 'memory',
      retentionPolicy: {
        duration: 30,
        archiveStrategy: 'delete'
      }
    });
    await agent.initialize();
  });

  afterEach(async () => {
    await agent.cleanup();
  });

  describe('initialization', () => {
    it('should initialize successfully', () => {
      expect(agent).toBeDefined();
      expect(agent.name).toBe('ProvenanceAgent');
      expect(agent.version).toBe('1.0.0');
    });

    it('should have correct capabilities', () => {
      expect(agent.capabilities.trackProvenance).toBe(true);
      expect(agent.capabilities.generateLineage).toBe(true);
      expect(agent.capabilities.createAuditTrail).toBe(true);
      expect(agent.capabilities.recordDecisions).toBe(true);
    });
  });

  describe('trackEntry', () => {
    it('should track a provenance entry', async () => {
      const entry = await agent.trackEntry({
        type: ProvenanceType.CODE_GENERATION,
        action: 'TEST_ACTION',
        description: 'Test entry'
      });

      expect(entry).toBeDefined();
      expect(entry.id).toBeDefined();
      expect(entry.type).toBe(ProvenanceType.CODE_GENERATION);
      expect(entry.action).toBe('TEST_ACTION');
      expect(entry.description).toBe('Test entry');
      expect(entry.timestamp).toBeInstanceOf(Date);
    });

    it('should validate required fields', async () => {
      await expect(agent.trackEntry({
        description: 'Missing type'
      })).resolves.toBeDefined(); // Should use defaults
    });

    it('should add entry to lineage', async () => {
      const parent = await agent.trackEntry({
        type: ProvenanceType.CODE_GENERATION,
        action: 'PARENT',
        description: 'Parent entry'
      });

      const child = await agent.trackEntry({
        type: ProvenanceType.CODE_MODIFICATION,
        action: 'CHILD',
        description: 'Child entry',
        parentIds: [parent.id]
      });

      const lineage = await agent.getLineage(child.id);
      expect(lineage).toBeDefined();
      expect(lineage.nodes.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('trackCodeGeneration', () => {
    it('should track code generation', async () => {
      const entry = await agent.trackCodeGeneration({
        code: 'console.log("Hello, World!");',
        language: 'javascript',
        purpose: 'greeting'
      });

      expect(entry).toBeDefined();
      expect(entry.type).toBe(ProvenanceType.CODE_GENERATION);
      expect(entry.metadata.language).toBe('javascript');
      expect(entry.metadata.purpose).toBe('greeting');
      expect(entry.metadata.linesOfCode).toBe(1);
    });
  });

  describe('trackCodeModification', () => {
    it('should track code modification', async () => {
      const entry = await agent.trackCodeModification({
        originalCode: 'console.log("Hello");',
        modifiedCode: 'console.log("Hello, World!");',
        reason: 'Added greeting target'
      });

      expect(entry).toBeDefined();
      expect(entry.type).toBe(ProvenanceType.CODE_MODIFICATION);
      expect(entry.description).toBe('Added greeting target');
      expect(entry.metadata.attributionId).toBeDefined();
    });
  });

  describe('recordDecision', () => {
    it('should record a decision', async () => {
      const decision = await agent.recordDecision({
        title: 'Choose Database',
        description: 'Select database for the project',
        context: 'Need persistent storage',
        decision: 'PostgreSQL',
        rationale: 'Best fit for relational data',
        alternatives: [
          {
            title: 'MongoDB',
            description: 'NoSQL database',
            pros: ['Flexible schema'],
            cons: ['No ACID transactions']
          }
        ],
        consequences: ['Need to set up PostgreSQL'],
        status: 'accepted',
        decisionMakers: [{
          id: 'user1',
          type: ActorType.USER,
          name: 'John Doe'
        }],
        stakeholders: [{
          id: 'team1',
          type: ActorType.AGENT,
          name: 'Dev Team'
        }]
      });

      expect(decision).toBeDefined();
      expect(decision.id).toBeDefined();
      expect(decision.title).toBe('Choose Database');
      expect(decision.decision).toBe('PostgreSQL');
      expect(decision.status).toBe('accepted');
    });
  });

  describe('query', () => {
    beforeEach(async () => {
      // Add some test entries
      await agent.trackEntry({
        type: ProvenanceType.CODE_GENERATION,
        action: 'GENERATE',
        description: 'Test 1',
        tags: ['test', 'code']
      });

      await agent.trackEntry({
        type: ProvenanceType.CODE_MODIFICATION,
        action: 'MODIFY',
        description: 'Test 2',
        tags: ['test', 'modify']
      });

      await agent.trackEntry({
        type: ProvenanceType.TEST_EXECUTION,
        action: 'TEST',
        description: 'Test 3',
        tags: ['test', 'execute']
      });
    });

    it('should query by type', async () => {
      const results = await agent.query({
        types: [ProvenanceType.CODE_GENERATION]
      });

      expect(results).toBeDefined();
      expect(results.length).toBeGreaterThan(0);
      expect(results.every(e => e.type === ProvenanceType.CODE_GENERATION)).toBe(true);
    });

    it('should query by tags', async () => {
      const results = await agent.query({
        tags: ['code']
      });

      expect(results).toBeDefined();
      expect(results.length).toBeGreaterThan(0);
      expect(results.every(e => e.tags?.includes('code'))).toBe(true);
    });

    it('should support full text search', async () => {
      const results = await agent.query({
        fullTextSearch: 'modify'
      });

      expect(results).toBeDefined();
      expect(results.length).toBeGreaterThan(0);
    });
  });

  describe('compliance', () => {
    it('should generate compliance report', async () => {
      // Track some compliance-related entries
      await agent.trackEntry({
        type: ProvenanceType.COMPLIANCE_CHECK,
        action: 'CHECK_CONTROL',
        description: 'Security control check',
        status: ProvenanceStatus.SUCCESS
      });

      const report = await agent.generateComplianceReport(
        ComplianceStandard.SOC2_TYPE_II
      );

      expect(report).toBeDefined();
      expect(report.standard).toBe(ComplianceStandard.SOC2_TYPE_II);
      expect(report.overallStatus).toBeDefined();
      expect(report.controls).toBeInstanceOf(Array);
      expect(report.findings).toBeInstanceOf(Array);
    });
  });

  describe('export', () => {
    beforeEach(async () => {
      await agent.trackEntry({
        type: ProvenanceType.CODE_GENERATION,
        action: 'EXPORT_TEST',
        description: 'Export test entry'
      });
    });

    it('should export to JSON', async () => {
      const exported = await agent.export({
        format: ExportFormat.JSON
      });

      expect(exported).toBeDefined();
      const parsed = JSON.parse(exported);
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed.length).toBeGreaterThan(0);
    });

    it('should export to CSV', async () => {
      const exported = await agent.export({
        format: ExportFormat.CSV
      });

      expect(exported).toBeDefined();
      expect(exported).toContain('ID,Type,Timestamp');
    });

    it('should export to XML', async () => {
      const exported = await agent.export({
        format: ExportFormat.XML
      });

      expect(exported).toBeDefined();
      expect(exported).toContain('<?xml version="1.0"');
      expect(exported).toContain('<ProvenanceEntries>');
    });

    it('should export to Markdown', async () => {
      const exported = await agent.export({
        format: ExportFormat.MARKDOWN
      });

      expect(exported).toBeDefined();
      expect(exported).toContain('# Provenance Entries');
      expect(exported).toContain('## ');
    });
  });

  describe('import', () => {
    it('should import from JSON', async () => {
      const data = JSON.stringify([
        {
          id: 'import-test-1',
          type: ProvenanceType.CODE_GENERATION,
          timestamp: new Date(),
          actor: {
            id: 'importer',
            type: ActorType.USER,
            name: 'Importer'
          },
          action: 'IMPORTED',
          description: 'Imported entry',
          hash: 'a'.repeat(64),
          metadata: {},
          version: '1.0',
          status: ProvenanceStatus.SUCCESS
        }
      ]);

      const count = await agent.import(data, {
        format: ExportFormat.JSON,
        validate: true
      });

      expect(count).toBe(1);

      const results = await agent.query({
        ids: ['import-test-1']
      });
      expect(results.length).toBe(1);
      expect(results[0].description).toBe('Imported entry');
    });
  });

  describe('audit trails', () => {
    it('should create audit trail', async () => {
      const trail = await agent.createAuditTrail(
        ComplianceStandard.ISO_27001
      );

      expect(trail).toBeDefined();
      expect(trail.id).toBeDefined();
      expect(trail.sealed).toBe(false);
      expect(trail.compliance.standard).toBe(ComplianceStandard.ISO_27001);
    });

    it('should seal audit trail', async () => {
      const trail = await agent.createAuditTrail();
      
      // Add some entries
      await agent.trackEntry({
        type: ProvenanceType.AUDIT_CHECK,
        action: 'AUDIT',
        description: 'Audit entry'
      });

      await agent.sealAuditTrail();

      // Should have created a new trail
      expect(agent['currentAuditTrail']).toBeDefined();
      expect(agent['currentAuditTrail']?.id).not.toBe(trail.id);
    });
  });

  describe('metrics', () => {
    it('should get metrics', async () => {
      // Add some entries
      await agent.trackEntry({
        type: ProvenanceType.CODE_GENERATION,
        action: 'METRIC_TEST',
        description: 'Metric test'
      });

      const metrics = await agent.getMetrics();

      expect(metrics).toBeDefined();
      expect(metrics.totalEntries).toBeGreaterThan(0);
      expect(metrics.entriesPerType).toBeDefined();
      expect(metrics.storageSize).toBeGreaterThan(0);
      expect(metrics.queryPerformance).toBeDefined();
      expect(metrics.writePerformance).toBeDefined();
    });
  });

  describe('actor management', () => {
    it('should set current actor', () => {
      const actor = {
        id: 'test-actor',
        type: ActorType.USER,
        name: 'Test Actor',
        email: 'test@example.com'
      };

      agent.setActor(actor);

      expect(agent['currentActor']).toBeDefined();
      expect(agent['currentActor']?.id).toBe('test-actor');
      expect(agent['currentActor']?.name).toBe('Test Actor');
    });
  });

  describe('error handling', () => {
    it('should handle validation errors', async () => {
      const invalidData = JSON.stringify([
        {
          // Missing required fields
          description: 'Invalid entry'
        }
      ]);

      await expect(agent.import(invalidData, {
        format: ExportFormat.JSON,
        validate: true
      })).rejects.toThrow();
    });

    it('should handle unsupported export format', async () => {
      await expect(agent.export({
        format: 'INVALID' as ExportFormat
      })).rejects.toThrow('Unsupported export format');
    });
  });

  describe('message processing', () => {
    it('should process command messages', async () => {
      const message = {
        id: 'msg-1',
        contractId: 'contract-1',
        sender: 'sender-1',
        recipient: agent.id,
        content: 'Get metrics',
        timestamp: new Date(),
        metadata: {
          command: 'getMetrics'
        }
      };

      const response = await agent.processMessage(message);

      expect(response).toBeDefined();
      expect(response.metadata?.status).toBe('success');
      expect(response.content).toBeDefined();
    });

    it('should process query messages', async () => {
      const message = {
        id: 'msg-2',
        contractId: 'contract-1',
        sender: 'sender-1',
        recipient: agent.id,
        content: 'Query entries',
        timestamp: new Date(),
        metadata: {
          query: {
            types: [ProvenanceType.CODE_GENERATION]
          }
        }
      };

      const response = await agent.processMessage(message);

      expect(response).toBeDefined();
      expect(response.metadata?.resultCount).toBeDefined();
    });
  });
});
