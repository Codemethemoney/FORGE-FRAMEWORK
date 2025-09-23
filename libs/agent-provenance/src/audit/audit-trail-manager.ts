/**
 * @fileoverview Audit trail manager for compliance and immutable logging
 * @module @forge/agent-provenance/audit
 * @description Manages immutable audit trails with sealing and compliance features
 */

import { v4 as uuidv4 } from 'uuid';
import * as crypto from 'crypto';
import { MerkleTree } from 'merkletreejs';
import { TCode, TCodeHash } from '@forge/tcode-core';
import {
  ProvenanceEntry,
  AuditTrail,
  ComplianceReport,
  ComplianceStandard,
  ComplianceControl,
  ComplianceFinding,
  Attestation,
  DigitalSignature,
  Actor,
  ProvenanceType,
  ProvenanceStatus
} from '../types';
import {
  AuditTrailError,
  SealedAuditTrailError,
  IntegrityError,
  SignatureError
} from '../errors';

/**
 * Configuration for audit trail manager
 */
export interface AuditTrailConfig {
  immutableStorage?: boolean;
  hashAlgorithm?: string;
  signatureAlgorithm?: string;
  compressionEnabled?: boolean;
  encryptionEnabled?: boolean;
  retentionDays?: number;
  complianceStandards?: ComplianceStandard[];
  autoSeal?: boolean;
  autoSealIntervalHours?: number;
}

/**
 * Audit trail manager implementation
 */
export class AuditTrailManager {
  private trails: Map<string, AuditTrail> = new Map();
  private merkleRoots: Map<string, string> = new Map();
  private signatures: Map<string, DigitalSignature[]> = new Map();
  private readonly config: Required<AuditTrailConfig>;
  private readonly tcode: TCode;
  private sealTimer?: NodeJS.Timer;

  constructor(config: AuditTrailConfig = {}) {
    this.config = {
      immutableStorage: config.immutableStorage ?? true,
      hashAlgorithm: config.hashAlgorithm ?? 'sha256',
      signatureAlgorithm: config.signatureAlgorithm ?? 'RSA-SHA256',
      compressionEnabled: config.compressionEnabled ?? false,
      encryptionEnabled: config.encryptionEnabled ?? false,
      retentionDays: config.retentionDays ?? 365,
      complianceStandards: config.complianceStandards ?? [],
      autoSeal: config.autoSeal ?? false,
      autoSealIntervalHours: config.autoSealIntervalHours ?? 24
    };
    
    this.tcode = new TCode();

    // Start auto-seal timer if enabled
    if (this.config.autoSeal) {
      this.startAutoSealTimer();
    }
  }

  /**
   * Create a new audit trail
   */
  async createAuditTrail(
    id?: string,
    complianceStandard?: ComplianceStandard
  ): Promise<AuditTrail> {
    const trailId = id ?? uuidv4();

    if (this.trails.has(trailId)) {
      throw new AuditTrailError(`Audit trail already exists: ${trailId}`);
    }

    const auditTrail: AuditTrail = {
      id: trailId,
      startDate: new Date(),
      entries: [],
      compliance: await this.createComplianceReport(complianceStandard),
      attestations: [],
      signatures: [],
      immutable: this.config.immutableStorage,
      sealed: false
    };

    this.trails.set(trailId, auditTrail);
    this.signatures.set(trailId, []);

    return auditTrail;
  }

  /**
   * Add entry to audit trail
   */
  async addEntry(
    trailId: string,
    entry: ProvenanceEntry
  ): Promise<void> {
    const trail = this.trails.get(trailId);

    if (!trail) {
      throw new AuditTrailError(`Audit trail not found: ${trailId}`);
    }

    if (trail.sealed) {
      throw new SealedAuditTrailError(trailId);
    }

    // Validate entry integrity
    await this.validateEntry(entry);

    // Add to trail
    trail.entries.push(entry);

    // Update compliance if needed
    if (this.config.complianceStandards.length > 0) {
      await this.updateCompliance(trail, entry);
    }

    // Update Merkle tree
    await this.updateMerkleTree(trailId);
  }

