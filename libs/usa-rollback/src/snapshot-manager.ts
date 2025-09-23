/**
 * @fileoverview Snapshot manager for state backup and restoration
 * @module @forge/usa-rollback/snapshot-manager
 * @version 1.0.0
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import * as tar from 'tar';
import * as crypto from 'crypto';
import { promisify } from 'util';
import { pipeline } from 'stream';
import { createGzip, createGunzip } from 'zlib';
import { TCodeGenerator, HashProvider } from '@forge/tcode-core';
import {
  Snapshot,
  SnapshotType,
  SnapshotMetadata,
  RetentionPolicy,
  SnapshotManagerOptions,
  ContractState
} from './types';

const pipelineAsync = promisify(pipeline);

/**
 * Manages contract state snapshots for rollback operations
 */
export class SnapshotManager {
  private readonly options: Required<SnapshotManagerOptions>;
  private readonly tcodeGen: TCodeGenerator;
  private readonly hashProvider: HashProvider;
  private snapshots: Map<string, Snapshot> = new Map();
  private snapshotIndex: Map<string, string[]> = new Map(); // contractId -> snapshotIds[]

  constructor(options: SnapshotManagerOptions) {
    this.options = {
      storageLocation: options.storageLocation || '/var/forge/snapshots',
      maxSnapshots: options.maxSnapshots || 100,
      compressionEnabled: options.compressionEnabled ?? true,
      encryptionEnabled: options.encryptionEnabled ?? false,
      retentionDays: options.retentionDays || 30,
      logger: options.logger || console
    };
    
    this.tcodeGen = new TCodeGenerator();
    this.hashProvider = new HashProvider('blake3');
    
    this.initializeStorage();
  }

  /**
   * Initialize storage directories
   */
  private async initializeStorage(): Promise<void> {
    await fs.ensureDir(this.options.storageLocation);
    await fs.ensureDir(path.join(this.options.storageLocation, 'full'));
    await fs.ensureDir(path.join(this.options.storageLocation, 'incremental'));
    await fs.ensureDir(path.join(this.options.storageLocation, 'differential'));
    await fs.ensureDir(path.join(this.options.storageLocation, 'metadata'));
    await this.loadSnapshotIndex();
  }

