/**
 * @fileoverview Resource allocation manager with multiple strategies
 * @module @forge/agent-orchestrator/allocation
 * @version 1.0.0
 * @license MIT
 */

import type {
  ResourceAllocatorConfig,
  AllocationStrategyType,
  ResourcePool,
  ResourceCapacity,
  AllocationRequest,
  AllocationResult,
  ResourceAllocation,
  AllocatedResources,
  AllocationState,
  AllocationManagerState,
  ResourceOptimizer,
  OptimizationGoal,
  OptimizationGoalType,
  ResourceMonitor,
  ResourceMetric,
  ResourceAlertRule,
} from '../types';
import { AllocationError, InsufficientResourcesError, ResourceContentionError } from '../errors';

/**
 * Resource allocation manager
 */
export class ResourceAllocator {
  private readonly config: ResourceAllocatorConfig;
  private readonly pools: Map<string, ResourcePool>;
  private readonly allocations: Map<string, ResourceAllocation>;
  private readonly strategies: Map<AllocationStrategyType, IAllocationStrategy>;
  private readonly optimizer: ResourceOptimizer;
  private readonly monitor: ResourceMonitor;
  private readonly state: AllocationManagerState;

  constructor(config: Partial<ResourceAllocatorConfig> = {}) {
    this.config = {
      strategy: config.strategy ?? AllocationStrategyType.BEST_FIT,
      enablePreemption: config.enablePreemption ?? false,
      enableOvercommit: config.enableOvercommit ?? false,
      overcommitRatio: config.overcommitRatio ?? 1.2,
      pools: config.pools ?? [],
      timeout: config.timeout ?? 5000,
      retryAttempts: config.retryAttempts ?? 3,
      ...config,
    };

    this.pools = new Map();
    this.allocations = new Map();
    this.strategies = new Map();
    this.state = this.initializeState();

    // Initialize components
    this.initializePools();
    this.initializeStrategies();
    this.optimizer = this.createOptimizer();
    this.monitor = this.createMonitor();
  }

  /**
   * Initialize resource pools
   */
  private initializePools(): void {
    for (const pool of this.config.pools) {
      this.pools.set(pool.id, {
        ...pool,
        available: { ...pool.capacity },
        reserved: this.initializeCapacity(),
      });
    }

    // Add default pool if none provided
    if (this.pools.size === 0) {
      const defaultPool: ResourcePool = {
        id: 'default',
        name: 'Default Pool',
        type: PoolType.COMPUTE,
        capacity: {
          cpu: 8,
          memory: 16384,
          storage: 100,
          network: 1000,
        },
        available: {
          cpu: 8,
          memory: 16384,
          storage: 100,
          network: 1000,
        },
        reserved: this.initializeCapacity(),
        metadata: {
          tier: 'standard',
          statistics: {
            totalAllocations: 0,
            activeAllocations: 0,
            avgUtilization: 0,
            peakUtilization: 0,
            successRate: 1,
            avgAllocationTime: 0,
          },
        },
      };
      this.pools.set('default', defaultPool);
    }
  }

  /**
   * Initialize allocation strategies
   */
  private initializeStrategies(): void {
    this.strategies.set(AllocationStrategyType.BEST_FIT, new BestFitStrategy());
    this.strategies.set(AllocationStrategyType.WORST_FIT, new WorstFitStrategy());
    this.strategies.set(AllocationStrategyType.FIRST_FIT, new FirstFitStrategy());
    this.strategies.set(AllocationStrategyType.NEXT_FIT, new NextFitStrategy());
    this.strategies.set(AllocationStrategyType.ROUND_ROBIN, new RoundRobinStrategy());
    this.strategies.set(AllocationStrategyType.WEIGHTED, new WeightedStrategy());
    this.strategies.set(AllocationStrategyType.PRIORITY, new PriorityStrategy());
    this.strategies.set(AllocationStrategyType.BINPACK, new BinpackStrategy());
  }

  /**
   * Initialize empty capacity
   */
  private initializeCapacity(): ResourceCapacity {
    return {
      cpu: 0,
      memory: 0,
      storage: 0,
      network: 0,
      gpu: 0,
      custom: new Map(),
    };
  }

