/**
 * @fileoverview Core type definitions for the USA Performance Optimization system.
 * Defines interfaces for caching, query optimization, resource management, and monitoring.
 * @module @forge/usa-performance/types
 * @version 1.0.0
 */

import { z } from 'zod';

// ============================================================================
// Cache Types
// ============================================================================

/**
 * Supported cache levels in the multi-tier caching system
 */
export enum CacheLevel {
  L1_MEMORY = 'L1_MEMORY',      // In-process memory cache (fastest)
  L2_REDIS = 'L2_REDIS',        // Redis distributed cache
  L3_CDN = 'L3_CDN',            // CDN edge cache
  L4_DISK = 'L4_DISK'           // Local disk cache (fallback)
}

/**
 * Cache entry metadata
 */
export interface CacheEntry<T = unknown> {
  key: string;
  value: T;
  ttl: number;                  // Time to live in seconds
  created: number;               // Unix timestamp
  accessed: number;              // Last access timestamp
  hits: number;                  // Access count
  size: number;                  // Size in bytes
  level: CacheLevel;            // Cache level
  tags?: string[];              // Cache tags for invalidation
  compressed?: boolean;          // Whether value is compressed
  checksum?: string;            // Integrity checksum
}

/**
 * Cache statistics
 */
export interface CacheStats {
  hits: number;
  misses: number;
  evictions: number;
  hitRate: number;              // Percentage (0-100)
  size: number;                 // Total size in bytes
  entries: number;              // Number of entries
  avgLatency: number;           // Average access time in ms
  p95Latency: number;          // 95th percentile latency
  p99Latency: number;          // 99th percentile latency
}

/**
 * Cache configuration
 */
export interface CacheConfig {
  maxSize: number;              // Max cache size in MB
  ttl: number;                  // Default TTL in seconds
  compressionThreshold: number; // Compress if larger than this (bytes)
  evictionPolicy: 'LRU' | 'LFU' | 'FIFO' | 'RANDOM';
  warmupOnStart?: boolean;     // Pre-load cache on startup
  persistToDisk?: boolean;      // Persist cache to disk
  redisUrl?: string;            // Redis connection URL
  cdnUrl?: string;              // CDN endpoint URL
}

// ============================================================================
// Query Optimization Types
// ============================================================================

/**
 * Query types for optimization
 */
export enum QueryType {
  SELECT = 'SELECT',
  INSERT = 'INSERT',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  AGGREGATE = 'AGGREGATE',
  JOIN = 'JOIN',
  BATCH = 'BATCH'
}

/**
 * Query execution plan
 */
export interface QueryPlan {
  id: string;
  query: string;
  type: QueryType;
  estimatedCost: number;        // Estimated execution cost
  estimatedRows: number;        // Estimated result rows
  estimatedTime: number;        // Estimated time in ms
  indexes: string[];            // Indexes to use
  optimizations: QueryOptimization[];
  warnings?: string[];
  statistics?: QueryStatistics;
}

/**
 * Query optimization suggestion
 */
export interface QueryOptimization {
  type: 'INDEX' | 'REWRITE' | 'CACHE' | 'BATCH' | 'PARALLEL';
  description: string;
  impact: 'LOW' | 'MEDIUM' | 'HIGH';
  applied: boolean;
  estimatedImprovement: number; // Percentage improvement
}

/**
 * Query execution statistics
 */
export interface QueryStatistics {
  executionTime: number;        // Actual execution time in ms
  rowsExamined: number;         // Rows examined
  rowsReturned: number;         // Rows returned
  cacheHit: boolean;           // Whether result was cached
  indexesUsed: string[];       // Actual indexes used
  cpuTime: number;             // CPU time in ms
  ioTime: number;              // I/O time in ms
  memoryUsed: number;          // Memory used in bytes
}

// ============================================================================
// Resource Management Types
// ============================================================================

/**
 * Resource types
 */
export enum ResourceType {
  CPU = 'CPU',
  MEMORY = 'MEMORY',
  DISK = 'DISK',
  NETWORK = 'NETWORK',
  CONNECTION = 'CONNECTION',
  THREAD = 'THREAD'
}

/**
 * Resource pool configuration
 */
export interface ResourcePoolConfig {
  type: ResourceType;
  min: number;                  // Minimum resources
  max: number;                  // Maximum resources
  acquireTimeout: number;       // Timeout for acquiring resource (ms)
  idleTimeout: number;         // Idle timeout before release (ms)
  evictionInterval: number;    // Check for idle resources interval (ms)
  autoScale: boolean;          // Enable auto-scaling
  scalingThreshold: number;    // Usage threshold for scaling (0-100)
}

/**
 * Resource usage metrics
 */
export interface ResourceMetrics {
  type: ResourceType;
  used: number;                 // Currently used
  available: number;            // Currently available
  total: number;               // Total capacity
  utilization: number;         // Usage percentage (0-100)
  avgWaitTime: number;         // Average wait time for resource (ms)
  queueLength: number;         // Number of waiting requests
  errors: number;              // Number of allocation errors
  timestamp: number;           // Measurement timestamp
}

