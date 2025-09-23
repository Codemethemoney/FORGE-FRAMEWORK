/**
 * @module @forge/tcode-core/storage/integrity
 * @fileoverview Integrity storage with checksums and validation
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
 * Integrity metadata for stored content
 */
interface IntegrityMetadata {
  checksum: string;
  algorithm: 'crc32c' | 'md5' | 'sha1';
  size: number;
  timestamp: number;
}

/**
 * CRC32C implementation for fast checksums
 */
class CRC32C {
  private static readonly POLYNOMIAL = 0x82F63B78;
  private static readonly TABLE: Uint32Array = CRC32C.generateTable();

  private static generateTable(): Uint32Array {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let crc = i;
      for (let j = 0; j < 8; j++) {
        crc = (crc & 1) ? (crc >>> 1) ^ CRC32C.POLYNOMIAL : crc >>> 1;
      }
      table[i] = crc;
    }
    return table;
  }

  static calculate(data: Uint8Array): string {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < data.length; i++) {
      crc = (crc >>> 8) ^ CRC32C.TABLE[(crc ^ data[i]) & 0xFF];
    }
    return (crc ^ 0xFFFFFFFF).toString(16).padStart(8, '0');
  }
}

/**
 * Integrity storage implementation
 * Adds checksums and validation to stored content
 */
export class IntegrityStorage implements StorageAdapter {
  private adapter: StorageAdapter;
  private metadata: Map<string, IntegrityMetadata>;
  private algorithm: 'crc32c' | 'md5' | 'sha1';
  private validateOnRead: boolean;
  private stats = {
    stored: 0,
    retrieved: 0,
    validated: 0,
    corrupted: 0,
    repaired: 0
  };

  constructor(
    adapter: StorageAdapter,
    algorithm: 'crc32c' | 'md5' | 'sha1' = 'crc32c',
    validateOnRead: boolean = true
  ) {
    this.adapter = adapter;
    this.metadata = new Map();
    this.algorithm = algorithm;
    this.validateOnRead = validateOnRead;
  }

  /**
   * Store content with integrity metadata
   * @param key - Storage key
   * @param value - Content to store
   */
  async store(key: string, value: Uint8Array): Promise<void> {
    try {
      // Calculate checksum
      const checksum = this.calculateChecksum(value);

      // Create integrity metadata
      const metadata: IntegrityMetadata = {
        checksum,
        algorithm: this.algorithm,
        size: value.length,
        timestamp: Date.now()
      };

      // Store metadata
      this.metadata.set(key, metadata);

      // Add integrity header to content
      const withIntegrity = this.addIntegrityHeader(value, metadata);

      // Store content with integrity data
      await this.adapter.store(key, withIntegrity);

      // Update statistics
      this.stats.stored++;

    } catch (error) {
      throw new StorageError(
        `Failed to store with integrity: ${(error as Error).message}`,
        { key, size: value.length }
      );
    }
  }

  /**
   * Retrieve content with integrity validation
   * @param key - Storage key
   * @returns Validated content or null
   */
  async retrieve(key: string): Promise<Uint8Array | null> {
    try {
      // Retrieve content
      const stored = await this.adapter.retrieve(key);
      if (!stored) {
        return null;
      }

      // Extract integrity header
      const { content, metadata } = this.extractIntegrityHeader(stored);

      // Validate if enabled
      if (this.validateOnRead) {
        const isValid = await this.validate(content, metadata);
        
        if (!isValid) {
          this.stats.corrupted++;
          
          // Attempt recovery if possible
          const recovered = await this.attemptRecovery(key, content, metadata);
          if (recovered) {
            this.stats.repaired++;
            return recovered;
          }

          throw new StorageError('Content integrity validation failed', {
            key,
            expected: metadata.checksum,
            algorithm: metadata.algorithm
          });
        }

        this.stats.validated++;
      }

      // Update statistics
      this.stats.retrieved++;

      return content;

    } catch (error) {
      throw new StorageError(
        `Failed to retrieve with integrity: ${(error as Error).message}`,
        { key }
      );
    }
  }

  /**
   * Calculate checksum based on configured algorithm
   */
  private calculateChecksum(data: Uint8Array): string {
    switch (this.algorithm) {
      case 'crc32c':
        return CRC32C.calculate(data);
      
      case 'md5':
      case 'sha1':
        const hash = createHash(this.algorithm);
        hash.update(data);
        return hash.digest('hex');
      
      default:
        throw new StorageError(`Unknown checksum algorithm: ${this.algorithm}`);
    }
  }

  /**
   * Validate content against checksum
   */
  private async validate(
    content: Uint8Array,
    metadata: IntegrityMetadata
  ): Promise<boolean> {
    // Check size first (fast check)
    if (content.length !== metadata.size) {
      return false;
    }

    // Calculate current checksum
    const currentChecksum = this.calculateChecksum(content);

    // Compare checksums
    return this.constantTimeEqual(currentChecksum, metadata.checksum);
  }

  /**
   * Constant-time string comparison to prevent timing attacks
   */
  private constantTimeEqual(a: string, b: string): boolean {
    if (a.length !== b.length) {
      return false;
    }

    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }

    return result === 0;
  }

  /**
   * Add integrity header to content
   */
  private addIntegrityHeader(
    content: Uint8Array,
    metadata: IntegrityMetadata
  ): Uint8Array {
    // Create header (64 bytes)
    const header = new Uint8Array(64);
    const view = new DataView(header.buffer);

    // Magic number
    view.setUint32(0, 0x494E5447); // 'INTG'

    // Algorithm (1 byte)
    view.setUint8(4, this.getAlgorithmId());

    // Checksum (up to 32 bytes, starting at position 5)
    const checksumBytes = Buffer.from(metadata.checksum, 'hex');
    header.set(checksumBytes.slice(0, 32), 5);

    // Size (4 bytes at position 37)
    view.setUint32(37, metadata.size, true);

    // Timestamp (8 bytes at position 41)
    view.setBigUint64(41, BigInt(metadata.timestamp), true);

    // Version (1 byte at position 49)
    view.setUint8(49, 1);

    // Combine header and content
    const result = new Uint8Array(header.length + content.length);
    result.set(header, 0);
    result.set(content, header.length);

    return result;
  }

  /**
   * Extract integrity header from stored content
   */
  private extractIntegrityHeader(stored: Uint8Array): {
    content: Uint8Array;
    metadata: IntegrityMetadata;
  } {
    if (stored.length < 64) {
      throw new StorageError('Invalid integrity format: too short');
    }

    const view = new DataView(stored.buffer, stored.byteOffset);

    // Check magic number
    if (view.getUint32(0) !== 0x494E5447) {
      throw new StorageError('Invalid integrity format: bad magic');
    }

    // Extract algorithm
    const algorithmId = view.getUint8(4);
    const algorithm = this.getAlgorithmFromId(algorithmId);

    // Extract checksum
    const checksumLength = this.getChecksumLength(algorithm);
    const checksumBytes = stored.slice(5, 5 + checksumLength);
    const checksum = Buffer.from(checksumBytes).toString('hex');

    // Extract size
    const size = view.getUint32(37, true);

    // Extract timestamp
    const timestamp = Number(view.getBigUint64(41, true));

    // Extract content
    const content = stored.slice(64);

    return {
      content,
      metadata: {
        checksum,
        algorithm,
        size,
        timestamp
      }
    };
  }

  /**
   * Get algorithm ID for header
   */
  private getAlgorithmId(): number {
    switch (this.algorithm) {
      case 'crc32c': return 1;
      case 'md5': return 2;
      case 'sha1': return 3;
      default: return 0;
    }
  }

  /**
   * Get algorithm from ID
   */
  private getAlgorithmFromId(id: number): 'crc32c' | 'md5' | 'sha1' {
    switch (id) {
      case 1: return 'crc32c';
      case 2: return 'md5';
      case 3: return 'sha1';
      default: throw new StorageError(`Unknown algorithm ID: ${id}`);
    }
  }

  /**
   * Get checksum length for algorithm
   */
  private getChecksumLength(algorithm: 'crc32c' | 'md5' | 'sha1'): number {
    switch (algorithm) {
      case 'crc32c': return 4;
      case 'md5': return 16;
      case 'sha1': return 20;
      default: return 0;
    }
  }

  /**
   * Attempt to recover corrupted content
   */
  private async attemptRecovery(
    key: string,
    content: Uint8Array,
    metadata: IntegrityMetadata
  ): Promise<Uint8Array | null> {
    // In a production system, this could:
    // 1. Try to fetch from backup/replica
    // 2. Apply error correction codes
    // 3. Request retransmission
    
    // For now, we just return null
    console.error(`[IntegrityStorage] Content corruption detected for ${key}`);
    return null;
  }

  /**
   * Delete content
   */
  async delete(key: string): Promise<boolean> {
    this.metadata.delete(key);
    return await this.adapter.delete(key);
  }

  /**
   * Check if content exists
   */
  async exists(key: string): Promise<boolean> {
    return await this.adapter.exists(key);
  }

  /**
   * Get integrity statistics
   */
  getStats(): typeof this.stats & {
    validationRate: number;
    corruptionRate: number;
    repairRate: number;
  } {
    return {
      ...this.stats,
      validationRate: this.stats.retrieved > 0 
        ? this.stats.validated / this.stats.retrieved 
        : 0,
      corruptionRate: this.stats.validated > 0 
        ? this.stats.corrupted / this.stats.validated 
        : 0,
      repairRate: this.stats.corrupted > 0 
        ? this.stats.repaired / this.stats.corrupted 
        : 0
    };
  }

  /**
   * Verify all stored content
   */
  async verifyAll(): Promise<{
    total: number;
    valid: number;
    corrupted: string[];
  }> {
    const corrupted: string[] = [];
    let total = 0;
    let valid = 0;

    for (const [key, metadata] of this.metadata) {
      total++;
      
      try {
        const stored = await this.adapter.retrieve(key);
        if (stored) {
          const { content } = this.extractIntegrityHeader(stored);
          if (await this.validate(content, metadata)) {
            valid++;
          } else {
            corrupted.push(key);
          }
        }
      } catch (error) {
        corrupted.push(key);
      }
    }

    return { total, valid, corrupted };
  }

  /**
   * Flush any pending operations
   */
  async flush(): Promise<void> {
    // No-op for integrity storage
  }
}