  /**
   * Add attestation to audit trail
   */
  async addAttestation(
    trailId: string,
    attestation: Attestation
  ): Promise<void> {
    const trail = this.trails.get(trailId);

    if (!trail) {
      throw new AuditTrailError(`Audit trail not found: ${trailId}`);
    }

    if (trail.sealed) {
      throw new SealedAuditTrailError(trailId);
    }

    // Validate attestation
    this.validateAttestation(attestation);

    // Add to trail
    trail.attestations.push(attestation);

    // Update compliance report
    await this.updateComplianceFromAttestation(trail, attestation);
  }

  /**
   * Seal an audit trail (make it immutable)
   */
  async sealAuditTrail(
    trailId: string,
    sealedBy: Actor
  ): Promise<DigitalSignature> {
    const trail = this.trails.get(trailId);

    if (!trail) {
      throw new AuditTrailError(`Audit trail not found: ${trailId}`);
    }

    if (trail.sealed) {
      throw new AuditTrailError(`Audit trail already sealed: ${trailId}`);
    }

    // Calculate final Merkle root
    const merkleRoot = await this.calculateMerkleRoot(trail);
    this.merkleRoots.set(trailId, merkleRoot);

    // Create signature
    const signature = await this.createSignature(
      merkleRoot,
      sealedBy
    );

    // Update trail
    trail.sealed = true;
    trail.sealedBy = sealedBy;
    trail.sealedAt = new Date();
    trail.endDate = new Date();
    trail.signatures.push(signature);

    // Store signature
    this.signatures.get(trailId)?.push(signature);

    return signature;
  }

  /**
   * Verify audit trail integrity
   */
  async verifyIntegrity(trailId: string): Promise<boolean> {
    const trail = this.trails.get(trailId);

    if (!trail) {
      throw new AuditTrailError(`Audit trail not found: ${trailId}`);
    }

    try {
      // Recalculate Merkle root
      const currentRoot = await this.calculateMerkleRoot(trail);
      
      // Compare with stored root if sealed
      if (trail.sealed) {
        const storedRoot = this.merkleRoots.get(trailId);
        if (!storedRoot || storedRoot !== currentRoot) {
          throw new IntegrityError(
            'Merkle root mismatch',
            storedRoot ?? '',
            currentRoot
          );
        }
      }

      // Verify signatures
      for (const signature of trail.signatures) {
        const isValid = await this.verifySignature(signature, currentRoot);
        if (!isValid) {
          throw new SignatureError('Signature verification failed');
        }
      }

      // Verify entry hashes
      for (const entry of trail.entries) {
        const entryHash = await this.calculateEntryHash(entry);
        if (entryHash !== entry.hash) {
          throw new IntegrityError(
            `Entry hash mismatch for ${entry.id}`,
            entry.hash,
            entryHash
          );
        }
      }

      return true;
    } catch (error) {
      if (error instanceof IntegrityError || error instanceof SignatureError) {
        return false;
      }
      throw error;
    }
  }

  /**
   * Generate compliance report for audit trail
   */
  async generateComplianceReport(
    trailId: string,
    standard: ComplianceStandard
  ): Promise<ComplianceReport> {
    const trail = this.trails.get(trailId);

    if (!trail) {
      throw new AuditTrailError(`Audit trail not found: ${trailId}`);
    }

    // Analyze trail for compliance
    const controls = await this.assessControls(trail, standard);
    const findings = await this.identifyFindings(trail, standard);
    const overallStatus = this.determineOverallStatus(controls, findings);

    const report: ComplianceReport = {
      id: uuidv4(),
      standard,
      version: '1.0',
      assessmentDate: new Date(),
      validUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days
      overallStatus,
      controls,
      findings,
      recommendations: this.generateRecommendations(findings)
    };

    // Sign the report if trail is sealed
    if (trail.sealed && trail.sealedBy) {
      report.signature = await this.createSignature(
        JSON.stringify(report),
        trail.sealedBy
      );
    }

    trail.compliance = report;

    return report;
  }

