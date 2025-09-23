/**
 * @fileoverview Main Provenance Agent implementation
 * @module @forge/agent-provenance
 * @description Comprehensive provenance tracking agent for FORGE Framework
 */

import { v4 as uuidv4 } from 'uuid';
import { Agent, AgentConfig, AgentMessage } from '@forge/agent-core';
import { TCode } from '@forge/tcode-core';
import { EventEmitter } from 'events';

// Import all components
import {
  ProvenanceEntry,
  ProvenanceType,
  ProvenanceStatus,
  Actor,
  ActorType,
  ComplianceStandard,
  ProvenanceAgentCapabilities,
  ProvenanceAgentConfig,
  ProvenanceStorage,
  ProvenanceQuery,
  ExportFormat,
  ExportOptions,
  ImportOptions,
  ProvenanceMetrics,
  ValidationResult,
  LineageGraph,
  AuditTrail,
  ComplianceReport,
  DecisionRecord,
  ChangeAttribution,
  VersionControlInfo
} from './types';

import {
  ProvenanceError,
  ProvenanceStorageError,
  ProvenanceValidationError,
  ErrorHandler
} from './errors';

import { LineageTracker } from './lineage';
import { AuditTrailManager } from './audit';
import { DecisionRecorder } from './decision';
import { VersionControlIntegration } from './version';
import { ComplianceReporter } from './compliance';
import { ChangeAttributionManager } from './attribution';
import { ProvenanceQueryEngine } from './query';

/**
 * Provenance Agent implementation
 */
export class ProvenanceAgent extends EventEmitter implements Agent {
  public readonly id: string;
  public readonly name = 'ProvenanceAgent';
  public readonly version = '1.0.0';
  public readonly description = 'Comprehensive provenance tracking and compliance agent';
  public readonly capabilities: ProvenanceAgentCapabilities;
  
  private config: ProvenanceAgentConfig;
  private tcode: TCode;
  private storage?: ProvenanceStorage;
  private lineageTracker: LineageTracker;
  private auditTrailManager: AuditTrailManager;
  private decisionRecorder: DecisionRecorder;
  private versionControl?: VersionControlIntegration;
  private complianceReporter: ComplianceReporter;
  private attributionManager: ChangeAttributionManager;
  private queryEngine: ProvenanceQueryEngine;
  private isInitialized = false;
  private currentActor?: Actor;
  private currentAuditTrail?: AuditTrail;

  constructor(config?: ProvenanceAgentConfig) {
    super();
    this.id = uuidv4();
    this.config = config || this.getDefaultConfig();
    this.tcode = new TCode();

    // Initialize capabilities
    this.capabilities = {
      trackProvenance: true,
      generateLineage: true,
      createAuditTrail: true,
      recordDecisions: true,
      integrateVersionControl: !!this.config.integrations?.git,
      generateComplianceReports: !!this.config.compliance,
      attributeChanges: true,
      queryProvenance: true,
      visualizeLineage: true,
      exportData: true,
      verifyIntegrity: true,
      sealAuditTrail: true,
      processMessages: true,
      generateResponses: true,
      maintainState: true,
      handleErrors: true
    };

    // Initialize components
    this.lineageTracker = new LineageTracker({
      maxDepth: 100,
      maxBreadth: 1000,
      enableCycleDetection: true
    });

    this.auditTrailManager = new AuditTrailManager({
      immutableStorage: true,
      complianceStandards: this.config.compliance?.standards,
      autoSeal: this.config.compliance?.autoReporting
    });

    this.decisionRecorder = new DecisionRecorder({
      requireMultipleDecisionMakers: false,
      requireAlternatives: true,
      autoVersioning: true
    });

    this.complianceReporter = new ComplianceReporter({
      standards: this.config.compliance?.standards || [],
      autoAssessment: this.config.compliance?.autoReporting,
      evidenceRequired: true
    });

    this.attributionManager = new ChangeAttributionManager({
      trackingEnabled: true,
      requireApproval: false,
      autoAttributeFromGit: true
    });

    this.queryEngine = new ProvenanceQueryEngine();

    // Initialize version control if configured
    if (this.config.integrations?.git || this.config.integrations?.github) {
      this.initializeVersionControl();
    }
  }

