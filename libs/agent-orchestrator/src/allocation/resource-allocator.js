/**
 * @fileoverview Resource allocation manager with multiple strategies
 * @module @forge/agent-orchestrator/allocation
 * @version 1.0.0
 * @license MIT
 */
import { AllocationError, InsufficientResourcesError, ResourceContentionError } from '../errors';
/**
 * Resource allocation manager
 */
export class ResourceAllocator {
    config;
    pools;
    allocations;
    strategies;
    optimizer;
    monitor;
    state;
    constructor(config = {}) {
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
    initializePools() {
        for (const pool of this.config.pools) {
            this.pools.set(pool.id, {
                ...pool,
                available: { ...pool.capacity },
                reserved: this.initializeCapacity(),
            });
        }
        // Add default pool if none provided
        if (this.pools.size === 0) {
            const defaultPool = {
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
    initializeStrategies() {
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
    initializeCapacity() {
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
    initializeState() {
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
    createOptimizer() {
        const goals = [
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
    createMonitor() {
        const metrics = [
            { name: 'cpu-usage', resourceType: 'cpu', method: 'gauge', unit: 'cores' },
            { name: 'memory-usage', resourceType: 'memory', method: 'gauge', unit: 'MB' },
            { name: 'allocation-rate', resourceType: 'all', method: 'counter', unit: 'req/s' },
        ];
        const alertRules = [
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
    async allocate(request) {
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
            let lastError;
            for (let attempt = 1; attempt <= this.config.retryAttempts; attempt++) {
                try {
                    const result = await this.tryAllocate(request, strategy);
                    // Update statistics
                    this.updateStatistics(true, Date.now() - startTime);
                    // Remove from pending
                    this.state.pendingRequests = this.state.pendingRequests.filter(r => r.id !== request.id);
                    return result;
                }
                catch (error) {
                    lastError = error;
                    if (attempt < this.config.retryAttempts) {
                        await this.delay(Math.pow(2, attempt) * 1000);
                    }
                }
            }
            // Allocation failed
            this.updateStatistics(false, Date.now() - startTime);
            this.state.pendingRequests = this.state.pendingRequests.filter(r => r.id !== request.id);
            return {
                requestId: request.id,
                success: false,
                failureReason: lastError?.message || 'Allocation failed',
                allocationTime: Date.now() - startTime,
            };
        }
        catch (error) {
            throw new AllocationError(`Allocation failed: ${error instanceof Error ? error.message : String(error)}`, { requestId: request.id });
        }
    }
    /**
     * Try to allocate resources
     */
    async tryAllocate(request, strategy) {
        // Check resource availability
        const availability = this.checkAvailability(request.resources);
        if (!availability.available) {
            if (this.config.enablePreemption) {
                await this.preemptResources(request.resources);
            }
            else {
                throw new InsufficientResourcesError(this.flattenRequirements(request.resources.minimum), this.getTotalAvailable());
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
    async release(allocationId) {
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
        }
        catch (error) {
            throw new AllocationError(`Failed to release allocation: ${error instanceof Error ? error.message : String(error)}`, { allocationId });
        }
    }
    /**
     * Validate allocation request
     */
    validateRequest(request) {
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
    checkAvailability(requirements) {
        const shortages = [];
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
    checkContention(poolId, taskId) {
        const contenders = [];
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
    resourcesOverlap(allocation) {
        // Simplified check - in real implementation would check actual resource ranges
        return false;
    }
    /**
     * Preempt resources for high-priority request
     */
    async preemptResources(requirements) {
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
    createAllocation(request, pool) {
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
    calculateAllocatedResources(request, pool) {
        const resources = {};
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
    reserveResources(pool, resources) {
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
    releaseResources(pool, resources) {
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
    getTotalAvailable() {
        const total = {};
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
    flattenRequirements(capacity) {
        const flat = {};
        if (capacity.cpu)
            flat.cpu = capacity.cpu;
        if (capacity.memory)
            flat.memory = capacity.memory;
        if (capacity.storage)
            flat.storage = capacity.storage;
        if (capacity.network)
            flat.network = capacity.network;
        if (capacity.gpu)
            flat.gpu = capacity.gpu;
        return flat;
    }
    /**
     * Record allocation in history
     */
    recordAllocation(allocation) {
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
    updateStatistics(success, duration) {
        const stats = this.state.statistics;
        stats.totalAllocations++;
        if (success) {
            stats.activeAllocations++;
        }
        else {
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
    updateUtilization() {
        const utilization = new Map();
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
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    /**
     * Get current state
     */
    getState() {
        return { ...this.state };
    }
    /**
     * Get pool information
     */
    getPool(poolId) {
        return this.pools.get(poolId);
    }
    /**
     * Get all pools
     */
    getPools() {
        return Array.from(this.pools.values());
    }
    /**
     * Get allocation information
     */
    getAllocation(allocationId) {
        return this.allocations.get(allocationId);
    }
    /**
     * Get all allocations
     */
    getAllocations() {
        return Array.from(this.allocations.values());
    }
    /**
     * Get optimizer state
     */
    getOptimizer() {
        return this.optimizer;
    }
    /**
     * Get monitor readings
     */
    getMonitorReadings() {
        return new Map(this.monitor.currentReadings);
    }
}
/**
 * Best-fit allocation strategy
 */
class BestFitStrategy {
    selectPool(request, pools) {
        let bestPool = null;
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
    scoreAllocation(request, pool) {
        return 1 - this.calculateFit(request.resources.minimum, pool);
    }
    canFit(requirements, pool) {
        if (requirements.cpu && (pool.available.cpu || 0) < requirements.cpu)
            return false;
        if (requirements.memory && (pool.available.memory || 0) < requirements.memory)
            return false;
        if (requirements.storage && (pool.available.storage || 0) < requirements.storage)
            return false;
        if (requirements.network && (pool.available.network || 0) < requirements.network)
            return false;
        return true;
    }
    calculateFit(requirements, pool) {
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
class WorstFitStrategy {
    selectPool(request, pools) {
        let bestPool = null;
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
    scoreAllocation(request, pool) {
        return this.calculateSpace(pool) / 1000;
    }
    canFit(requirements, pool) {
        if (requirements.cpu && (pool.available.cpu || 0) < requirements.cpu)
            return false;
        if (requirements.memory && (pool.available.memory || 0) < requirements.memory)
            return false;
        return true;
    }
    calculateSpace(pool) {
        return (pool.available.cpu || 0) + (pool.available.memory || 0);
    }
}
class FirstFitStrategy {
    selectPool(request, pools) {
        for (const pool of pools) {
            if (this.canFit(request.resources.minimum, pool)) {
                return pool;
            }
        }
        return null;
    }
    scoreAllocation(request, pool) {
        return 0.5;
    }
    canFit(requirements, pool) {
        if (requirements.cpu && (pool.available.cpu || 0) < requirements.cpu)
            return false;
        if (requirements.memory && (pool.available.memory || 0) < requirements.memory)
            return false;
        return true;
    }
}
class NextFitStrategy {
    lastPoolIndex = 0;
    selectPool(request, pools) {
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
    scoreAllocation(request, pool) {
        return 0.5;
    }
    canFit(requirements, pool) {
        if (requirements.cpu && (pool.available.cpu || 0) < requirements.cpu)
            return false;
        if (requirements.memory && (pool.available.memory || 0) < requirements.memory)
            return false;
        return true;
    }
}
class RoundRobinStrategy {
    currentIndex = 0;
    selectPool(request, pools) {
        if (pools.length === 0)
            return null;
        const pool = pools[this.currentIndex % pools.length];
        this.currentIndex++;
        if (this.canFit(request.resources.minimum, pool)) {
            return pool;
        }
        return null;
    }
    scoreAllocation(request, pool) {
        return 0.5;
    }
    canFit(requirements, pool) {
        if (requirements.cpu && (pool.available.cpu || 0) < requirements.cpu)
            return false;
        if (requirements.memory && (pool.available.memory || 0) < requirements.memory)
            return false;
        return true;
    }
}
class WeightedStrategy {
    selectPool(request, pools) {
        const eligiblePools = pools.filter(p => this.canFit(request.resources.minimum, p));
        if (eligiblePools.length === 0)
            return null;
        // Weight by available capacity
        const weights = eligiblePools.map(p => (p.available.cpu || 0) + (p.available.memory || 0));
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
    scoreAllocation(request, pool) {
        const capacity = (pool.available.cpu || 0) + (pool.available.memory || 0);
        return capacity / 1000;
    }
    canFit(requirements, pool) {
        if (requirements.cpu && (pool.available.cpu || 0) < requirements.cpu)
            return false;
        if (requirements.memory && (pool.available.memory || 0) < requirements.memory)
            return false;
        return true;
    }
}
class PriorityStrategy {
    selectPool(request, pools) {
        const eligiblePools = pools.filter(p => this.canFit(request.resources.minimum, p));
        if (eligiblePools.length === 0)
            return null;
        // Sort by tier priority
        eligiblePools.sort((a, b) => {
            const tierOrder = { premium: 3, standard: 2, economy: 1 };
            const aTier = tierOrder[a.metadata?.tier || 'standard'];
            const bTier = tierOrder[b.metadata?.tier || 'standard'];
            return bTier - aTier;
        });
        return eligiblePools[0];
    }
    scoreAllocation(request, pool) {
        const tierScore = { premium: 1, standard: 0.7, economy: 0.4 };
        return tierScore[pool.metadata?.tier || 'standard'];
    }
    canFit(requirements, pool) {
        if (requirements.cpu && (pool.available.cpu || 0) < requirements.cpu)
            return false;
        if (requirements.memory && (pool.available.memory || 0) < requirements.memory)
            return false;
        return true;
    }
}
class BinpackStrategy {
    selectPool(request, pools) {
        const eligiblePools = pools.filter(p => this.canFit(request.resources.minimum, p));
        if (eligiblePools.length === 0)
            return null;
        // Select pool with highest utilization that can still fit
        eligiblePools.sort((a, b) => {
            const aUtil = this.getUtilization(a);
            const bUtil = this.getUtilization(b);
            return bUtil - aUtil;
        });
        return eligiblePools[0];
    }
    scoreAllocation(request, pool) {
        return this.getUtilization(pool);
    }
    canFit(requirements, pool) {
        if (requirements.cpu && (pool.available.cpu || 0) < requirements.cpu)
            return false;
        if (requirements.memory && (pool.available.memory || 0) < requirements.memory)
            return false;
        return true;
    }
    getUtilization(pool) {
        const used = (pool.reserved?.cpu || 0) + (pool.reserved?.memory || 0);
        const total = (pool.capacity.cpu || 0) + (pool.capacity.memory || 0);
        return total > 0 ? used / total : 0;
    }
}
// Pool type enum
var PoolType;
(function (PoolType) {
    PoolType["COMPUTE"] = "compute";
    PoolType["MEMORY"] = "memory";
    PoolType["STORAGE"] = "storage";
    PoolType["NETWORK"] = "network";
    PoolType["AGENT"] = "agent";
    PoolType["CUSTOM"] = "custom";
})(PoolType || (PoolType = {}));
//# sourceMappingURL=resource-allocator.js.map