  /**
   * Create a snapshot of the current contract state
   */
  public async createSnapshot(
    state: ContractState,
    type: SnapshotType = SnapshotType.FULL,
    metadata?: Partial<SnapshotMetadata>
  ): Promise<Snapshot> {
    const snapshotId = this.generateSnapshotId(state.contract.id, state.version);
    const timestamp = Date.now();
    
    // Serialize state to JSON
    const stateJson = JSON.stringify(state, null, 2);
    const stateBuffer = Buffer.from(stateJson);
    
    // Calculate hash
    const hash = await this.hashProvider.hash(stateBuffer);
    
    // Generate T-Code
    const tcode = await this.tcodeGen.generate(stateBuffer);
    
    // Determine parent snapshot for incremental/differential types
    let parentSnapshot: string | undefined;
    if (type !== SnapshotType.FULL) {
      const previousSnapshots = this.snapshotIndex.get(state.contract.id) || [];
      parentSnapshot = previousSnapshots[previousSnapshots.length - 1];
    }
    
    // Create snapshot metadata
    const snapshotMetadata: SnapshotMetadata = {
      author: metadata?.author || 'system',
      reason: metadata?.reason || 'Automatic snapshot',
      tags: metadata?.tags || [],
      environment: metadata?.environment || process.env.NODE_ENV || 'production',
      gitCommit: metadata?.gitCommit,
      gitBranch: metadata?.gitBranch,
      parentSnapshot,
      checksum: hash,
      compressionRatio: 0
    };
    
    // Determine storage path
    const typeDir = type.toLowerCase();
    const fileName = `${snapshotId}.snapshot${this.options.compressionEnabled ? '.gz' : ''}`;
    const storagePath = path.join(this.options.storageLocation, typeDir, fileName);
    
    // Write snapshot data
    let finalSize = stateBuffer.length;
    if (this.options.compressionEnabled) {
      const compressed = await this.compressData(stateBuffer);
      await fs.writeFile(storagePath, compressed);
      finalSize = compressed.length;
      snapshotMetadata.compressionRatio = stateBuffer.length / compressed.length;
    } else {
      await fs.writeFile(storagePath, stateBuffer);
    }
    
    // Create retention policy
    const retention: RetentionPolicy = {
      days: this.options.retentionDays,
      count: this.options.maxSnapshots,
      priority: this.determinePriority(type, metadata?.tags),
      autoDelete: true,
      archiveAfter: this.options.retentionDays * 2
    };
    
    // Create snapshot object
    const snapshot: Snapshot = {
      id: snapshotId,
      type,
      contractId: state.contract.id,
      version: state.version,
      timestamp,
      hash,
      size: finalSize,
      compressed: this.options.compressionEnabled,
      encrypted: this.options.encryptionEnabled,
      location: storagePath,
      metadata: snapshotMetadata,
      retention
    };
    
    // Store metadata separately
    await this.saveSnapshotMetadata(snapshot);
    
    // Update index
    this.snapshots.set(snapshotId, snapshot);
    const contractSnapshots = this.snapshotIndex.get(state.contract.id) || [];
    contractSnapshots.push(snapshotId);
    this.snapshotIndex.set(state.contract.id, contractSnapshots);
    
    // Apply retention policy
    await this.applyRetentionPolicy(state.contract.id);
    
    this.options.logger.info(`Snapshot created: ${snapshotId}`, {
      contractId: state.contract.id,
      version: state.version,
      type,
      size: finalSize,
      compressed: this.options.compressionEnabled
    });
    
    return snapshot;
  }

  /**
   * Restore state from a snapshot
   */
  public async restoreSnapshot(snapshotId: string): Promise<ContractState> {
    const snapshot = this.snapshots.get(snapshotId);
    if (!snapshot) {
      throw new Error(`Snapshot not found: ${snapshotId}`);
    }
    
    // Read snapshot data
    let data = await fs.readFile(snapshot.location);
    
    // Decompress if needed
    if (snapshot.compressed) {
      data = await this.decompressData(data);
    }
    
    // Decrypt if needed
    if (snapshot.encrypted) {
      // Implement decryption logic here if needed
      // data = await this.decrypt(data);
    }
    
    // Verify integrity
    const hash = await this.hashProvider.hash(data);
    if (hash !== snapshot.metadata.checksum) {
      throw new Error(`Snapshot integrity check failed for ${snapshotId}`);
    }
    
    // Parse and return state
    const stateJson = data.toString('utf-8');
    const state: ContractState = JSON.parse(stateJson);
    
    this.options.logger.info(`Snapshot restored: ${snapshotId}`, {
      contractId: snapshot.contractId,
      version: snapshot.version,
      size: data.length
    });
    
    return state;
  }

  /**
   * List available snapshots for a contract
   */
  public async listSnapshots(
    contractId: string,
    limit?: number
  ): Promise<Snapshot[]> {
    const snapshotIds = this.snapshotIndex.get(contractId) || [];
    const snapshots = snapshotIds
      .map(id => this.snapshots.get(id))
      .filter((s): s is Snapshot => s !== undefined)
      .sort((a, b) => b.timestamp - a.timestamp);
    
    if (limit && limit > 0) {
      return snapshots.slice(0, limit);
    }
    
    return snapshots;
  }

  /**
   * Get a specific snapshot
   */
  public async getSnapshot(snapshotId: string): Promise<Snapshot | null> {
    return this.snapshots.get(snapshotId) || null;
  }