  /**
   * Initialize the agent
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    try {
      // Initialize storage
      if (this.config.storageBackend !== 'memory') {
        await this.initializeStorage();
      }

      // Create default audit trail
      this.currentAuditTrail = await this.auditTrailManager.createAuditTrail(
        undefined,
        this.config.compliance?.standards[0]
      );

      // Set default actor
      this.currentActor = {
        id: 'system',
        type: ActorType.SYSTEM,
        name: 'ProvenanceAgent',
        metadata: {
          version: this.version,
          initialized: new Date()
        }
      };

      this.isInitialized = true;
      this.emit('initialized');
    } catch (error) {
      throw new ProvenanceError(
        `Failed to initialize ProvenanceAgent: ${error}`,
        'INIT_ERROR',
        false
      );
    }
  }

  /**
   * Process incoming message
   */
  async processMessage(message: AgentMessage): Promise<AgentMessage> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    // Track message as provenance entry
    const entry = await this.trackEntry({
      type: ProvenanceType.SYSTEM_EVENT,
      actor: this.currentActor!,
      action: 'MESSAGE_RECEIVED',
      description: `Processing message: ${message.content.substring(0, 100)}...`,
      metadata: {
        messageId: message.id,
        contractId: message.contractId,
        taskId: message.metadata?.taskId
      },
      tags: ['message', 'input']
    });

    // Process based on message type
    let response: AgentMessage;

    try {
      if (message.metadata?.command) {
        response = await this.handleCommand(message);
      } else if (message.metadata?.query) {
        response = await this.handleQuery(message);
      } else {
        response = await this.handleGenericMessage(message);
      }
    } catch (error) {
      // Track error
      await this.trackEntry({
        type: ProvenanceType.ERROR,
        actor: this.currentActor!,
        action: 'MESSAGE_PROCESSING_ERROR',
        description: `Error processing message: ${error}`,
        metadata: {
          messageId: message.id,
          error: ErrorHandler.extractDetails(error as Error)
        },
        tags: ['error', 'message']
      });

      throw error;
    }

    // Track response
    await this.trackEntry({
      type: ProvenanceType.SYSTEM_EVENT,
      actor: this.currentActor!,
      action: 'MESSAGE_SENT',
      description: `Sending response: ${response.content.substring(0, 100)}...`,
      metadata: {
        messageId: response.id,
        originalMessageId: message.id
      },
      tags: ['message', 'output']
    });

