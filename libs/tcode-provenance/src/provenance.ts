/**
 * @fileoverview Main provenance manager that integrates all provenance components
 * @module @forge/tcode-provenance/provenance
 */

import { randomBytes } from 'crypto';
import { EventEmitter } from 'events';
import {
  ProvenanceRecord,
  ProvenanceRecordSchema,
  ProvenanceAction,
  ProvenanceConfig,
  Certificate,
  VerificationResult,
  TimestampProof,
  TimestampProofSchema
} from './types';
import { Ed25519SigningService } from './crypto';
import { AuditTrailManager } from './audit';
import { ChainOfCustodyManager } from './chain';
import { Blake3HashProvider } from '@forge/tcode-core';

/**
 * Main provenance manager for comprehensive content tracking
 */
export class ProvenanceManager extends EventEmitter {
  private records: Map<string, ProvenanceRecord> = new Map();
  private recordsByContent: Map<string, Set<string>> = new Map();
  private recordChains: Map<string, string[]> = new Map(); // Linked records
  
  private signingService: Ed25519SigningService;
  private auditManager: AuditTrailManager;
  private custodyManager: ChainOfCustodyManager;
  private hashProvider: Blake3HashProvider;
  private config: ProvenanceConfig;

  constructor(
    config: ProvenanceConfig,
    signingService?: Ed25519SigningService,
    hashProvider?: Blake3HashProvider
  ) {
    super();
    this.config = config;
    
    // Initialize services
    this.signingService = signingService || new Ed25519SigningService();
    this.hashProvider = hashProvider || new Blake3HashProvider();
    this.auditManager = new AuditTrailManager(config, this.signingService);
    this.custodyManager = new ChainOfCustodyManager(this.signingService);
    
    // Forward events
    this.auditManager.on('audit', (entry) => this.emit('audit', entry));
    this.custodyManager.on('chain-created', (chain) => this.emit('chain-created', chain));
    this.custodyManager.on('custody-transferred', (transfer) => 
      this.emit('custody-transferred', transfer)
    );
  }

  /**
   * Initialize the provenance system with a key pair
   */
  async initialize(): Promise<void> {
    // Generate key pair if not already present
    const keyPair = await this.signingService.generateKeyPair();
    
    // Create self-signed certificate if required
    if (this.config.requireCertificates) {
      const cert = await this.signingService.createCertificate(
        'ProvenanceSystem',
        365
      );
      this.emit('initialized', { keyPair, certificate: cert });
    } else {
      this.emit('initialized', { keyPair });
    }
  }

  /**
   * Create a provenance record for content
   */
  async createProvenance(
    content: Uint8Array,
    actor: string,
    action: ProvenanceAction,
    metadata: Record<string, any> = {},
    previousId?: string
  ): Promise<ProvenanceRecord> {
    // Calculate content hash
    const contentHash = await this.hashProvider.hash(content);
    const id = this.generateId();
    const timestamp = Date.now();
    
    // Get previous hash if continuing a chain
    let previousHash: string | undefined;
    if (previousId) {
      const prevRecord = this.records.get(previousId);
      if (prevRecord) {
        previousHash = await this.calculateRecordHash(prevRecord);
      }
    }
    
    // Get actor's certificate if required
    let certificate: Certificate | undefined;
    if (this.config.requireCertificates) {
      const certs = this.signingService.listCertificates();
      certificate = certs.find(c => c.subject === actor);
      if (!certificate) {
        throw new Error(`No certificate found for actor ${actor}`);
      }
    }
    
    // Sign the provenance data
    const recordData = this.encodeRecordData({
      id,
      contentHash,
      previousHash,
      timestamp,
      actor,
      action,
      metadata
    });
    const signature = await this.signingService.sign(recordData);
    
    const record: ProvenanceRecord = {
      id,
      contentHash,
      previousHash,
      timestamp,
      actor,
      action,
      metadata,
      signature,
      certificate
    };
    
    // Validate and store
    const validated = ProvenanceRecordSchema.parse(record);
    this.records.set(id, validated);
    
    // Index by content
    if (!this.recordsByContent.has(contentHash)) {
      this.recordsByContent.set(contentHash, new Set());
    }
    this.recordsByContent.get(contentHash)!.add(id);
    
    // Track chain if continuing
    if (previousId) {
      if (!this.recordChains.has(previousId)) {
        this.recordChains.set(previousId, []);
      }
      this.recordChains.get(previousId)!.push(id);
    }
    
    // Record in audit trail
    if (this.config.enableAuditTrail) {
      await this.auditManager.recordAudit(
        actor,
        `PROVENANCE_${action}`,
        contentHash,
        { provenanceId: id, ...metadata },
        id
      );
    }
    
    // Create chain of custody if needed
    if (this.config.enableChainOfCustody && action === ProvenanceAction.CREATE) {
      await this.custodyManager.createChain(contentHash, actor, metadata);
    }
    
    this.emit('provenance-created', validated);
    return validated;
  }

