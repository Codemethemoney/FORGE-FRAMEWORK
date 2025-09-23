/**
 * @fileoverview Disk-based storage backend implementation
 * @module @forge/agent-memory/storage/disk
 * @version 1.0.0
 */

import { promises as fs } from 'fs';
import { join, dirname } from 'path';
import { createHash } from 'crypto';
import { BaseStorage } from './base';
import { StorageBackend, StorageConfig } from '../types';
import { StorageError, SerializationError, DeserializationError } from '../errors';

/**
 * Disk-based storage backend with file system persistence
 */
export class DiskStorage extends BaseStorage {
  private basePath: string;
  private indexFile: string;
  private index: Map<string, { file: string; size: number; checksum: string }>;
  private writeQueue: Map<string, Promise<void>>;

  constructor(config: StorageConfig) {
    super(config);
    this.basePath = config.options?.connectionTimeout 
      ? String(config.options.connectionTimeout) 
      : './storage/memory';
    this.indexFile = join(this.basePath, '.index.json');
    this.index = new Map();
    this.writeQueue = new Map();
  }

  /**
   * Connect to disk storage
   */
  async connect(): Promise<void> {
    try {
      // Create base directory if it doesn't exist
      await this.ensureDirectory(this.basePath);
      
      // Load index
      await this.loadIndex();
      
      this.connected = true;
      this.startHealthCheck();
      this.emit('connected', { backend: StorageBackend.DISK, path: this.basePath });
    } catch (error) {
      throw new StorageError(
        StorageBackend.DISK,
        'connect',
        `Failed to connect to disk storage: ${(error as Error).message}`
      );
    }
  }

  /**
   * Disconnect from disk storage
   */
  async disconnect(): Promise<void> {
    try {
      // Wait for pending writes
      await Promise.all(this.writeQueue.values());
      
      // Save index
      await this.saveIndex();
      
      await this.cleanup();
      this.emit('disconnected', { backend: StorageBackend.DISK });
    } catch (error) {
      throw new StorageError(
        StorageBackend.DISK,
        'disconnect',
        `Failed to disconnect from disk storage: ${(error as Error).message}`
      );
    }
  }

  /**
   * Get value from disk
   */
  async get<T>(key: string): Promise<T | undefined> {
    return this.executeOperation('get', async () => {
      this.validateKey(key);
      
      const entry = this.index.get(key);
      if (!entry) {
        return undefined;
      }
      
      try {
        const filePath = join(this.basePath, entry.file);
        const data = await fs.readFile(filePath, 'utf-8');
        
        // Verify checksum
        const checksum = this.calculateChecksum(data);
        if (checksum !== entry.checksum) {
          throw new Error(`Checksum mismatch for key ${key}`);
        }
        
        return this.deserialize<T>(data);
      } catch (error) {
        if ((error as any).code === 'ENOENT') {
          // File doesn't exist, remove from index
          this.index.delete(key);
          await this.saveIndex();
          return undefined;
        }
        throw error;
      }
    });
  }

  /**
   * Set value to disk
   */
  async set<T>(key: string, value: T): Promise<void> {
    return this.executeOperation('set', async () => {
      this.validateKey(key);
      
      const serialized = this.serialize(value);
      const fileName = this.generateFileName(key);
      const filePath = join(this.basePath, fileName);
      const checksum = this.calculateChecksum(serialized);
      
      // Queue write operation to prevent conflicts
      const writePromise = this.performWrite(filePath, serialized, key, fileName, checksum);
      this.writeQueue.set(key, writePromise);
      
      try {
        await writePromise;
      } finally {
        this.writeQueue.delete(key);
      }
    });
  }

  /**
   * Delete value from disk
   */
  async delete(key: string): Promise<boolean> {
    return this.executeOperation('delete', async () => {
      this.validateKey(key);
      
      const entry = this.index.get(key);
      if (!entry) {
        return false;
      }
      
      try {
        const filePath = join(this.basePath, entry.file);
        await fs.unlink(filePath);
        this.index.delete(key);
        await this.saveIndex();
        return true;
      } catch (error) {
        if ((error as any).code === 'ENOENT') {
          // File already deleted
          this.index.delete(key);
          await this.saveIndex();
          return false;
        }
        throw error;
      }
    });
  }

  /**
   * Check if key exists
   */
  async has(key: string): Promise<boolean> {
    return this.executeOperation('has', async () => {
      this.validateKey(key);
      
      if (!this.index.has(key)) {
        return false;
      }
      
      // Verify file exists
      const entry = this.index.get(key)!;
      const filePath = join(this.basePath, entry.file);
      
      try {
        await fs.access(filePath);
        return true;
      } catch {
        // File doesn't exist, remove from index
        this.index.delete(key);
        await this.saveIndex();
        return false;
      }
    });
  }

  /**
   * Get all keys matching pattern
   */
  async keys(pattern?: string): Promise<string[]> {
    return this.executeOperation('keys', async () => {
      const allKeys = Array.from(this.index.keys());
      
      if (!pattern) {
        return allKeys;
      }
      
      const regex = this.patternToRegex(pattern);
      return allKeys.filter(key => regex.test(key));
    });
  }

  /**
   * Clear all data
   */
  async clear(): Promise<void> {
    return this.executeOperation('clear', async () => {
      // Delete all files
      for (const entry of this.index.values()) {
        try {
          const filePath = join(this.basePath, entry.file);
          await fs.unlink(filePath);
        } catch (error) {
          // Ignore errors for missing files
          if ((error as any).code !== 'ENOENT') {
            console.error(`Failed to delete file: ${entry.file}`, error);
          }
        }
      }
      
      // Clear index
      this.index.clear();
      await this.saveIndex();
    });
  }

