/**
 * @fileoverview Advanced load balancing with multiple algorithms and health checking.
 * Supports round-robin, least connections, weighted, IP hash, and consistent hashing.
 * @module @forge/usa-performance/load-balancer
 * @version 1.0.0
 */

import { EventEmitter } from 'events';
import pino from 'pino';
import { createHash } from 'crypto';

import type {
  LoadBalancingAlgorithm,
  BackendServer,
  ServerHealth,
  LoadBalancerConfig,
  PerformanceEvent,
  PerformanceEventData
} from './types';

/**
 * Health checker for backend servers
 */
export class HealthChecker extends EventEmitter {
  private readonly logger = pino({ name: 'HealthChecker' });
  private readonly healthStatus = new Map<string, ServerHealth>();
  private checkInterval?: NodeJS.Timeout;
  
  constructor(
    private readonly config: {
      interval: number;
      timeout: number;
      failureThreshold: number;
    }
  ) {
    super();
  }
  
  /**
   * Start health checking
   */
  start(servers: BackendServer[]): void {
    this.stop(); // Stop any existing checks
    
    // Initialize health status
    for (const server of servers) {
      this.healthStatus.set(server.id, {
        serverId: server.id,
        healthy: true,
        responseTime: 0,
        activeConnections: 0,
        totalRequests: 0,
        errorRate: 0,
        lastCheck: Date.now(),
        consecutiveFailures: 0
      });
    }
    
    // Start periodic health checks
    this.checkInterval = setInterval(() => {
      this.performHealthChecks(servers);
    }, this.config.interval);
    
    // Perform initial health check
    this.performHealthChecks(servers);
  }
  
  /**
   * Stop health checking
   */
  stop(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = undefined;
    }
    this.healthStatus.clear();
  }
  
  /**
   * Perform health checks on all servers
   */
  private async performHealthChecks(servers: BackendServer[]): Promise<void> {
    const checks = servers.map(server => this.checkServer(server));
    await Promise.allSettled(checks);
  }
  
  /**
   * Check health of a single server
   */
  private async checkServer(server: BackendServer): Promise<void> {
    if (!server.enabled || !server.healthCheckUrl) return;
    
    const startTime = Date.now();
    const health = this.healthStatus.get(server.id)!;
    
    try {
      // Simulate health check (would be actual HTTP request in production)
      await this.simulateHealthCheck(server.healthCheckUrl);
      
      const responseTime = Date.now() - startTime;
      
      // Update health status
      health.healthy = true;
      health.responseTime = responseTime;
      health.lastCheck = Date.now();
      health.consecutiveFailures = 0;
      
      this.emit('health:check:success', { server, health });
    } catch (err) {
      // Health check failed
      health.consecutiveFailures++;
      health.lastCheck = Date.now();
      
      // Mark unhealthy if exceeded threshold
      if (health.consecutiveFailures >= this.config.failureThreshold) {
        if (health.healthy) {
          health.healthy = false;
          this.logger.warn({
            serverId: server.id,
            failures: health.consecutiveFailures
          }, 'Server marked unhealthy');
          
          this.emit('server:unhealthy', {
            event: PerformanceEvent.SERVER_UNHEALTHY,
            timestamp: Date.now(),
            source: 'HealthChecker',
            details: {
              serverId: server.id,
              failures: health.consecutiveFailures
            },
            severity: 'WARNING'
          } as PerformanceEventData);
        }
      }
      
      this.emit('health:check:failure', { server, error: err });
    }
  }
  
  /**
   * Simulate health check request
   */
  private async simulateHealthCheck(url: string): Promise<void> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        // Randomly succeed or fail (90% success rate)
        if (Math.random() > 0.1) {
          resolve();
        } else {
          reject(new Error('Health check failed'));
        }
      }, Math.random() * 100);
    });
  }
  
  /**
   * Get health status for a server
   */
  getHealth(serverId: string): ServerHealth | undefined {
    return this.healthStatus.get(serverId);
  }
  
  /**
   * Get all health statuses
   */
  getAllHealth(): Map<string, ServerHealth> {
    return new Map(this.healthStatus);
  }
  
  /**
   * Check if server is healthy
   */
  isHealthy(serverId: string): boolean {
    const health = this.healthStatus.get(serverId);
    return health ? health.healthy : false;
  }
}

/**
 * Load balancer implementation
 */
export class LoadBalancer extends EventEmitter {
  private readonly logger = pino({ name: 'LoadBalancer' });
  private readonly config: Required<LoadBalancerConfig>;
  private readonly healthChecker: HealthChecker;
  
  // Server tracking
  private servers: BackendServer[] = [];
  private healthyServers: BackendServer[] = [];
  
