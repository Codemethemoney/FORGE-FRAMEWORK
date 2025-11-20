/**
 * T-Code Service - REAL @forge/tcode-core Integration
 *
 * This service uses the actual FORGE T-Code library with:
 * - Blake3 WASM hashing (not SHA3)
 * - Sub-8ms retrieval SLA enforcement
 * - Multi-tier caching
 * - Compression & deduplication
 * - Performance telemetry
 *
 * API verified against libs/tcode-core/src/core/tcode.ts
 */

import { TCode } from '@forge/tcode-core';

/**
 * T-Code Service Wrapper
 * Provides a simple API for the Express server routes
 */
class TCodeService {
  constructor() {
    this.tcode = null;
    this.initPromise = null;
    this.initialized = false;
  }

  /**
   * Initialize the REAL T-Code engine
   * Called automatically on first use
   */
  async initialize() {
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        console.log('[T-CODE SERVICE] Initializing REAL T-Code engine...');

        // Initialize with memory storage backend
        // NOTE: TCode.initialize() tries to require('@forge/database') which may not exist
        // We'll catch that and use memory-only config
        this.tcode = await TCode.initialize({
          algorithm: 'blake3',              // ✅ REAL Blake3 WASM, not SHA3!
          compression: {
            enabled: true,
            algorithm: 'gzip',
            level: 6,
            threshold: 1024
          },
          deduplication: {
            enabled: true,
            strategy: 'hash-based',
            windowSize: 4096
          },
          integrity: {
            enabled: true,
            checksumAlgorithm: 'crc32c',
            validateOnRead: true
          },
          performance: {
            slaEnforcement: true,           // ✅ Enforce <8ms retrieval SLA
            telemetryEnabled: true,
            circuitBreakerEnabled: true
          },
          storage: {
            backend: 'memory',              // Start with memory, upgrade to postgres later
            maxSize: 100 * 1024 * 1024,    // 100MB limit
            compression: true
          },
          indexing: {
            parallel: true,
            memoryEfficient: true,
            maxEntries: 10_000_000
          },
          retrieval: {
            caching: true,
            cacheSize: 1000,
            streaming: false
          },
          limits: {
            maxMemoryUsage: 512 * 1024 * 1024,
            memoryPressureThreshold: 0.9
          }
        });

        this.initialized = true;
        console.log('[T-CODE SERVICE] ✅ REAL T-Code engine initialized successfully');
        console.log('[T-CODE SERVICE] ✅ Using Blake3 WASM hashing');
        console.log('[T-CODE SERVICE] ✅ SLA enforcement enabled (<8ms retrieval)');
        console.log('[T-CODE SERVICE] ✅ Compression & deduplication active');

      } catch (error) {
        console.error('[T-CODE SERVICE] ❌ Initialization failed:', error);
        // Don't throw - will retry on next call
        this.initPromise = null;
      }
    })();

    await this.initPromise;
    return this;
  }

  /**
   * Ensure initialized before any operation
   */
  async _ensureInitialized() {
    if (!this.initialized) {
      await this.initialize();
    }
    if (!this.initialized) {
      throw new Error('T-Code engine failed to initialize');
    }
  }

  /**
   * Store content using REAL T-Code engine
   * @param {string|Buffer} content - Content to store
   * @param {Object} metadata - Metadata to attach
   * @returns {Promise<string>} Content hash
   */
  async store(content, metadata = {}) {
    await this._ensureInitialized();

    // Convert to Buffer first if string
    const buffer = Buffer.isBuffer(content) ? content : Buffer.from(content);

    // Convert Buffer to Uint8Array (required by TCode.store())
    const uint8Array = new Uint8Array(buffer);

    // Use REAL T-Code store method
    // This internally does Blake3 hashing, compression, deduplication, etc.
    const hash = await this.tcode.store(uint8Array, {
      metadata: {
        size: buffer.length,
        timestamp: Date.now(),
        ...metadata
      }
    });

    console.log(`[T-CODE SERVICE] ✅ Stored with Blake3 hash: ${hash.substring(0, 16)}...`);
    return hash;
  }

  /**
   * Retrieve content with REAL <8ms SLA enforcement
   * @param {string} hash - Content hash
   * @returns {Promise<Object|null>} Entry with content and metadata, or null if not found
   */
  async retrieve(hash) {
    await this._ensureInitialized();

    const startTime = process.hrtime.bigint();

    try {
      // Use REAL T-Code retrieve
      // Returns Uint8Array, throws RetrievalError if not found
      const uint8Array = await this.tcode.retrieve(hash);

      const endTime = process.hrtime.bigint();
      const latency = Number(endTime - startTime) / 1_000_000; // Convert to ms

      // Convert Uint8Array back to Buffer for string conversion
      const buffer = Buffer.from(uint8Array);

      // Log SLA compliance
      if (latency > 8) {
        console.warn(`[T-CODE SERVICE] ⚠️  SLA violation: ${latency.toFixed(2)}ms (target <8ms)`);
      } else {
        console.log(`[T-CODE SERVICE] ✅ Retrieved in ${latency.toFixed(2)}ms`);
      }

      // Return in expected format
      return {
        hash,
        content: buffer.toString('utf-8'),
        metadata: {
          size: buffer.length,
          timestamp: Date.now(),
          latency: `${latency.toFixed(2)}ms`
        }
      };
    } catch (error) {
      // TCode throws RetrievalError if content not found
      // Convert to null for API compatibility
      if (error.message && error.message.includes('not found')) {
        return null;
      }
      throw error;
    }
  }

  /**
   * Search functionality
   * TODO: TCode doesn't have a built-in search() method yet
   * This is a stub that needs to be implemented with proper indexing
   * @param {string} query - Search query
   * @returns {Promise<Array>} Empty array (not yet implemented)
   */
  async search(query) {
    await this._ensureInitialized();

    // TODO: Implement search using TCode indexer
    // For now, return empty array
    console.warn('[T-CODE SERVICE] ⚠️  search() not yet implemented - returning empty results');
    return [];
  }

  /**
   * Get constellation visualization data
   * @returns {Promise<Object>} Constellation data
   */
  async getConstellation() {
    await this._ensureInitialized();

    // Get stats from REAL engine
    const stats = await this.tcode.getStats();

    // Transform to expected constellation format
    // TODO: Enhance this with real dependency graph data
    return {
      nodes: [],  // Would need to query index for all entries
      connections: [],
      metadata: {
        totalNodes: stats.index?.total || 0,
        totalConnections: 0,
        lastUpdated: new Date()
      }
    };
  }

  /**
   * Verify content integrity using Blake3 hash
   * Retrieves content and recalculates hash to verify no corruption
   * @param {string} hash - Content hash to verify
   * @returns {Promise<Object>} Verification result
   */
  async verifyIntegrity(hash) {
    await this._ensureInitialized();

    try {
      const startTime = process.hrtime.bigint();

      // First, retrieve the content
      const entry = await this.retrieve(hash);

      if (!entry) {
        return {
          hash,
          verified: false,
          error: 'Content not found',
          timestamp: new Date().toISOString()
        };
      }

      // Recalculate hash by storing the content again
      // TCode uses content-addressable storage, so same content = same hash
      const recalculatedHash = await this.store(entry.content, {
        verificationCheck: true
      });

      const endTime = process.hrtime.bigint();
      const latency = Number(endTime - startTime) / 1_000_000; // Convert to ms

      const verified = recalculatedHash === hash;

      if (verified) {
        console.log(`[T-CODE SERVICE] ✅ Integrity verified for ${hash.substring(0, 16)}... in ${latency.toFixed(2)}ms`);
      } else {
        console.warn(`[T-CODE SERVICE] ❌ Integrity FAILED for ${hash.substring(0, 16)}...`);
        console.warn(`[T-CODE SERVICE]    Expected: ${hash}`);
        console.warn(`[T-CODE SERVICE]    Got: ${recalculatedHash}`);
      }

      return {
        hash,
        verified,
        recalculatedHash,
        size: entry.metadata.size,
        latency: `${latency.toFixed(2)}ms`,
        timestamp: new Date().toISOString(),
        algorithm: 'blake3'
      };

    } catch (error) {
      console.error('[T-CODE SERVICE] ❌ Integrity verification failed:', error);
      return {
        hash,
        verified: false,
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * Get metrics from REAL engine
   * Uses getStats() which returns PerformanceMetrics
   * @returns {Promise<Object>} Performance metrics
   */
  async getMetrics() {
    if (!this.initialized || !this.tcode) {
      return {
        totalEntries: 0,
        totalSize: 0,
        averageSize: 0,
        slaViolations: 0,
        averageLatency: 0,
        cacheHitRate: 0
      };
    }

    // Get REAL metrics from T-Code engine
    // getStats() returns PerformanceMetrics object
    const stats = await this.tcode.getStats();

    return {
      totalEntries: stats.index?.total || 0,
      totalSize: stats.storage?.size || 0,
      averageSize: stats.storage?.size / Math.max(stats.index?.total || 1, 1),
      slaViolations: stats.sla?.violations || 0,              // ✅ Real SLA tracking
      averageLatency: stats.operations?.retrieve?.latency?.mean || 0,  // ✅ Real performance data
      cacheHitRate: stats.storage?.cache?.hitRate || 0        // ✅ Cache performance
    };
  }
}

// Create and export singleton instance
const tcodeService = new TCodeService();

// Auto-initialize on import (async, won't block)
tcodeService.initialize().catch(err => {
  console.error('[T-CODE SERVICE] Failed to auto-initialize:', err.message);
});

export default tcodeService;