  /**
   * Get total size in bytes
   */
  async size(): Promise<number> {
    return this.executeOperation('size', async () => {
      let totalSize = 0;
      
      for (const entry of this.index.values()) {
        totalSize += entry.size;
      }
      
      return totalSize;
    });
  }

  /**
   * Perform write operation
   */
  private async performWrite(
    filePath: string,
    data: string,
    key: string,
    fileName: string,
    checksum: string
  ): Promise<void> {
    // Ensure directory exists
    await this.ensureDirectory(dirname(filePath));
    
    // Write with atomic rename
    const tempPath = `${filePath}.tmp`;
    await fs.writeFile(tempPath, data, 'utf-8');
    await fs.rename(tempPath, filePath);
    
    // Update index
    const stats = await fs.stat(filePath);
    this.index.set(key, {
      file: fileName,
      size: stats.size,
      checksum
    });
    
    await this.saveIndex();
  }

  /**
   * Load index from disk
   */
  private async loadIndex(): Promise<void> {
    try {
      const data = await fs.readFile(this.indexFile, 'utf-8');
      const indexData = JSON.parse(data);
      this.index = new Map(Object.entries(indexData));
    } catch (error) {
      if ((error as any).code === 'ENOENT') {
        // Index doesn't exist yet
        this.index = new Map();
      } else {
        throw new StorageError(
          StorageBackend.DISK,
          'loadIndex',
          `Failed to load index: ${(error as Error).message}`
        );
      }
    }
  }

  /**
   * Save index to disk
   */
  private async saveIndex(): Promise<void> {
    const indexData = Object.fromEntries(this.index);
    const data = JSON.stringify(indexData, null, 2);
    
    // Write with atomic rename
    const tempPath = `${this.indexFile}.tmp`;
    await fs.writeFile(tempPath, data, 'utf-8');
    await fs.rename(tempPath, this.indexFile);
  }

  /**
   * Generate file name for key
   */
  private generateFileName(key: string): string {
    const hash = createHash('sha256').update(key).digest('hex');
    const dir1 = hash.substring(0, 2);
    const dir2 = hash.substring(2, 4);
    const fileName = `${hash.substring(4)}.json`;
    return join(dir1, dir2, fileName);
  }

  /**
   * Calculate checksum for data
   */
  private calculateChecksum(data: string): string {
    return createHash('sha256').update(data).digest('hex');
  }

  /**
   * Ensure directory exists
   */
  private async ensureDirectory(dir: string): Promise<void> {
    try {
      await fs.mkdir(dir, { recursive: true });
    } catch (error) {
      throw new StorageError(
        StorageBackend.DISK,
        'ensureDirectory',
        `Failed to create directory ${dir}: ${(error as Error).message}`
      );
    }
  }

  /**
   * Serialize value to string
   */
  private serialize<T>(value: T): string {
    try {
      return JSON.stringify(value, null, 2);
    } catch (error) {
      throw new SerializationError(
        `Failed to serialize value: ${(error as Error).message}`
      );
    }
  }

  /**
   * Deserialize string to value
   */
  private deserialize<T>(data: string): T {
    try {
      return JSON.parse(data);
    } catch (error) {
      throw new DeserializationError(
        `Failed to deserialize value: ${(error as Error).message}`
      );
    }
  }

  /**
   * Convert pattern to regex
   */
  private patternToRegex(pattern: string): RegExp {
    const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    const regex = escaped
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.');
    return new RegExp(`^${regex}$`);
  }

  /**
   * Compact storage by removing orphaned files
   */
  async compact(): Promise<void> {
    return this.executeOperation('compact', async () => {
      const validFiles = new Set(
        Array.from(this.index.values()).map(entry => entry.file)
      );
      
      await this.cleanupOrphanedFiles(this.basePath, validFiles);
    });
  }

  /**
   * Recursively clean up orphaned files
   */
  private async cleanupOrphanedFiles(dir: string, validFiles: Set<string>): Promise<void> {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      
      if (entry.isDirectory()) {
        await this.cleanupOrphanedFiles(fullPath, validFiles);
      } else if (entry.isFile() && entry.name.endsWith('.json')) {
        const relativePath = fullPath.replace(this.basePath + '/', '');
        if (!validFiles.has(relativePath) && !relativePath.endsWith('.index.json')) {
          await fs.unlink(fullPath);
        }
      }
    }
  }

  /**
   * Get storage statistics
   */
  async getStats(): Promise<{
    entries: number;
    totalSize: number;
    averageSize: number;
    orphanedFiles: number;
  }> {
    const entries = this.index.size;
    const totalSize = await this.size();
    const averageSize = entries > 0 ? totalSize / entries : 0;
    
    // Count orphaned files
    let orphanedFiles = 0;
    const validFiles = new Set(
      Array.from(this.index.values()).map(entry => entry.file)
    );
    
    const countOrphaned = async (dir: string): Promise<void> => {
      try {
        const entries = await fs.readdir(dir, { withFileTypes: true });
        
        for (const entry of entries) {
          const fullPath = join(dir, entry.name);
          
          if (entry.isDirectory()) {
            await countOrphaned(fullPath);
          } else if (entry.isFile() && entry.name.endsWith('.json')) {
            const relativePath = fullPath.replace(this.basePath + '/', '');
            if (!validFiles.has(relativePath) && !relativePath.endsWith('.index.json')) {
              orphanedFiles++;
            }
          }
        }
      } catch {
        // Ignore errors
      }
    };
    
    await countOrphaned(this.basePath);
    
    return {
      entries,
      totalSize,
      averageSize,
      orphanedFiles
    };
  }
}