  // Algorithm state
  private roundRobinIndex = 0;
  private readonly connectionCounts = new Map<string, number>();
  private readonly responseTimes = new Map<string, number[]>();
  private readonly sessionAffinity = new Map<string, string>(); // client -> server
  private readonly consistentHashRing = new Map<number, string>(); // hash -> serverId
  
  // Circuit breaker
  private readonly circuitBreakers = new Map<string, CircuitBreaker>();
  
  constructor(config: Partial<LoadBalancerConfig> = {}) {
    super();
    
    this.config = {
      algorithm: config.algorithm ?? LoadBalancingAlgorithm.ROUND_ROBIN,
      servers: config.servers ?? [],
      healthCheckInterval: config.healthCheckInterval ?? 5000,
      healthCheckTimeout: config.healthCheckTimeout ?? 2000,
      maxRetries: config.maxRetries ?? 3,
      stickySession: config.stickySession ?? false,
      sessionTimeout: config.sessionTimeout ?? 3600000, // 1 hour
      circuitBreaker: config.circuitBreaker ?? true,
      failureThreshold: config.failureThreshold ?? 5
    };
    
    // Initialize health checker
    this.healthChecker = new HealthChecker({
      interval: this.config.healthCheckInterval,
      timeout: this.config.healthCheckTimeout,
      failureThreshold: this.config.failureThreshold
    });
    
    // Listen to health events
    this.healthChecker.on('server:unhealthy', (event) => this.emit('server:unhealthy', event));
    
    // Initialize servers
    this.updateServers(this.config.servers);
    
    // Start health checking
    this.healthChecker.start(this.servers);
    
    // Start session cleanup
    if (this.config.stickySession) {
      this.startSessionCleanup();
    }
  }
  
  /**
   * Select a backend server using configured algorithm
   */
  async selectServer(clientId?: string): Promise<BackendServer | null> {
    // Update healthy servers list
    this.updateHealthyServers();
    
    if (this.healthyServers.length === 0) {
      this.logger.error('No healthy servers available');
      return null;
    }
    
    // Check for sticky session
    if (this.config.stickySession && clientId) {
      const stickyServerId = this.sessionAffinity.get(clientId);
      if (stickyServerId) {
        const server = this.healthyServers.find(s => s.id === stickyServerId);
        if (server && this.isServerAvailable(server)) {
          this.logger.debug({ clientId, serverId: server.id }, 'Using sticky session');
          return server;
        }
      }
    }
    
    let server: BackendServer | null = null;
    
    // Select based on algorithm
    switch (this.config.algorithm) {
      case LoadBalancingAlgorithm.ROUND_ROBIN:
        server = this.selectRoundRobin();
        break;
      case LoadBalancingAlgorithm.LEAST_CONNECTIONS:
        server = this.selectLeastConnections();
        break;
      case LoadBalancingAlgorithm.WEIGHTED_ROUND_ROBIN:
        server = this.selectWeightedRoundRobin();
        break;
      case LoadBalancingAlgorithm.IP_HASH:
        server = this.selectIpHash(clientId ?? 'default');
        break;
      case LoadBalancingAlgorithm.LEAST_RESPONSE_TIME:
        server = this.selectLeastResponseTime();
        break;
      case LoadBalancingAlgorithm.RANDOM:
        server = this.selectRandom();
        break;
      case LoadBalancingAlgorithm.CONSISTENT_HASH:
        server = this.selectConsistentHash(clientId ?? 'default');
        break;
    }
    
    // Store sticky session if enabled
    if (server && this.config.stickySession && clientId) {
      this.sessionAffinity.set(clientId, server.id);
    }
    
    return server;
  }
  
  /**
   * Handle request to server
   */
  async handleRequest<T = unknown>(
    serverId: string,
    request: () => Promise<T>
  ): Promise<T> {
    const startTime = Date.now();
    const server = this.servers.find(s => s.id === serverId);
    
    if (!server) {
      throw new Error(`Server not found: ${serverId}`);
    }
    
    // Check circuit breaker
    if (this.config.circuitBreaker) {
      const breaker = this.getCircuitBreaker(serverId);
      if (breaker.isOpen()) {
        throw new Error(`Circuit breaker open for server: ${serverId}`);
      }
    }
    
    // Increment connection count
    this.incrementConnections(serverId);
    
    try {
      // Execute request
      const result = await request();
      
      // Record success
      const responseTime = Date.now() - startTime;
      this.recordResponseTime(serverId, responseTime);
      
      if (this.config.circuitBreaker) {
        this.getCircuitBreaker(serverId).recordSuccess();
      }
      
      return result;
    } catch (err) {
      // Record failure
      if (this.config.circuitBreaker) {
        this.getCircuitBreaker(serverId).recordFailure();
      }
      
      throw err;
    } finally {
      // Decrement connection count
      this.decrementConnections(serverId);
    }
  }
  
