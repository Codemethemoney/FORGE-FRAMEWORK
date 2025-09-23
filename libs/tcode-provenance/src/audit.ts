/**
 * @fileoverview Audit trail management system
 * @module @forge/tcode-provenance/audit
 */

import { randomBytes } from 'crypto';
import { EventEmitter } from 'events';
import {
  AuditEntry,
  AuditEntrySchema,
  CryptoSignature,
  ProvenanceConfig
} from './types';
import { Ed25519SigningService } from './crypto';

/**
 * Audit trail manager for tracking all system actions
 */
export class AuditTrailManager extends EventEmitter {
  private entries: Map<string, AuditEntry> = new Map();
  private entriesByResource: Map<string, Set<string>> = new Map();
  private entriesByActor: Map<string, Set<string>> = new Map();
  private signingService?: Ed25519SigningService;
  private config: ProvenanceConfig;
  private retentionTimer?: NodeJS.Timer;

  constructor(config: ProvenanceConfig, signingService?: Ed25519SigningService) {
    super();
    this.config = config;
    this.signingService = signingService;
    
    if (config.enableAuditTrail && config.auditRetentionDays > 0) {
      this.startRetentionCleaner();
    }
  }

  /**
   * Record an audit entry
   */
  async recordAudit(
    actor: string,
    action: string,
    resource: string,
    details: Record<string, any> = {},
    provenanceId?: string
  ): Promise<AuditEntry> {
    const id = this.generateId();
    const timestamp = Date.now();

    let signature: CryptoSignature | undefined;
    
    if (this.signingService && this.config.enableAuditTrail) {
      // Sign the audit entry
      const entryData = this.encodeAuditData({
        id,
        timestamp,
        actor,
        action,
        resource,
        details,
        provenanceId
      });
      signature = await this.signingService.sign(entryData);
    }

    const entry: AuditEntry = {
      id,
      timestamp,
      actor,
      action,
      resource,
      details,
      provenanceId,
      signature
    };

    // Validate and store
    const validated = AuditEntrySchema.parse(entry);
    this.entries.set(id, validated);

    // Index by resource
    if (!this.entriesByResource.has(resource)) {
      this.entriesByResource.set(resource, new Set());
    }
    this.entriesByResource.get(resource)!.add(id);

    // Index by actor
    if (!this.entriesByActor.has(actor)) {
      this.entriesByActor.set(actor, new Set());
    }
    this.entriesByActor.get(actor)!.add(id);

    // Emit event
    this.emit('audit', validated);

    return validated;
  }

  /**
   * Get audit entries for a resource
   */
  getResourceAudits(resource: string): AuditEntry[] {
    const ids = this.entriesByResource.get(resource);
    if (!ids) return [];
    
    return Array.from(ids)
      .map(id => this.entries.get(id))
      .filter(Boolean) as AuditEntry[];
  }

  /**
   * Get audit entries by actor
   */
  getActorAudits(actor: string): AuditEntry[] {
    const ids = this.entriesByActor.get(actor);
    if (!ids) return [];
    
    return Array.from(ids)
      .map(id => this.entries.get(id))
      .filter(Boolean) as AuditEntry[];
  }

  /**
   * Get audit entry by ID
   */
  getAudit(id: string): AuditEntry | undefined {
    return this.entries.get(id);
  }

  /**
   * Query audit entries
   */
  queryAudits(filter: {
    actor?: string;
    action?: string;
    resource?: string;
    startTime?: number;
    endTime?: number;
    limit?: number;
  }): AuditEntry[] {
    let results: AuditEntry[] = Array.from(this.entries.values());

    if (filter.actor) {
      results = results.filter(e => e.actor === filter.actor);
    }
    if (filter.action) {
      results = results.filter(e => e.action === filter.action);
    }
    if (filter.resource) {
      results = results.filter(e => e.resource === filter.resource);
    }
    if (filter.startTime) {
      results = results.filter(e => e.timestamp >= filter.startTime!);
    }
    if (filter.endTime) {
      results = results.filter(e => e.timestamp <= filter.endTime!);
    }

    // Sort by timestamp descending
    results.sort((a, b) => b.timestamp - a.timestamp);

    if (filter.limit) {
      results = results.slice(0, filter.limit);
    }

    return results;
  }

  /**
   * Verify an audit entry's signature
   */
  async verifyAudit(entry: AuditEntry): Promise<boolean> {
    if (!entry.signature || !this.signingService) {
      return false;
    }

    const entryData = this.encodeAuditData({
      id: entry.id,
      timestamp: entry.timestamp,
      actor: entry.actor,
      action: entry.action,
      resource: entry.resource,
      details: entry.details,
      provenanceId: entry.provenanceId
    });

    const result = await this.signingService.verify(entryData, entry.signature);
    return result.valid;
  }

