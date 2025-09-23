/**
 * @fileoverview Hybrid storage backend combining memory and disk
 * @module @forge/agent-memory/storage/hybrid
 * @version 1.0.0
 */

import { BaseStorage } from './base';
import { MemoryStorage } from './memory';
import { DiskStorage } from './disk';
import { StorageBackend, StorageConfig, MemoryPriority } from '../types';
import { StorageError } from '../errors';

interface HybridEntry {
  location: 'memory' | 'disk' | 'both';
  lastAccess: number;
  accessCount: number;
  priority: MemoryPriority;
}

/**
 * Hybrid storage backend combining fast memory access with persistent disk storage
 */
export class HybridStorage extends BaseStorage {
  private memory: MemoryStorage;
  private disk: DiskStorage;
  private metadata: Map<string, HybridEntry>;
  private hotThreshold: number;
  private coldThreshold: number;
  private syncInterval?: NodeJS.Timeout;

  constructor(config: StorageConfig) {
    super(config);
    
    // Initialize sub-storages
    this.memory = new MemoryStorage({
      ...config,
      backend: StorageBackend.MEMORY
    });
    
    this.disk = new DiskStorage({
      ...config,
      backend: StorageBackend.DISK
    });
    
    this.metadata = new Map();
    this.hotThreshold = 10; // Access count to promote to memory
    this.coldThreshold = 5; // Minutes without access to demote to disk
  }

  /**
   * Connect to both storage backends
   */
  async connect(): Promise<void> {
    try {
      await Promise.all([
        this.memory.connect(),
        this.disk.connect()
      ]);
      
      // Load metadata from disk
      await this.loadMetadata();
      
      // Start background sync
      this.startBackgroundSync();
      
      this.connected = true;
      this.startHealthCheck();
      this.emit('connected', { backend: StorageBackend.HYBRID });
    } catch (error) {
      throw new StorageError(
        StorageBackend.HYBRID,
        'connect',
        `Failed to connect hybrid storage: ${(error as Error).message}`
      );
    }
  }

  /**
   * Disconnect from both storage backends
   */
  async disconnect(): Promise<void> {
    try {
      // Stop background sync
      this.stopBackgroundSync();
      
      // Sync all memory data to disk
      await this.syncToDisk();
      
      // Save metadata
      await this.saveMetadata();
      
      // Disconnect sub-storages
      await Promise.all([
        this.memory.disconnect(),
        this.disk.disconnect()
      ]);
      
      await this.cleanup();
      this.emit('disconnected', { backend: StorageBackend.HYBRID });
    } catch (error) {
      throw new StorageError(
        StorageBackend.HYBRID,
        'disconnect',
        `Failed to disconnect hybrid storage: ${(error as Error).message}`
      );
    }
  }

  /**
   * Get value with intelligent caching
   */
  async get<T>(key: string): Promise<T | undefined> {
    return this.executeOperation('get', async () => {
      this.validateKey(key);
      
      const meta = this.metadata.get(key);
      
      // Try memory first
      let value = await this.memory.get<T>(key);
      
      if (value !== undefined) {
        // Update metadata
        this.updateMetadata(key, 'memory');
        return value;
      }
      
      // Try disk
      value = await this.disk.get<T>(key);
      
      if (value !== undefined) {
        // Update metadata
        this.updateMetadata(key, 'disk');
        
        // Promote to memory if hot
        if (meta && meta.accessCount >= this.hotThreshold) {
          await this.memory.set(key, value);
          meta.location = 'both';
        }
        
        return value;
      }
      
      return undefined;
    });
  }