/**
 * Resource allocation result
 */
export interface ResourceAllocation<T = unknown> {
  id: string;
  type: ResourceType;
  resource: T;
  allocated: number;            // Allocation timestamp
  expires: number;              // Expiration timestamp
  priority: number;             // Allocation priority
  tags?: Map<string, string>;   // Resource tags
}

// ============================================================================
// Load Balancing Types
// ============================================================================

/**
 * Load balancing algorithms
 */
export enum LoadBalancingAlgorithm {
  ROUND_ROBIN = 'ROUND_ROBIN',
  LEAST_CONNECTIONS = 'LEAST_CONNECTIONS',
  WEIGHTED_ROUND_ROBIN = 'WEIGHTED_ROUND_ROBIN',
  IP_HASH = 'IP_HASH',
  LEAST_RESPONSE_TIME = 'LEAST_RESPONSE_TIME',
  RANDOM = 'RANDOM',
  CONSISTENT_HASH = 'CONSISTENT_HASH'
}

/**
 * Backend server configuration
 */
export interface BackendServer {
  id: string;
  url: string;
  weight: number;               // Server weight for weighted algorithms
  maxConnections: number;       // Maximum concurrent connections
  healthCheckUrl?: string;      // Health check endpoint
  enabled: boolean;             // Whether server is enabled
  region?: string;              // Geographic region
  tags?: string[];             // Server tags for routing
}

/**
 * Server health status
 */
export interface ServerHealth {
  serverId: string;
  healthy: boolean;
  responseTime: number;         // Health check response time (ms)
  activeConnections: number;    // Current active connections
  totalRequests: number;        // Total requests handled
  errorRate: number;           // Error rate (0-100)
  lastCheck: number;           // Last health check timestamp
  consecutiveFailures: number; // Consecutive health check failures
}

/**
 * Load balancer configuration
 */
export interface LoadBalancerConfig {
  algorithm: LoadBalancingAlgorithm;
  servers: BackendServer[];
  healthCheckInterval: number;  // Health check interval (ms)
  healthCheckTimeout: number;   // Health check timeout (ms)
  maxRetries: number;          // Max retries on failure
  stickySession: boolean;      // Enable session affinity
  sessionTimeout: number;      // Session timeout (ms)
  circuitBreaker: boolean;     // Enable circuit breaker
  failureThreshold: number;    // Failures before circuit opens
}

// ============================================================================
// Performance Monitoring Types
// ============================================================================

/**
 * Performance metric types
 */
export enum MetricType {
  COUNTER = 'COUNTER',
  GAUGE = 'GAUGE',
  HISTOGRAM = 'HISTOGRAM',
  SUMMARY = 'SUMMARY'
}

/**
 * Performance metric
 */
export interface PerformanceMetric {
  name: string;
  type: MetricType;
  value: number;
  unit: string;
  timestamp: number;
  tags: Map<string, string>;
  aggregation?: 'SUM' | 'AVG' | 'MIN' | 'MAX' | 'COUNT';
}

/**
 * Performance threshold configuration
 */
export interface PerformanceThreshold {
  metric: string;
  threshold: number;
  comparison: 'GT' | 'LT' | 'GTE' | 'LTE' | 'EQ';
  duration: number;            // Duration to trigger (ms)
  action: ThresholdAction;
}

/**
 * Threshold action types
 */
export enum ThresholdAction {
  LOG = 'LOG',
  ALERT = 'ALERT',
  SCALE_UP = 'SCALE_UP',
  SCALE_DOWN = 'SCALE_DOWN',
  ROLLBACK = 'ROLLBACK',
  CIRCUIT_BREAK = 'CIRCUIT_BREAK'
}

/**
 * Performance report
 */
export interface PerformanceReport {
  id: string;
  period: {
    start: number;
    end: number;
  };
  metrics: {
    throughput: number;         // Requests per second
    avgLatency: number;         // Average latency (ms)
    p50Latency: number;         // 50th percentile latency
    p95Latency: number;         // 95th percentile latency
    p99Latency: number;         // 99th percentile latency
    errorRate: number;          // Error rate (0-100)
    availability: number;       // Availability (0-100)
  };
  resources: ResourceMetrics[];
  cache: CacheStats;
  queries: QueryStatistics[];
  recommendations: Optimization[];
  score: number;               // Overall performance score (0-100)
}

// ============================================================================
// Optimization Types
// ============================================================================

/**
 * Optimization recommendation
 */
export interface Optimization {
  id: string;
  type: 'CACHE' | 'QUERY' | 'RESOURCE' | 'LOAD_BALANCE' | 'CODE';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  title: string;
  description: string;
  impact: {
    performance: number;        // Expected performance improvement (%)
    cost: number;              // Implementation cost (hours)
    risk: 'LOW' | 'MEDIUM' | 'HIGH';
  };
  implementation?: string;      // Implementation code/config
  automated: boolean;          // Can be applied automatically
}

