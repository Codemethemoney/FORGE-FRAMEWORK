/**
 * @module @forge/tcode-core/storage/deduplicated
 * @fileoverview Deduplicated storage implementation to eliminate duplicate content
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

import { createHash } from 'crypto';
import { StorageError } from '../errors';

/**
 * Storage adapter interface
 */
interface StorageAdapter {
  store(key: string, value: Uint8Array): Promise<void>;
  retrieve(key: string): Promise<Uint8Array | null>;
  delete(key: string): Promise<boolean>;
  exists(key: string): Promise<boolean>;
}

/**
 * Reference count entry for deduplication
 */
interface RefCountEntry {
  contentHash: string;
  refCount: number;
  size: number;
}

/**
 * Deduplicated storage implementation
 * Stores unique content once and maintains reference counts
 */
export class DeduplicatedStorage implements StorageAdapter {
  private adapter: StorageAdapter;
  private hashToContent: Map<string, string>; // Maps content hash to storage key
  private keyToHash: Map<string, string>; // Maps storage key to content hash
  private refCounts: Map<string, RefCountEntry>;
  private stats = {
    totalStored: 0,
    uniqueStored: 0,
    duplicates: 0,
    savedBytes: 0,
    ratio: 0
  };

  constructor(adapter: StorageAdapter) {
    this.adapter = adapter;
    this.hashToContent = new Map();
    this.keyToHash = new Map();
    this.refCounts = new Map();
  }

  /**
   * Store content with deduplication
   * @param key - Storage key
   * @param value - Content to store
   */
  async store(key: string, value: Uint8Array): Promise<void> {
    try {
      // Calculate content hash for deduplication
      const contentHash = this.calculateHash(value);

      // Check if content already exists
      const existingKey = this.hashToContent.get(contentHash);

      if (existingKey) {
        // Content already stored, just update references
        this.keyToHash.set(key, contentHash);
        
        const refEntry = this.refCounts.get(contentHash)!;
        refEntry.refCount++;
        
        // Update statistics
        this.stats.duplicates++;
        this.stats.savedBytes += value.length;
        this.stats.totalStored++;
        this.updateRatio();

        console.debug(`[DeduplicatedStorage] Duplicate detected for ${key}, saved ${value.length} bytes`);
      } else {
        // New unique content, store it
        await this.adapter.store(key, value);
        
        this.hashToContent.set(contentHash, key);
        this.keyToHash.set(key, contentHash);
        this.refCounts.set(contentHash, {
          contentHash,
          refCount: 1,
          size: value.length
        });

        // Update statistics
        this.stats.uniqueStored++;
        this.stats.totalStored++;
        this.updateRatio();
      }
    } catch (error) {
      throw new StorageError(
        `Failed to store deduplicated content: ${(error as Error).message}`,
        { key, size: value.length }
      );
    }
  }

  /**
   * Retrieve content
   * @param key - Storage key
   * @returns Content or null
   */
  async retrieve(key: string): Promise<Uint8Array | null> {
    try {
      // Get content hash for this key
      const contentHash = this.keyToHash.get(key);
      if (!contentHash) {
        return null;
      }

      // Get the actual storage key
      const storageKey = this.hashToContent.get(contentHash);
      if (!storageKey) {
        throw new StorageError('Inconsistent deduplication state');
      }

      // Retrieve from underlying storage
      return await this.adapter.retrieve(storageKey);
    } catch (error) {
      throw new StorageError(
        `Failed to retrieve deduplicated content: ${(error as Error).message}`,
        { key }
      );
    }
  }

  /**
   * Delete content with reference counting
   * @param key - Storage key
   * @returns True if deleted
   */
  async delete(key: string): Promise<boolean> {
    try {
      // Get content hash for this key
      const contentHash = this.keyToHash.get(key);
      if (!contentHash) {
        return false;
      }

      // Remove key mapping
      this.keyToHash.delete(key);

      // Update reference count
      const refEntry = this.refCounts.get(contentHash);
      if (!refEntry) {
        throw new StorageError('Missing reference count entry');
      }

      refEntry.refCount--;

      if (refEntry.refCount === 0) {
        // No more references, delete actual content
        const storageKey = this.hashToContent.get(contentHash);
        if (storageKey) {
          await this.adapter.delete(storageKey);
          this.hashToContent.delete(contentHash);
          this.refCounts.delete(contentHash);
          
          // Update statistics
          this.stats.uniqueStored--;
        }
      }

      // Update statistics
      this.stats.totalStored--;
      this.updateRatio();

      return true;
    } catch (error) {
      throw new StorageError(
        `Failed to delete deduplicated content: ${(error as Error).message}`,
        { key }
      );
    }
  }