  /**
   * Set value with priority-based storage
   */
  async set<T>(key: string, value: T, priority: MemoryPriority = MemoryPriority.MEDIUM): Promise<void> {
    return this.executeOperation('set', async () => {
      this.validateKey(key);
      
      // Determine storage location based on priority
      const storeInMemory = priority >= MemoryPriority.MEDIUM;
      const storeOnDisk = priority >= MemoryPriority.LOW;
      
      const promises: Promise<void>[] = [];
      
      if (storeInMemory) {
        promises.push(this.memory.set(key, value));
      }
      
      if (storeOnDisk) {
        promises.push(this.disk.set(key, value));
      }
      
      await Promise.all(promises);
      
      // Update metadata
      this.metadata.set(key, {
        location: storeInMemory && storeOnDisk ? 'both' : 
                 storeInMemory ? 'memory' : 'disk',
        lastAccess: Date.now(),
        accessCount: 0,
        priority
      });
    });
  }

  /**
   * Delete value from both storages
   */
  async delete(key: string): Promise<boolean> {
    return this.executeOperation('delete', async () => {
      this.validateKey(key);
      
      const results = await Promise.all([
        this.memory.delete(key),
        this.disk.delete(key)
      ]);
      
      this.metadata.delete(key);
      
      return results[0] || results[1];
    });
  }

  /**
   * Check if key exists in either storage
   */
  async has(key: string): Promise<boolean> {
    return this.executeOperation('has', async () => {
      this.validateKey(key);
      
      const [inMemory, onDisk] = await Promise.all([
        this.memory.has(key),
        this.disk.has(key)
      ]);
      
      return inMemory || onDisk;
    });
  }

  /**
   * Get all keys from both storages
   */
  async keys(pattern?: string): Promise<string[]> {
    return this.executeOperation('keys', async () => {
      const [memoryKeys, diskKeys] = await Promise.all([
        this.memory.keys(pattern),
        this.disk.keys(pattern)
      ]);
      
      // Merge and deduplicate
      const allKeys = new Set([...memoryKeys, ...diskKeys]);
      return Array.from(allKeys);
    });
  }

  /**
   * Clear both storages
   */
  async clear(): Promise<void> {
    return this.executeOperation('clear', async () => {
      await Promise.all([
        this.memory.clear(),
        this.disk.clear()
      ]);
      
      this.metadata.clear();
    });
  }

  /**
   * Get total size from both storages
   */
  async size(): Promise<number> {
    return this.executeOperation('size', async () => {
      const [memorySize, diskSize] = await Promise.all([
        this.memory.size(),
        this.disk.size()
      ]);
      
      // Avoid double counting for entries in both
      let totalSize = diskSize; // Disk has all persistent data
      
      // Add memory-only entries
      for (const [key, meta] of this.metadata.entries()) {
        if (meta.location === 'memory') {
          const value = await this.memory.get(key);
          if (value !== undefined) {
            totalSize += Buffer.byteLength(JSON.stringify(value));
          }
        }
      }
      
      return totalSize;
    });
  }

  /**
   * Update metadata for key access
   */
  private updateMetadata(key: string, location: 'memory' | 'disk'): void {
    const existing = this.metadata.get(key);
    
    if (existing) {
      existing.lastAccess = Date.now();
      existing.accessCount++;
    } else {
      this.metadata.set(key, {
        location,
        lastAccess: Date.now(),
        accessCount: 1,
        priority: MemoryPriority.MEDIUM
      });
    }
  }

  /**
   * Start background synchronization
   */
  private startBackgroundSync(): void {
    // Sync every minute
    this.syncInterval = setInterval(async () => {
      await this.performBackgroundSync();
    }, 60000);
  }

