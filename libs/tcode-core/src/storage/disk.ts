/**
 * @module @forge/tcode-core/storage/disk
 * @fileoverview Disk storage adapter implementation
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

import { promises as fs } from 'fs';
import * as path from 'path';
import { StorageError } from '../errors';

/**
 * Disk storage adapter for persistent storage
 */
export class DiskAdapter {
  private basePath: string;
  private initialized: boolean = false;
  private indexFile: string;
  private index: Map<string, { path: string; size: number }>;

  constructor(basePath: string = './tcode-storage') {
    this.basePath = path.resolve(basePath);
    this.indexFile = path.join(this.basePath, '.tcode-index.json');
    this.index = new Map();
  }

  /**
   * Initialize disk storage
   */
  async initialize(): Promise<void> {
    try {
      // Create base directory
      await fs.mkdir(this.basePath, { recursive: true });
      
      // Load index if exists
      try {
        const indexData = await fs.readFile(this.indexFile, 'utf-8');
        const indexArray = JSON.parse(indexData);
        this.index = new Map(indexArray);
      } catch {
        // Index doesn't exist, start fresh
        this.index = new Map();
        await this.saveIndex();
      }

      this.initialized = true;
    } catch (error) {
      throw new StorageError(`Failed to initialize disk storage: ${(error as Error).message}`);
    }
  }

  /**
   * Store content to disk
   */
  async store(key: string, value: Uint8Array): Promise<void> {
    await this.ensureInitialized();

    try {
      // Create subdirectories based on key prefix for better file distribution
      const prefix = key.slice(0, 2);
      const subdir = path.join(this.basePath, prefix);
      await fs.mkdir(subdir, { recursive: true });

      const filePath = path.join(subdir, `${key}.tcode`);
      
      // Write content
      await fs.writeFile(filePath, value);
      
      // Update index
      this.index.set(key, {
        path: path.relative(this.basePath, filePath),
        size: value.length
      });

      await this.saveIndex();
    } catch (error) {
      throw new StorageError(`Failed to store to disk: ${(error as Error).message}`);
    }
  }

  /**
   * Retrieve content from disk
   */
  async retrieve(key: string): Promise<Uint8Array | null> {
    await this.ensureInitialized();

    try {
      const entry = this.index.get(key);
      if (!entry) {
        return null;
      }

      const filePath = path.join(this.basePath, entry.path);
      const content = await fs.readFile(filePath);
      return new Uint8Array(content);
    } catch (error) {
      if ((error as any).code === 'ENOENT') {
        // File doesn't exist, remove from index
        this.index.delete(key);
        await this.saveIndex();
        return null;
      }
      throw new StorageError(`Failed to retrieve from disk: ${(error as Error).message}`);
    }
  }

  /**
   * Delete content from disk
   */
  async delete(key: string): Promise<boolean> {
    await this.ensureInitialized();

    try {
      const entry = this.index.get(key);
      if (!entry) {
        return false;
      }

      const filePath = path.join(this.basePath, entry.path);
      
      try {
        await fs.unlink(filePath);
      } catch (error) {
        if ((error as any).code !== 'ENOENT') {
          throw error;
        }
      }

      this.index.delete(key);
      await this.saveIndex();
      return true;
    } catch (error) {
      throw new StorageError(`Failed to delete from disk: ${(error as Error).message}`);
    }
  }

  /**
   * Check if content exists on disk
   */
  async exists(key: string): Promise<boolean> {
    await this.ensureInitialized();
    
    if (!this.index.has(key)) {
      return false;
    }

    // Verify file actually exists
    const entry = this.index.get(key)!;
    const filePath = path.join(this.basePath, entry.path);
    
    try {
      await fs.access(filePath);
      return true;
    } catch {
      // File doesn't exist, clean up index
      this.index.delete(key);
      await this.saveIndex();
      return false;
    }
  }

  /**
   * Clear all stored content
   */
  async clear(): Promise<void> {
    await this.ensureInitialized();

    try {
      // Remove all files
      for (const [key, entry] of this.index) {
        const filePath = path.join(this.basePath, entry.path);
        try {
          await fs.unlink(filePath);
        } catch {
          // Ignore errors
        }
      }

      // Clear index
      this.index.clear();
      await this.saveIndex();

      // Clean up empty subdirectories
      await this.cleanupEmptyDirs();
    } catch (error) {
      throw new StorageError(`Failed to clear disk storage: ${(error as Error).message}`);
    }
  }

  /**
   * Get total size of stored content
   */
  async getSize(): Promise<number> {
    await this.ensureInitialized();
    
    let totalSize = 0;
    for (const entry of this.index.values()) {
      totalSize += entry.size;
    }
    return totalSize;
  }

  /**
   * Save index to disk
   */
  private async saveIndex(): Promise<void> {
    try {
      const indexArray = Array.from(this.index.entries());
      const indexData = JSON.stringify(indexArray, null, 2);
      await fs.writeFile(this.indexFile, indexData);
    } catch (error) {
      console.error('[DiskAdapter] Failed to save index:', error);
    }
  }

  /**
   * Clean up empty directories
   */
  private async cleanupEmptyDirs(): Promise<void> {
    try {
      const dirs = await fs.readdir(this.basePath);
      
      for (const dir of dirs) {
        if (dir.startsWith('.')) continue; // Skip hidden files
        
        const dirPath = path.join(this.basePath, dir);
        const stat = await fs.stat(dirPath);
        
        if (stat.isDirectory()) {
          const files = await fs.readdir(dirPath);
          if (files.length === 0) {
            await fs.rmdir(dirPath);
          }
        }
      }
    } catch (error) {
      console.error('[DiskAdapter] Failed to cleanup directories:', error);
    }
  }

  /**
   * Ensure storage is initialized
   */
  private async ensureInitialized(): Promise<void> {
    if (!this.initialized) {
      await this.initialize();
    }
  }

  /**
   * Get storage statistics
   */
  async getStats(): Promise<{
    totalItems: number;
    totalSize: number;
    indexSize: number;
  }> {
    await this.ensureInitialized();

    const totalSize = await this.getSize();
    
    let indexSize = 0;
    try {
      const stat = await fs.stat(this.indexFile);
      indexSize = stat.size;
    } catch {
      // Index file doesn't exist
    }

    return {
      totalItems: this.index.size,
      totalSize,
      indexSize
    };
  }
}