  /**
   * Query audit trail entries
   */
  async queryEntries(
    trailId: string,
    filter?: {
      types?: ProvenanceType[];
      actors?: string[];
      dateRange?: { start: Date; end: Date };
      statuses?: ProvenanceStatus[];
    }
  ): Promise<ProvenanceEntry[]> {
    const trail = this.trails.get(trailId);

    if (!trail) {
      throw new AuditTrailError(`Audit trail not found: ${trailId}`);
    }

    let entries = [...trail.entries];

    if (filter) {
      // Filter by type
      if (filter.types && filter.types.length > 0) {
        entries = entries.filter(e => filter.types!.includes(e.type));
      }

      // Filter by actors
      if (filter.actors && filter.actors.length > 0) {
        entries = entries.filter(e => filter.actors!.includes(e.actor.id));
      }

      // Filter by date range
      if (filter.dateRange) {
        entries = entries.filter(
          e => e.timestamp >= filter.dateRange!.start &&
               e.timestamp <= filter.dateRange!.end
        );
      }

      // Filter by status
      if (filter.statuses && filter.statuses.length > 0) {
        entries = entries.filter(e => filter.statuses!.includes(e.status));
      }
    }

    return entries;
  }

  /**
   * Export audit trail
   */
  async exportAuditTrail(
    trailId: string,
    format: 'json' | 'xml' | 'csv'
  ): Promise<string> {
    const trail = this.trails.get(trailId);

    if (!trail) {
      throw new AuditTrailError(`Audit trail not found: ${trailId}`);
    }

    switch (format) {
      case 'json':
        return this.exportToJSON(trail);
      case 'xml':
        return this.exportToXML(trail);
      case 'csv':
        return this.exportToCSV(trail);
      default:
        throw new AuditTrailError(`Unsupported export format: ${format}`);
    }
  }

  /**
   * Archive old audit trails
   */
  async archiveOldTrails(cutoffDate: Date): Promise<string[]> {
    const archivedIds: string[] = [];

    for (const [trailId, trail] of this.trails) {
      if (trail.endDate && trail.endDate < cutoffDate) {
        // Archive the trail (implementation depends on storage backend)
        await this.archiveTrail(trail);
        this.trails.delete(trailId);
        this.merkleRoots.delete(trailId);
        this.signatures.delete(trailId);
        archivedIds.push(trailId);
      }
    }

    return archivedIds;
  }

  /**
   * Merge multiple audit trails
   */
  async mergeTrails(
    trailIds: string[],
    newTrailId?: string
  ): Promise<AuditTrail> {
    const trails = trailIds
      .map(id => this.trails.get(id))
      .filter((t): t is AuditTrail => t !== undefined);

    if (trails.length !== trailIds.length) {
      throw new AuditTrailError('One or more audit trails not found');
    }

    // Check if any trail is sealed
    const sealedTrails = trails.filter(t => t.sealed);
    if (sealedTrails.length > 0) {
      throw new AuditTrailError(
        'Cannot merge sealed audit trails'
      );
    }

    // Create merged trail
    const mergedTrail: AuditTrail = {
      id: newTrailId ?? uuidv4(),
      startDate: new Date(
        Math.min(...trails.map(t => t.startDate.getTime()))
      ),
      entries: trails.flatMap(t => t.entries),
      compliance: await this.mergeComplianceReports(
        trails.map(t => t.compliance)
      ),
      attestations: trails.flatMap(t => t.attestations),
      signatures: [],
      immutable: this.config.immutableStorage,
      sealed: false
    };

    // Sort entries by timestamp
    mergedTrail.entries.sort(
      (a, b) => a.timestamp.getTime() - b.timestamp.getTime()
    );

    // Store merged trail
    this.trails.set(mergedTrail.id, mergedTrail);
    this.signatures.set(mergedTrail.id, []);

    // Delete original trails
    for (const trailId of trailIds) {
      this.trails.delete(trailId);
      this.merkleRoots.delete(trailId);
      this.signatures.delete(trailId);
    }

    return mergedTrail;
  }

