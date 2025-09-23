/**
 * @fileoverview Message Router for intelligent message routing
 * @module @forge/agent-communication/router
 * @version 1.0.0
 */

import { AgentMessage, AgentType, RouterConfig } from '../types';

/**
 * Route information
 */
export interface Route {
  /** Target agent */
  target: AgentType;
  /** Weight for weighted routing */
  weight?: number;
  /** Health status */
  healthy: boolean;
  /** Load metric */
  load: number;
  /** Last used timestamp */
  lastUsed: number;
}

/**
 * Routing table entry
 */
export interface RoutingEntry {
  /** Source pattern */
  source: string | RegExp;
  /** Destination pattern */
  destination: string | RegExp;
  /** Routes available */
  routes: Route[];
  /** Routing strategy override */
  strategy?: string;
}

/**
 * Message Router for intelligent routing
 */
export class MessageRouter {
  private readonly config: RouterConfig;
  private readonly routingTable: Map<string, RoutingEntry>;
  private readonly agentRoutes: Map<AgentType, Route[]>;
  private readonly roundRobinIndex: Map<string, number>;
  private readonly metrics: Map<AgentType, {
    requests: number;
    failures: number;
    latency: number[];
  }>;

  constructor(config: RouterConfig) {
    this.config = config;
    this.routingTable = new Map();
    this.agentRoutes = new Map();
    this.roundRobinIndex = new Map();
    this.metrics = new Map();
    
    this.initializeRoutes();
  }

  /**
   * Initialize default routes
   */
  private initializeRoutes(): void {
    // Initialize routes for each agent type
    for (const agentType of Object.values(AgentType)) {
      this.agentRoutes.set(agentType as AgentType, [{
        target: agentType as AgentType,
        healthy: true,
        load: 0,
        lastUsed: 0,
        weight: 1
      }]);
      
      this.metrics.set(agentType as AgentType, {
        requests: 0,
        failures: 0,
        latency: []
      });
    }
  }

  /**
   * Route a message
   */
  public async route(message: AgentMessage): Promise<AgentType | null> {
    // Get destination agents
    const destinations = Array.isArray(message.to) ? message.to : [message.to];
    
    // For single destination, route directly
    if (destinations.length === 1) {
      return this.selectRoute(destinations[0]!, message);
    }
    
    // For multiple destinations, select based on strategy
    return this.selectMultiRoute(destinations, message);
  }

  /**
   * Select route for single destination
   */
  private selectRoute(
    destination: AgentType,
    message: AgentMessage
  ): AgentType | null {
    const routes = this.agentRoutes.get(destination);
    
    if (!routes || routes.length === 0) {
      return null;
    }
    
    // Filter healthy routes
    const healthyRoutes = routes.filter(r => r.healthy);
    
    if (healthyRoutes.length === 0) {
      return null;
    }
    
    // Select based on strategy
    let selected: Route | null = null;
    
    switch (this.config.strategy) {
      case 'round-robin':
        selected = this.roundRobin(destination, healthyRoutes);
        break;
        
      case 'least-loaded':
        selected = this.leastLoaded(healthyRoutes);
        break;
        
      case 'random':
        selected = this.random(healthyRoutes);
        break;
        
      case 'weighted':
        selected = this.weighted(healthyRoutes);
        break;
        
      case 'consistent-hash':
        selected = this.consistentHash(message.id, healthyRoutes);
        break;
        
      default:
        selected = healthyRoutes[0]!;
    }
    
    if (selected) {
      // Update metrics
      this.updateMetrics(selected.target, 'request');
      selected.lastUsed = Date.now();
      selected.load++;
      
      return selected.target;
    }
    
    return null;
  }

  /**
   * Select route for multiple destinations
   */
  private selectMultiRoute(
    destinations: AgentType[],
    message: AgentMessage
  ): AgentType | null {
    // For broadcast, return all destinations
    if (message.type === 'BROADCAST' as any) {
      return destinations[0]!; // Return first, but message bus will handle broadcast
    }
    
    // Otherwise, select best destination
    let bestRoute: AgentType | null = null;
    let bestScore = Infinity;
    
    for (const dest of destinations) {
      const routes = this.agentRoutes.get(dest);
      
      if (routes && routes.length > 0) {
        const healthyRoutes = routes.filter(r => r.healthy);
        
        if (healthyRoutes.length > 0) {
          const route = healthyRoutes[0]!;
          const score = route.load;
          
          if (score < bestScore) {
            bestScore = score;
            bestRoute = route.target;
          }
        }
      }
    }
    
    return bestRoute;
  }

