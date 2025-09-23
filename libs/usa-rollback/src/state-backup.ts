/**
 * @fileoverview State backup manager for rollback operations
 * @module @forge/usa-rollback/state-backup
 * @version 1.0.0
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import * as crypto from 'crypto';
import { createGzip, createGunzip } from 'zlib';
import { promisify } from 'util';
import { TCodeGenerator } from '@forge/tcode-core';
import { ContractState } from './types';

const gzip = promisify(createGzip);
const gunzip = promisify(createGunzip);

/**
 * State backup options interface
 */
export interface StateBackupOptions {
  storageLocation: string;
  logger?: any;
}

/**
 * Backup metadata interface
 */
export interface BackupMetadata {
  id: string;
  contractId: string;
  version: string;
  timestamp: number;
  reason: string;
  size: number;
  compressed: boolean;
  hash: string;
  tcode?: string;
}

/**
 * Manages state backups for rollback operations
 */
export class StateBackup {
  private readonly storageLocation: string;
  private readonly backupsDir: string;
  private readonly metadataDir: string;
  private readonly logger: any;
  private readonly tcodeGen: TCodeGenerator;
  private backups: Map<string, BackupMetadata> = new Map();

  constructor(options: StateBackupOptions) {
    this.storageLocation = options.storageLocation;
    this.backupsDir = path.join(this.storageLocation, 'backups');
    this.metadataDir = path.join(this.storageLocation, 'backup-metadata');
    this.logger = options.logger || console;
    this.tcodeGen = new TCodeGenerator();
    
    this.initializeStorage();
  }

  /**
   * Initialize backup storage
   */
  private async initializeStorage(): Promise<void> {
    await fs.ensureDir(this.backupsDir);
    await fs.ensureDir(this.metadataDir);
    await this.loadBackupMetadata();
  }

  /**
   * Create a state backup
   */
  public async createBackup(
    state: ContractState,
    reason: string
  ): Promise<BackupMetadata> {
    const backupId = this.generateBackupId(state.contract.id);
    const timestamp = Date.now();
    
    // Serialize state
    const stateJson = JSON.stringify(state, null, 2);
    const stateBuffer = Buffer.from(stateJson);
    
    // Calculate hash
    const hash = this.calculateHash(stateBuffer);
    
    // Generate T-Code
    const tcode = await this.tcodeGen.generate(stateBuffer);
    
    // Compress data
    const compressed = await this.compressData(stateBuffer);
    
    // Save backup
    const backupPath = path.join(this.backupsDir, `${backupId}.backup.gz`);
    await fs.writeFile(backupPath, compressed);
    
    // Create metadata
    const metadata: BackupMetadata = {
      id: backupId,
      contractId: state.contract.id,
      version: state.version,
      timestamp,
      reason,
      size: compressed.length,
      compressed: true,
      hash,
      tcode
    };
    
    // Save metadata
    await this.saveBackupMetadata(metadata);
    
    // Update index
    this.backups.set(backupId, metadata);
    
    this.logger.info(`State backup created: ${backupId}`, {
      contractId: state.contract.id,
      version: state.version,
      size: compressed.length,
      reason
    });
    
    return metadata;
  }

  /**
   * Restore state from backup
   */
  public async restoreBackup(backupId: string): Promise<ContractState> {
    const metadata = this.backups.get(backupId);
    if (!metadata) {
      throw new Error(`Backup not found: ${backupId}`);
    }
    
    // Read backup file
    const backupPath = path.join(this.backupsDir, `${backupId}.backup.gz`);
    const compressed = await fs.readFile(backupPath);
    
    // Decompress
    const decompressed = await this.decompressData(compressed);
    
    // Verify integrity
    const hash = this.calculateHash(decompressed);
    if (hash !== metadata.hash) {
      throw new Error(`Backup integrity check failed for ${backupId}`);
    }
    
    // Parse state
    const stateJson = decompressed.toString('utf-8');
    const state: ContractState = JSON.parse(stateJson);
    
    this.logger.info(`State restored from backup: ${backupId}`, {
      contractId: metadata.contractId,
      version: metadata.version
    });
    
    return state;
  }

  /**
   * List available backups
   */
  public async listBackups(
    contractId?: string,
    limit: number = 10
  ): Promise<BackupMetadata[]> {
    const backups = Array.from(this.backups.values())
      .filter(b => !contractId || b.contractId === contractId)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
    
    return backups;
  }

  /**
   * Get backup by ID
   */
  public async getBackup(backupId: string): Promise<BackupMetadata | null> {
    return this.backups.get(backupId) || null;
  }

  /**
   * Delete a backup
   */
  public async deleteBackup(backupId: string): Promise<void> {
    const metadata = this.backups.get(backupId);
    if (!metadata) {
      return;
    }
    
    // Delete files
    const backupPath = path.join(this.backupsDir, `${backupId}.backup.gz`);
    const metadataPath = path.join(this.metadataDir, `${backupId}.json`);
    
    await fs.remove(backupPath);
    await fs.remove(metadataPath);
    
    // Update index
    this.backups.delete(backupId);
    
    this.logger.info(`Backup deleted: ${backupId}`);
  }

  /**
   * Clean up temporary files
   */
  public async cleanup(): Promise<void> {
    const tempDir = path.join(this.storageLocation, 'temp');
    if (await fs.pathExists(tempDir)) {
      await fs.remove(tempDir);
      this.logger.info('Temporary files cleaned up');
    }
  }

