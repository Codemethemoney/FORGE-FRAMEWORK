/**
 * @fileoverview Resource pool management with auto-scaling and monitoring.
 * Manages CPU, memory, connections, threads, and other system resources.
 * @module @forge/usa-performance/resource-pool
 * @version 1.0.0
 */

import { EventEmitter } from 'events';
import pino from 'pino';
import PQueue from 'p-queue';
import pLimit from 'p-limit';
import * as si from 'systeminformation';

import type {
  ResourceType,
  ResourcePoolConfig,
  ResourceMetrics,
  ResourceAllocation,
  PerformanceEvent,
  PerformanceEventData
} from './types';

/**
 * Generic resource pool implementation
 */
export class ResourcePool<T = unknown> extends EventEmitter {
  private readonly logger = pino({ name: 'ResourcePool' });
  private readonly config: Required<ResourcePoolConfig>;
  
  // Resource management
  private readonly available: T[] = [];
  private readonly inUse = new Map<string, ResourceAllocation<T>>();
  private readonly waiting: Array<{
    resolve: (resource: ResourceAllocation<T>) => void;
    reject: (error: Error) => void;
    priority: number;
    timestamp: number;
  }> = [];
  
  // Metrics
  private metrics: ResourceMetrics;
  private readonly allocationHistory: number[] = [];
  private readonly waitTimeHistory: number[] = [];
  
  // Auto-scaling
  private scalingInProgress = false;
  private lastScaleTime = 0;
  private readonly scaleDebounce = 5000; // 5 seconds
  
  constructor(
    type: ResourceType,
    config: Partial<ResourcePoolConfig>,
    factory: ResourceFactory<T>
  ) {
    super();
    
    this.config = {
      type,
      min: config.min ?? 1,
      max: config.max ?? 10,
      acquireTimeout: config.acquireTimeout ?? 5000,
      idleTimeout: config.idleTimeout ?? 30000,
      evictionInterval: config.evictionInterval ?? 60000,
      autoScale: config.autoScale ?? true,
      scalingThreshold: config.scalingThreshold ?? 80
    };
    
    this.metrics = this.initializeMetrics();
    
    // Initialize pool with minimum resources
    this.initializePool(factory).catch(err => {
      this.logger.error({ err }, 'Failed to initialize pool');
    });
    
    // Start eviction timer
    if (this.config.idleTimeout > 0) {
      this.startEvictionTimer();
    }
    
    // Start monitoring
    this.startMonitoring();
  }
  