  /**
   * Round-robin routing
   */
  private roundRobin(destination: AgentType, routes: Route[]): Route {
    const key = destination.toString();
    let index = this.roundRobinIndex.get(key) ?? 0;
    
    const route = routes[index % routes.length]!;
    
    // Update index for next time
    this.roundRobinIndex.set(key, (index + 1) % routes.length);
    
    return route;
  }

  /**
   * Least-loaded routing
   */
  private leastLoaded(routes: Route[]): Route {
    return routes.reduce((least, route) => 
      route.load < least.load ? route : least
    );
  }

  /**
   * Random routing
   */
  private random(routes: Route[]): Route {
    return routes[Math.floor(Math.random() * routes.length)]!;
  }

  /**
   * Weighted routing
   */
  private weighted(routes: Route[]): Route {
    const totalWeight = routes.reduce((sum, r) => sum + (r.weight ?? 1), 0);
    let random = Math.random() * totalWeight;
    
    for (const route of routes) {
      random -= route.weight ?? 1;
      
      if (random <= 0) {
        return route;
      }
    }
    
    return routes[routes.length - 1]!;
  }

  /**
   * Consistent hash routing
   */
  private consistentHash(key: string, routes: Route[]): Route {
    // Simple hash function
    let hash = 0;
    for (let i = 0; i < key.length; i++) {
      hash = ((hash << 5) - hash) + key.charCodeAt(i);
      hash = hash & hash; // Convert to 32-bit integer
    }
    
    return routes[Math.abs(hash) % routes.length]!;
  }

  /**
   * Add a custom route
   */
  public addRoute(
    pattern: string,
    entry: RoutingEntry
  ): void {
    this.routingTable.set(pattern, entry);
  }

  /**
   * Remove a route
   */
  public removeRoute(pattern: string): boolean {
    return this.routingTable.delete(pattern);
  }

  /**
   * Update route health
   */
  public updateRouteHealth(
    agent: AgentType,
    healthy: boolean
  ): void {
    const routes = this.agentRoutes.get(agent);
    
    if (routes) {
      for (const route of routes) {
        if (route.target === agent) {
          route.healthy = healthy;
        }
      }
    }
  }

  /**
   * Update route load
   */
  public updateRouteLoad(
    agent: AgentType,
    load: number
  ): void {
    const routes = this.agentRoutes.get(agent);
    
    if (routes) {
      for (const route of routes) {
        if (route.target === agent) {
          route.load = load;
        }
      }
    }
  }

  /**
   * Update metrics
   */
  private updateMetrics(
    agent: AgentType,
    type: 'request' | 'failure',
    latency?: number
  ): void {
    const metric = this.metrics.get(agent);
    
    if (metric) {
      if (type === 'request') {
        metric.requests++;
      } else {
        metric.failures++;
      }
      
      if (latency !== undefined) {
        metric.latency.push(latency);
        
        // Keep only last 100 latency measurements
        if (metric.latency.length > 100) {
          metric.latency.shift();
        }
      }
    }
  }

  /**
   * Get routing metrics
   */
  public getMetrics(): Map<AgentType, any> {
    const result = new Map();
    
    for (const [agent, metric] of this.metrics) {
      const avgLatency = metric.latency.length > 0
        ? metric.latency.reduce((a, b) => a + b, 0) / metric.latency.length
        : 0;
      
      result.set(agent, {
        requests: metric.requests,
        failures: metric.failures,
        successRate: metric.requests > 0 
          ? ((metric.requests - metric.failures) / metric.requests) * 100 
          : 100,
        avgLatency
      });
    }
    
    return result;
  }

  /**
   * Check if router is healthy
   */
  public isHealthy(): boolean {
    // Check if at least one route is healthy
    for (const routes of this.agentRoutes.values()) {
      if (routes.some(r => r.healthy)) {
        return true;
      }
    }
    
    return false;
  }

  /**
   * Reset router state
   */
  public reset(): void {
    this.roundRobinIndex.clear();
    
    for (const routes of this.agentRoutes.values()) {
      for (const route of routes) {
        route.load = 0;
        route.lastUsed = 0;
      }
    }
    
    for (const metric of this.metrics.values()) {
      metric.requests = 0;
      metric.failures = 0;
      metric.latency = [];
    }
  }

  /**
   * Get routing table
   */
  public getRoutingTable(): Map<string, RoutingEntry> {
    return new Map(this.routingTable);
  }

  /**
   * Get agent routes
   */
  public getAgentRoutes(agent: AgentType): Route[] {
    return this.agentRoutes.get(agent) ?? [];
  }
}