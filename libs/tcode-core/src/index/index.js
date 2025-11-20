/**
 * @module @forge/tcode-core/index
 * @fileoverview T-Code indexer main implementation
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { EventEmitter } from 'events';
import { IndexingError } from '../errors';
import { ParallelIndexer } from './parallel';
import { MemoryEfficientIndex } from './memory-efficient';
import { IndexValidator } from './validator';
// Export sub-modules
export { ParallelIndexer } from './parallel';
export { MemoryEfficientIndex } from './memory-efficient';
export { IndexValidator } from './validator';
/**
 * Main T-Code indexer implementation
 * Provides ultra-fast indexing with parallel processing and memory efficiency
 */
export class TCodeIndexer extends EventEmitter {
    index;
    reverseIndex; // For tag-based search
    tenantIndex; // For tenant isolation
    parallelIndexer;
    memoryIndex;
    validator;
    config;
    stats = {
        entries: 0,
        hits: 0,
        misses: 0,
        evictions: 0,
        totalSize: 0
    };
    constructor(config) {
        super();
        this.config = config;
        this.index = new Map();
        this.reverseIndex = new Map();
        this.tenantIndex = new Map();
        this.validator = new IndexValidator();
    }
    /**
     * Create and initialize a T-Code indexer
     * @param config - Indexer configuration
     * @returns Initialized indexer
     */
    static async create(config = {}) {
        const indexer = new TCodeIndexer(config);
        await indexer.initialize();
        return indexer;
    }
    /**
     * Initialize the indexer
     */
    async initialize() {
        try {
            // Initialize parallel indexer if enabled
            if (this.config.parallel) {
                this.parallelIndexer = new ParallelIndexer();
                await this.parallelIndexer.initialize();
            }
            // Initialize memory-efficient index if enabled
            if (this.config.memoryEfficient) {
                this.memoryIndex = new MemoryEfficientIndex(this.config.maxEntries || 10_000_000);
            }
            // Load persisted index if path provided
            if (this.config.persistPath) {
                await this.loadFromDisk();
            }
            console.info('[TCodeIndexer] Initialized with config:', this.config);
        }
        catch (error) {
            throw new IndexingError(`Failed to initialize indexer: ${error.message}`);
        }
    }
    /**
     * Add an entry to the index
     * @param hash - T-Code hash
     * @param metadata - Entry metadata
     */
    async add(hash, metadata) {
        const startTime = performance.now();
        try {
            // Validate hash format
            if (!this.validator.validateHash(hash)) {
                throw new IndexingError(`Invalid hash format: ${hash}`);
            }
            // Check max entries limit
            if (this.config.maxEntries && this.stats.entries >= this.config.maxEntries) {
                await this.evictOldest();
            }
            // Add to main index
            this.index.set(hash, metadata);
            // Update reverse index for tags
            if (metadata.tags) {
                for (const tag of metadata.tags) {
                    if (!this.reverseIndex.has(tag)) {
                        this.reverseIndex.set(tag, new Set());
                    }
                    this.reverseIndex.get(tag).add(hash);
                }
            }
            // Update tenant index
            if (metadata.tenantId) {
                if (!this.tenantIndex.has(metadata.tenantId)) {
                    this.tenantIndex.set(metadata.tenantId, new Set());
                }
                this.tenantIndex.get(metadata.tenantId).add(hash);
            }
            // Add to parallel indexer if available
            if (this.parallelIndexer) {
                await this.parallelIndexer.index(hash, metadata);
            }
            // Add to memory-efficient index if available
            if (this.memoryIndex) {
                await this.memoryIndex.add(hash, metadata);
            }
            // Update statistics
            this.stats.entries++;
            this.stats.totalSize += metadata.size;
            // Emit event
            this.emit('entry:added', { hash, metadata });
            const duration = performance.now() - startTime;
            if (duration > 5) {
                console.warn(`[TCodeIndexer] Slow add: ${duration.toFixed(2)}ms`);
            }
        }
        catch (error) {
            throw new IndexingError(`Failed to add entry: ${error.message}`, { hash });
        }
    }
    /**
     * Get an entry from the index
     * @param hash - T-Code hash
     * @returns Entry metadata or null if not found
     */
    async get(hash) {
        const startTime = performance.now();
        try {
            // Check main index first
            const entry = this.index.get(hash);
            if (entry) {
                this.stats.hits++;
                // Update access time
                entry.accessed = Date.now();
                entry.accessCount = (entry.accessCount || 0) + 1;
                const duration = performance.now() - startTime;
                if (duration > 5) {
                    console.warn(`[TCodeIndexer] Slow get: ${duration.toFixed(2)}ms`);
                }
                return entry;
            }
            // Check memory-efficient index if available
            if (this.memoryIndex) {
                const memEntry = await this.memoryIndex.get(hash);
                if (memEntry) {
                    this.stats.hits++;
                    return memEntry;
                }
            }
            this.stats.misses++;
            return null;
        }
        catch (error) {
            throw new IndexingError(`Failed to get entry: ${error.message}`, { hash });
        }
    }
    /**
     * Delete an entry from the index
     * @param hash - T-Code hash
     * @returns True if deleted, false if not found
     */
    async delete(hash) {
        try {
            const entry = this.index.get(hash);
            if (!entry) {
                return false;
            }
            // Remove from main index
            this.index.delete(hash);
            // Remove from reverse index
            if (entry.tags) {
                for (const tag of entry.tags) {
                    const tagSet = this.reverseIndex.get(tag);
                    if (tagSet) {
                        tagSet.delete(hash);
                        if (tagSet.size === 0) {
                            this.reverseIndex.delete(tag);
                        }
                    }
                }
            }
            // Remove from tenant index
            if (entry.tenantId) {
                const tenantSet = this.tenantIndex.get(entry.tenantId);
                if (tenantSet) {
                    tenantSet.delete(hash);
                    if (tenantSet.size === 0) {
                        this.tenantIndex.delete(entry.tenantId);
                    }
                }
            }
            // Remove from parallel indexer
            if (this.parallelIndexer) {
                await this.parallelIndexer.remove(hash);
            }
            // Remove from memory-efficient index
            if (this.memoryIndex) {
                await this.memoryIndex.delete(hash);
            }
            // Update statistics
            this.stats.entries--;
            this.stats.totalSize -= entry.size;
            // Emit event
            this.emit('entry:deleted', { hash });
            return true;
        }
        catch (error) {
            throw new IndexingError(`Failed to delete entry: ${error.message}`, { hash });
        }
    }
    /**
     * Search the index based on criteria
     * @param criteria - Search criteria
     * @returns Array of matching hashes
     */
    async search(criteria) {
        const startTime = performance.now();
        try {
            let results = new Set();
            // Filter by tenant first if specified
            if (criteria.tenantId) {
                const tenantHashes = this.tenantIndex.get(criteria.tenantId);
                if (!tenantHashes || tenantHashes.size === 0) {
                    return [];
                }
                results = new Set(tenantHashes);
            }
            else {
                // Start with all hashes
                results = new Set(this.index.keys());
            }
            // Filter by tags
            if (criteria.tags && criteria.tags.length > 0) {
                const tagResults = new Set();
                for (const tag of criteria.tags) {
                    const tagHashes = this.reverseIndex.get(tag);
                    if (tagHashes) {
                        tagHashes.forEach(hash => {
                            if (results.has(hash)) {
                                tagResults.add(hash);
                            }
                        });
                    }
                }
                results = tagResults;
            }
            // Filter by size range
            if (criteria.sizeRange) {
                const sizeFiltered = new Set();
                results.forEach(hash => {
                    const entry = this.index.get(hash);
                    if (entry &&
                        entry.size >= criteria.sizeRange.min &&
                        entry.size <= criteria.sizeRange.max) {
                        sizeFiltered.add(hash);
                    }
                });
                results = sizeFiltered;
            }
            // Filter by time range
            if (criteria.timeRange) {
                const timeFiltered = new Set();
                results.forEach(hash => {
                    const entry = this.index.get(hash);
                    if (entry &&
                        entry.timestamp >= criteria.timeRange.start &&
                        entry.timestamp <= criteria.timeRange.end) {
                        timeFiltered.add(hash);
                    }
                });
                results = timeFiltered;
            }
            // Filter by metadata
            if (criteria.metadata) {
                const metaFiltered = new Set();
                results.forEach(hash => {
                    const entry = this.index.get(hash);
                    if (entry && entry.metadata &&
                        this.matchesMetadata(entry.metadata, criteria.metadata)) {
                        metaFiltered.add(hash);
                    }
                });
                results = metaFiltered;
            }
            const duration = performance.now() - startTime;
            if (duration > 10) {
                console.warn(`[TCodeIndexer] Slow search: ${duration.toFixed(2)}ms`);
            }
            return Array.from(results);
        }
        catch (error) {
            throw new IndexingError(`Search failed: ${error.message}`, { criteria });
        }
    }
    /**
     * Check if metadata matches search criteria
     */
    matchesMetadata(entryMeta, searchMeta) {
        for (const [key, value] of Object.entries(searchMeta)) {
            if (entryMeta[key] !== value) {
                return false;
            }
        }
        return true;
    }
    /**
     * Evict oldest entries when reaching max capacity
     */
    async evictOldest() {
        const entriesToEvict = Math.floor(this.index.size * 0.1); // Evict 10%
        const sortedEntries = Array.from(this.index.entries())
            .sort((a, b) => (a[1].accessed || a[1].timestamp) - (b[1].accessed || b[1].timestamp));
        for (let i = 0; i < entriesToEvict; i++) {
            const [hash] = sortedEntries[i];
            await this.delete(hash);
            this.stats.evictions++;
        }
        this.emit('entries:evicted', { count: entriesToEvict });
    }
    /**
     * Get index statistics
     */
    async getStats() {
        return {
            entries: this.stats.entries,
            size: this.stats.totalSize,
            hits: this.stats.hits,
            misses: this.stats.misses,
            evictions: this.stats.evictions
        };
    }
    /**
     * Get detailed index information
     */
    getDetailedInfo() {
        const totalRequests = this.stats.hits + this.stats.misses;
        return {
            totalEntries: this.stats.entries,
            totalSize: this.stats.totalSize,
            tenants: this.tenantIndex.size,
            tags: this.reverseIndex.size,
            averageEntrySize: this.stats.entries > 0
                ? this.stats.totalSize / this.stats.entries
                : 0,
            hitRate: totalRequests > 0
                ? this.stats.hits / totalRequests
                : 0
        };
    }
    /**
     * Clear the entire index
     */
    async clear() {
        this.index.clear();
        this.reverseIndex.clear();
        this.tenantIndex.clear();
        if (this.parallelIndexer) {
            await this.parallelIndexer.clear();
        }
        if (this.memoryIndex) {
            await this.memoryIndex.clear();
        }
        this.stats = {
            entries: 0,
            hits: 0,
            misses: 0,
            evictions: 0,
            totalSize: 0
        };
        this.emit('index:cleared');
    }
    /**
     * Load index from disk
     */
    async loadFromDisk() {
        // Placeholder for persistence implementation
        console.info('[TCodeIndexer] Loading from disk not yet implemented');
    }
    /**
     * Save index to disk
     */
    async saveToDisk() {
        if (!this.config.persistPath) {
            throw new IndexingError('No persist path configured');
        }
        // Placeholder for persistence implementation
        console.info('[TCodeIndexer] Saving to disk not yet implemented');
    }
    /**
     * Flush any pending operations
     */
    async flush() {
        if (this.parallelIndexer) {
            await this.parallelIndexer.flush();
        }
        if (this.config.persistPath) {
            await this.saveToDisk();
        }
    }
    /**
     * Shutdown the indexer
     */
    async shutdown() {
        await this.flush();
        if (this.parallelIndexer) {
            await this.parallelIndexer.shutdown();
        }
        if (this.memoryIndex) {
            await this.memoryIndex.shutdown();
        }
        this.emit('index:shutdown');
    }
    /**
     * Health check for the indexer
     */
    async healthCheck() {
        try {
            // Check if index is responsive
            const testHash = 'test-hash-' + Date.now();
            const testEntry = {
                size: 100,
                timestamp: Date.now()
            };
            await this.add(testHash, testEntry);
            const retrieved = await this.get(testHash);
            await this.delete(testHash);
            if (!retrieved) {
                return 'unhealthy';
            }
            return 'healthy';
        }
        catch {
            return 'unhealthy';
        }
    }
}
//# sourceMappingURL=index.js.map