  /**
   * Update server list
   */
  updateServers(servers: BackendServer[]): void {
    this.servers = servers;
    this.updateHealthyServers();
    
    // Rebuild consistent hash ring if needed
    if (this.config.algorithm === LoadBalancingAlgorithm.CONSISTENT_HASH) {
      this.buildConsistentHashRing();
    }
    
    // Update health checker
    this.healthChecker.start(servers);
    
    this.logger.info({ count: servers.length }, 'Server list updated');
  }
  
  /**
   * Get server statistics
   */
  getStatistics(): LoadBalancerStats {
    const stats: LoadBalancerStats = {
      totalServers: this.servers.length,
      healthyServers: this.healthyServers.length,
      algorithm: this.config.algorithm,
      servers: []
    };
    
    for (const server of this.servers) {
      const health = this.healthChecker.getHealth(server.id);
      const connections = this.connectionCounts.get(server.id) ?? 0;
      const responseTimes = this.responseTimes.get(server.id) ?? [];
      
      stats.servers.push({
        id: server.id,
        url: server.url,
        healthy: health?.healthy ?? false,
        connections,
        avgResponseTime: responseTimes.length > 0
          ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length
          : 0,
        errorRate: health?.errorRate ?? 0
      });
    }
    
    return stats;
  }
  
  /**
   * Round-robin selection
   */
  private selectRoundRobin(): BackendServer | null {
    if (this.healthyServers.length === 0) return null;
    
    const server = this.healthyServers[this.roundRobinIndex];
    this.roundRobinIndex = (this.roundRobinIndex + 1) % this.healthyServers.length;
    
    return server;
  }
  
  /**
   * Least connections selection
   */
  private selectLeastConnections(): BackendServer | null {
    if (this.healthyServers.length === 0) return null;
    
    let minConnections = Infinity;
    let selectedServer: BackendServer | null = null;
    
    for (const server of this.healthyServers) {
      const connections = this.connectionCounts.get(server.id) ?? 0;
      if (connections < minConnections) {
        minConnections = connections;
        selectedServer = server;
      }
    }
    
    return selectedServer;
  }
  
  /**
   * Weighted round-robin selection
   */
  private selectWeightedRoundRobin(): BackendServer | null {
    if (this.healthyServers.length === 0) return null;
    
    // Build weighted list
    const weighted: BackendServer[] = [];
    for (const server of this.healthyServers) {
      for (let i = 0; i < server.weight; i++) {
        weighted.push(server);
      }
    }
    
    // Select from weighted list
    const index = Math.floor(Math.random() * weighted.length);
    return weighted[index];
  }
  
  /**
   * IP hash selection
   */
  private selectIpHash(clientId: string): BackendServer | null {
    if (this.healthyServers.length === 0) return null;
    
    const hash = createHash('md5').update(clientId).digest();
    const hashValue = hash.readUInt32BE(0);
    const index = hashValue % this.healthyServers.length;
    
    return this.healthyServers[index];
  }
  
  /**
   * Least response time selection
   */
  private selectLeastResponseTime(): BackendServer | null {
    if (this.healthyServers.length === 0) return null;
    
    let minResponseTime = Infinity;
    let selectedServer: BackendServer | null = null;
    
    for (const server of this.healthyServers) {
      const times = this.responseTimes.get(server.id) ?? [];
      if (times.length === 0) {
        // No data yet, prefer this server
        return server;
      }
      
      const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
      if (avgTime < minResponseTime) {
        minResponseTime = avgTime;
        selectedServer = server;
      }
    }
    
    return selectedServer;
  }
  
  /**
   * Random selection
   */
  private selectRandom(): BackendServer | null {
    if (this.healthyServers.length === 0) return null;
    
    const index = Math.floor(Math.random() * this.healthyServers.length);
    return this.healthyServers[index];
  }
  
  /**
   * Consistent hash selection
   */
  private selectConsistentHash(clientId: string): BackendServer | null {
    if (this.healthyServers.length === 0) return null;
    
    const hash = createHash('md5').update(clientId).digest();
    const hashValue = hash.readUInt32BE(0);
    
    // Find the first server with hash >= clientHash
    let selectedServerId: string | undefined;
    for (const [ringHash, serverId] of this.consistentHashRing) {
      if (ringHash >= hashValue) {
        selectedServerId = serverId;
        break;
      }
    }
    
    // Wrap around if needed
    if (!selectedServerId) {
      selectedServerId = this.consistentHashRing.values().next().value;
    }
    
    return this.healthyServers.find(s => s.id === selectedServerId) ?? null;
  }
  
