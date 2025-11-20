/**
 * @module @forge/tcode-core/storage/compressed
 * @fileoverview Compressed storage implementation for space efficiency
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { promisify } from 'util';
import { gzip, gunzip, brotliCompress, brotliDecompress, constants } from 'zlib';
import { StorageError } from '../errors';
// Promisify compression functions
const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);
const brotliCompressAsync = promisify(brotliCompress);
const brotliDecompressAsync = promisify(brotliDecompress);
/**
 * Compressed storage implementation
 * Automatically compresses content based on size and type
 */
export class CompressedStorage {
    adapter;
    algorithm;
    compressionLevel;
    threshold;
    stats = {
        compressed: 0,
        decompressed: 0,
        totalOriginalSize: 0,
        totalCompressedSize: 0,
        ratio: 0
    };
    constructor(adapter, algorithm = 'gzip', compressionLevel = 6, threshold = 1024) {
        this.adapter = adapter;
        this.algorithm = algorithm;
        this.compressionLevel = compressionLevel;
        this.threshold = threshold;
    }
    /**
     * Store content with automatic compression
     * @param key - Storage key
     * @param value - Content to store
     */
    async store(key, value) {
        try {
            // Check if compression is needed
            if (value.length < this.threshold || this.algorithm === 'none') {
                // Store uncompressed
                await this.adapter.store(key, value);
                return;
            }
            // Compress content
            const compressed = await this.compress(value);
            // Only use compression if it reduces size
            if (compressed.length < value.length * 0.9) {
                // Add compression header
                const withHeader = this.addHeader(compressed, value.length);
                await this.adapter.store(key, withHeader);
                // Update statistics
                this.stats.compressed++;
                this.stats.totalOriginalSize += value.length;
                this.stats.totalCompressedSize += compressed.length;
                this.updateRatio();
            }
            else {
                // Store uncompressed if compression doesn't help
                await this.adapter.store(key, value);
            }
        }
        catch (error) {
            throw new StorageError(`Failed to store compressed content: ${error.message}`, { key, size: value.length });
        }
    }
    /**
     * Retrieve content with automatic decompression
     * @param key - Storage key
     * @returns Decompressed content or null
     */
    async retrieve(key) {
        try {
            const stored = await this.adapter.retrieve(key);
            if (!stored) {
                return null;
            }
            // Check if content is compressed
            const header = this.extractHeader(stored);
            if (header) {
                // Decompress content
                const compressed = stored.slice(16); // Skip header
                const decompressed = await this.decompress(compressed, header.algorithm);
                // Validate decompressed size
                if (decompressed.length !== header.originalSize) {
                    throw new StorageError('Decompression size mismatch');
                }
                this.stats.decompressed++;
                return decompressed;
            }
            // Return uncompressed content
            return stored;
        }
        catch (error) {
            throw new StorageError(`Failed to retrieve compressed content: ${error.message}`, { key });
        }
    }
    /**
     * Compress content using configured algorithm
     */
    async compress(content) {
        const buffer = Buffer.from(content);
        switch (this.algorithm) {
            case 'gzip':
                return new Uint8Array(await gzipAsync(buffer, { level: this.compressionLevel }));
            case 'brotli':
                return new Uint8Array(await brotliCompressAsync(buffer, {
                    params: {
                        [constants.BROTLI_PARAM_QUALITY]: this.compressionLevel
                    }
                }));
            case 'none':
            default:
                return content;
        }
    }
    /**
     * Decompress content based on algorithm
     */
    async decompress(content, algorithm) {
        const buffer = Buffer.from(content);
        switch (algorithm) {
            case 'gzip':
                return new Uint8Array(await gunzipAsync(buffer));
            case 'brotli':
                return new Uint8Array(await brotliDecompressAsync(buffer));
            case 'none':
            default:
                return content;
        }
    }
    /**
     * Add compression header to content
     */
    addHeader(compressed, originalSize) {
        const header = new Uint8Array(16);
        const view = new DataView(header.buffer);
        // Magic number to identify compressed content
        view.setUint32(0, 0x54434F4D); // 'TCOM'
        // Algorithm identifier
        view.setUint8(4, this.getAlgorithmId());
        // Original size
        view.setUint32(5, originalSize, true);
        // Compressed size
        view.setUint32(9, compressed.length, true);
        // Version
        view.setUint8(13, 1);
        // Combine header and compressed content
        const result = new Uint8Array(header.length + compressed.length);
        result.set(header, 0);
        result.set(compressed, header.length);
        return result;
    }
    /**
     * Extract compression header from content
     */
    extractHeader(content) {
        if (content.length < 16) {
            return null;
        }
        const view = new DataView(content.buffer, content.byteOffset);
        // Check magic number
        if (view.getUint32(0) !== 0x54434F4D) {
            return null;
        }
        const algorithmId = view.getUint8(4);
        const originalSize = view.getUint32(5, true);
        const compressedSize = view.getUint32(9, true);
        return {
            algorithm: this.getAlgorithmFromId(algorithmId),
            originalSize,
            compressedSize
        };
    }
    /**
     * Get algorithm ID for header
     */
    getAlgorithmId() {
        switch (this.algorithm) {
            case 'gzip': return 1;
            case 'brotli': return 2;
            case 'none': return 0;
            default: return 0;
        }
    }
    /**
     * Get algorithm from ID
     */
    getAlgorithmFromId(id) {
        switch (id) {
            case 1: return 'gzip';
            case 2: return 'brotli';
            case 0: return 'none';
            default: return 'none';
        }
    }
    /**
     * Update compression ratio
     */
    updateRatio() {
        if (this.stats.totalOriginalSize > 0) {
            this.stats.ratio = 1 - (this.stats.totalCompressedSize / this.stats.totalOriginalSize);
        }
    }
    /**
     * Delete content
     */
    async delete(key) {
        return this.adapter.delete(key);
    }
    /**
     * Check if content exists
     */
    async exists(key) {
        return this.adapter.exists(key);
    }
    /**
     * Get compression statistics
     */
    getStats() {
        return { ...this.stats };
    }
    /**
     * Reset statistics
     */
    resetStats() {
        this.stats = {
            compressed: 0,
            decompressed: 0,
            totalOriginalSize: 0,
            totalCompressedSize: 0,
            ratio: 0
        };
    }
    /**
     * Flush any pending operations
     */
    async flush() {
        // No-op for compressed storage
    }
}
//# sourceMappingURL=compressed.js.map