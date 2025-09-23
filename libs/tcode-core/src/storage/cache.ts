/**
 * @module @forge/tcode-core/storage/cache
 * @description Caching layer for storage adapters
 */

import { StorageAdapter, StorageEntry, StorageMetadata } from '../types';
import { MemoryAdapter } from './memory';

export class CacheAdapter implements StorageAdapter {
  private cache: MemoryAdapter;
  private backend: StorageAdapter;

  constructor(backend: StorageAdapter, cache?: MemoryAdapter) {
    this.backend = backend;
    this.cache = cache || new MemoryAdapter({ maxSize: 50 * 1024 * 1024 }); // 50MB cache
  }

  async store(
    uri: string,
    content: Buffer,
    metadata?: StorageMetadata
  ): Promise<void> {
    // Store in both cache and backend
    await Promise.all([
      this.cache.store(uri, content, metadata),
      this.backend.store(uri, content, metadata),
    ]);
  }

  async retrieve(uri: string): Promise<StorageEntry | null> {
    // Try cache first
    const cached = await this.cache.retrieve(uri);
    if (cached) {
      return cached;
    }

    // Fallback to backend
    const entry = await this.backend.retrieve(uri);
    if (entry) {
      // Update cache
      await this.cache.store(uri, entry.content, entry.metadata);
    }

    return entry;
  }

  async exists(uri: string): Promise<boolean> {
    // Check cache first for speed
    if (await this.cache.exists(uri)) {
      return true;
    }
    return this.backend.exists(uri);
  }

  async delete(uri: string): Promise<boolean> {
    // Delete from both
    const [cacheResult, backendResult] = await Promise.all([
      this.cache.delete(uri),
      this.backend.delete(uri),
    ]);
    
    return cacheResult || backendResult;
  }

  async list(prefix?: string): Promise<string[]> {
    // List from backend (source of truth)
    return this.backend.list(prefix);
  }

  async clear(): Promise<void> {
    await Promise.all([
      this.cache.clear(),
      this.backend.clear?.(),
    ]);
  }

  async warmCache(uris: string[]): Promise<void> {
    const promises = uris.map(async (uri) => {
      const entry = await this.backend.retrieve(uri);
      if (entry) {
        await this.cache.store(uri, entry.content, entry.metadata);
      }
    });
    
    await Promise.all(promises);
  }

  getCacheStats() {
    return this.cache.getStats();
  }
}