  /**
   * Build consistent hash ring
   */
  private buildConsistentHashRing(): void {
    this.consistentHashRing.clear();
    
    const virtualNodes = 150; // Virtual nodes per server
    
    for (const server of this.servers) {
      for (let i = 0; i < virtualNodes; i++) {
        const hash = createHash('md5')
          .update(`${server.id}:${i}`)
          .digest()
          .readUInt32BE(0);
        
        this.consistentHashRing.set(hash, server.id);
      }
    }
    
    // Sort the ring
    const sorted = Array.from(this.consistentHashRing.entries())
      .sort((a, b) => a[0] - b[0]);
    
    this.consistentHashRing.clear();
    for (const [hash, serverId] of sorted) {
      this.consistentHashRing.set(hash, serverId);
    }
  }
  
  /**
   * Update healthy servers list
   */
  private updateHealthyServers(): void {
    this.healthyServers = this.servers.filter(server => {
      if (!server.enabled) return false;
      return this.healthChecker.isHealthy(server.id);
    });
  }
  
  /**
   * Check if server is available (not overloaded)
   */
  private isServerAvailable(server: BackendServer): boolean {
    const connections = this.connectionCounts.get(server.id) ?? 0;
    return connections < server.maxConnections;
  }
  
  /**
   * Get or create circuit breaker for server
   */
  private getCircuitBreaker(serverId: string): CircuitBreaker {
    let breaker = this.circuitBreakers.get(serverId);
    if (!breaker) {
      breaker = new CircuitBreaker(this.config.failureThreshold);
      this.circuitBreakers.set(serverId, breaker);
    }
    return breaker;
  }
  
  /**
   * Increment connection count
   */
  private incrementConnections(serverId: string): void {
    const count = this.connectionCounts.get(serverId) ?? 0;
    this.connectionCounts.set(serverId, count + 1);
  }
  
  /**
   * Decrement connection count
   */
  private decrementConnections(serverId: string): void {
    const count = this.connectionCounts.get(serverId) ?? 0;
    this.connectionCounts.set(serverId, Math.max(0, count - 1));
  }
  
  /**
   * Record response time
   */
  private recordResponseTime(serverId: string, time: number): void {
    let times = this.responseTimes.get(serverId);
    if (!times) {
      times = [];
      this.responseTimes.set(serverId, times);
    }
    
    times.push(time);
    
    // Keep only last 100 response times
    if (times.length > 100) {
      times.shift();
    }
  }
  
  /**
   * Start session cleanup timer
   */
  private startSessionCleanup(): void {
    setInterval(() => {
      const now = Date.now();
      const expired: string[] = [];
      
      for (const [clientId, serverId] of this.sessionAffinity.entries()) {
        // Check if session expired (simplified - would track actual timestamps)
        if (Math.random() > 0.95) { // 5% chance of expiry per check
          expired.push(clientId);
        }
      }
      
      for (const clientId of expired) {
        this.sessionAffinity.delete(clientId);
      }
      
      if (expired.length > 0) {
        this.logger.debug({ count: expired.length }, 'Cleaned up expired sessions');
      }
    }, 60000); // Every minute
  }
  
  /**
   * Shutdown load balancer
   */
  shutdown(): void {
    this.healthChecker.stop();
    this.circuitBreakers.clear();
    this.sessionAffinity.clear();
    this.removeAllListeners();
    this.logger.info('Load balancer shutdown');
  }
}

/**
 * Circuit breaker implementation
 */
class CircuitBreaker {
  private failures = 0;
  private lastFailureTime = 0;
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';
  private readonly resetTimeout = 30000; // 30 seconds
  
  constructor(private readonly threshold: number) {}
  
  /**
   * Check if circuit is open
   */
  isOpen(): boolean {
    if (this.state === 'OPEN') {
      // Check if should transition to half-open
      if (Date.now() - this.lastFailureTime > this.resetTimeout) {
        this.state = 'HALF_OPEN';
        return false;
      }
      return true;
    }
    return false;
  }
  
  /**
   * Record successful request
   */
  recordSuccess(): void {
    if (this.state === 'HALF_OPEN') {
      this.state = 'CLOSED';
      this.failures = 0;
    }
  }
  
  /**
   * Record failed request
   */
  recordFailure(): void {
    this.failures++;
    this.lastFailureTime = Date.now();
    
    if (this.failures >= this.threshold) {
      this.state = 'OPEN';
    }
  }
}

// ============================================================================
// Types
// ============================================================================

interface LoadBalancerStats {
  totalServers: number;
  healthyServers: number;
  algorithm: LoadBalancingAlgorithm;
  servers: Array<{
    id: string;
    url: string;
    healthy: boolean;
    connections: number;
    avgResponseTime: number;
    errorRate: number;
  }>;
}

// ============================================================================
// Exports
// ============================================================================

export function createLoadBalancer(
  config?: Partial<LoadBalancerConfig>
): LoadBalancer {
  return new LoadBalancer(config);
}

export default LoadBalancer;