  /**
   * Delete a snapshot
   */
  public async deleteSnapshot(snapshotId: string): Promise<void> {
    const snapshot = this.snapshots.get(snapshotId);
    if (!snapshot) {
      return;
    }
    
    // Delete files
    await fs.remove(snapshot.location);
    await fs.remove(this.getMetadataPath(snapshotId));
    
    // Update index
    this.snapshots.delete(snapshotId);
    const contractSnapshots = this.snapshotIndex.get(snapshot.contractId) || [];
    const index = contractSnapshots.indexOf(snapshotId);
    if (index > -1) {
      contractSnapshots.splice(index, 1);
      this.snapshotIndex.set(snapshot.contractId, contractSnapshots);
    }
    
    this.options.logger.info(`Snapshot deleted: ${snapshotId}`);
  }

  /**
   * Create incremental snapshot
   */
  public async createIncrementalSnapshot(
    state: ContractState,
    baseSnapshotId: string,
    metadata?: Partial<SnapshotMetadata>
  ): Promise<Snapshot> {
    const baseSnapshot = this.snapshots.get(baseSnapshotId);
    if (!baseSnapshot) {
      throw new Error(`Base snapshot not found: ${baseSnapshotId}`);
    }
    
    // Restore base state for comparison
    const baseState = await this.restoreSnapshot(baseSnapshotId);
    
    // Calculate differences
    const differences = this.calculateStateDifferences(baseState, state);
    
    // Create incremental snapshot with only differences
    const incrementalState = {
      baseSnapshotId,
      differences,
      timestamp: Date.now()
    };
    
    // Create temporary state object for snapshot creation
    const tempState: ContractState = {
      ...state,
      configuration: incrementalState as any
    };
    
    return this.createSnapshot(
      tempState,
      SnapshotType.INCREMENTAL,
      {
        ...metadata,
        parentSnapshot: baseSnapshotId
      }
    );
  }

  /**
   * Verify snapshot integrity
   */
  public async verifySnapshot(snapshotId: string): Promise<boolean> {
    try {
      const snapshot = this.snapshots.get(snapshotId);
      if (!snapshot) {
        return false;
      }
      
      const data = await fs.readFile(snapshot.location);
      let rawData = data;
      
      if (snapshot.compressed) {
        rawData = await this.decompressData(data);
      }
      
      const hash = await this.hashProvider.hash(rawData);
      return hash === snapshot.metadata.checksum;
    } catch (error) {
      this.options.logger.error(`Failed to verify snapshot ${snapshotId}:`, error);
      return false;
    }
  }

  /**
   * Export snapshot to archive
   */
  public async exportSnapshot(
    snapshotId: string,
    outputPath: string
  ): Promise<void> {
    const snapshot = this.snapshots.get(snapshotId);
    if (!snapshot) {
      throw new Error(`Snapshot not found: ${snapshotId}`);
    }
    
    const exportDir = path.join(outputPath, snapshotId);
    await fs.ensureDir(exportDir);
    
    // Copy snapshot data
    await fs.copy(
      snapshot.location,
      path.join(exportDir, path.basename(snapshot.location))
    );
    
    // Copy metadata
    await fs.copy(
      this.getMetadataPath(snapshotId),
      path.join(exportDir, 'metadata.json')
    );
    
    // Create archive
    await tar.c(
      {
        gzip: true,
        file: `${outputPath}/${snapshotId}.tar.gz`,
        cwd: outputPath
      },
      [snapshotId]
    );
    
    // Clean up temporary directory
    await fs.remove(exportDir);
    
    this.options.logger.info(`Snapshot exported: ${snapshotId} to ${outputPath}`);
  }