  /**
   * Check if content exists
   * @param key - Storage key
   * @returns True if exists
   */
  async exists(key: string): Promise<boolean> {
    const contentHash = this.keyToHash.get(key);
    if (!contentHash) {
      return false;
    }

    const storageKey = this.hashToContent.get(contentHash);
    if (!storageKey) {
      return false;
    }

    return await this.adapter.exists(storageKey);
  }

  /**
   * Calculate hash for deduplication
   */
  private calculateHash(content: Uint8Array): string {
    const hash = createHash('sha256');
    hash.update(content);
    return hash.digest('hex');
  }

  /**
   * Update deduplication ratio
   */
  private updateRatio(): void {
    if (this.stats.totalStored > 0) {
      this.stats.ratio = this.stats.duplicates / this.stats.totalStored;
    }
  }

  /**
   * Get deduplication statistics
   */
  getStats(): typeof this.stats & {
    averageRefCount: number;
    totalSize: number;
    uniqueSize: number;
  } {
    let totalRefs = 0;
    let totalSize = 0;
    let uniqueSize = 0;

    for (const entry of this.refCounts.values()) {
      totalRefs += entry.refCount;
      totalSize += entry.size * entry.refCount;
      uniqueSize += entry.size;
    }

    return {
      ...this.stats,
      averageRefCount: this.refCounts.size > 0 ? totalRefs / this.refCounts.size : 0,
      totalSize,
      uniqueSize
    };
  }

  /**
   * Get detailed deduplication report
   */
  getDeduplicationReport(): {
    mostDuplicated: Array<{
      hash: string;
      refCount: number;
      size: number;
      savedBytes: number;
    }>;
    summary: {
      totalKeys: number;
      uniqueContent: number;
      spaceEfficiency: number;
    };
  } {
    // Find most duplicated content
    const sorted = Array.from(this.refCounts.values())
      .sort((a, b) => b.refCount - a.refCount)
      .slice(0, 10)
      .map(entry => ({
        hash: entry.contentHash,
        refCount: entry.refCount,
        size: entry.size,
        savedBytes: entry.size * (entry.refCount - 1)
      }));

    // Calculate space efficiency
    const totalLogicalSize = Array.from(this.refCounts.values())
      .reduce((sum, entry) => sum + (entry.size * entry.refCount), 0);
    const actualSize = Array.from(this.refCounts.values())
      .reduce((sum, entry) => sum + entry.size, 0);
    const spaceEfficiency = totalLogicalSize > 0 ? actualSize / totalLogicalSize : 1;

    return {
      mostDuplicated: sorted,
      summary: {
        totalKeys: this.keyToHash.size,
        uniqueContent: this.hashToContent.size,
        spaceEfficiency
      }
    };
  }

  /**
   * Clear all deduplication mappings
   */
  async clear(): Promise<void> {
    this.hashToContent.clear();
    this.keyToHash.clear();
    this.refCounts.clear();
    this.stats = {
      totalStored: 0,
      uniqueStored: 0,
      duplicates: 0,
      savedBytes: 0,
      ratio: 0
    };
  }

  /**
   * Flush any pending operations
   */
  async flush(): Promise<void> {
    // No-op for deduplicated storage
  }

  /**
   * Verify deduplication integrity
   */
  async verifyIntegrity(): Promise<{
    valid: boolean;
    errors: string[];
  }> {
    const errors: string[] = [];

    // Check consistency between maps
    for (const [key, hash] of this.keyToHash) {
      if (!this.hashToContent.has(hash)) {
        errors.push(`Missing content mapping for hash: ${hash}`);
      }
      if (!this.refCounts.has(hash)) {
        errors.push(`Missing reference count for hash: ${hash}`);
      }
    }

    // Verify reference counts
    const actualRefCounts = new Map<string, number>();
    for (const hash of this.keyToHash.values()) {
      actualRefCounts.set(hash, (actualRefCounts.get(hash) || 0) + 1);
    }

    for (const [hash, expected] of actualRefCounts) {
      const entry = this.refCounts.get(hash);
      if (!entry) {
        errors.push(`Missing reference count entry for: ${hash}`);
      } else if (entry.refCount !== expected) {
        errors.push(`Reference count mismatch for ${hash}: expected ${expected}, got ${entry.refCount}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}