  /**
   * Initialize manager state
   */
  private initializeState(): AllocationManagerState {
    return {
      allocations: new Map(),
      pendingRequests: [],
      pools: new Map(),
      history: [],
      statistics: {
        totalAllocations: 0,
        activeAllocations: 0,
        failedAllocations: 0,
        avgAllocationTime: 0,
        resourceUtilization: new Map(),
        successRate: 1,
        preemptionRate: 0,
      },
    };
  }

  /**
   * Create resource optimizer
   */
  private createOptimizer(): ResourceOptimizer {
    const goals: OptimizationGoal[] = [
      { type: OptimizationGoalType.MAXIMIZE_UTILIZATION, weight: 0.3 },
      { type: OptimizationGoalType.MINIMIZE_COST, weight: 0.2 },
      { type: OptimizationGoalType.BALANCE_LOAD, weight: 0.3 },
      { type: OptimizationGoalType.MINIMIZE_FRAGMENTATION, weight: 0.2 },
    ];

    return {
      goals,
      constraints: {},
      currentState: {
        efficiency: 0,
        cost: 0,
        utilization: new Map(),
        suggestions: [],
      },
      history: [],
    };
  }

  /**
   * Create resource monitor
   */
  private createMonitor(): ResourceMonitor {
    const metrics: ResourceMetric[] = [
      { name: 'cpu-usage', resourceType: 'cpu', method: 'gauge', unit: 'cores' },
      { name: 'memory-usage', resourceType: 'memory', method: 'gauge', unit: 'MB' },
      { name: 'allocation-rate', resourceType: 'all', method: 'counter', unit: 'req/s' },
    ];

    const alertRules: ResourceAlertRule[] = [
      {
        name: 'high-cpu-usage',
        metric: 'cpu-usage',
        threshold: 0.8,
        operator: 'gt',
        duration: 60000,
        severity: 'warning',
        actions: [],
      },
      {
        name: 'memory-exhaustion',
        metric: 'memory-usage',
        threshold: 0.95,
        operator: 'gt',
        duration: 30000,
        severity: 'critical',
        actions: [],
      },
    ];

    return {
      interval: 5000,
      metrics,
      alertRules,
      currentReadings: new Map(),
    };
  }

  /**
   * Allocate resources for a request
   */
  public async allocate(request: AllocationRequest): Promise<AllocationResult> {
    const startTime = Date.now();

    try {
      // Validate request
      this.validateRequest(request);

      // Add to pending requests
      this.state.pendingRequests.push(request);

      // Get allocation strategy
      const strategy = this.strategies.get(this.config.strategy);
      if (!strategy) {
        throw new AllocationError(`Unknown strategy: ${this.config.strategy}`);
      }

      // Try allocation with retries
      let lastError: Error | undefined;
      for (let attempt = 1; attempt <= this.config.retryAttempts; attempt++) {
        try {
          const result = await this.tryAllocate(request, strategy);
          
          // Update statistics
          this.updateStatistics(true, Date.now() - startTime);
          
          // Remove from pending
          this.state.pendingRequests = this.state.pendingRequests.filter(
            r => r.id !== request.id
          );
          
          return result;
        } catch (error) {
          lastError = error as Error;
          if (attempt < this.config.retryAttempts) {
            await this.delay(Math.pow(2, attempt) * 1000);
          }
        }
      }

      // Allocation failed
      this.updateStatistics(false, Date.now() - startTime);
      this.state.pendingRequests = this.state.pendingRequests.filter(
        r => r.id !== request.id
      );

      return {
        requestId: request.id,
        success: false,
        failureReason: lastError?.message || 'Allocation failed',
        allocationTime: Date.now() - startTime,
      };
    } catch (error) {
      throw new AllocationError(
        `Allocation failed: ${error instanceof Error ? error.message : String(error)}`,
        { requestId: request.id }
      );
    }
  }

