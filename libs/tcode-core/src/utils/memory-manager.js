/**
 * @module @forge/tcode-core/utils/memory-manager
 * @fileoverview Memory management utilities for T-Code system
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
import { MemoryPressureError } from '../errors';
/**
 * Memory manager for monitoring and controlling memory usage
 */
export class MemoryManager {
    config;
    gcCount = 0;
    lastGCTime = 0;
    monitorInterval;
    memoryHistory = [];
    maxHistorySize = 100;
    constructor(config) {
        this.config = {
            maxUsage: config.maxUsage,
            pressureThreshold: config.pressureThreshold,
            gcThreshold: config.gcThreshold ?? 0.8,
            checkInterval: config.checkInterval ?? 5000,
            autoGC: config.autoGC ?? true
        };
        if (this.config.autoGC) {
            this.startMonitoring();
        }
    }
    /**
     * Start automatic memory monitoring
     */
    startMonitoring() {
        this.monitorInterval = setInterval(() => {
            const pressure = this.checkPressure();
            if (pressure.shouldGC && this.canRunGC()) {
                this.runGC();
            }
            // Record history
            this.recordHistory();
        }, this.config.checkInterval);
    }
    /**
     * Stop memory monitoring
     */
    stopMonitoring() {
        if (this.monitorInterval) {
            clearInterval(this.monitorInterval);
            this.monitorInterval = undefined;
        }
    }
    /**
     * Check current memory pressure
     */
    async checkPressure() {
        const stats = this.getMemoryUsage();
        const percentage = stats.used / this.config.maxUsage;
        let level;
        let shouldGC = false;
        let critical = false;
        if (percentage < 0.5) {
            level = 'low';
        }
        else if (percentage < this.config.gcThreshold) {
            level = 'medium';
        }
        else if (percentage < this.config.pressureThreshold) {
            level = 'high';
            shouldGC = true;
        }
        else {
            level = 'critical';
            shouldGC = true;
            critical = true;
        }
        return {
            level,
            percentage,
            shouldGC,
            critical
        };
    }
    /**
     * Get current memory usage
     */
    getMemoryUsage() {
        if (typeof process !== 'undefined' && process.memoryUsage) {
            const usage = process.memoryUsage();
            return {
                used: usage.heapUsed + usage.external + usage.arrayBuffers,
                total: usage.heapTotal,
                percentage: usage.heapUsed / usage.heapTotal
            };
        }
        // Fallback for browser environment
        if (typeof performance !== 'undefined' && performance.memory) {
            const memory = performance.memory;
            return {
                used: memory.usedJSHeapSize,
                total: memory.totalJSHeapSize,
                percentage: memory.usedJSHeapSize / memory.totalJSHeapSize
            };
        }
        // Default fallback
        return {
            used: 0,
            total: this.config.maxUsage,
            percentage: 0
        };
    }
    /**
     * Run garbage collection if available
     */
    runGC() {
        if (!this.canRunGC()) {
            return false;
        }
        // Rate limit GC
        const now = Date.now();
        if (now - this.lastGCTime < 1000) {
            return false;
        }
        try {
            if (global.gc) {
                console.debug('[MemoryManager] Running garbage collection');
                global.gc();
                this.gcCount++;
                this.lastGCTime = now;
                return true;
            }
        }
        catch (error) {
            console.warn('[MemoryManager] GC failed:', error);
        }
        return false;
    }
    /**
     * Check if GC can be run
     */
    canRunGC() {
        return typeof global !== 'undefined' && typeof global.gc === 'function';
    }
    /**
     * Get memory statistics
     */
    getStats() {
        const usage = this.getMemoryUsage();
        return {
            used: usage.used,
            limit: this.config.maxUsage,
            pressure: usage.percentage,
            gcCount: this.gcCount
        };
    }
    /**
     * Get detailed memory statistics
     */
    getDetailedStats() {
        const basicStats = this.getStats();
        if (typeof process !== 'undefined' && process.memoryUsage) {
            const usage = process.memoryUsage();
            return {
                ...basicStats,
                heapUsed: usage.heapUsed,
                heapTotal: usage.heapTotal,
                external: usage.external,
                arrayBuffers: usage.arrayBuffers,
                rss: usage.rss
            };
        }
        return {
            ...basicStats,
            heapUsed: basicStats.used,
            heapTotal: basicStats.limit,
            external: 0,
            arrayBuffers: 0
        };
    }
    /**
     * Record memory usage history
     */
    recordHistory() {
        const usage = this.getMemoryUsage();
        this.memoryHistory.push({
            timestamp: Date.now(),
            usage: usage.used
        });
        // Limit history size
        if (this.memoryHistory.length > this.maxHistorySize) {
            this.memoryHistory.shift();
        }
    }
    /**
     * Get memory usage trend
     */
    getMemoryTrend() {
        if (this.memoryHistory.length < 2) {
            return { trend: 'stable', rate: 0 };
        }
        const recent = this.memoryHistory.slice(-10);
        const first = recent[0];
        const last = recent[recent.length - 1];
        const timeDiff = (last.timestamp - first.timestamp) / 1000; // Convert to seconds
        const usageDiff = last.usage - first.usage;
        const rate = usageDiff / timeDiff;
        let trend;
        if (Math.abs(rate) < 1024) { // Less than 1KB/s
            trend = 'stable';
        }
        else if (rate > 0) {
            trend = 'increasing';
        }
        else {
            trend = 'decreasing';
        }
        return { trend, rate: Math.abs(rate) };
    }
    /**
     * Estimate time until memory limit
     */
    estimateTimeToLimit() {
        const trend = this.getMemoryTrend();
        if (trend.trend !== 'increasing' || trend.rate === 0) {
            return null;
        }
        const currentUsage = this.getMemoryUsage();
        const remaining = this.config.maxUsage - currentUsage.used;
        if (remaining <= 0) {
            return 0;
        }
        return remaining / trend.rate; // Seconds until limit
    }
    /**
     * Health check for memory manager
     */
    async healthCheck() {
        const pressure = await this.checkPressure();
        if (pressure.critical) {
            return 'unhealthy';
        }
        if (pressure.level === 'high') {
            return 'degraded';
        }
        return 'healthy';
    }
    /**
     * Allocate memory with checking
     */
    async allocate(size, tag) {
        const current = this.getMemoryUsage();
        if (current.used + size > this.config.maxUsage) {
            // Try GC first
            if (this.runGC()) {
                await new Promise(resolve => setTimeout(resolve, 100));
                const afterGC = this.getMemoryUsage();
                if (afterGC.used + size > this.config.maxUsage) {
                    throw new MemoryPressureError(`Cannot allocate ${size} bytes: would exceed limit`, afterGC.used + size, this.config.maxUsage);
                }
            }
            else {
                throw new MemoryPressureError(`Cannot allocate ${size} bytes: would exceed limit`, current.used + size, this.config.maxUsage);
            }
        }
        console.debug(`[MemoryManager] Allocated ${size} bytes${tag ? ` for ${tag}` : ''}`);
    }
    /**
     * Release memory hint
     */
    release(size, tag) {
        console.debug(`[MemoryManager] Released ${size} bytes${tag ? ` from ${tag}` : ''}`);
        // Optionally trigger GC if significant amount released
        if (size > this.config.maxUsage * 0.1) {
            this.runGC();
        }
    }
    /**
     * Reset memory manager
     */
    reset() {
        this.gcCount = 0;
        this.lastGCTime = 0;
        this.memoryHistory = [];
    }
    /**
     * Shutdown memory manager
     */
    shutdown() {
        this.stopMonitoring();
        this.reset();
    }
}
//# sourceMappingURL=memory-manager.js.map