/**
 * Optimization strategy
 */
export interface OptimizationStrategy {
  name: string;
  enabled: boolean;
  config: Record<string, unknown>;
  triggers: PerformanceThreshold[];
  actions: OptimizationAction[];
  constraints?: OptimizationConstraint[];
}

/**
 * Optimization action
 */
export interface OptimizationAction {
  type: string;
  execute: (context: OptimizationContext) => Promise<void>;
  rollback?: (context: OptimizationContext) => Promise<void>;
}

/**
 * Optimization context
 */
export interface OptimizationContext {
  metrics: PerformanceMetric[];
  resources: ResourceMetrics[];
  cache: CacheStats;
  timestamp: number;
  metadata: Map<string, unknown>;
}

/**
 * Optimization constraint
 */
export interface OptimizationConstraint {
  type: 'RESOURCE' | 'TIME' | 'COST' | 'SLA';
  limit: number;
  unit: string;
}

// ============================================================================
// Configuration Schemas
// ============================================================================

/**
 * Complete performance configuration
 */
export interface PerformanceConfig {
  cache: CacheConfig;
  queryOptimizer: {
    enabled: boolean;
    analyzePlan: boolean;
    cacheQueryPlans: boolean;
    maxPlanCacheSize: number;
    slowQueryThreshold: number; // ms
  };
  resourceManager: {
    pools: ResourcePoolConfig[];
    monitoring: boolean;
    autoScale: boolean;
    scalingPolicy: 'AGGRESSIVE' | 'MODERATE' | 'CONSERVATIVE';
  };
  loadBalancer: LoadBalancerConfig;
  monitoring: {
    enabled: boolean;
    metricsInterval: number;    // Metrics collection interval (ms)
    retention: number;          // Metrics retention (days)
    exporters: string[];        // Metric exporters
  };
  optimization: {
    strategies: OptimizationStrategy[];
    autoOptimize: boolean;
    learningMode: boolean;      // Learn from patterns
  };
}

// ============================================================================
// Validation Schemas
// ============================================================================

export const CacheConfigSchema = z.object({
  maxSize: z.number().positive(),
  ttl: z.number().positive(),
  compressionThreshold: z.number().positive(),
  evictionPolicy: z.enum(['LRU', 'LFU', 'FIFO', 'RANDOM']),
  warmupOnStart: z.boolean().optional(),
  persistToDisk: z.boolean().optional(),
  redisUrl: z.string().url().optional(),
  cdnUrl: z.string().url().optional()
});

export const ResourcePoolConfigSchema = z.object({
  type: z.nativeEnum(ResourceType),
  min: z.number().nonnegative(),
  max: z.number().positive(),
  acquireTimeout: z.number().positive(),
  idleTimeout: z.number().positive(),
  evictionInterval: z.number().positive(),
  autoScale: z.boolean(),
  scalingThreshold: z.number().min(0).max(100)
});

export const LoadBalancerConfigSchema = z.object({
  algorithm: z.nativeEnum(LoadBalancingAlgorithm),
  servers: z.array(z.object({
    id: z.string(),
    url: z.string().url(),
    weight: z.number().positive(),
    maxConnections: z.number().positive(),
    healthCheckUrl: z.string().url().optional(),
    enabled: z.boolean(),
    region: z.string().optional(),
    tags: z.array(z.string()).optional()
  })),
  healthCheckInterval: z.number().positive(),
  healthCheckTimeout: z.number().positive(),
  maxRetries: z.number().nonnegative(),
  stickySession: z.boolean(),
  sessionTimeout: z.number().positive(),
  circuitBreaker: z.boolean(),
  failureThreshold: z.number().positive()
});

// ============================================================================
// Event Types
// ============================================================================

/**
 * Performance events
 */
export enum PerformanceEvent {
  CACHE_HIT = 'CACHE_HIT',
  CACHE_MISS = 'CACHE_MISS',
  CACHE_EVICTION = 'CACHE_EVICTION',
  QUERY_SLOW = 'QUERY_SLOW',
  QUERY_OPTIMIZED = 'QUERY_OPTIMIZED',
  RESOURCE_EXHAUSTED = 'RESOURCE_EXHAUSTED',
  RESOURCE_SCALED = 'RESOURCE_SCALED',
  SERVER_UNHEALTHY = 'SERVER_UNHEALTHY',
  THRESHOLD_EXCEEDED = 'THRESHOLD_EXCEEDED',
  OPTIMIZATION_APPLIED = 'OPTIMIZATION_APPLIED'
}

/**
 * Performance event data
 */
export interface PerformanceEventData {
  event: PerformanceEvent;
  timestamp: number;
  source: string;
  details: Record<string, unknown>;
  severity: 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';
}

// ============================================================================
// Export Types
// ============================================================================

export type { z };
