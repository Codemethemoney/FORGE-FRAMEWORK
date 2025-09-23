/**
 * @fileoverview Comprehensive tests for cryptographic provenance system
 * @module @forge/tcode-provenance/tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  ProvenanceManager,
  ProvenanceAction,
  Ed25519SigningService,
  AuditTrailManager,
  ChainOfCustodyManager,
  createProvenanceSystem,
  createDefaultConfig,
  quickSign,
  quickVerify
} from '../src';
import { Blake3HashProvider } from '@forge/tcode-core';

describe('T-Code Provenance System', () => {
  let manager: ProvenanceManager;
  let signingService: Ed25519SigningService;
  let content: Uint8Array;
  
  beforeEach(async () => {
    manager = await createProvenanceSystem({
      enableAuditTrail: true,
      enableChainOfCustody: true,
      enableTimestamping: true,
      requireCertificates: false,
      auditRetentionDays: 30
    });
    
    signingService = new Ed25519SigningService();
    await signingService.generateKeyPair();
    
    content = new TextEncoder().encode('Test content for provenance');
  });
  
  afterEach(() => {
    if (manager) {
      manager.destroy();
    }
  });

  describe('Ed25519 Signing Service', () => {
    it('should generate valid key pairs', async () => {
      const keyPair = await signingService.generateKeyPair();
      expect(keyPair).toBeDefined();
      expect(keyPair.publicKey).toBeInstanceOf(Uint8Array);
      expect(keyPair.privateKey).toBeInstanceOf(Uint8Array);
      expect(keyPair.publicKey.length).toBe(32);
      expect(keyPair.privateKey.length).toBe(32);
    });

    it('should sign and verify data correctly', async () => {
      const data = new TextEncoder().encode('Sign this message');
      const signature = await signingService.sign(data);
      
      expect(signature.algorithm).toBe('Ed25519');
      expect(signature.signature).toBeInstanceOf(Uint8Array);
      expect(signature.signature.length).toBe(64);
      
      const result = await signingService.verify(data, signature);
      expect(result.valid).toBe(true);
    });

    it('should fail verification with wrong data', async () => {
      const data = new TextEncoder().encode('Original message');
      const signature = await signingService.sign(data);
      
      const wrongData = new TextEncoder().encode('Modified message');
      const result = await signingService.verify(wrongData, signature);
      expect(result.valid).toBe(false);
    });

    it('should create and verify self-signed certificates', async () => {
      const cert = await signingService.createCertificate('TestSubject', 30);
      
      expect(cert.subject).toBe('TestSubject');
      expect(cert.issuer).toBe('TestSubject');
      expect(cert.validFrom).toBeInstanceOf(Date);
      expect(cert.validUntil).toBeInstanceOf(Date);
      
      const result = await signingService.verifyCertificate(cert);
      expect(result.valid).toBe(true);
      expect(result.warnings).toContain('Certificate is self-signed');
    });

    it('should detect expired certificates', async () => {
      const cert = await signingService.createCertificate('TestSubject', -1);
      cert.validUntil = new Date(Date.now() - 1000);
      
      const result = await signingService.verifyCertificate(cert);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Certificate expired');
    });

    it('should support detached signatures', async () => {
      const data = new TextEncoder().encode('File content');
      const metadata = { filename: 'test.txt', size: data.length };
      
      const sig = await signingService.signDetached(data, metadata);
      expect(sig.signature).toBeDefined();
      expect(sig.metadata).toEqual(metadata);
      
      const result = await signingService.verifyDetached(data, sig);
      expect(result.valid).toBe(true);
      expect(result.details?.metadata).toEqual(metadata);
    });

    it('should export and import keys', () => {
      const publicHex = signingService.exportPublicKey();
      const privateHex = signingService.exportPrivateKey();
      
      expect(publicHex).toBeDefined();
      expect(privateHex).toBeDefined();
      
      const newService = new Ed25519SigningService();
      newService.importFromHex(publicHex!, privateHex!);
      
      expect(newService.exportPublicKey()).toBe(publicHex);
    });

    it('should handle quick sign/verify functions', async () => {
      const privateKey = new Uint8Array(32);
      crypto.getRandomValues(privateKey);
      
      const data = new TextEncoder().encode('Quick message');
      const signature = await quickSign(data, privateKey);
      
      expect(signature.algorithm).toBe('Ed25519');
      const valid = await quickVerify(data, signature);
      expect(valid).toBe(true);
    });
  });

  describe('Audit Trail Manager', () => {
    let auditManager: AuditTrailManager;
    
    beforeEach(() => {
      const config = createDefaultConfig();
      auditManager = new AuditTrailManager(config, signingService);
    });
    
    afterEach(() => {
      auditManager.destroy();
    });

    it('should record audit entries', async () => {
      const entry = await auditManager.recordAudit(
        'user123',
        'CREATE_FILE',
        'file://test.txt',
        { size: 1024, type: 'text/plain' }
      );
      
      expect(entry.actor).toBe('user123');
      expect(entry.action).toBe('CREATE_FILE');
      expect(entry.resource).toBe('file://test.txt');
      expect(entry.details.size).toBe(1024);
      expect(entry.signature).toBeDefined();
    });

    it('should query audit entries by various filters', async () => {
      await auditManager.recordAudit('alice', 'CREATE', 'file1', {});
      await auditManager.recordAudit('bob', 'UPDATE', 'file2', {});
      await auditManager.recordAudit('alice', 'DELETE', 'file3', {});
      
      const aliceAudits = auditManager.queryAudits({ actor: 'alice' });
      expect(aliceAudits).toHaveLength(2);
      
      const createAudits = auditManager.queryAudits({ action: 'CREATE' });
      expect(createAudits).toHaveLength(1);
      
      const file2Audits = auditManager.queryAudits({ resource: 'file2' });
      expect(file2Audits).toHaveLength(1);
    });

    it('should verify audit signatures', async () => {
      const entry = await auditManager.recordAudit(
        'user',
        'ACTION',
        'resource',
        {}
      );
      
      const valid = await auditManager.verifyAudit(entry);
      expect(valid).toBe(true);
      
      // Tamper with entry
      entry.actor = 'hacker';
      const invalid = await auditManager.verifyAudit(entry);
      expect(invalid).toBe(false);
    });

    it('should export and import audit trails', async () => {
      await auditManager.recordAudit('user1', 'CREATE', 'res1', { data: 'test' });
      await auditManager.recordAudit('user2', 'UPDATE', 'res2', { data: 'test2' });
      
      const exported = auditManager.exportAuditTrail('json');
      const entries = JSON.parse(exported);
      expect(entries).toHaveLength(2);
      
      const newManager = new AuditTrailManager(createDefaultConfig());
      const imported = await newManager.importAuditTrail(exported, 'json');
      expect(imported).toBe(2);
      
      const stats = newManager.getStatistics();
      expect(stats.totalEntries).toBe(2);
      expect(stats.uniqueActors).toBe(2);
    });

    it('should export audit trail as CSV', async () => {
      await auditManager.recordAudit('user', 'ACTION', 'resource', { key: 'value' });
      
      const csv = auditManager.exportAuditTrail('csv');
      expect(csv).toContain('ID,Timestamp,Actor,Action,Resource');
      expect(csv).toContain('user');
      expect(csv).toContain('ACTION');
    });

    it('should get audit statistics', async () => {
      await auditManager.recordAudit('alice', 'CREATE', 'file1', {});
      await auditManager.recordAudit('bob', 'UPDATE', 'file2', {});
      await auditManager.recordAudit('alice', 'CREATE', 'file3', {});
      
      const stats = auditManager.getStatistics();
      expect(stats.totalEntries).toBe(3);
      expect(stats.uniqueActors).toBe(2);
      expect(stats.uniqueResources).toBe(3);
      expect(stats.actionCounts.CREATE).toBe(2);
      expect(stats.actionCounts.UPDATE).toBe(1);
    });
  });

  describe('Chain of Custody Manager', () => {
    let custodyManager: ChainOfCustodyManager;
    
    beforeEach(() => {
      custodyManager = new ChainOfCustodyManager(signingService);
    });

    it('should create chain of custody', async () => {
      const contentHash = 'abc123';
      const chain = await custodyManager.createChain(
        contentHash,
        'owner1',
        { location: 'storage1' }
      );
      
      expect(chain.contentHash).toBe(contentHash);
      expect(chain.currentCustodian).toBe('owner1');
      expect(chain.chain).toHaveLength(1);
      expect(chain.chain[0].from).toBe('GENESIS');
      expect(chain.chain[0].to).toBe('owner1');
    });

    it('should transfer custody', async () => {
      const chain = await custodyManager.createChain('hash1', 'alice', {});
      
      const link = await custodyManager.transferCustody(
        chain.id,
        'bob',
        { reason: 'Transfer for processing' }
      );
      
      expect(link.from).toBe('alice');
      expect(link.to).toBe('bob');
      expect(link.metadata?.reason).toBe('Transfer for processing');
      
      const updated = custodyManager.getChain(chain.id);
      expect(updated?.currentCustodian).toBe('bob');
      expect(updated?.chain).toHaveLength(2);
    });

    it('should seal chains', async () => {
      const chain = await custodyManager.createChain('hash1', 'owner', {});
      
      custodyManager.sealChain(chain.id);
      const sealed = custodyManager.getChain(chain.id);
      expect(sealed?.isSealed).toBe(true);
      
      // Should not allow transfers after sealing
      await expect(
        custodyManager.transferCustody(chain.id, 'newowner', {})
      ).rejects.toThrow('sealed');
    });

    it('should verify chain integrity', async () => {
      const chain = await custodyManager.createChain('hash1', 'alice', {});
      await custodyManager.transferCustody(chain.id, 'bob', {});
      await custodyManager.transferCustody(chain.id, 'charlie', {});
      
      const result = await custodyManager.verifyChain(chain.id);
      expect(result.valid).toBe(true);
      expect(result.details?.linkCount).toBe(3);
      expect(result.details?.currentCustodian).toBe('charlie');
    });

    it('should detect chain tampering', async () => {
      const chain = await custodyManager.createChain('hash1', 'alice', {});
      await custodyManager.transferCustody(chain.id, 'bob', {});
      
      // Tamper with chain
      const tampered = custodyManager.getChain(chain.id);
      if (tampered) {
        tampered.chain[1].from = 'hacker';
      }
      
      const result = await custodyManager.verifyChain(chain.id);
      expect(result.valid).toBe(false);
      expect(result.errors).toBeDefined();
    });

    it('should get custody history', async () => {
      const chain = await custodyManager.createChain('hash1', 'alice', {});
      await custodyManager.transferCustody(chain.id, 'bob', {});
      await custodyManager.transferCustody(chain.id, 'charlie', {});
      
      const history = custodyManager.getCustodyHistory(chain.id);
      expect(history).toHaveLength(3);
      expect(history[0].to).toBe('alice');
      expect(history[1].to).toBe('bob');
      expect(history[2].to).toBe('charlie');
      
      history.forEach(h => {
        expect(h.timestamp).toBeInstanceOf(Date);
        expect(h.duration).toBeGreaterThan(0);
      });
    });

    it('should find chains by custodian', async () => {
      await custodyManager.createChain('hash1', 'alice', {});
      await custodyManager.createChain('hash2', 'bob', {});
      const chain3 = await custodyManager.createChain('hash3', 'alice', {});
      await custodyManager.transferCustody(chain3.id, 'bob', {});
      
      const aliceChains = custodyManager.findChainsByCustodian('alice');
      expect(aliceChains).toHaveLength(2);
      
      const bobChains = custodyManager.findChainsByCustodian('bob');
      expect(bobChains).toHaveLength(2);
    });

    it('should export and import chains', async () => {
      const chain = await custodyManager.createChain('hash1', 'owner', {});
      await custodyManager.transferCustody(chain.id, 'newowner', {});
      
      const exported = custodyManager.exportChain(chain.id);
      expect(exported).toBeDefined();
      
      const newManager = new ChainOfCustodyManager(signingService);
      const imported = await newManager.importChain(exported!);
      expect(imported.id).toBe(chain.id);
      expect(imported.chain).toHaveLength(2);
      
      const verified = await newManager.verifyChain(imported.id);
      expect(verified.valid).toBe(true);
    });
  });

  describe('Provenance Manager Integration', () => {
    it('should create complete provenance records', async () => {
      const record = await manager.createProvenance(
        content,
        'user123',
        ProvenanceAction.CREATE,
        { filename: 'test.txt', size: content.length }
      );
      
      expect(record.contentHash).toBeDefined();
      expect(record.actor).toBe('user123');
      expect(record.action).toBe(ProvenanceAction.CREATE);
      expect(record.signature).toBeDefined();
      expect(record.metadata.filename).toBe('test.txt');
    });

    it('should create linked provenance chains', async () => {
      const record1 = await manager.createProvenance(
        content,
        'user1',
        ProvenanceAction.CREATE,
        {}
      );
      
      const modified = new TextEncoder().encode('Modified content');
      const record2 = await manager.createProvenance(
        modified,
        'user2',
        ProvenanceAction.UPDATE,
        { version: 2 },
        record1.id
      );
      
      expect(record2.previousHash).toBeDefined();
      
      const chain = manager.getProvenanceChain(record1.id);
      expect(chain).toHaveLength(2);
    });

    it('should verify provenance records', async () => {
      const record = await manager.createProvenance(
        content,
        'user',
        ProvenanceAction.CREATE,
        {}
      );
      
      const result = await manager.verifyProvenance(record.id);
      expect(result.valid).toBe(true);
    });

    it('should verify content against provenance', async () => {
      const record = await manager.createProvenance(
        content,
        'user',
        ProvenanceAction.CREATE,
        {}
      );
      
      const result = await manager.verifyContent(content, record.id);
      expect(result.valid).toBe(true);
      
      const wrongContent = new TextEncoder().encode('Wrong content');
      const wrongResult = await manager.verifyContent(wrongContent, record.id);
      expect(wrongResult.valid).toBe(false);
      expect(wrongResult.errors).toBeDefined();
    });

    it('should create timestamp proofs', async () => {
      const record = await manager.createProvenance(
        content,
        'user',
        ProvenanceAction.CREATE,
        {}
      );
      
      const proof = await manager.createTimestampProof(record.id);
      expect(proof.timestamp).toBeDefined();
      expect(proof.hash).toBeDefined();
      expect(proof.nonce).toBeDefined();
      expect(proof.proof).toBeDefined();
      
      const valid = await manager.verifyTimestampProof(proof);
      expect(valid).toBe(true);
    });

    it('should handle certificates when required', async () => {
      const certManager = await createProvenanceSystem({
        requireCertificates: true
      });
      
      // Should fail without certificate
      await expect(
        certManager.createProvenance(
          content,
          'user',
          ProvenanceAction.CREATE,
          {}
        )
      ).rejects.toThrow('No certificate found');
      
      certManager.destroy();
    });

    it('should export provenance data', () => {
      const exported = manager.exportProvenance('json');
      const data = JSON.parse(exported);
      
      expect(data.records).toBeDefined();
      expect(data.chains).toBeDefined();
      expect(data.audits).toBeDefined();
    });

    it('should export as JSON-LD', () => {
      const exported = manager.exportProvenance('jsonld');
      const data = JSON.parse(exported);
      
      expect(data['@context']).toBeDefined();
      expect(data['@type']).toBe('tcode:ProvenanceBundle');
    });

    it('should provide comprehensive statistics', async () => {
      await manager.createProvenance(content, 'user1', ProvenanceAction.CREATE, {});
      await manager.createProvenance(content, 'user2', ProvenanceAction.UPDATE, {});
      
      const stats = manager.getStatistics();
      expect(stats.totalRecords).toBe(2);
      expect(stats.uniqueContent).toBe(1);
      expect(stats.actorCount.size).toBe(2);
      expect(stats.actionCounts.CREATE).toBe(1);
      expect(stats.actionCounts.UPDATE).toBe(1);
      expect(stats.auditStats).toBeDefined();
      expect(stats.custodyStats).toBeDefined();
    });
  });

  describe('Performance and Security', () => {
    it('should handle concurrent signing operations', async () => {
      const operations = Array.from({ length: 100 }, async (_, i) => {
        const data = new TextEncoder().encode(`Message ${i}`);
        const sig = await signingService.sign(data);
        const result = await signingService.verify(data, sig);
        return result.valid;
      });
      
      const results = await Promise.all(operations);
      expect(results.every(r => r === true)).toBe(true);
    });

    it('should resist timing attacks', async () => {
      const data = new TextEncoder().encode('Secret message');
      const signature = await signingService.sign(data);
      
      const timings: number[] = [];
      
      for (let i = 0; i < 100; i++) {
        const wrongData = new TextEncoder().encode(`Wrong ${i}`);
        const start = performance.now();
        await signingService.verify(wrongData, signature);
        const end = performance.now();
        timings.push(end - start);
      }
      
      // Timing variance should be minimal
      const avg = timings.reduce((a, b) => a + b, 0) / timings.length;
      const variance = timings.reduce((sum, t) => sum + Math.pow(t - avg, 2), 0) / timings.length;
      expect(Math.sqrt(variance)).toBeLessThan(avg * 0.5); // Less than 50% std deviation
    });

    it('should handle large content efficiently', async () => {
      const largeContent = new Uint8Array(1024 * 1024); // 1MB
      crypto.getRandomValues(largeContent);
      
      const start = performance.now();
      const record = await manager.createProvenance(
        largeContent,
        'user',
        ProvenanceAction.CREATE,
        {}
      );
      const end = performance.now();
      
      expect(record).toBeDefined();
      expect(end - start).toBeLessThan(1000); // Less than 1 second
    });

    it('should validate all inputs', async () => {
      const invalidSignature = {
        algorithm: 'RSA' as any, // Wrong algorithm
        publicKey: new Uint8Array(32),
        signature: new Uint8Array(64),
        timestamp: Date.now()
      };
      
      const result = await signingService.verify(content, invalidSignature);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Unsupported algorithm: RSA');
    });
  });

  describe('Error Handling', () => {
    it('should handle missing private key', async () => {
      const publicOnly = new Ed25519SigningService();
      const publicKey = new Uint8Array(32);
      crypto.getRandomValues(publicKey);
      publicOnly.importKeyPair(publicKey);
      
      await expect(
        publicOnly.sign(content)
      ).rejects.toThrow('No private key available');
    });

    it('should handle invalid chain transfers', async () => {
      await expect(
        custodyManager.transferCustody('invalid-id', 'newowner', {})
      ).rejects.toThrow('not found');
    });

    it('should handle duplicate chains', async () => {
      const custodyManager = new ChainOfCustodyManager(signingService);
      await custodyManager.createChain('hash1', 'owner', {});
      
      await expect(
        custodyManager.createChain('hash1', 'owner2', {})
      ).rejects.toThrow('already exists');
    });
  });
});