  /**
   * Try to allocate resources
   */
  private async tryAllocate(
    request: AllocationRequest,
    strategy: IAllocationStrategy
  ): Promise<AllocationResult> {
    // Check resource availability
    const availability = this.checkAvailability(request.resources);
    if (!availability.available) {
      if (this.config.enablePreemption) {
        await this.preemptResources(request.resources);
      } else {
        throw new InsufficientResourcesError(
          this.flattenRequirements(request.resources.minimum),
          this.getTotalAvailable()
        );
      }
    }

    // Find suitable pool
    const pool = strategy.selectPool(request, Array.from(this.pools.values()));
    if (!pool) {
      throw new AllocationError('No suitable pool found');
    }

    // Check for contention
    const contention = this.checkContention(pool.id, request.taskId);
    if (contention.length > 0) {
      throw new ResourceContentionError(pool.id, contention);
    }

    // Create allocation
    const allocation = this.createAllocation(request, pool);
    
    // Reserve resources
    this.reserveResources(pool, allocation.resources);
    
    // Store allocation
    this.allocations.set(allocation.id, allocation);
    this.state.allocations.set(allocation.id, allocation);
    
    // Record in history
    this.recordAllocation(allocation);

    return {
      requestId: request.id,
      success: true,
      allocation,
      allocationTime: Date.now() - allocation.startTime,
      score: strategy.scoreAllocation(request, pool),
    };
  }

  /**
   * Release allocated resources
   */
  public async release(allocationId: string): Promise<void> {
    const allocation = this.allocations.get(allocationId);
    if (!allocation) {
      throw new AllocationError(`Allocation ${allocationId} not found`);
    }

    try {
      // Update allocation state
      allocation.state = AllocationState.RELEASING;
      
      // Find pool
      const pool = this.pools.get(allocation.poolId);
      if (!pool) {
        throw new AllocationError(`Pool ${allocation.poolId} not found`);
      }

      // Release resources
      this.releaseResources(pool, allocation.resources);
      
      // Update allocation
      allocation.state = AllocationState.RELEASED;
      allocation.endTime = Date.now();
      
      // Remove from active allocations
      this.allocations.delete(allocationId);
      this.state.allocations.delete(allocationId);
      
      // Update history
      const historyEntry = this.state.history.find(h => h.allocationId === allocationId);
      if (historyEntry) {
        historyEntry.endTime = allocation.endTime;
        historyEntry.finalState = AllocationState.RELEASED;
      }
    } catch (error) {
      throw new AllocationError(
        `Failed to release allocation: ${error instanceof Error ? error.message : String(error)}`,
        { allocationId }
      );
    }
  }

  /**
   * Validate allocation request
   */
  private validateRequest(request: AllocationRequest): void {
    if (!request.id) {
      throw new AllocationError('Request must have an ID');
    }

    if (!request.taskId) {
      throw new AllocationError('Request must have a task ID');
    }

    if (!request.resources) {
      throw new AllocationError('Request must specify resources');
    }

    if (!request.resources.minimum) {
      throw new AllocationError('Request must specify minimum resources');
    }

    // Check resource values
    const min = request.resources.minimum;
    if (min.cpu && min.cpu <= 0) {
      throw new AllocationError('CPU must be positive');
    }
    if (min.memory && min.memory <= 0) {
      throw new AllocationError('Memory must be positive');
    }
  }

  /**
   * Check resource availability
   */
  private checkAvailability(requirements: any): { available: boolean; shortages: string[] } {
    const shortages: string[] = [];
    let available = true;

    const totalAvailable = this.getTotalAvailable();
    const required = this.flattenRequirements(requirements.minimum);

    for (const [resource, amount] of Object.entries(required)) {
      if ((totalAvailable[resource] || 0) < amount) {
        available = false;
        shortages.push(resource);
      }
    }

    return { available, shortages };
  }

  /**
   * Check for resource contention
   */
  private checkContention(poolId: string, taskId: string): string[] {
    const contenders: string[] = [];
    
    for (const allocation of this.allocations.values()) {
      if (allocation.poolId === poolId && allocation.taskId !== taskId) {
        // Check if resources overlap
        if (this.resourcesOverlap(allocation)) {
          contenders.push(allocation.taskId);
        }
      }
    }
    
    return contenders;
  }

  /**
   * Check if resources overlap
   */
  private resourcesOverlap(allocation: ResourceAllocation): boolean {
    // Simplified check - in real implementation would check actual resource ranges
    return false;
  }