  /**
   * Get audit trail statistics
   */
  async getStatistics(trailId: string): Promise<{
    totalEntries: number;
    typeDistribution: Record<ProvenanceType, number>;
    statusDistribution: Record<ProvenanceStatus, number>;
    actorDistribution: Record<string, number>;
    timespan: { start: Date; end: Date };
    complianceScore?: number;
  }> {
    const trail = this.trails.get(trailId);

    if (!trail) {
      throw new AuditTrailError(`Audit trail not found: ${trailId}`);
    }

    const typeDistribution = {} as Record<ProvenanceType, number>;
    const statusDistribution = {} as Record<ProvenanceStatus, number>;
    const actorDistribution = {} as Record<string, number>;

    for (const entry of trail.entries) {
      // Type distribution
      typeDistribution[entry.type] = 
        (typeDistribution[entry.type] ?? 0) + 1;

      // Status distribution
      statusDistribution[entry.status] = 
        (statusDistribution[entry.status] ?? 0) + 1;

      // Actor distribution
      actorDistribution[entry.actor.id] = 
        (actorDistribution[entry.actor.id] ?? 0) + 1;
    }

    // Calculate timespan
    const timestamps = trail.entries.map(e => e.timestamp.getTime());
    const timespan = timestamps.length > 0
      ? {
          start: new Date(Math.min(...timestamps)),
          end: new Date(Math.max(...timestamps))
        }
      : {
          start: trail.startDate,
          end: trail.endDate ?? new Date()
        };

    // Calculate compliance score if applicable
    let complianceScore: number | undefined;
    if (trail.compliance) {
      const implementedControls = trail.compliance.controls.filter(
        c => c.status === 'implemented'
      ).length;
      const totalControls = trail.compliance.controls.length;
      complianceScore = totalControls > 0
        ? (implementedControls / totalControls) * 100
        : 0;
    }

    return {
      totalEntries: trail.entries.length,
      typeDistribution,
      statusDistribution,
      actorDistribution,
      timespan,
      complianceScore
    };
  }

  /**
   * Private: Start auto-seal timer
   */
  private startAutoSealTimer(): void {
    const intervalMs = this.config.autoSealIntervalHours * 60 * 60 * 1000;

    this.sealTimer = setInterval(async () => {
      await this.autoSealTrails();
    }, intervalMs);
  }

  /**
   * Private: Auto-seal eligible trails
   */
  private async autoSealTrails(): Promise<void> {
    const systemActor: Actor = {
      id: 'system',
      type: 'system' as any,
      name: 'System Auto-Seal',
      metadata: {
        autoSeal: true,
        timestamp: new Date()
      }
    };

    for (const [trailId, trail] of this.trails) {
      if (!trail.sealed) {
        const age = Date.now() - trail.startDate.getTime();
        const ageHours = age / (60 * 60 * 1000);

        if (ageHours >= this.config.autoSealIntervalHours) {
          try {
            await this.sealAuditTrail(trailId, systemActor);
          } catch (error) {
            // Log error but continue with other trails
            console.error(
              `Failed to auto-seal trail ${trailId}:`,
              error
            );
          }
        }
      }
    }
  }

  /**
   * Private: Validate entry
   */
  private async validateEntry(entry: ProvenanceEntry): Promise<void> {
    // Check required fields
    if (!entry.id || !entry.type || !entry.timestamp || !entry.actor) {
      throw new AuditTrailError('Invalid entry: missing required fields');
    }

    // Validate hash
    const calculatedHash = await this.calculateEntryHash(entry);
    if (entry.hash && entry.hash !== calculatedHash) {
      throw new IntegrityError(
        'Entry hash mismatch',
        entry.hash,
        calculatedHash
      );
    }

    // Update hash if not present
    if (!entry.hash) {
      entry.hash = calculatedHash;
    }
  }

