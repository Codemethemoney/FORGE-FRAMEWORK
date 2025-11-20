/**
 * @fileoverview Resource allocation manager with multiple strategies
 * @module @forge/agent-orchestrator/allocation
 * @version 1.0.0
 * @license MIT
 */
import type { ResourceAllocatorConfig, ResourcePool, AllocationRequest, AllocationResult, ResourceAllocation, AllocationManagerState, ResourceOptimizer } from '../types';
/**
 * Resource allocation manager
 */
export declare class ResourceAllocator {
    private readonly config;
    private readonly pools;
    private readonly allocations;
    private readonly strategies;
    private readonly optimizer;
    private readonly monitor;
    private readonly state;
    constructor(config?: Partial<ResourceAllocatorConfig>);
    /**
     * Initialize resource pools
     */
    private initializePools;
    /**
     * Initialize allocation strategies
     */
    private initializeStrategies;
    /**
     * Initialize empty capacity
     */
    private initializeCapacity;
    /**
     * Initialize manager state
     */
    private initializeState;
    /**
     * Create resource optimizer
     */
    private createOptimizer;
    /**
     * Create resource monitor
     */
    private createMonitor;
    /**
     * Allocate resources for a request
     */
    allocate(request: AllocationRequest): Promise<AllocationResult>;
    /**
     * Try to allocate resources
     */
    private tryAllocate;
    /**
     * Release allocated resources
     */
    release(allocationId: string): Promise<void>;
    /**
     * Validate allocation request
     */
    private validateRequest;
    /**
     * Check resource availability
     */
    private checkAvailability;
    /**
     * Check for resource contention
     */
    private checkContention;
    /**
     * Check if resources overlap
     */
    private resourcesOverlap;
    /**
     * Preempt resources for high-priority request
     */
    private preemptResources;
    /**
     * Create allocation object
     */
    private createAllocation;
    /**
     * Calculate allocated resources
     */
    private calculateAllocatedResources;
    /**
     * Reserve resources in pool
     */
    private reserveResources;
    /**
     * Release resources in pool
     */
    private releaseResources;
    /**
     * Get total available resources
     */
    private getTotalAvailable;
    /**
     * Flatten resource requirements
     */
    private flattenRequirements;
    /**
     * Record allocation in history
     */
    private recordAllocation;
    /**
     * Update statistics
     */
    private updateStatistics;
    /**
     * Update resource utilization
     */
    private updateUtilization;
    /**
     * Delay helper
     */
    private delay;
    /**
     * Get current state
     */
    getState(): AllocationManagerState;
    /**
     * Get pool information
     */
    getPool(poolId: string): ResourcePool | undefined;
    /**
     * Get all pools
     */
    getPools(): ResourcePool[];
    /**
     * Get allocation information
     */
    getAllocation(allocationId: string): ResourceAllocation | undefined;
    /**
     * Get all allocations
     */
    getAllocations(): ResourceAllocation[];
    /**
     * Get optimizer state
     */
    getOptimizer(): ResourceOptimizer;
    /**
     * Get monitor readings
     */
    getMonitorReadings(): Map<string, number>;
}
//# sourceMappingURL=resource-allocator.d.ts.map