  /**
   * Clean up old backups
   */
  public async cleanupOldBackups(maxAge: number = 7 * 24 * 60 * 60 * 1000): Promise<number> {
    const now = Date.now();
    let deletedCount = 0;
    
    for (const [backupId, metadata] of this.backups.entries()) {
      const age = now - metadata.timestamp;
      
      if (age > maxAge) {
        await this.deleteBackup(backupId);
        deletedCount++;
      }
    }
    
    this.logger.info(`Cleaned up ${deletedCount} old backups`);
    return deletedCount;
  }

  /**
   * Verify backup integrity
   */
  public async verifyBackup(backupId: string): Promise<boolean> {
    try {
      const metadata = this.backups.get(backupId);
      if (!metadata) {
        return false;
      }
      
      const backupPath = path.join(this.backupsDir, `${backupId}.backup.gz`);
      const compressed = await fs.readFile(backupPath);
      const decompressed = await this.decompressData(compressed);
      const hash = this.calculateHash(decompressed);
      
      return hash === metadata.hash;
    } catch (error) {
      this.logger.error(`Failed to verify backup ${backupId}:`, error);
      return false;
    }
  }

  /**
   * Export backup to archive
   */
  public async exportBackup(backupId: string, outputPath: string): Promise<void> {
    const metadata = this.backups.get(backupId);
    if (!metadata) {
      throw new Error(`Backup not found: ${backupId}`);
    }
    
    const exportDir = path.join(outputPath, backupId);
    await fs.ensureDir(exportDir);
    
    // Copy backup file
    const backupPath = path.join(this.backupsDir, `${backupId}.backup.gz`);
    await fs.copy(backupPath, path.join(exportDir, 'backup.gz'));
    
    // Copy metadata
    await fs.writeJson(path.join(exportDir, 'metadata.json'), metadata, { spaces: 2 });
    
    this.logger.info(`Backup exported: ${backupId} to ${outputPath}`);
  }

  /**
   * Import backup from archive
   */
  public async importBackup(archivePath: string): Promise<BackupMetadata> {
    if (!(await fs.pathExists(archivePath))) {
      throw new Error(`Archive not found: ${archivePath}`);
    }
    
    // Read metadata
    const metadataPath = path.join(archivePath, 'metadata.json');
    const metadata: BackupMetadata = await fs.readJson(metadataPath);
    
    // Copy backup file
    const sourcePath = path.join(archivePath, 'backup.gz');
    const destPath = path.join(this.backupsDir, `${metadata.id}.backup.gz`);
    await fs.copy(sourcePath, destPath);
    
    // Save metadata
    await this.saveBackupMetadata(metadata);
    
    // Update index
    this.backups.set(metadata.id, metadata);
    
    this.logger.info(`Backup imported: ${metadata.id}`);
    
    return metadata;
  }

  /**
   * Get backup statistics
   */
  public async getStatistics(): Promise<any> {
    const totalBackups = this.backups.size;
    let totalSize = 0;
    const contractCounts: Record<string, number> = {};
    
    for (const metadata of this.backups.values()) {
      totalSize += metadata.size;
      
      if (!contractCounts[metadata.contractId]) {
        contractCounts[metadata.contractId] = 0;
      }
      contractCounts[metadata.contractId]++;
    }
    
    return {
      totalBackups,
      totalSize,
      averageSize: totalBackups > 0 ? Math.round(totalSize / totalBackups) : 0,
      contractCounts,
      oldestBackup: this.getOldestBackup(),
      newestBackup: this.getNewestBackup()
    };
  }

  /**
   * Generate backup ID
   */
  private generateBackupId(contractId: string): string {
    const timestamp = Date.now();
    const random = crypto.randomBytes(4).toString('hex');
    return `backup_${contractId}_${timestamp}_${random}`;
  }

  /**
   * Calculate hash of data
   */
  private calculateHash(data: Buffer): string {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  /**
   * Compress data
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
   * Decompress data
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
   * Save backup metadata
   */
  private async saveBackupMetadata(metadata: BackupMetadata): Promise<void> {
    const metadataPath = path.join(this.metadataDir, `${metadata.id}.json`);
    await fs.writeJson(metadataPath, metadata, { spaces: 2 });
  }

  /**
   * Load backup metadata from storage
   */
  private async loadBackupMetadata(): Promise<void> {
    if (!(await fs.pathExists(this.metadataDir))) {
      return;
    }
    
    const files = await fs.readdir(this.metadataDir);
    
    for (const file of files) {
      if (!file.endsWith('.json')) {
        continue;
      }
      
      const metadataPath = path.join(this.metadataDir, file);
      const metadata: BackupMetadata = await fs.readJson(metadataPath);
      this.backups.set(metadata.id, metadata);
    }
  }

  /**
   * Get oldest backup
   */
  private getOldestBackup(): BackupMetadata | null {
    if (this.backups.size === 0) {
      return null;
    }
    
    return Array.from(this.backups.values())
      .sort((a, b) => a.timestamp - b.timestamp)[0];
  }

  /**
   * Get newest backup
   */
  private getNewestBackup(): BackupMetadata | null {
    if (this.backups.size === 0) {
      return null;
    }
    
    return Array.from(this.backups.values())
      .sort((a, b) => b.timestamp - a.timestamp)[0];
  }
}