  /**
   * Acquire a resource from the pool
   */
  async acquire(priority: number = 0): Promise<ResourceAllocation<T>> {
    const startTime = Date.now();
    
    // Try to get available resource
    const resource = this.tryAcquireImmediate();
    if (resource) {
      const waitTime = Date.now() - startTime;
      this.recordWaitTime(waitTime);
      return resource;
    }
    
    // Check if we should scale up
    if (this.shouldScaleUp()) {
      await this.scaleUp();
    }
    
    // Wait for resource with timeout
    return new Promise<ResourceAllocation<T>>((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        // Remove from waiting queue
        const index = this.waiting.findIndex(w => w.resolve === resolve);
        if (index !== -1) {
          this.waiting.splice(index, 1);
        }
        
        reject(new Error(`Resource acquisition timeout after ${this.config.acquireTimeout}ms`));
      }, this.config.acquireTimeout);
      
      // Add to waiting queue (priority queue)
      this.waiting.push({
        resolve: (resource) => {
          clearTimeout(timeoutId);
          const waitTime = Date.now() - startTime;
          this.recordWaitTime(waitTime);
          resolve(resource);
        },
        reject: (error) => {
          clearTimeout(timeoutId);
          reject(error);
        },
        priority,
        timestamp: startTime
      });
      
      // Sort by priority (higher first), then by timestamp (older first)
      this.waiting.sort((a, b) => {
        if (a.priority !== b.priority) {
          return b.priority - a.priority;
        }
        return a.timestamp - b.timestamp;
      });
      
      this.updateMetrics();
    });
  }
  
  /**
   * Release a resource back to the pool
   */
  async release(allocationId: string): Promise<void> {
    const allocation = this.inUse.get(allocationId);
    if (!allocation) {
      this.logger.warn({ allocationId }, 'Attempted to release unknown resource');
      return;
    }
    
    // Remove from in-use
    this.inUse.delete(allocationId);
    
    // Check if anyone is waiting
    const waiter = this.waiting.shift();
    if (waiter) {
      // Give to waiter immediately
      const newAllocation = this.createAllocation(
        allocation.resource,
        waiter.priority
      );
      this.inUse.set(newAllocation.id, newAllocation);
      waiter.resolve(newAllocation);
    } else {
      // Return to available pool
      this.available.push(allocation.resource);
    }
    
    // Check if we should scale down
    if (this.shouldScaleDown()) {
      await this.scaleDown();
    }
    
    this.updateMetrics();
  }
  
  /**
   * Release all resources
   */
  async releaseAll(): Promise<void> {
    // Clear waiting queue
    for (const waiter of this.waiting) {
      waiter.reject(new Error('Pool is shutting down'));
    }
    this.waiting.length = 0;
    
    // Clear in-use resources
    this.inUse.clear();
    
    // Clear available resources
    this.available.length = 0;
    
    this.updateMetrics();
  }
  
  /**
   * Get current metrics
   */
  getMetrics(): ResourceMetrics {
    return { ...this.metrics };
  }
  
  /**
   * Try to acquire resource immediately
   */
  private tryAcquireImmediate(): ResourceAllocation<T> | null {
    const resource = this.available.pop();
    if (resource) {
      const allocation = this.createAllocation(resource, 0);
      this.inUse.set(allocation.id, allocation);
      this.updateMetrics();
      return allocation;
    }
    return null;
  }
  
  /**
   * Create resource allocation
   */
  private createAllocation(resource: T, priority: number): ResourceAllocation<T> {
    return {
      id: this.generateAllocationId(),
      type: this.config.type,
      resource,
      allocated: Date.now(),
      expires: Date.now() + this.config.idleTimeout,
      priority,
      tags: new Map()
    };
  }
  
  /**
   * Generate unique allocation ID
   */
  private generateAllocationId(): string {
    return `${this.config.type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
  
  /**
   * Initialize pool with minimum resources
   */
  private async initializePool(factory: ResourceFactory<T>): Promise<void> {
    const creates: Promise<T>[] = [];
    
    for (let i = 0; i < this.config.min; i++) {
      creates.push(factory.create());
    }
    
    const resources = await Promise.all(creates);
    this.available.push(...resources);
    
    this.updateMetrics();
    this.logger.info({
      type: this.config.type,
      count: resources.length
    }, 'Resource pool initialized');
  }
  
  /**
   * Check if should scale up
   */
  private shouldScaleUp(): boolean {
    if (!this.config.autoScale) return false;
    if (this.scalingInProgress) return false;
    if (this.getTotalResources() >= this.config.max) return false;
    if (Date.now() - this.lastScaleTime < this.scaleDebounce) return false;
    
    const utilization = this.metrics.utilization;
    return utilization > this.config.scalingThreshold;
  }
  
  /**
   * Check if should scale down
   */
  private shouldScaleDown(): boolean {
    if (!this.config.autoScale) return false;
    if (this.scalingInProgress) return false;
    if (this.getTotalResources() <= this.config.min) return false;
    if (Date.now() - this.lastScaleTime < this.scaleDebounce) return false;
    
    const utilization = this.metrics.utilization;
    return utilization < this.config.scalingThreshold / 2; // Scale down at 50% of threshold
  }
  
  /**
   * Scale up resources
   */
  private async scaleUp(): Promise<void> {
    if (this.scalingInProgress) return;
    
    this.scalingInProgress = true;
    this.lastScaleTime = Date.now();
    
    try {
      const current = this.getTotalResources();
      const target = Math.min(this.config.max, Math.ceil(current * 1.5));
      const toCreate = target - current;
      
      if (toCreate > 0) {
        this.logger.info({
          type: this.config.type,
          current,
          target,
          toCreate
        }, 'Scaling up resources');
        
        // Create resources (would use factory in real implementation)
        for (let i = 0; i < toCreate; i++) {
          this.available.push({} as T); // Placeholder
        }
        
        this.emit('resource:scaled', {
          event: PerformanceEvent.RESOURCE_SCALED,
          timestamp: Date.now(),
          source: `ResourcePool:${this.config.type}`,
          details: {
            type: this.config.type,
            direction: 'up',
            from: current,
            to: target
          },
          severity: 'INFO'
        } as PerformanceEventData);
      }
    } finally {
      this.scalingInProgress = false;
      this.updateMetrics();
    }
  }
  
  /**
   * Scale down resources
   */
  private async scaleDown(): Promise<void> {
    if (this.scalingInProgress) return;
    
    this.scalingInProgress = true;
    this.lastScaleTime = Date.now();
    
    try {
      const current = this.getTotalResources();
      const target = Math.max(this.config.min, Math.floor(current * 0.75));
      const toRemove = current - target;
      
      if (toRemove > 0) {
        this.logger.info({
          type: this.config.type,
          current,
          target,
          toRemove
        }, 'Scaling down resources');
        
        // Remove excess available resources
        const removed = this.available.splice(0, Math.min(toRemove, this.available.length));
        
        this.emit('resource:scaled', {
          event: PerformanceEvent.RESOURCE_SCALED,
          timestamp: Date.now(),
          source: `ResourcePool:${this.config.type}`,
          details: {
            type: this.config.type,
            direction: 'down',
            from: current,
            to: target
          },
          severity: 'INFO'
        } as PerformanceEventData);
      }
    } finally {
      this.scalingInProgress = false;
      this.updateMetrics();
    }
  }
  
  /**
   * Get total number of resources
   */
  private getTotalResources(): number {
    return this.available.length + this.inUse.size;
  }
  
  /**
   * Start eviction timer
   */
  private startEvictionTimer(): void {
    setInterval(() => {
      const now = Date.now();
      
      // Check for expired allocations
      for (const [id, allocation] of this.inUse.entries()) {
        if (now > allocation.expires) {
          this.logger.warn({
            allocationId: id,
            age: now - allocation.allocated
          }, 'Evicting expired resource allocation');
          
          this.release(id).catch(err => {
            this.logger.error({ err }, 'Failed to release expired resource');
          });
        }
      }
    }, this.config.evictionInterval);
  }
  
  /**
   * Start metrics monitoring
   */
  private startMonitoring(): void {
    setInterval(() => {
      this.updateMetrics();
      
      // Check for resource exhaustion
      if (this.metrics.utilization >= 100 && this.waiting.length > 0) {
        this.emit('resource:exhausted', {
          event: PerformanceEvent.RESOURCE_EXHAUSTED,
          timestamp: Date.now(),
          source: `ResourcePool:${this.config.type}`,
          details: {
            type: this.config.type,
            waiting: this.waiting.length,
            inUse: this.inUse.size,
            available: this.available.length
          },
          severity: 'WARNING'
        } as PerformanceEventData);
      }
    }, 5000); // Every 5 seconds
  }
  
  /**
   * Update metrics
   */
  private updateMetrics(): void {
    const total = this.getTotalResources();
    const used = this.inUse.size;
    const available = this.available.length;
    
    this.metrics = {
      type: this.config.type,
      used,
      available,
      total,
      utilization: total > 0 ? (used / total) * 100 : 0,
      avgWaitTime: this.calculateAvgWaitTime(),
      queueLength: this.waiting.length,
      errors: 0, // Would track actual errors
      timestamp: Date.now()
    };
  }
  
  /**
   * Initialize metrics
   */
  private initializeMetrics(): ResourceMetrics {
    return {
      type: this.config.type,
      used: 0,
      available: this.config.min,
      total: this.config.min,
      utilization: 0,
      avgWaitTime: 0,
      queueLength: 0,
      errors: 0,
      timestamp: Date.now()
    };
  }
  
  /**
   * Record wait time
   */
  private recordWaitTime(waitTime: number): void {
    this.waitTimeHistory.push(waitTime);
    if (this.waitTimeHistory.length > 100) {
      this.waitTimeHistory.shift();
    }
  }
  
  /**
   * Calculate average wait time
   */
  private calculateAvgWaitTime(): number {
    if (this.waitTimeHistory.length === 0) return 0;
    const sum = this.waitTimeHistory.reduce((a, b) => a + b, 0);
    return sum / this.waitTimeHistory.length;
  }
}

/**
 * Resource manager for multiple resource types
 */
export class ResourceManager extends EventEmitter {
  private readonly logger = pino({ name: 'ResourceManager' });
  private readonly pools = new Map<ResourceType, ResourcePool>();
  private readonly queues = new Map<string, PQueue>();
  private readonly limiters = new Map<string, ReturnType<typeof pLimit>>();
  
  // System monitoring
  private systemMetrics?: SystemMetrics;
  private monitoringInterval?: NodeJS.Timeout;
  
  constructor() {
    super();
    this.initialize();
  }
  
  /**
   * Initialize resource manager
   */
  private initialize(): void {
    // Initialize default pools
    this.initializeConnectionPool();
    this.initializeThreadPool();
    this.initializeMemoryPool();
    
    // Start system monitoring
    this.startSystemMonitoring();
  }
  
  /**
   * Initialize connection pool
   */
  private initializeConnectionPool(): void {
    const pool = new ResourcePool<Connection>(
      ResourceType.CONNECTION,
      {
        min: 10,
        max: 100,
        acquireTimeout: 5000,
        idleTimeout: 30000,
        autoScale: true,
        scalingThreshold: 80
      },
      {
        create: async () => new Connection(),
        destroy: async (conn) => conn.close()
      }
    );
    
    this.pools.set(ResourceType.CONNECTION, pool);
  }
  
  /**
   * Initialize thread pool
   */
  private initializeThreadPool(): void {
    const pool = new ResourcePool<Thread>(
      ResourceType.THREAD,
      {
        min: 4,
        max: 16,
        acquireTimeout: 1000,
        idleTimeout: 60000,
        autoScale: true,
        scalingThreshold: 75
      },
      {
        create: async () => new Thread(),
        destroy: async (thread) => thread.terminate()
      }
    );
    
    this.pools.set(ResourceType.THREAD, pool);
  }
  
  /**
   * Initialize memory pool
   */
  private initializeMemoryPool(): void {
    // Memory pool is more conceptual - tracks allocations
    const pool = new ResourcePool<MemoryAllocation>(
      ResourceType.MEMORY,
      {
        min: 1,
        max: 10,
        acquireTimeout: 100,
        idleTimeout: 0, // No idle timeout for memory
        autoScale: false, // Manual scaling for memory
        scalingThreshold: 90
      },
      {
        create: async () => new MemoryAllocation(100 * 1024 * 1024), // 100MB chunks
        destroy: async (mem) => mem.free()
      }
    );
    
    this.pools.set(ResourceType.MEMORY, pool);
  }
  
  /**
   * Acquire resource from pool
   */
  async acquire<T = unknown>(
    type: ResourceType,
    priority: number = 0
  ): Promise<ResourceAllocation<T>> {
    const pool = this.pools.get(type);
    if (!pool) {
      throw new Error(`No pool configured for resource type: ${type}`);
    }
    
    return pool.acquire(priority) as Promise<ResourceAllocation<T>>;
  }
  
  /**
   * Release resource back to pool
   */
  async release(type: ResourceType, allocationId: string): Promise<void> {
    const pool = this.pools.get(type);
    if (!pool) {
      throw new Error(`No pool configured for resource type: ${type}`);
    }
    
    return pool.release(allocationId);
  }
  
  /**
   * Create or get task queue
   */
  getQueue(name: string, concurrency: number = 1): PQueue {
    let queue = this.queues.get(name);
    if (!queue) {
      queue = new PQueue({ concurrency });
      this.queues.set(name, queue);
    }
    return queue;
  }
  
  /**
   * Create or get rate limiter
   */
  getLimiter(name: string, concurrency: number = 1): ReturnType<typeof pLimit> {
    let limiter = this.limiters.get(name);
    if (!limiter) {
      limiter = pLimit(concurrency);
      this.limiters.set(name, limiter);
    }
    return limiter;
  }
  
  /**
   * Get metrics for all pools
   */
  getAllMetrics(): Map<ResourceType, ResourceMetrics> {
    const metrics = new Map<ResourceType, ResourceMetrics>();
    
    for (const [type, pool] of this.pools.entries()) {
      metrics.set(type, pool.getMetrics());
    }
    
    return metrics;
  }
  
  /**
   * Get system metrics
   */
  getSystemMetrics(): SystemMetrics | undefined {
    return this.systemMetrics;
  }
  
  /**
   * Start system monitoring
   */
  private startSystemMonitoring(): void {
    this.monitoringInterval = setInterval(async () => {
      try {
        const [cpu, memory, disk, network] = await Promise.all([
          si.currentLoad(),
          si.mem(),
          si.fsSize(),
          si.networkStats()
        ]);
        
        this.systemMetrics = {
          cpu: {
            usage: cpu.currentLoad,
            cores: cpu.cpus?.length ?? 0,
            avgLoad: cpu.avgLoad ?? 0
          },
          memory: {
            total: memory.total,
            free: memory.free,
            used: memory.used,
            usage: (memory.used / memory.total) * 100
          },
          disk: disk.map(d => ({
            fs: d.fs,
            size: d.size,
            used: d.used,
            available: d.available,
            usage: d.use
          })),
          network: network.map(n => ({
            iface: n.iface,
            rxBytes: n.rx_bytes,
            txBytes: n.tx_bytes,
            rxDropped: n.rx_dropped,
            txDropped: n.tx_dropped
          })),
          timestamp: Date.now()
        };
        
        // Check for high resource usage
        if (this.systemMetrics.cpu.usage > 90) {
          this.emit('system:high-cpu', this.systemMetrics);
        }
        if (this.systemMetrics.memory.usage > 90) {
          this.emit('system:high-memory', this.systemMetrics);
        }
      } catch (err) {
        this.logger.error({ err }, 'Failed to collect system metrics');
      }
    }, 10000); // Every 10 seconds
  }
  
  /**
   * Shutdown resource manager
   */
  async shutdown(): Promise<void> {
    // Stop monitoring
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
    }
    
    // Release all resources
    for (const pool of this.pools.values()) {
      await pool.releaseAll();
    }
    
    // Clear queues
    for (const queue of this.queues.values()) {
      queue.clear();
    }
    
    this.removeAllListeners();
    this.logger.info('Resource manager shutdown');
  }
}

// ============================================================================
// Mock Resource Classes (would be real implementations in production)
// ============================================================================

class Connection {
  close(): void {
    // Close connection
  }
}

class Thread {
  terminate(): void {
    // Terminate thread
  }
}

class MemoryAllocation {
  constructor(public size: number) {}
  
  free(): void {
    // Free memory
  }
}

// ============================================================================
// Types
// ============================================================================

interface ResourceFactory<T> {
  create(): Promise<T>;
  destroy(resource: T): Promise<void>;
}

interface SystemMetrics {
  cpu: {
    usage: number;
    cores: number;
    avgLoad: number;
  };
  memory: {
    total: number;
    free: number;
    used: number;
    usage: number;
  };
  disk: Array<{
    fs: string;
    size: number;
    used: number;
    available: number;
    usage: number;
  }>;
  network: Array<{
    iface: string;
    rxBytes: number;
    txBytes: number;
    rxDropped: number;
    txDropped: number;
  }>;
  timestamp: number;
}

// ============================================================================
// Exports
// ============================================================================

export function createResourceManager(): ResourceManager {
  return new ResourceManager();
}

export default ResourceManager;