  /**
   * Verify a provenance record
   */
  async verifyProvenance(recordId: string): Promise<VerificationResult> {
    const record = this.records.get(recordId);
    if (!record) {
      return {
        valid: false,
        timestamp: Date.now(),
        errors: [`Record ${recordId} not found`]
      };
    }
    
    const errors: string[] = [];
    const warnings: string[] = [];
    
    // Verify signature
    const recordData = this.encodeRecordData({
      id: record.id,
      contentHash: record.contentHash,
      previousHash: record.previousHash,
      timestamp: record.timestamp,
      actor: record.actor,
      action: record.action,
      metadata: record.metadata
    });
    
    const signResult = await this.signingService.verify(recordData, record.signature);
    if (!signResult.valid) {
      errors.push('Invalid signature');
      errors.push(...(signResult.errors || []));
    }
    
    // Verify certificate if present
    if (record.certificate) {
      const certResult = await this.signingService.verifyCertificate(record.certificate);
      if (!certResult.valid) {
        errors.push('Invalid certificate');
        errors.push(...(certResult.errors || []));
      }
      if (certResult.warnings) {
        warnings.push(...certResult.warnings);
      }
    } else if (this.config.requireCertificates) {
      errors.push('Missing required certificate');
    }
    
    // Verify chain continuity if part of a chain
    if (record.previousHash) {
      const prevRecords = Array.from(this.records.values())
        .filter(r => r.id !== record.id);
      
      let foundPrevious = false;
      for (const prevRecord of prevRecords) {
        const prevHash = await this.calculateRecordHash(prevRecord);
        if (prevHash === record.previousHash) {
          foundPrevious = true;
          
          // Check temporal order
          if (prevRecord.timestamp >= record.timestamp) {
            errors.push('Invalid temporal order in chain');
          }
          break;
        }
      }
      
      if (!foundPrevious) {
        warnings.push('Previous record in chain not found');
      }
    }
    
    return {
      valid: errors.length === 0,
      timestamp: Date.now(),
      errors: errors.length > 0 ? errors : undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
      details: {
        recordId: record.id,
        contentHash: record.contentHash,
        actor: record.actor,
        action: record.action,
        hasChain: !!record.previousHash
      }
    };
  }

  /**
   * Verify content against its provenance
   */
  async verifyContent(
    content: Uint8Array,
    recordId?: string
  ): Promise<VerificationResult> {
    const contentHash = await this.hashProvider.hash(content);
    
    // If specific record ID provided
    if (recordId) {
      const record = this.records.get(recordId);
      if (!record) {
        return {
          valid: false,
          timestamp: Date.now(),
          errors: [`Record ${recordId} not found`]
        };
      }
      
      if (record.contentHash !== contentHash) {
        return {
          valid: false,
          timestamp: Date.now(),
          errors: [`Content hash mismatch: expected ${record.contentHash}, got ${contentHash}`]
        };
      }
      
      return this.verifyProvenance(recordId);
    }
    
    // Find all records for this content
    const recordIds = this.recordsByContent.get(contentHash);
    if (!recordIds || recordIds.size === 0) {
      return {
        valid: false,
        timestamp: Date.now(),
        errors: [`No provenance records found for content hash ${contentHash}`]
      };
    }
    
    // Verify all records
    const results: VerificationResult[] = [];
    for (const id of recordIds) {
      results.push(await this.verifyProvenance(id));
    }
    
    // Aggregate results
    const allValid = results.every(r => r.valid);
    const allErrors = results.flatMap(r => r.errors || []);
    const allWarnings = results.flatMap(r => r.warnings || []);
    
    return {
      valid: allValid,
      timestamp: Date.now(),
      errors: allErrors.length > 0 ? allErrors : undefined,
      warnings: allWarnings.length > 0 ? allWarnings : undefined,
      details: {
        contentHash,
        recordCount: recordIds.size,
        validCount: results.filter(r => r.valid).length
      }
    };
  }

  /**
   * Create a timestamp proof for a record
   */
  async createTimestampProof(recordId: string): Promise<TimestampProof> {
    const record = this.records.get(recordId);
    if (!record) {
      throw new Error(`Record ${recordId} not found`);
    }
    
    const timestamp = Date.now();
    const hash = await this.calculateRecordHash(record);
    const nonce = randomBytes(8).toString('hex');
    const difficulty = 4; // Number of leading zeros required
    
    // Simple proof-of-work for timestamp
    let proof = '';
    let counter = 0;
    while (true) {
      const candidate = `${timestamp}:${hash}:${nonce}:${counter}`;
      const proofHash = await this.hashProvider.hash(
        new TextEncoder().encode(candidate)
      );
      
      if (proofHash.startsWith('0'.repeat(difficulty))) {
        proof = candidate;
        break;
      }
      counter++;
    }
    
    const timestampProof: TimestampProof = {
      timestamp,
      hash,
      nonce,
      difficulty,
      proof
    };
    
    // Validate and store
    const validated = TimestampProofSchema.parse(timestampProof);
    
    // Update record metadata
    record.metadata.timestampProof = validated;
    
    this.emit('timestamp-created', { recordId, proof: validated });
    return validated;
  }