  /**
   * Preempt resources for high-priority request
   */
  private async preemptResources(requirements: any): Promise<void> {
    // Find allocations that can be preempted
    const preemptible = Array.from(this.allocations.values())
      .filter(a => a.metadata.priority === 'low')
      .sort((a, b) => (a.metadata.priority || 0) - (b.metadata.priority || 0));

    for (const allocation of preemptible) {
      await this.release(allocation.id);
      
      // Check if we have enough resources now
      const availability = this.checkAvailability(requirements);
      if (availability.available) {
        break;
      }
    }
  }

  /**
   * Create allocation object
   */
  private createAllocation(request: AllocationRequest, pool: ResourcePool): ResourceAllocation {
    const resources = this.calculateAllocatedResources(request, pool);
    
    return {
      id: `alloc-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      taskId: request.taskId,
      poolId: pool.id,
      resources,
      startTime: Date.now(),
      state: AllocationState.ALLOCATED,
      metadata: {
        version: 1,
        createdBy: 'orchestrator',
        lastModified: Date.now(),
        priority: request.priority,
        tags: [],
      },
    };
  }

  /**
   * Calculate allocated resources
   */
  private calculateAllocatedResources(
    request: AllocationRequest,
    pool: ResourcePool
  ): AllocatedResources {
    const resources: AllocatedResources = {};
    
    // Use optimal if available, otherwise minimum
    const target = request.resources.optimal || request.resources.minimum;
    
    if (target.cpu) {
      resources.cpu = Math.min(target.cpu, pool.available.cpu || 0);
    }
    if (target.memory) {
      resources.memory = Math.min(target.memory, pool.available.memory || 0);
    }
    if (target.storage) {
      resources.storage = Math.min(target.storage, pool.available.storage || 0);
    }
    if (target.network) {
      resources.network = Math.min(target.network, pool.available.network || 0);
    }
    if (target.gpu) {
      resources.gpu = Math.min(target.gpu, pool.available.gpu || 0);
    }
    
    return resources;
  }

  /**
   * Reserve resources in pool
   */
  private reserveResources(pool: ResourcePool, resources: AllocatedResources): void {
    if (resources.cpu) {
      pool.available.cpu = (pool.available.cpu || 0) - resources.cpu;
      pool.reserved.cpu = (pool.reserved.cpu || 0) + resources.cpu;
    }
    if (resources.memory) {
      pool.available.memory = (pool.available.memory || 0) - resources.memory;
      pool.reserved.memory = (pool.reserved.memory || 0) + resources.memory;
    }
    if (resources.storage) {
      pool.available.storage = (pool.available.storage || 0) - resources.storage;
      pool.reserved.storage = (pool.reserved.storage || 0) + resources.storage;
    }
    if (resources.network) {
      pool.available.network = (pool.available.network || 0) - resources.network;
      pool.reserved.network = (pool.reserved.network || 0) + resources.network;
    }
  }

  /**
   * Release resources in pool
   */
  private releaseResources(pool: ResourcePool, resources: AllocatedResources): void {
    if (resources.cpu) {
      pool.available.cpu = (pool.available.cpu || 0) + resources.cpu;
      pool.reserved.cpu = (pool.reserved.cpu || 0) - resources.cpu;
    }
    if (resources.memory) {
      pool.available.memory = (pool.available.memory || 0) + resources.memory;
      pool.reserved.memory = (pool.reserved.memory || 0) - resources.memory;
    }
    if (resources.storage) {
      pool.available.storage = (pool.available.storage || 0) + resources.storage;
      pool.reserved.storage = (pool.reserved.storage || 0) - resources.storage;
    }
    if (resources.network) {
      pool.available.network = (pool.available.network || 0) + resources.network;
      pool.reserved.network = (pool.reserved.network || 0) - resources.network;
    }
  }

  /**
   * Get total available resources
   */
  private getTotalAvailable(): Record<string, number> {
    const total: Record<string, number> = {};
    
    for (const pool of this.pools.values()) {
      if (pool.available.cpu) {
        total.cpu = (total.cpu || 0) + pool.available.cpu;
      }
      if (pool.available.memory) {
        total.memory = (total.memory || 0) + pool.available.memory;
      }
      if (pool.available.storage) {
        total.storage = (total.storage || 0) + pool.available.storage;
      }
      if (pool.available.network) {
        total.network = (total.network || 0) + pool.available.network;
      }
    }
    
    return total;
  }

  /**
   * Flatten resource requirements
   */
  private flattenRequirements(capacity: ResourceCapacity): Record<string, number> {
    const flat: Record<string, number> = {};
    
    if (capacity.cpu) flat.cpu = capacity.cpu;
    if (capacity.memory) flat.memory = capacity.memory;
    if (capacity.storage) flat.storage = capacity.storage;
    if (capacity.network) flat.network = capacity.network;
    if (capacity.gpu) flat.gpu = capacity.gpu;
    
    return flat;
  }

  /**
   * Record allocation in history
   */
  private recordAllocation(allocation: ResourceAllocation): void {
    this.state.history.push({
      allocationId: allocation.id,
      taskId: allocation.taskId,
      poolId: allocation.poolId,
      startTime: allocation.startTime,
      endTime: Date.now(),
      resources: allocation.resources,
      finalState: allocation.state,
    });
    
    // Trim history if too large
    if (this.state.history.length > 1000) {
      this.state.history = this.state.history.slice(-1000);
    }
  }

  /**
   * Update statistics
   */
  private updateStatistics(success: boolean, duration: number): void {
    const stats = this.state.statistics;
    
    stats.totalAllocations++;
    if (success) {
      stats.activeAllocations++;
    } else {
      stats.failedAllocations++;
    }
    
    stats.avgAllocationTime = 
      (stats.avgAllocationTime * (stats.totalAllocations - 1) + duration) / 
      stats.totalAllocations;
    
    stats.successRate = 
      (stats.totalAllocations - stats.failedAllocations) / stats.totalAllocations;
    
    // Update resource utilization
    this.updateUtilization();
  }

  /**
   * Update resource utilization
   */
  private updateUtilization(): void {
    const utilization = new Map<string, number>();
    
    for (const [poolId, pool] of this.pools) {
      const used = (pool.reserved.cpu || 0) + (pool.reserved.memory || 0);
      const total = (pool.capacity.cpu || 0) + (pool.capacity.memory || 0);
      if (total > 0) {
        utilization.set(poolId, used / total);
      }
    }
    
    this.state.statistics.resourceUtilization = utilization;
  }

  /**
   * Delay helper
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get current state
   */
  public getState(): AllocationManagerState {
    return { ...this.state };
  }

  /**
   * Get pool information
   */
  public getPool(poolId: string): ResourcePool | undefined {
    return this.pools.get(poolId);
  }

  /**
   * Get all pools
   */
  public getPools(): ResourcePool[] {
    return Array.from(this.pools.values());
  }

  /**
   * Get allocation information
   */
  public getAllocation(allocationId: string): ResourceAllocation | undefined {
    return this.allocations.get(allocationId);
  }

  /**
   * Get all allocations
   */
  public getAllocations(): ResourceAllocation[] {
    return Array.from(this.allocations.values());
  }

  /**
   * Get optimizer state
   */
  public getOptimizer(): ResourceOptimizer {
    return this.optimizer;
  }

  /**
   * Get monitor readings
   */
  public getMonitorReadings(): Map<string, number> {
    return new Map(this.monitor.currentReadings);
  }
}

/**
 * Allocation strategy interface
 */
interface IAllocationStrategy {
  selectPool(request: AllocationRequest, pools: ResourcePool[]): ResourcePool | null;
  scoreAllocation(request: AllocationRequest, pool: ResourcePool): number;
}

/**
 * Best-fit allocation strategy
 */
class BestFitStrategy implements IAllocationStrategy {
  selectPool(request: AllocationRequest, pools: ResourcePool[]): ResourcePool | null {
    let bestPool: ResourcePool | null = null;
    let bestFit = Infinity;
    
    for (const pool of pools) {
      if (this.canFit(request.resources.minimum, pool)) {
        const fit = this.calculateFit(request.resources.minimum, pool);
        if (fit < bestFit) {
          bestFit = fit;
          bestPool = pool;
        }
      }
    }
    
    return bestPool;
  }
  
  scoreAllocation(request: AllocationRequest, pool: ResourcePool): number {
    return 1 - this.calculateFit(request.resources.minimum, pool);
  }
  
  private canFit(requirements: ResourceCapacity, pool: ResourcePool): boolean {
    if (requirements.cpu && (pool.available.cpu || 0) < requirements.cpu) return false;
    if (requirements.memory && (pool.available.memory || 0) < requirements.memory) return false;
    if (requirements.storage && (pool.available.storage || 0) < requirements.storage) return false;
    if (requirements.network && (pool.available.network || 0) < requirements.network) return false;
    return true;
  }
  
  private calculateFit(requirements: ResourceCapacity, pool: ResourcePool): number {
    let totalWaste = 0;
    let totalRequirement = 0;
    
    if (requirements.cpu) {
      totalWaste += (pool.available.cpu || 0) - requirements.cpu;
      totalRequirement += requirements.cpu;
    }
    if (requirements.memory) {
      totalWaste += (pool.available.memory || 0) - requirements.memory;
      totalRequirement += requirements.memory;
    }
    
    return totalRequirement > 0 ? totalWaste / totalRequirement : Infinity;
  }
}

// Additional strategy implementations
class WorstFitStrategy implements IAllocationStrategy {
  selectPool(request: AllocationRequest, pools: ResourcePool[]): ResourcePool | null {
    let bestPool: ResourcePool | null = null;
    let worstFit = -1;
    
    for (const pool of pools) {
      if (this.canFit(request.resources.minimum, pool)) {
        const fit = this.calculateSpace(pool);
        if (fit > worstFit) {
          worstFit = fit;
          bestPool = pool;
        }
      }
    }
    
    return bestPool;
  }
  
  scoreAllocation(request: AllocationRequest, pool: ResourcePool): number {
    return this.calculateSpace(pool) / 1000;
  }
  
  private canFit(requirements: ResourceCapacity, pool: ResourcePool): boolean {
    if (requirements.cpu && (pool.available.cpu || 0) < requirements.cpu) return false;
    if (requirements.memory && (pool.available.memory || 0) < requirements.memory) return false;
    return true;
  }
  
  private calculateSpace(pool: ResourcePool): number {
    return (pool.available.cpu || 0) + (pool.available.memory || 0);
  }
}

class FirstFitStrategy implements IAllocationStrategy {
  selectPool(request: AllocationRequest, pools: ResourcePool[]): ResourcePool | null {
    for (const pool of pools) {
      if (this.canFit(request.resources.minimum, pool)) {
        return pool;
      }
    }
    return null;
  }
  
  scoreAllocation(request: AllocationRequest, pool: ResourcePool): number {
    return 0.5;
  }
  
  private canFit(requirements: ResourceCapacity, pool: ResourcePool): boolean {
    if (requirements.cpu && (pool.available.cpu || 0) < requirements.cpu) return false;
    if (requirements.memory && (pool.available.memory || 0) < requirements.memory) return false;
    return true;
  }
}

class NextFitStrategy implements IAllocationStrategy {
  private lastPoolIndex = 0;
  
  selectPool(request: AllocationRequest, pools: ResourcePool[]): ResourcePool | null {
    const startIndex = this.lastPoolIndex;
    
    for (let i = 0; i < pools.length; i++) {
      const index = (startIndex + i) % pools.length;
      const pool = pools[index];
      
      if (this.canFit(request.resources.minimum, pool)) {
        this.lastPoolIndex = index;
        return pool;
      }
    }
    
    return null;
  }
  
  scoreAllocation(request: AllocationRequest, pool: ResourcePool): number {
    return 0.5;
  }
  
  private canFit(requirements: ResourceCapacity, pool: ResourcePool): boolean {
    if (requirements.cpu && (pool.available.cpu || 0) < requirements.cpu) return false;
    if (requirements.memory && (pool.available.memory || 0) < requirements.memory) return false;
    return true;
  }
}

class RoundRobinStrategy implements IAllocationStrategy {
  private currentIndex = 0;
  
  selectPool(request: AllocationRequest, pools: ResourcePool[]): ResourcePool | null {
    if (pools.length === 0) return null;
    
    const pool = pools[this.currentIndex % pools.length];
    this.currentIndex++;
    
    if (this.canFit(request.resources.minimum, pool)) {
      return pool;
    }
    
    return null;
  }
  
  scoreAllocation(request: AllocationRequest, pool: ResourcePool): number {
    return 0.5;
  }
  
  private canFit(requirements: ResourceCapacity, pool: ResourcePool): boolean {
    if (requirements.cpu && (pool.available.cpu || 0) < requirements.cpu) return false;
    if (requirements.memory && (pool.available.memory || 0) < requirements.memory) return false;
    return true;
  }
}

class WeightedStrategy implements IAllocationStrategy {
  selectPool(request: AllocationRequest, pools: ResourcePool[]): ResourcePool | null {
    const eligiblePools = pools.filter(p => this.canFit(request.resources.minimum, p));
    
    if (eligiblePools.length === 0) return null;
    
    // Weight by available capacity
    const weights = eligiblePools.map(p => 
      (p.available.cpu || 0) + (p.available.memory || 0)
    );
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    
    let random = Math.random() * totalWeight;
    for (let i = 0; i < eligiblePools.length; i++) {
      random -= weights[i];
      if (random <= 0) {
        return eligiblePools[i];
      }
    }
    
    return eligiblePools[0];
  }
  
  scoreAllocation(request: AllocationRequest, pool: ResourcePool): number {
    const capacity = (pool.available.cpu || 0) + (pool.available.memory || 0);
    return capacity / 1000;
  }
  
  private canFit(requirements: ResourceCapacity, pool: ResourcePool): boolean {
    if (requirements.cpu && (pool.available.cpu || 0) < requirements.cpu) return false;
    if (requirements.memory && (pool.available.memory || 0) < requirements.memory) return false;
    return true;
  }
}

class PriorityStrategy implements IAllocationStrategy {
  selectPool(request: AllocationRequest, pools: ResourcePool[]): ResourcePool | null {
    const eligiblePools = pools.filter(p => this.canFit(request.resources.minimum, p));
    
    if (eligiblePools.length === 0) return null;
    
    // Sort by tier priority
    eligiblePools.sort((a, b) => {
      const tierOrder = { premium: 3, standard: 2, economy: 1 };
      const aTier = tierOrder[a.metadata?.tier || 'standard'];
      const bTier = tierOrder[b.metadata?.tier || 'standard'];
      return bTier - aTier;
    });
    
    return eligiblePools[0];
  }
  
  scoreAllocation(request: AllocationRequest, pool: ResourcePool): number {
    const tierScore = { premium: 1, standard: 0.7, economy: 0.4 };
    return tierScore[pool.metadata?.tier || 'standard'];
  }
  
  private canFit(requirements: ResourceCapacity, pool: ResourcePool): boolean {
    if (requirements.cpu && (pool.available.cpu || 0) < requirements.cpu) return false;
    if (requirements.memory && (pool.available.memory || 0) < requirements.memory) return false;
    return true;
  }
}

class BinpackStrategy implements IAllocationStrategy {
  selectPool(request: AllocationRequest, pools: ResourcePool[]): ResourcePool | null {
    const eligiblePools = pools.filter(p => this.canFit(request.resources.minimum, p));
    
    if (eligiblePools.length === 0) return null;
    
    // Select pool with highest utilization that can still fit
    eligiblePools.sort((a, b) => {
      const aUtil = this.getUtilization(a);
      const bUtil = this.getUtilization(b);
      return bUtil - aUtil;
    });
    
    return eligiblePools[0];
  }
  
  scoreAllocation(request: AllocationRequest, pool: ResourcePool): number {
    return this.getUtilization(pool);
  }
  
  private canFit(requirements: ResourceCapacity, pool: ResourcePool): boolean {
    if (requirements.cpu && (pool.available.cpu || 0) < requirements.cpu) return false;
    if (requirements.memory && (pool.available.memory || 0) < requirements.memory) return false;
    return true;
  }
  
  private getUtilization(pool: ResourcePool): number {
    const used = (pool.reserved?.cpu || 0) + (pool.reserved?.memory || 0);
    const total = (pool.capacity.cpu || 0) + (pool.capacity.memory || 0);
    return total > 0 ? used / total : 0;
  }
}

// Pool type enum
enum PoolType {
  COMPUTE = 'compute',
  MEMORY = 'memory',
  STORAGE = 'storage',
  NETWORK = 'network',
  AGENT = 'agent',
  CUSTOM = 'custom',
}