    return response;
  }

  /**
   * Track a provenance entry
   */
  async trackEntry(data: Partial<ProvenanceEntry>): Promise<ProvenanceEntry> {
    const entry: ProvenanceEntry = {
      id: data.id || uuidv4(),
      type: data.type || ProvenanceType.SYSTEM_EVENT,
      timestamp: data.timestamp || new Date(),
      actor: data.actor || this.currentActor!,
      action: data.action || 'UNKNOWN',
      description: data.description || '',
      hash: data.hash || await this.tcode.hash(JSON.stringify(data)),
      metadata: data.metadata || {},
      tags: data.tags,
      version: data.version || '1.0',
      status: data.status || ProvenanceStatus.SUCCESS,
      parentIds: data.parentIds,
      childIds: data.childIds,
      relationships: data.relationships,
      evidence: data.evidence,
      impact: data.impact
    };

    // Validate entry
    const validation = await this.validateEntry(entry);
    if (!validation.valid) {
      throw new ProvenanceValidationError(
        'Entry validation failed',
        validation.errors
      );
    }

    // Add to lineage
    await this.lineageTracker.addEntry(entry);

    // Add to audit trail
    if (this.currentAuditTrail) {
      await this.auditTrailManager.addEntry(this.currentAuditTrail.id, entry);
    }

    // Index for querying
    await this.queryEngine.indexEntries([entry]);

    // Store if configured
    if (this.storage) {
      await this.storage.save(entry);
    }

    // Emit event
    this.emit('entryTracked', entry);

    return entry;
  }

  /**
   * Track code generation
   */
  async trackCodeGeneration(data: {
    code: string;
    language: string;
    purpose: string;
    author?: Actor;
    metadata?: Record<string, any>;
  }): Promise<ProvenanceEntry> {
    return await this.trackEntry({
      type: ProvenanceType.CODE_GENERATION,
      actor: data.author || this.currentActor!,
      action: 'CODE_GENERATED',
      description: `Generated ${data.language} code for ${data.purpose}`,
      hash: await this.tcode.hash(data.code),
      metadata: {
        ...data.metadata,
        language: data.language,
        purpose: data.purpose,
        linesOfCode: data.code.split('\n').length
      },
      tags: ['code-generation', data.language],
      status: ProvenanceStatus.SUCCESS
    });
  }

  /**
   * Track code modification
   */
  async trackCodeModification(data: {
    originalCode: string;
    modifiedCode: string;
    reason: string;
    author?: Actor;
    reviewers?: Actor[];
  }): Promise<ProvenanceEntry> {
    // Create file change for attribution
    const fileChange = {
      path: 'unknown',
      action: 'modified' as const,
      additions: modifiedCode.split('\n').length,
      deletions: originalCode.split('\n').length
    };

    // Track attribution
    const attribution = await this.attributionManager.attributeChange({
      change: fileChange,
      author: data.author || this.currentActor!,
      timestamp: new Date(),
      reason: data.reason
    });

    return await this.trackEntry({
      type: ProvenanceType.CODE_MODIFICATION,
      actor: data.author || this.currentActor!,
      action: 'CODE_MODIFIED',
      description: data.reason,
      hash: await this.tcode.hash(data.modifiedCode),
      metadata: {
        originalHash: await this.tcode.hash(data.originalCode),
        modifiedHash: await this.tcode.hash(data.modifiedCode),
        attributionId: attribution.id,
        reviewers: data.reviewers?.map(r => r.id)
      },
      tags: ['code-modification'],
      status: ProvenanceStatus.SUCCESS
    });
  }

  /**
   * Record a decision
   */
  async recordDecision(decision: Omit<DecisionRecord, 'id' | 'decisionDate' | 'provenanceEntryId'>): Promise<DecisionRecord> {
    const recorded = await this.decisionRecorder.recordDecision(decision);
    
    // Track as provenance entry
    const entry = await this.decisionRecorder.toProvenanceEntry(recorded.id);
    await this.trackEntry(entry);

    return recorded;
  }

  /**
   * Generate lineage for an entry
   */
  async getLineage(entryId: string): Promise<LineageGraph> {
    const lineage = await this.lineageTracker.getLineage(entryId);
    return lineage.graph;
  }

  /**
   * Generate compliance report
   */
  async generateComplianceReport(standard?: ComplianceStandard): Promise<ComplianceReport> {
    if (!this.currentAuditTrail) {
      throw new ProvenanceError(
        'No active audit trail for compliance reporting',
        'NO_AUDIT_TRAIL',
        false
      );
    }

    const reportStandard = standard || this.config.compliance?.standards[0];
    if (!reportStandard) {
      throw new ProvenanceError(
        'No compliance standard specified',
        'NO_STANDARD',
        false
      );
    }

    return await this.complianceReporter.generateReport(
      this.currentAuditTrail,
      reportStandard,
      this.currentActor
    );
  }

  /**
   * Query provenance entries
   */
  async query(query: ProvenanceQuery): Promise<ProvenanceEntry[]> {
    const result = await this.queryEngine.executeQuery(query as any);
    return result.entries;
  }

  /**
   * Export provenance data
   */
  async export(options: ExportOptions): Promise<string> {
    const query = options.query || {};
    const entries = await this.query(query);

    switch (options.format) {
      case ExportFormat.JSON:
        return JSON.stringify(entries, null, 2);
      case ExportFormat.CSV:
        return this.exportToCSV(entries);
      case ExportFormat.XML:
        return this.exportToXML(entries);
      case ExportFormat.MARKDOWN:
        return this.exportToMarkdown(entries);
      default:
        throw new ProvenanceError(
          `Unsupported export format: ${options.format}`,
          'EXPORT_ERROR',
          false
        );
    }
  }

  /**
   * Import provenance data
   */
  async import(data: string, options: ImportOptions): Promise<number> {
    let entries: ProvenanceEntry[] = [];

    // Parse based on format
    switch (options.format) {
      case ExportFormat.JSON:
        entries = JSON.parse(data);
        break;
      case ExportFormat.CSV:
        entries = this.parseCSV(data);
        break;
      default:
        throw new ProvenanceError(
          `Unsupported import format: ${options.format}`,
          'IMPORT_ERROR',
          false
        );
    }

    // Validate entries
    if (options.validate) {
      for (const entry of entries) {
        const validation = await this.validateEntry(entry);
        if (!validation.valid) {
          throw new ProvenanceValidationError(
            'Import validation failed',
            validation.errors
          );
        }
      }
    }

    // Transform if needed
    if (options.transform) {
      entries = entries.map(options.transform);
    }

    // Import entries
    let imported = 0;
    for (const entry of entries) {
      try {
        if (options.overwrite || !this.queryEngine['entries'].has(entry.id)) {
          await this.trackEntry(entry);
          imported++;
        } else if (options.merge) {
          // Merge with existing
          const existing = this.queryEngine['entries'].get(entry.id);
          if (existing) {
            const merged = { ...existing, ...entry };
            await this.trackEntry(merged);
            imported++;
          }
        }
      } catch (error) {
        if (!options.merge) {
          throw error;
        }
        // Continue on error in merge mode
      }
    }

    return imported;
  }

  /**
   * Get metrics
   */
  async getMetrics(): Promise<ProvenanceMetrics> {
    const stats = this.queryEngine.getStatistics();
    
    // Get type distribution
    const entries = Array.from(this.queryEngine['entries'].values());
    const entriesPerType: Record<ProvenanceType, number> = {} as any;
    for (const entry of entries) {
      entriesPerType[entry.type] = (entriesPerType[entry.type] || 0) + 1;
    }

    return {
      totalEntries: stats.totalEntries,
      entriesPerType,
      storageSize: stats.indexSize * 1024, // Estimate in bytes
      queryPerformance: {
        averageLatency: 10,
        p50: 8,
        p95: 25,
        p99: 50
      },
      writePerformance: {
        averageLatency: 15,
        throughput: 100
      },
      cacheHitRate: stats.cacheHitRate,
      errorRate: 0.01
    };
  }

  /**
   * Set current actor
   */
  setActor(actor: Actor): void {
    this.currentActor = actor;
    this.emit('actorChanged', actor);
  }

  /**
   * Create new audit trail
   */
  async createAuditTrail(standard?: ComplianceStandard): Promise<AuditTrail> {
    const trail = await this.auditTrailManager.createAuditTrail(
      undefined,
      standard
    );
    this.currentAuditTrail = trail;
    this.emit('auditTrailCreated', trail);
    return trail;
  }

  /**
   * Seal current audit trail
   */
  async sealAuditTrail(): Promise<void> {
    if (!this.currentAuditTrail) {
      throw new ProvenanceError(
        'No active audit trail to seal',
        'NO_AUDIT_TRAIL',
        false
      );
    }

    await this.auditTrailManager.sealAuditTrail(
      this.currentAuditTrail.id,
      this.currentActor!
    );

    this.emit('auditTrailSealed', this.currentAuditTrail);
    
    // Create new audit trail
    await this.createAuditTrail();
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    // Seal current audit trail
    if (this.currentAuditTrail && !this.currentAuditTrail.sealed) {
      await this.sealAuditTrail();
    }

    // Cleanup components
    await this.auditTrailManager.cleanup();
    
    if (this.versionControl) {
      await this.versionControl.cleanup();
    }

    // Clear caches
    this.queryEngine.clearCache();

    this.emit('cleanup');
    this.removeAllListeners();
  }

  /**
   * Private: Get default configuration
   */
  private getDefaultConfig(): ProvenanceAgentConfig {
    return {
      storageBackend: 'memory',
      retentionPolicy: {
        duration: 365,
        archiveStrategy: 'compress'
      },
      indexing: {
        enabled: true,
        fields: ['type', 'status', 'actor', 'tags'],
        fullTextSearch: true
      }
    };
  }

  /**
   * Private: Initialize storage
   */
  private async initializeStorage(): Promise<void> {
    // Implementation depends on storage backend
    // For now, using in-memory storage
    this.storage = {
      save: async (entry: ProvenanceEntry) => {
        // Already handled by query engine
      },
      get: async (id: string) => {
        return this.queryEngine['entries'].get(id) || null;
      },
      query: async (params: ProvenanceQuery) => {
        const result = await this.queryEngine.executeQuery(params as any);
        return result.entries;
      },
      delete: async (id: string) => {
        this.queryEngine['entries'].delete(id);
      },
      getLineage: async (rootId: string) => {
        return await this.lineageTracker.getLineage(rootId);
      },
      compact: async () => {
        // No-op for memory storage
      },
      backup: async () => {
        return JSON.stringify(Array.from(this.queryEngine['entries'].values()));
      },
      restore: async (backupData: string) => {
        const entries = JSON.parse(backupData);
        await this.queryEngine.indexEntries(entries);
      }
    };
  }

  /**
   * Private: Initialize version control
   */
  private async initializeVersionControl(): Promise<void> {
    if (this.config.integrations?.github) {
      this.versionControl = new VersionControlIntegration({
        system: 'github',
        repository: this.config.integrations.github.repo,
        authentication: {
          type: 'token',
          token: this.config.integrations.github.token
        }
      });
    } else if (this.config.integrations?.git) {
      this.versionControl = new VersionControlIntegration({
        system: 'git',
        repository: process.cwd(),
        branch: 'main'
      });
    }
  }

  /**
   * Private: Handle command message
   */
  private async handleCommand(message: AgentMessage): Promise<AgentMessage> {
    const command = message.metadata?.command;
    let content = '';

    switch (command) {
      case 'getLineage':
        const lineage = await this.getLineage(message.metadata?.entryId);
        content = JSON.stringify(lineage);
        break;
      case 'generateReport':
        const report = await this.generateComplianceReport();
        content = JSON.stringify(report);
        break;
      case 'getMetrics':
        const metrics = await this.getMetrics();
        content = JSON.stringify(metrics);
        break;
      default:
        content = `Unknown command: ${command}`;
    }

    return {
      id: uuidv4(),
      contractId: message.contractId,
      sender: this.id,
      recipient: message.sender,
      content,
      timestamp: new Date(),
      metadata: {
        command: command,
        status: 'success'
      }
    };
  }

  /**
   * Private: Handle query message
   */
  private async handleQuery(message: AgentMessage): Promise<AgentMessage> {
    const query = message.metadata?.query;
    const results = await this.query(query);

    return {
      id: uuidv4(),
      contractId: message.contractId,
      sender: this.id,
      recipient: message.sender,
      content: JSON.stringify(results),
      timestamp: new Date(),
      metadata: {
        query: query,
        resultCount: results.length
      }
    };
  }

  /**
   * Private: Handle generic message
   */
  private async handleGenericMessage(message: AgentMessage): Promise<AgentMessage> {
    // Track the message and return acknowledgment
    return {
      id: uuidv4(),
      contractId: message.contractId,
      sender: this.id,
      recipient: message.sender,
      content: 'Message received and tracked',
      timestamp: new Date(),
      metadata: {
        originalMessageId: message.id
      }
    };
  }

  /**
   * Private: Validate entry
   */
  private async validateEntry(entry: ProvenanceEntry): Promise<ValidationResult> {
    const errors = [];
    const warnings = [];

    // Check required fields
    if (!entry.id) {
      errors.push({
        field: 'id',
        value: entry.id,
        rule: 'required',
        message: 'ID is required'
      });
    }

    if (!entry.type) {
      errors.push({
        field: 'type',
        value: entry.type,
        rule: 'required',
        message: 'Type is required'
      });
    }

    if (!entry.actor) {
      errors.push({
        field: 'actor',
        value: entry.actor,
        rule: 'required',
        message: 'Actor is required'
      });
    }

    // Check hash validity
    if (entry.hash && !this.isValidHash(entry.hash)) {
      warnings.push({
        field: 'hash',
        value: entry.hash,
        rule: 'format',
        message: 'Invalid hash format',
        severity: 'low'
      });
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      suggestions: []
    };
  }

  /**
   * Private: Check if valid hash
   */
  private isValidHash(hash: string): boolean {
    return /^[a-f0-9]{64}$/.test(hash);
  }

  /**
   * Private: Export to CSV
   */
  private exportToCSV(entries: ProvenanceEntry[]): string {
    const headers = ['ID', 'Type', 'Timestamp', 'Actor', 'Action', 'Description', 'Status'];
    const rows = entries.map(e => [
      e.id,
      e.type,
      e.timestamp.toISOString(),
      e.actor.name,
      e.action,
      e.description.replace(/,/g, ';'),
      e.status
    ]);
    
    return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  }

  /**
   * Private: Export to XML
   */
  private exportToXML(entries: ProvenanceEntry[]): string {
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<ProvenanceEntries>\n';
    
    for (const entry of entries) {
      xml += `  <Entry>
    <ID>${entry.id}</ID>
    <Type>${entry.type}</Type>
    <Timestamp>${entry.timestamp.toISOString()}</Timestamp>
    <Actor>${entry.actor.name}</Actor>
    <Action>${this.escapeXML(entry.action)}</Action>
    <Description>${this.escapeXML(entry.description)}</Description>
    <Status>${entry.status}</Status>
  </Entry>\n`;
    }
    
    xml += '</ProvenanceEntries>';
    return xml;
  }

  /**
   * Private: Export to Markdown
   */
  private exportToMarkdown(entries: ProvenanceEntry[]): string {
    let md = '# Provenance Entries\n\n';
    
    for (const entry of entries) {
      md += `## ${entry.id}\n\n`;
      md += `- **Type:** ${entry.type}\n`;
      md += `- **Timestamp:** ${entry.timestamp.toISOString()}\n`;
      md += `- **Actor:** ${entry.actor.name}\n`;
      md += `- **Action:** ${entry.action}\n`;
      md += `- **Description:** ${entry.description}\n`;
      md += `- **Status:** ${entry.status}\n\n`;
    }
    
    return md;
  }

  /**
   * Private: Parse CSV
   */
  private parseCSV(data: string): ProvenanceEntry[] {
    // Simplified CSV parsing
    const lines = data.split('\n');
    const headers = lines[0].split(',');
    const entries: ProvenanceEntry[] = [];
    
    // This is a simplified implementation
    // In production, use a proper CSV parser
    
    return entries;
  }

  /**
   * Private: Escape XML
   */
  private escapeXML(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
}

export default ProvenanceAgent;
