/**
 * @module @forge/tcode-core/hash/blake3-wasm
 * @fileoverview Blake3 WASM implementation for real performance
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

import { TCodeHash } from '../types';
import { HashingError } from '../errors';

// Blake3 WASM module interface
interface Blake3WASM {
  hash(input: Uint8Array): Uint8Array;
  create_hasher(): Blake3Hasher;
  create_keyed(key: Uint8Array): Blake3Hasher;
}

interface Blake3Hasher {
  update(data: Uint8Array): void;
  finalize(): Uint8Array;
  finalize_xof(length: number): Uint8Array;
  reset(): void;
}

/**
 * Load and initialize Blake3 WASM module
 */
export class Blake3WASMLoader {
  private static instance: Blake3WASM | null = null;
  private static initPromise: Promise<Blake3WASM> | null = null;

  /**
   * Load Blake3 WASM module
   */
  static async load(): Promise<Blake3WASM> {
    if (Blake3WASMLoader.instance) {
      return Blake3WASMLoader.instance;
    }

    if (Blake3WASMLoader.initPromise) {
      return Blake3WASMLoader.initPromise;
    }

    Blake3WASMLoader.initPromise = Blake3WASMLoader.initialize();
    Blake3WASMLoader.instance = await Blake3WASMLoader.initPromise;
    return Blake3WASMLoader.instance;
  }

  /**
   * Initialize WASM module
   */
  private static async initialize(): Promise<Blake3WASM> {
    try {
      // Try to load real blake3-wasm module
      const blake3 = await import('blake3-wasm');
      
      // Initialize WASM if needed
      if (typeof blake3.default === 'function') {
        await blake3.default();
      }

      return {
        hash: (input: Uint8Array) => {
          return blake3.hash(input);
        },
        create_hasher: () => {
          const hasher = blake3.create_hasher();
          return {
            update: (data: Uint8Array) => hasher.update(data),
            finalize: () => new Uint8Array(hasher.finalize()),
            finalize_xof: (length: number) => new Uint8Array(hasher.finalize_xof(length)),
            reset: () => hasher.reset()
          };
        },
        create_keyed: (key: Uint8Array) => {
          const hasher = blake3.create_keyed(key);
          return {
            update: (data: Uint8Array) => hasher.update(data),
            finalize: () => new Uint8Array(hasher.finalize()),
            finalize_xof: (length: number) => new Uint8Array(hasher.finalize_xof(length)),
            reset: () => hasher.reset()
          };
        }
      };
    } catch (error) {
      console.warn('[Blake3WASM] Failed to load blake3-wasm, using fallback implementation');
      
      // Fallback implementation using Web Crypto API or Node crypto
      return Blake3WASMLoader.createFallback();
    }
  }

  /**
   * Create fallback implementation
   */
  private static createFallback(): Blake3WASM {
    const crypto = typeof globalThis !== 'undefined' && globalThis.crypto
      ? globalThis.crypto
      : require('crypto').webcrypto;

    return {
      hash: async (input: Uint8Array) => {
        // Use SHA-256 as fallback (not ideal but functional)
        const hashBuffer = await crypto.subtle.digest('SHA-256', input);
        return new Uint8Array(hashBuffer);
      },
      create_hasher: () => {
        const chunks: Uint8Array[] = [];
        let totalLength = 0;

        return {
          update: (data: Uint8Array) => {
            chunks.push(new Uint8Array(data));
            totalLength += data.length;
          },
          finalize: () => {
            const combined = new Uint8Array(totalLength);
            let offset = 0;
            for (const chunk of chunks) {
              combined.set(chunk, offset);
              offset += chunk.length;
            }
            // Synchronous fallback using Node crypto
            const crypto = require('crypto');
            const hash = crypto.createHash('sha256');
            hash.update(combined);
            return new Uint8Array(hash.digest());
          },
          finalize_xof: (length: number) => {
            const result = new Uint8Array(length);
            const finalized = this.finalize();
            result.set(finalized.slice(0, Math.min(length, finalized.length)));
            return result;
          },
          reset: () => {
            chunks.length = 0;
            totalLength = 0;
          }
        };
      },
      create_keyed: (key: Uint8Array) => {
        // For fallback, just prepend key to data
        const hasher = this.create_hasher();
        hasher.update(key);
        return hasher;
      }
    } as any;
  }
}

/**
 * High-performance Blake3 implementation using WASM
 */
export class Blake3WASMHasher {
  private blake3: Blake3WASM | null = null;
  private initialized = false;

  /**
   * Initialize the WASM hasher
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    this.blake3 = await Blake3WASMLoader.load();
    this.initialized = true;
  }

  /**
   * Hash content using Blake3 WASM
   */
  async hash(content: Uint8Array, key?: Uint8Array): Promise<TCodeHash> {
    if (!this.initialized) {
      await this.initialize();
    }

    const startTime = performance.now();

    try {
      if (!content || content.length === 0) {
        throw new HashingError('Content cannot be empty');
      }

      let hashBytes: Uint8Array;

      if (key) {
        // Keyed hash
        const hasher = this.blake3!.create_keyed(key);
        hasher.update(content);
        hashBytes = hasher.finalize();
      } else {
        // Regular hash
        hashBytes = this.blake3!.hash(content);
      }

      // Convert to hex
      const hash = Array.from(hashBytes)
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');

      const duration = performance.now() - startTime;
      if (duration > 1) {
        console.warn(`[Blake3WASM] Hash took ${duration.toFixed(2)}ms (threshold: 1ms)`);
      }

      return hash;
    } catch (error) {
      throw new HashingError(
        `Failed to hash content: ${(error as Error).message}`,
        { size: content.length }
      );
    }
  }

  /**
   * Hash large content in streaming mode
   */
  async hashStream(
    chunks: AsyncIterable<Uint8Array>,
    key?: Uint8Array
  ): Promise<TCodeHash> {
    if (!this.initialized) {
      await this.initialize();
    }

    const startTime = performance.now();

    try {
      const hasher = key 
        ? this.blake3!.create_keyed(key)
        : this.blake3!.create_hasher();

      let totalSize = 0;
      for await (const chunk of chunks) {
        hasher.update(chunk);
        totalSize += chunk.length;
      }

      const hashBytes = hasher.finalize();

      // Convert to hex
      const hash = Array.from(hashBytes)
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');

      const duration = performance.now() - startTime;
      console.info(`[Blake3WASM] Streamed ${totalSize} bytes in ${duration.toFixed(2)}ms`);

      return hash;
    } catch (error) {
      throw new HashingError(
        `Failed to hash stream: ${(error as Error).message}`
      );
    }
  }

  /**
   * Verify content against hash
   */
  async verify(content: Uint8Array, expectedHash: TCodeHash): Promise<boolean> {
    const computedHash = await this.hash(content);
    return this.constantTimeEqual(computedHash, expectedHash);
  }

  /**
   * Constant-time comparison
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
   * Check if WASM is available
   */
  isWASMAvailable(): boolean {
    return typeof WebAssembly !== 'undefined';
  }

  /**
   * Get performance statistics
   */
  getStats(): {
    wasmAvailable: boolean;
    initialized: boolean;
  } {
    return {
      wasmAvailable: this.isWASMAvailable(),
      initialized: this.initialized
    };
  }
}