  /**
   * Import snapshot from archive
   */
  public async importSnapshot(archivePath: string): Promise<Snapshot> {
    const tempDir = path.join(this.options.storageLocation, 'temp', Date.now().toString());
    await fs.ensureDir(tempDir);
    
    try {
      // Extract archive
      await tar.x({
        file: archivePath,
        cwd: tempDir
      });
      
      // Find extracted snapshot directory
      const dirs = await fs.readdir(tempDir);
      if (dirs.length !== 1) {
        throw new Error('Invalid snapshot archive format');
      }
      
      const snapshotDir = path.join(tempDir, dirs[0]);
      
      // Read metadata
      const metadataPath = path.join(snapshotDir, 'metadata.json');
      const metadata = await fs.readJson(metadataPath);
      const snapshot: Snapshot = metadata;
      
      // Find snapshot file
      const files = await fs.readdir(snapshotDir);
      const snapshotFile = files.find(f => f.endsWith('.snapshot') || f.endsWith('.snapshot.gz'));
      
      if (!snapshotFile) {
        throw new Error('Snapshot data file not found in archive');
      }
      
      // Determine destination path
      const typeDir = snapshot.type.toLowerCase();
      const destPath = path.join(this.options.storageLocation, typeDir, snapshotFile);
      
      // Copy snapshot data
      await fs.copy(
        path.join(snapshotDir, snapshotFile),
        destPath
      );
      
      // Update snapshot location
      snapshot.location = destPath;
      
      // Store metadata
      await this.saveSnapshotMetadata(snapshot);
      
      // Update index
      this.snapshots.set(snapshot.id, snapshot);
      const contractSnapshots = this.snapshotIndex.get(snapshot.contractId) || [];
      if (!contractSnapshots.includes(snapshot.id)) {
        contractSnapshots.push(snapshot.id);
        this.snapshotIndex.set(snapshot.contractId, contractSnapshots);
      }
      
      this.options.logger.info(`Snapshot imported: ${snapshot.id}`);
      
      return snapshot;
    } finally {
      // Clean up temporary directory
      await fs.remove(tempDir);
    }
  }

  /**
   * Clean up old snapshots based on retention policy
   */
  public async cleanupSnapshots(): Promise<number> {
    let deletedCount = 0;
    const now = Date.now();
    
    for (const [snapshotId, snapshot] of this.snapshots.entries()) {
      const age = (now - snapshot.timestamp) / (1000 * 60 * 60 * 24); // Age in days
      
      if (snapshot.retention.autoDelete && age > snapshot.retention.days) {
        // Check if we should archive instead of delete
        if (snapshot.retention.archiveAfter && age < snapshot.retention.archiveAfter) {
          await this.archiveSnapshot(snapshotId);
        } else {
          await this.deleteSnapshot(snapshotId);
          deletedCount++;
        }
      }
    }
    
    this.options.logger.info(`Cleaned up ${deletedCount} old snapshots`);
    return deletedCount;
  }

  /**
   * Archive a snapshot
   */
  private async archiveSnapshot(snapshotId: string): Promise<void> {
    const archiveDir = path.join(this.options.storageLocation, 'archive');
    await fs.ensureDir(archiveDir);
    
    await this.exportSnapshot(
      snapshotId,
      archiveDir
    );
    
    // Remove from active snapshots but keep in archive
    const snapshot = this.snapshots.get(snapshotId);
    if (snapshot) {
      await fs.remove(snapshot.location);
      this.snapshots.delete(snapshotId);
    }
  }

  /**
   * Apply retention policy to contract snapshots
   */
  private async applyRetentionPolicy(contractId: string): Promise<void> {
    const snapshotIds = this.snapshotIndex.get(contractId) || [];
    
    if (snapshotIds.length <= this.options.maxSnapshots) {
      return;
    }
    
    // Sort snapshots by timestamp
    const snapshots = snapshotIds
      .map(id => this.snapshots.get(id))
      .filter((s): s is Snapshot => s !== undefined)
      .sort((a, b) => b.timestamp - a.timestamp);
    
    // Keep only the most recent snapshots
    const toDelete = snapshots.slice(this.options.maxSnapshots);
    
    for (const snapshot of toDelete) {
      // Don't delete critical snapshots
      if (snapshot.retention.priority === 'CRITICAL') {
        continue;
      }
      await this.deleteSnapshot(snapshot.id);
    }
  }