  /**
   * Private: Validate attestation
   */
  private validateAttestation(attestation: Attestation): void {
    if (!attestation.id || !attestation.standard || !attestation.requirement) {
      throw new AuditTrailError('Invalid attestation: missing required fields');
    }

    if (!attestation.attestedBy || !attestation.attestedAt) {
      throw new AuditTrailError('Attestation must include who and when');
    }

    // Check expiration
    if (attestation.expiresAt && attestation.expiresAt < new Date()) {
      throw new AuditTrailError('Attestation has expired');
    }
  }

  /**
   * Private: Calculate entry hash
   */
  private async calculateEntryHash(
    entry: ProvenanceEntry
  ): Promise<TCodeHash> {
    // Create deterministic string representation
    const data = {
      id: entry.id,
      type: entry.type,
      timestamp: entry.timestamp.toISOString(),
      actor: entry.actor.id,
      action: entry.action,
      description: entry.description,
      status: entry.status
    };

    const content = JSON.stringify(data);
    return await this.tcode.hash(content);
  }

  /**
   * Private: Calculate Merkle root
   */
  private async calculateMerkleRoot(
    trail: AuditTrail
  ): Promise<string> {
    const leaves = await Promise.all(
      trail.entries.map(async entry => {
        const hash = await this.calculateEntryHash(entry);
        return Buffer.from(hash, 'hex');
      })
    );

    const tree = new MerkleTree(leaves, this.hashFunction, {
      sortPairs: true
    });

    return tree.getRoot().toString('hex');
  }

  /**
   * Private: Hash function for Merkle tree
   */
  private hashFunction = (data: Buffer): Buffer => {
    return crypto
      .createHash(this.config.hashAlgorithm)
      .update(data)
      .digest();
  };