  /**
   * Verify a timestamp proof
   */
  async verifyTimestampProof(proof: TimestampProof): Promise<boolean> {
    const proofHash = await this.hashProvider.hash(
      new TextEncoder().encode(proof.proof)
    );
    
    return proofHash.startsWith('0'.repeat(proof.difficulty));
  }

  /**
   * Get provenance record by ID
   */
  getRecord(id: string): ProvenanceRecord | undefined {
    return this.records.get(id);
  }

  /**
   * Get all records for content
   */
  getContentRecords(contentHash: string): ProvenanceRecord[] {
    const ids = this.recordsByContent.get(contentHash);
    if (!ids) return [];
    
    return Array.from(ids)
      .map(id => this.records.get(id))
      .filter(Boolean) as ProvenanceRecord[];
  }

  /**
   * Get provenance chain starting from a record
   */
  getProvenanceChain(recordId: string): ProvenanceRecord[] {
    const chain: ProvenanceRecord[] = [];
    const visited = new Set<string>();
    
    const traverse = (id: string) => {
      if (visited.has(id)) return;
      visited.add(id);
      
      const record = this.records.get(id);
      if (record) {
        chain.push(record);
        
        // Follow forward links
        const nextIds = this.recordChains.get(id);
        if (nextIds) {
          for (const nextId of nextIds) {
            traverse(nextId);
          }
        }
      }
    };
    
    traverse(recordId);
    return chain;
  }

  /**
   * Export provenance data
   */
  exportProvenance(format: 'json' | 'jsonld' = 'json'): string {
    const data = {
      records: Array.from(this.records.values()),
      chains: Array.from(this.custodyManager['chains'].values()),
      audits: this.auditManager.exportAuditTrail('json')
    };
    
    if (format === 'json') {
      return JSON.stringify(data, null, 2);
    }
    
    // JSON-LD format for semantic web compatibility
    const jsonld = {
      '@context': {
        '@vocab': 'https://w3.org/ns/prov#',
        'tcode': 'https://forge.dev/tcode#',
        'records': 'tcode:ProvenanceRecord',
        'chains': 'tcode:ChainOfCustody',
        'audits': 'tcode:AuditTrail'
      },
      '@type': 'tcode:ProvenanceBundle',
      ...data
    };
    
    return JSON.stringify(jsonld, null, 2);
  }

  /**
   * Get provenance statistics
   */
  getStatistics(): {
    totalRecords: number;
    uniqueContent: number;
    actorCount: Set<string>;
    actionCounts: Record<string, number>;
    chainedRecords: number;
    auditStats: any;
    custodyStats: any;
  } {
    const actors = new Set<string>();
    const actionCounts: Record<string, number> = {};
    let chainedRecords = 0;
    
    for (const record of this.records.values()) {
      actors.add(record.actor);
      actionCounts[record.action] = (actionCounts[record.action] || 0) + 1;
      if (record.previousHash) chainedRecords++;
    }
    
    return {
      totalRecords: this.records.size,
      uniqueContent: this.recordsByContent.size,
      actorCount: actors,
      actionCounts,
      chainedRecords,
      auditStats: this.auditManager.getStatistics(),
      custodyStats: this.custodyManager.getStatistics()
    };
  }

  /**
   * Calculate hash of a record
   */
  private async calculateRecordHash(record: ProvenanceRecord): Promise<string> {
    const data = JSON.stringify({
      id: record.id,
      contentHash: record.contentHash,
      previousHash: record.previousHash,
      timestamp: record.timestamp,
      actor: record.actor,
      action: record.action,
      metadata: record.metadata
    });
    return this.hashProvider.hash(new TextEncoder().encode(data));
  }

  /**
   * Encode record data for signing
   */
  private encodeRecordData(
    record: Omit<ProvenanceRecord, 'signature' | 'certificate'>
  ): Uint8Array {
    const data = JSON.stringify({
      id: record.id,
      contentHash: record.contentHash,
      previousHash: record.previousHash,
      timestamp: record.timestamp,
      actor: record.actor,
      action: record.action,
      metadata: record.metadata
    });
    return new TextEncoder().encode(data);
  }

  /**
   * Generate a random ID
   */
  private generateId(): string {
    return randomBytes(16).toString('hex');
  }

  /**
   * Clear all data
   */
  clear(): void {
    this.records.clear();
    this.recordsByContent.clear();
    this.recordChains.clear();
    this.auditManager.clear();
    this.custodyManager.clear();
    this.emit('cleared');
  }

  /**
   * Destroy the manager
   */
  destroy(): void {
    this.auditManager.destroy();
    this.clear();
    this.removeAllListeners();
  }
}