  /**
   * Generate snapshot ID
   */
  private generateSnapshotId(contractId: string, version: string): string {
    const timestamp = Date.now();
    const random = crypto.randomBytes(4).toString('hex');
    return `${contractId}_${version}_${timestamp}_${random}`;
  }

  /**
   * Get metadata file path
   */
  private getMetadataPath(snapshotId: string): string {
    return path.join(this.options.storageLocation, 'metadata', `${snapshotId}.json`);
  }

  /**
   * Save snapshot metadata
   */
  private async saveSnapshotMetadata(snapshot: Snapshot): Promise<void> {
    const metadataPath = this.getMetadataPath(snapshot.id);
    await fs.writeJson(metadataPath, snapshot, { spaces: 2 });
  }

  /**
   * Load snapshot index from storage
   */
  private async loadSnapshotIndex(): Promise<void> {
    const metadataDir = path.join(this.options.storageLocation, 'metadata');
    
    if (!(await fs.pathExists(metadataDir))) {
      return;
    }
    
    const files = await fs.readdir(metadataDir);
    
    for (const file of files) {
      if (!file.endsWith('.json')) {
        continue;
      }
      
      const metadataPath = path.join(metadataDir, file);
      const snapshot: Snapshot = await fs.readJson(metadataPath);
      
      this.snapshots.set(snapshot.id, snapshot);
      
      const contractSnapshots = this.snapshotIndex.get(snapshot.contractId) || [];
      contractSnapshots.push(snapshot.id);
      this.snapshotIndex.set(snapshot.contractId, contractSnapshots);
    }
  }

  /**
   * Compress data using gzip
   */
  private async compressData(data: Buffer): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      const gzip = createGzip({ level: 9 });
      
      gzip.on('data', chunk => chunks.push(chunk));
      gzip.on('end', () => resolve(Buffer.concat(chunks)));
      gzip.on('error', reject);
      
      gzip.end(data);
    });
  }

  /**
   * Decompress gzip data
   */
  private async decompressData(data: Buffer): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      const gunzip = createGunzip();
      
      gunzip.on('data', chunk => chunks.push(chunk));
      gunzip.on('end', () => resolve(Buffer.concat(chunks)));
      gunzip.on('error', reject);
      
      gunzip.end(data);
    });
  }

  /**
   * Calculate differences between two states
   */
  private calculateStateDifferences(
    oldState: ContractState,
    newState: ContractState
  ): any[] {
    const differences: any[] = [];
    
    // Compare configurations
    const oldConfig = oldState.configuration || {};
    const newConfig = newState.configuration || {};
    
    // Find added keys
    for (const key in newConfig) {
      if (!(key in oldConfig)) {
        differences.push({
          type: 'added',
          path: `configuration.${key}`,
          value: newConfig[key]
        });
      } else if (JSON.stringify(oldConfig[key]) !== JSON.stringify(newConfig[key])) {
        differences.push({
          type: 'modified',
          path: `configuration.${key}`,
          oldValue: oldConfig[key],
          newValue: newConfig[key]
        });
      }
    }
    
    // Find removed keys
    for (const key in oldConfig) {
      if (!(key in newConfig)) {
        differences.push({
          type: 'removed',
          path: `configuration.${key}`,
          value: oldConfig[key]
        });
      }
    }
    
    return differences;
  }

  /**
   * Determine snapshot priority based on type and tags
   */
  private determinePriority(
    type: SnapshotType,
    tags?: string[]
  ): 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' {
    if (tags?.includes('production') || tags?.includes('critical')) {
      return 'CRITICAL';
    }
    
    if (type === SnapshotType.FULL) {
      return 'HIGH';
    }
    
    if (tags?.includes('release') || tags?.includes('milestone')) {
      return 'HIGH';
    }
    
    if (type === SnapshotType.DIFFERENTIAL) {
      return 'MEDIUM';
    }
    
    return 'LOW';
  }
}