  /**
   * Stop background synchronization
   */
  private stopBackgroundSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = undefined;
    }
  }

  /**
   * Perform background synchronization
   */
  private async performBackgroundSync(): Promise<void> {
    const now = Date.now();
    const coldTimeout = this.coldThreshold * 60 * 1000;
    
    for (const [key, meta] of this.metadata.entries()) {
      try {
        // Demote cold entries from memory to disk only
        if (meta.location === 'both' || meta.location === 'memory') {
          if (now - meta.lastAccess > coldTimeout) {
            const value = await this.memory.get(key);
            
            if (value !== undefined) {
              // Ensure it's on disk
              if (meta.location === 'memory') {
                await this.disk.set(key, value);
              }
              
              // Remove from memory if low priority
              if (meta.priority <= MemoryPriority.LOW) {
                await this.memory.delete(key);
                meta.location = 'disk';
              }
            }
          }
        }
      } catch (error) {
        console.error(`Failed to sync key ${key}:`, error);
      }
    }
  }

  /**
   * Sync all memory data to disk
   */
  private async syncToDisk(): Promise<void> {
    for (const [key, meta] of this.metadata.entries()) {
      if (meta.location === 'memory' || meta.location === 'both') {
        try {
          const value = await this.memory.get(key);
          if (value !== undefined) {
            await this.disk.set(key, value);
          }
        } catch (error) {
          console.error(`Failed to sync key ${key} to disk:`, error);
        }
      }
    }
  }

  /**
   * Load metadata from disk
   */
  private async loadMetadata(): Promise<void> {
    try {
      const metaData = await this.disk.get<Record<string, HybridEntry>>('__hybrid_metadata__');
      if (metaData) {
        this.metadata = new Map(Object.entries(metaData));
      }
    } catch (error) {
      // Metadata doesn't exist yet
      this.metadata = new Map();
    }
  }

  /**
   * Save metadata to disk
   */
  private async saveMetadata(): Promise<void> {
    const metaData = Object.fromEntries(this.metadata);
    await this.disk.set('__hybrid_metadata__', metaData);
  }

  /**
   * Promote entry to memory
   */
  async promote(key: string): Promise<void> {
    const value = await this.disk.get(key);
    if (value !== undefined) {
      await this.memory.set(key, value);
      
      const meta = this.metadata.get(key);
      if (meta) {
        meta.location = 'both';
      }
    }
  }

  /**
   * Demote entry to disk only
   */
  async demote(key: string): Promise<void> {
    const value = await this.memory.get(key);
    if (value !== undefined) {
      await this.disk.set(key, value);
      await this.memory.delete(key);
      
      const meta = this.metadata.get(key);
      if (meta) {
        meta.location = 'disk';
      }
    }
  }

  /**
   * Get storage statistics
   */
  async getStats(): Promise<{
    memoryEntries: number;
    diskEntries: number;
    hybridEntries: number;
    hotEntries: number;
    coldEntries: number;
    totalSize: number;
  }> {
    let memoryOnly = 0;
    let diskOnly = 0;
    let both = 0;
    let hot = 0;
    let cold = 0;
    
    const now = Date.now();
    const coldTimeout = this.coldThreshold * 60 * 1000;
    
    for (const [, meta] of this.metadata.entries()) {
      switch (meta.location) {
        case 'memory':
          memoryOnly++;
          break;
        case 'disk':
          diskOnly++;
          break;
        case 'both':
          both++;
          break;
      }
      
      if (meta.accessCount >= this.hotThreshold) {
        hot++;
      }
      
      if (now - meta.lastAccess > coldTimeout) {
        cold++;
      }
    }
    
    const totalSize = await this.size();
    
    return {
      memoryEntries: memoryOnly + both,
      diskEntries: diskOnly + both,
      hybridEntries: both,
      hotEntries: hot,
      coldEntries: cold,
      totalSize
    };
  }

  /**
   * Optimize storage by rebalancing entries
   */
  async optimize(): Promise<void> {
    const stats = await this.getStats();
    
    // If memory is getting full, demote cold entries
    const memorySize = await this.memory.size();
    const maxMemorySize = 100 * 1024 * 1024; // 100MB threshold
    
    if (memorySize > maxMemorySize) {
      const entries = Array.from(this.metadata.entries())
        .filter(([, meta]) => meta.location !== 'disk')
        .sort((a, b) => a[1].lastAccess - b[1].lastAccess);
      
      // Demote oldest entries
      const toDemote = Math.floor(entries.length * 0.2); // Demote 20%
      for (let i = 0; i < toDemote; i++) {
        await this.demote(entries[i][0]);
      }
    }
  }
}
