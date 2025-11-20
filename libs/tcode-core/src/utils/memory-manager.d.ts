/**
 * @module @forge/tcode-core/utils/memory-manager
 * @fileoverview Memory management utilities for T-Code system
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */
/**
 * Memory statistics
 */
interface MemoryStats {
    used: number;
    limit: number;
    pressure: number;
    gcCount: number;
}
/**
 * Detailed memory statistics
 */
interface DetailedMemoryStats extends MemoryStats {
    heapUsed: number;
    heapTotal: number;
    external: number;
    arrayBuffers: number;
    rss?: number;
}
/**
 * Memory pressure levels
 */
interface MemoryPressure {
    level: 'low' | 'medium' | 'high' | 'critical';
    percentage: number;
    shouldGC: boolean;
    critical: boolean;
}
/**
 * Memory manager configuration
 */
interface MemoryManagerConfig {
    maxUsage: number;
    pressureThreshold: number;
    gcThreshold?: number;
    checkInterval?: number;
    autoGC?: boolean;
}
/**
 * Memory manager for monitoring and controlling memory usage
 */
export declare class MemoryManager {
    private config;
    private gcCount;
    private lastGCTime;
    private monitorInterval?;
    private memoryHistory;
    private maxHistorySize;
    constructor(config: MemoryManagerConfig);
    /**
     * Start automatic memory monitoring
     */
    private startMonitoring;
    /**
     * Stop memory monitoring
     */
    stopMonitoring(): void;
    /**
     * Check current memory pressure
     */
    checkPressure(): Promise<MemoryPressure>;
    /**
     * Get current memory usage
     */
    getMemoryUsage(): {
        used: number;
        total: number;
        percentage: number;
    };
    /**
     * Run garbage collection if available
     */
    runGC(): boolean;
    /**
     * Check if GC can be run
     */
    private canRunGC;
    /**
     * Get memory statistics
     */
    getStats(): MemoryStats;
    /**
     * Get detailed memory statistics
     */
    getDetailedStats(): DetailedMemoryStats;
    /**
     * Record memory usage history
     */
    private recordHistory;
    /**
     * Get memory usage trend
     */
    getMemoryTrend(): {
        trend: 'increasing' | 'decreasing' | 'stable';
        rate: number;
    };
    /**
     * Estimate time until memory limit
     */
    estimateTimeToLimit(): number | null;
    /**
     * Health check for memory manager
     */
    healthCheck(): Promise<'healthy' | 'degraded' | 'unhealthy'>;
    /**
     * Allocate memory with checking
     */
    allocate(size: number, tag?: string): Promise<void>;
    /**
     * Release memory hint
     */
    release(size: number, tag?: string): void;
    /**
     * Reset memory manager
     */
    reset(): void;
    /**
     * Shutdown memory manager
     */
    shutdown(): void;
}
export {};
//# sourceMappingURL=memory-manager.d.ts.map