  /**
   * Private: Create digital signature
   */
  private async createSignature(
    data: string,
    signer: Actor
  ): Promise<DigitalSignature> {
    // In production, this would use real cryptographic signing
    // For now, we'll create a mock signature
    const sign = crypto.createSign(this.config.signatureAlgorithm);
    sign.update(data);
    
    // Mock private key (in production, retrieve from key management)
    const privateKey = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: {
        type: 'spki',
        format: 'pem'
      },
      privateKeyEncoding: {
        type: 'pkcs8',
        format: 'pem'
      }
    });

    const signature = sign.sign(privateKey.privateKey, 'hex');

    return {
      algorithm: this.config.signatureAlgorithm,
      signature,
      publicKey: privateKey.publicKey,
      signedBy: signer,
      signedAt: new Date(),
      verified: false
    };
  }

  /**
   * Private: Verify digital signature
   */
  private async verifySignature(
    signature: DigitalSignature,
    data: string
  ): Promise<boolean> {
    try {
      const verify = crypto.createVerify(signature.algorithm);
      verify.update(data);
      return verify.verify(signature.publicKey, signature.signature, 'hex');
    } catch (error) {
      return false;
    }
  }

  /**
   * Private: Create compliance report
   */
  private async createComplianceReport(
    standard?: ComplianceStandard
  ): Promise<ComplianceReport> {
    const reportStandard = standard ?? this.config.complianceStandards[0] ?? 
      ComplianceStandard.SOC2_TYPE_II;

    return {
      id: uuidv4(),
      standard: reportStandard,
      version: '1.0',
      assessmentDate: new Date(),
      overallStatus: 'partial',
      controls: [],
      findings: [],
      recommendations: []
    };
  }

  /**
   * Private: Update compliance from entry
   */
  private async updateCompliance(
    trail: AuditTrail,
    entry: ProvenanceEntry
  ): Promise<void> {
    // Check if entry affects compliance
    if (entry.type === ProvenanceType.COMPLIANCE_CHECK && entry.evidence) {
      // Update compliance report based on evidence
      for (const attestation of entry.evidence.attestations ?? []) {
        if (attestation.standard === trail.compliance.standard) {
          // Update or add control
          const control: ComplianceControl = {
            id: attestation.requirement,
            name: attestation.requirement,
            description: '',
            category: 'General',
            status: attestation.status === 'compliant' 
              ? 'implemented' 
              : attestation.status === 'partial'
              ? 'partial'
              : 'not_implemented',
            evidence: attestation.evidence
          };

          // Update existing or add new
          const index = trail.compliance.controls.findIndex(
            c => c.id === control.id
          );
          if (index >= 0) {
            trail.compliance.controls[index] = control;
          } else {
            trail.compliance.controls.push(control);
          }
        }
      }
    }
  }

  /**
   * Private: Update compliance from attestation
   */
  private async updateComplianceFromAttestation(
    trail: AuditTrail,
    attestation: Attestation
  ): Promise<void> {
    if (attestation.standard === trail.compliance.standard) {
      const control: ComplianceControl = {
        id: attestation.requirement,
        name: attestation.requirement,
        description: attestation.notes ?? '',
        category: 'Attestation',
        status: attestation.status === 'compliant' 
          ? 'implemented' 
          : attestation.status === 'partial'
          ? 'partial'
          : 'not_implemented',
        evidence: attestation.evidence
      };

      const index = trail.compliance.controls.findIndex(
        c => c.id === control.id
      );
      if (index >= 0) {
        trail.compliance.controls[index] = control;
      } else {
        trail.compliance.controls.push(control);
      }
    }
  }

  /**
   * Private: Assess controls for compliance
   */
  private async assessControls(
    trail: AuditTrail,
    standard: ComplianceStandard
  ): Promise<ComplianceControl[]> {
    // This would involve checking entries against standard requirements
    // For now, return existing controls or empty array
    if (trail.compliance.standard === standard) {
      return trail.compliance.controls;
    }
    return [];
  }

  /**
   * Private: Identify compliance findings
   */
  private async identifyFindings(
    trail: AuditTrail,
    standard: ComplianceStandard
  ): Promise<ComplianceFinding[]> {
    // This would involve analyzing entries for compliance issues
    // For now, return existing findings or empty array
    if (trail.compliance.standard === standard) {
      return trail.compliance.findings;
    }
    return [];
  }

  /**
   * Private: Determine overall compliance status
   */
  private determineOverallStatus(
    controls: ComplianceControl[],
    findings: ComplianceFinding[]
  ): 'compliant' | 'non_compliant' | 'partial' {
    const criticalFindings = findings.filter(f => f.severity === 'critical');
    if (criticalFindings.length > 0) {
      return 'non_compliant';
    }

    const implementedControls = controls.filter(
      c => c.status === 'implemented'
    ).length;
    const totalControls = controls.length;

    if (totalControls === 0) {
      return 'partial';
    }

    const complianceRate = implementedControls / totalControls;
    if (complianceRate >= 0.9) {
      return 'compliant';
    } else if (complianceRate >= 0.5) {
      return 'partial';
    }
    return 'non_compliant';
  }

  /**
   * Private: Generate recommendations
   */
  private generateRecommendations(
    findings: ComplianceFinding[]
  ): string[] {
    const recommendations: string[] = [];

    // Group findings by severity
    const critical = findings.filter(f => f.severity === 'critical');
    const high = findings.filter(f => f.severity === 'high');

    if (critical.length > 0) {
      recommendations.push(
        'Address critical findings immediately to ensure compliance'
      );
    }

    if (high.length > 0) {
      recommendations.push(
        'Prioritize high-severity findings for remediation within 30 days'
      );
    }

    // Add specific recommendations based on finding categories
    const categories = new Set(findings.map(f => f.controlId));
    for (const category of categories) {
      const categoryFindings = findings.filter(f => f.controlId === category);
      if (categoryFindings.length > 2) {
        recommendations.push(
          `Review and strengthen controls for ${category}`
        );
      }
    }

    return recommendations;
  }

  /**
   * Private: Merge compliance reports
   */
  private async mergeComplianceReports(
    reports: ComplianceReport[]
  ): Promise<ComplianceReport> {
    // Take the most recent report as base
    const baseReport = reports.sort(
      (a, b) => b.assessmentDate.getTime() - a.assessmentDate.getTime()
    )[0];

    // Merge controls and findings
    const mergedControls = new Map<string, ComplianceControl>();
    const mergedFindings = new Map<string, ComplianceFinding>();

    for (const report of reports) {
      for (const control of report.controls) {
        mergedControls.set(control.id, control);
      }
      for (const finding of report.findings) {
        mergedFindings.set(finding.id, finding);
      }
    }

    return {
      ...baseReport,
      id: uuidv4(),
      controls: Array.from(mergedControls.values()),
      findings: Array.from(mergedFindings.values()),
      assessmentDate: new Date()
    };
  }

  /**
   * Private: Archive trail
   */
  private async archiveTrail(trail: AuditTrail): Promise<void> {
    // Implementation depends on storage backend
    // Could write to S3, cold storage, etc.
    // For now, just log
    console.log(`Archiving trail ${trail.id}`);
  }

  /**
   * Private: Update Merkle tree
   */
  private async updateMerkleTree(trailId: string): Promise<void> {
    const trail = this.trails.get(trailId);
    if (trail && !trail.sealed) {
      const merkleRoot = await this.calculateMerkleRoot(trail);
      this.merkleRoots.set(trailId, merkleRoot);
    }
  }

  /**
   * Private: Export to JSON
   */
  private exportToJSON(trail: AuditTrail): string {
    return JSON.stringify(trail, null, 2);
  }

  /**
   * Private: Export to XML
   */
  private exportToXML(trail: AuditTrail): string {
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<AuditTrail>\n';
    xml += `  <id>${trail.id}</id>\n`;
    xml += `  <startDate>${trail.startDate.toISOString()}</startDate>\n`;
    
    if (trail.endDate) {
      xml += `  <endDate>${trail.endDate.toISOString()}</endDate>\n`;
    }

    xml += `  <sealed>${trail.sealed}</sealed>\n`;

    // Add entries
    xml += '  <entries>\n';
    for (const entry of trail.entries) {
      xml += '    <entry>\n';
      xml += `      <id>${entry.id}</id>\n`;
      xml += `      <type>${entry.type}</type>\n`;
      xml += `      <timestamp>${entry.timestamp.toISOString()}</timestamp>\n`;
      xml += `      <actor>${entry.actor.id}</actor>\n`;
      xml += `      <action>${this.escapeXML(entry.action)}</action>\n`;
      xml += `      <status>${entry.status}</status>\n`;
      xml += '    </entry>\n';
    }
    xml += '  </entries>\n';

    xml += '</AuditTrail>';
    return xml;
  }

  /**
   * Private: Export to CSV
   */
  private exportToCSV(trail: AuditTrail): string {
    const headers = [
      'ID',
      'Type',
      'Timestamp',
      'Actor',
      'Action',
      'Description',
      'Status'
    ];

    const rows = trail.entries.map(entry => [
      entry.id,
      entry.type,
      entry.timestamp.toISOString(),
      entry.actor.id,
      this.escapeCSV(entry.action),
      this.escapeCSV(entry.description),
      entry.status
    ]);

    return [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');
  }

  /**
   * Private: Escape XML special characters
   */
  private escapeXML(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  /**
   * Private: Escape CSV special characters
   */
  private escapeCSV(text: string): string {
    if (text.includes(',') || text.includes('"') || text.includes('\n')) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  }

  /**
   * Cleanup method
   */
  async cleanup(): Promise<void> {
    if (this.sealTimer) {
      clearInterval(this.sealTimer);
      this.sealTimer = undefined;
    }
  }
}

export default AuditTrailManager;