  /**
   * Export audit trail
   */
  exportAuditTrail(format: 'json' | 'csv' = 'json'): string {
    const entries = Array.from(this.entries.values())
      .sort((a, b) => a.timestamp - b.timestamp);

    if (format === 'json') {
      return JSON.stringify(entries, null, 2);
    }

    // CSV format
    const headers = ['ID', 'Timestamp', 'Actor', 'Action', 'Resource', 'Details', 'ProvenanceID', 'Signed'];
    const rows = entries.map(e => [
      e.id,
      new Date(e.timestamp).toISOString(),
      e.actor,
      e.action,
      e.resource,
      JSON.stringify(e.details),
      e.provenanceId || '',
      e.signature ? 'Yes' : 'No'
    ]);

    return [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');
  }

  /**
   * Import audit trail
   */
  async importAuditTrail(data: string, format: 'json' | 'csv' = 'json'): Promise<number> {
    let entries: AuditEntry[] = [];

    if (format === 'json') {
      entries = JSON.parse(data);
    } else {
      // Parse CSV (simplified)
      const lines = data.split('\n');
      const headers = lines[0].split(',').map(h => h.replace(/"/g, ''));
      
      for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        
        const values = lines[i].split(',').map(v => v.replace(/"/g, ''));
        const entry: any = {};
        
        headers.forEach((header, index) => {
          const value = values[index];
          if (header === 'Timestamp') {
            entry.timestamp = new Date(value).getTime();
          } else if (header === 'Details') {
            entry.details = JSON.parse(value);
          } else if (header === 'Signed') {
            // Skip signature field in CSV import
          } else {
            entry[header.toLowerCase()] = value || undefined;
          }
        });
        
        entries.push(entry as AuditEntry);
      }
    }

    // Validate and store each entry
    let imported = 0;
    for (const entry of entries) {
      try {
        const validated = AuditEntrySchema.parse(entry);
        this.entries.set(validated.id, validated);
        
        // Update indexes
        if (!this.entriesByResource.has(validated.resource)) {
          this.entriesByResource.set(validated.resource, new Set());
        }
        this.entriesByResource.get(validated.resource)!.add(validated.id);
        
        if (!this.entriesByActor.has(validated.actor)) {
          this.entriesByActor.set(validated.actor, new Set());
        }
        this.entriesByActor.get(validated.actor)!.add(validated.id);
        
        imported++;
      } catch (error) {
        console.error(`Failed to import audit entry: ${error.message}`);
      }
    }

    return imported;
  }

  /**
   * Clear old audit entries based on retention policy
   */
  private cleanOldEntries(): void {
    if (this.config.auditRetentionDays <= 0) return;

    const cutoffTime = Date.now() - (this.config.auditRetentionDays * 24 * 60 * 60 * 1000);
    const toDelete: string[] = [];

    for (const [id, entry] of this.entries) {
      if (entry.timestamp < cutoffTime) {
        toDelete.push(id);
      }
    }

    for (const id of toDelete) {
      const entry = this.entries.get(id);
      if (entry) {
        this.entries.delete(id);
        
        // Remove from indexes
        const resourceIds = this.entriesByResource.get(entry.resource);
        if (resourceIds) {
          resourceIds.delete(id);
          if (resourceIds.size === 0) {
            this.entriesByResource.delete(entry.resource);
          }
        }
        
        const actorIds = this.entriesByActor.get(entry.actor);
        if (actorIds) {
          actorIds.delete(id);
          if (actorIds.size === 0) {
            this.entriesByActor.delete(entry.actor);
          }
        }
      }
    }

    if (toDelete.length > 0) {
      this.emit('cleaned', toDelete.length);
    }
  }

  /**
   * Start the retention cleaner
   */
  private startRetentionCleaner(): void {
    // Run every hour
    this.retentionTimer = setInterval(() => {
      this.cleanOldEntries();
    }, 60 * 60 * 1000);
  }

  /**
   * Stop the retention cleaner
   */
  stopRetentionCleaner(): void {
    if (this.retentionTimer) {
      clearInterval(this.retentionTimer);
      this.retentionTimer = undefined;
    }
  }

  /**
   * Get statistics about the audit trail
   */
  getStatistics(): {
    totalEntries: number;
    uniqueActors: number;
    uniqueResources: number;
    oldestEntry?: Date;
    newestEntry?: Date;
    actionCounts: Record<string, number>;
  } {
    const entries = Array.from(this.entries.values());
    const actionCounts: Record<string, number> = {};

    for (const entry of entries) {
      actionCounts[entry.action] = (actionCounts[entry.action] || 0) + 1;
    }

    const timestamps = entries.map(e => e.timestamp).sort();

    return {
      totalEntries: this.entries.size,
      uniqueActors: this.entriesByActor.size,
      uniqueResources: this.entriesByResource.size,
      oldestEntry: timestamps[0] ? new Date(timestamps[0]) : undefined,
      newestEntry: timestamps[timestamps.length - 1] 
        ? new Date(timestamps[timestamps.length - 1]) 
        : undefined,
      actionCounts
    };
  }

  /**
   * Generate a random ID
   */
  private generateId(): string {
    return randomBytes(16).toString('hex');
  }

  /**
   * Encode audit data for signing
   */
  private encodeAuditData(entry: Omit<AuditEntry, 'signature'>): Uint8Array {
    const data = JSON.stringify({
      id: entry.id,
      timestamp: entry.timestamp,
      actor: entry.actor,
      action: entry.action,
      resource: entry.resource,
      details: entry.details,
      provenanceId: entry.provenanceId
    });
    return new TextEncoder().encode(data);
  }

  /**
   * Clear all audit entries
   */
  clear(): void {
    this.entries.clear();
    this.entriesByResource.clear();
    this.entriesByActor.clear();
    this.emit('cleared');
  }

  /**
   * Destroy the manager and clean up resources
   */
  destroy(): void {
    this.stopRetentionCleaner();
    this.clear();
    this.removeAllListeners();
  }
}
