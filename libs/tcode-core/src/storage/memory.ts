/**
 * @module @forge/tcode-core/storage/memory
 * @description In-memory storage adapter for ultra-fast access
 */

import { StorageAdapter, StorageEntry, StorageMetadata } from '../types';
import { StorageError } from '../errors';

export class MemoryAdapter implements StorageAdapter {
  private storage: Map<string, StorageEntry> = new Map();
  private maxSize: number;
  private currentSize: number = 0;

  constructor(options: { maxSize?: number } = {}) {
    this.maxSize = options.maxSize || 100 * 1024 * 1024; // 100MB default
  }

  async store(
    uri: string,
    content: Buffer,
    metadata?: StorageMetadata
  ): Promise<void> {
    const size = content.length;
    
    // Check if we need to evict
    if (this.currentSize + size > this.maxSize) {
      await this.evictLRU(size);
    }

    const entry: StorageEntry = {
      uri,
      content,
      metadata: {
        ...metadata,
        size,
        created: new Date(),
        modified: new Date(),
        accessed: new Date(),
      },
    };

    this.storage.set(uri, entry);
    this.currentSize += size;
  }

  async retrieve(uri: string): Promise<StorageEntry | null> {
    const entry = this.storage.get(uri);
    if (!entry) return null;

    // Update access time
    entry.metadata.accessed = new Date();
    return entry;
  }

  async exists(uri: string): Promise<boolean> {
    return this.storage.has(uri);
  }

  async delete(uri: string): Promise<boolean> {
    const entry = this.storage.get(uri);
    if (!entry) return false;

    this.currentSize -= entry.metadata.size || 0;
    return this.storage.delete(uri);
  }

  async list(prefix?: string): Promise<string[]> {
    const uris: string[] = [];
    
    for (const [uri] of this.storage) {
      if (!prefix || uri.startsWith(prefix)) {
        uris.push(uri);
      }
    }
    
    return uris;
  }

  async clear(): Promise<void> {
    this.storage.clear();
    this.currentSize = 0;
  }

  private async evictLRU(neededSize: number): Promise<void> {
    const entries = Array.from(this.storage.entries());
    
    // Sort by access time (oldest first)
    entries.sort((a, b) => {
      const aTime = a[1].metadata.accessed?.getTime() || 0;
      const bTime = b[1].metadata.accessed?.getTime() || 0;
      return aTime - bTime;
    });

    let freedSize = 0;
    for (const [uri, entry] of entries) {
      if (freedSize >= neededSize) break;
      
      freedSize += entry.metadata.size || 0;
      await this.delete(uri);
    }
  }

  getStats(): {
    entries: number;
    currentSize: number;
    maxSize: number;
    utilization: number;
  } {
    return {
      entries: this.storage.size,
      currentSize: this.currentSize,
      maxSize: this.maxSize,
      utilization: (this.currentSize / this.maxSize) * 100,
    };
  }
}