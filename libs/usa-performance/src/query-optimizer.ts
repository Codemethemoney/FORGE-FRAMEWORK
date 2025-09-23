/**
 * @fileoverview Query optimization engine for SQL and NoSQL queries.
 * Analyzes query patterns, generates execution plans, and applies optimizations.
 * @module @forge/usa-performance/query-optimizer
 * @version 1.0.0
 */

import { EventEmitter } from 'events';
import pino from 'pino';
import { createHash } from 'crypto';
import { LRUCache } from 'lru-cache';

import type {
  QueryType,
  QueryPlan,
  QueryOptimization,
  QueryStatistics,
  PerformanceEvent,
  PerformanceEventData
} from './types';

/**
 * Query pattern analyzer for optimization
 */
export class QueryPatternAnalyzer {
  private readonly patterns = new Map<string, QueryPattern>();
  private readonly logger = pino({ name: 'QueryPatternAnalyzer' });
  
  /**
   * Analyze query and identify patterns
   */
  analyzeQuery(query: string): QueryAnalysis {
    const normalized = this.normalizeQuery(query);
    const hash = this.hashQuery(normalized);
    
    // Check if we've seen this pattern before
    let pattern = this.patterns.get(hash);
    if (!pattern) {
      pattern = this.extractPattern(normalized);
      this.patterns.set(hash, pattern);
    }
    
    // Update pattern statistics
    pattern.frequency++;
    pattern.lastSeen = Date.now();
    
    return {
      pattern,
      normalized,
      hash,
      recommendations: this.generateRecommendations(pattern)
    };
  }
  
  /**
   * Normalize query for pattern matching
   */
  private normalizeQuery(query: string): string {
    return query
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/\(\s+/g, '(')
      .replace(/\s+\)/g, ')')
      .replace(/\s*,\s*/g, ',')
      .trim();
  }
  
  /**
   * Hash query for caching
   */
  private hashQuery(query: string): string {
    return createHash('sha256').update(query).digest('hex').substring(0, 16);
  }
  
  /**
   * Extract pattern from normalized query
   */
  private extractPattern(query: string): QueryPattern {
    const pattern: QueryPattern = {
      type: this.detectQueryType(query),
      tables: this.extractTables(query),
      columns: this.extractColumns(query),
      conditions: this.extractConditions(query),
      joins: this.extractJoins(query),
      aggregations: this.extractAggregations(query),
      orderBy: this.extractOrderBy(query),
      limit: this.extractLimit(query),
      frequency: 0,
      avgExecutionTime: 0,
      lastSeen: Date.now()
    };
    
    return pattern;
  }
  
  /**
   * Detect query type
   */
  private detectQueryType(query: string): QueryType {
    const firstWord = query.split(' ')[0].toUpperCase();
    
    switch (firstWord) {
      case 'SELECT':
        if (query.includes('group by') || query.includes('sum(') || 
            query.includes('count(') || query.includes('avg(')) {
          return QueryType.AGGREGATE;
        }
        if (query.includes('join')) {
          return QueryType.JOIN;
        }
        return QueryType.SELECT;
      case 'INSERT':
        return QueryType.INSERT;
      case 'UPDATE':
        return QueryType.UPDATE;
      case 'DELETE':
        return QueryType.DELETE;
      default:
        return QueryType.SELECT;
    }
  }
  
  /**
   * Extract table names from query
   */
  private extractTables(query: string): string[] {
    const tables: string[] = [];
    
    // Extract FROM clause
    const fromMatch = query.match(/from\s+([^\s,]+(?:\s*,\s*[^\s,]+)*)/i);
    if (fromMatch) {
      tables.push(...fromMatch[1].split(',').map(t => t.trim()));
    }
    
    // Extract JOIN clauses
    const joinMatches = query.matchAll(/join\s+([^\s]+)/gi);
    for (const match of joinMatches) {
      tables.push(match[1]);
    }
    
    return [...new Set(tables)];
  }
  
  /**
   * Extract column names from query
   */
  private extractColumns(query: string): string[] {
    const columns: string[] = [];
    
    // Extract SELECT clause
    const selectMatch = query.match(/select\s+(.*?)\s+from/i);
    if (selectMatch) {
      const selectClause = selectMatch[1];
      if (selectClause !== '*') {
        columns.push(...selectClause.split(',').map(c => c.trim()));
      }
    }
    
    return columns;
  }
  
  /**
   * Extract WHERE conditions
   */
  private extractConditions(query: string): string[] {
    const conditions: string[] = [];
    
    const whereMatch = query.match(/where\s+(.*?)(?:group|order|limit|$)/i);
    if (whereMatch) {
      const whereClause = whereMatch[1];
      conditions.push(...whereClause.split(/\s+and\s+|\s+or\s+/i));
    }
    
    return conditions;
  }
  
  /**
   * Extract JOIN conditions
   */
  private extractJoins(query: string): string[] {
    const joins: string[] = [];
    
    const joinMatches = query.matchAll(/(inner|left|right|full)?\s*join\s+([^\s]+)\s+on\s+([^(join|where|group|order)]+)/gi);
    for (const match of joinMatches) {
      joins.push(`${match[1] || 'inner'} ${match[2]} on ${match[3]}`.trim());
    }
    
    return joins;
  }
  
  /**
   * Extract aggregation functions
   */
  private extractAggregations(query: string): string[] {
    const aggregations: string[] = [];
    
    const aggMatches = query.matchAll(/(count|sum|avg|min|max|group_concat)\s*\([^)]+\)/gi);
    for (const match of aggMatches) {
      aggregations.push(match[0]);
    }
    
    return aggregations;
  }
  
  /**
   * Extract ORDER BY clause
   */
  private extractOrderBy(query: string): string[] {
    const orderBy: string[] = [];
    
    const orderMatch = query.match(/order\s+by\s+(.*?)(?:limit|$)/i);
    if (orderMatch) {
      orderBy.push(...orderMatch[1].split(',').map(o => o.trim()));
    }
    
    return orderBy;
  }
  
  /**
   * Extract LIMIT clause
   */
  private extractLimit(query: string): number | null {
    const limitMatch = query.match(/limit\s+(\d+)/i);
    return limitMatch ? parseInt(limitMatch[1], 10) : null;
  }
  
  /**
   * Generate optimization recommendations
   */
  private generateRecommendations(pattern: QueryPattern): string[] {
    const recommendations: string[] = [];
    
    // Check for SELECT *
    if (pattern.columns.length === 0) {
      recommendations.push('Avoid SELECT *, specify needed columns');
    }
    
    // Check for missing indexes on WHERE conditions
    if (pattern.conditions.length > 0) {
      recommendations.push('Consider indexes on WHERE clause columns');
    }
    
    // Check for missing indexes on JOIN conditions
    if (pattern.joins.length > 0) {
      recommendations.push('Consider indexes on JOIN columns');
    }
    
    // Check for missing indexes on ORDER BY
    if (pattern.orderBy.length > 0) {
      recommendations.push('Consider indexes on ORDER BY columns');
    }
    
    // Check for large result sets without LIMIT
    if (!pattern.limit && pattern.type === QueryType.SELECT) {
      recommendations.push('Consider adding LIMIT for large result sets');
    }
    
    // Check for N+1 query patterns
    if (pattern.frequency > 100 && pattern.avgExecutionTime < 10) {
      recommendations.push('Possible N+1 query pattern detected, consider batching');
    }
    
    return recommendations;
  }
}

/**
 * Query optimization engine
 */
export class QueryOptimizer extends EventEmitter {
  private readonly logger = pino({ name: 'QueryOptimizer' });
  private readonly analyzer = new QueryPatternAnalyzer();
  
  // Plan cache
  private readonly planCache: LRUCache<string, QueryPlan>;
  
  // Statistics tracking
  private readonly queryStats = new Map<string, QueryStatistics[]>();
  private slowQueryThreshold = 100; // ms
  
  // Optimization rules
  private readonly optimizationRules: OptimizationRule[] = [];
  
  constructor(config: QueryOptimizerConfig = {}) {
    super();
    
    this.slowQueryThreshold = config.slowQueryThreshold ?? 100;
    
    // Initialize plan cache
    this.planCache = new LRUCache<string, QueryPlan>({
      max: config.maxPlanCacheSize ?? 1000,
      ttl: 3600000 // 1 hour
    });
    
    // Register default optimization rules
    this.registerDefaultRules();
    
    // Start monitoring
    if (config.monitoring) {
      this.startMonitoring();
    }
  }
  
  /**
   * Optimize query and return execution plan
   */
  async optimizeQuery(query: string): Promise<QueryPlan> {
    const startTime = Date.now();
    
    // Analyze query pattern
    const analysis = this.analyzer.analyzeQuery(query);
    
    // Check plan cache
    let plan = this.planCache.get(analysis.hash);
    if (plan) {
      this.logger.debug({ query: analysis.hash }, 'Using cached plan');
      return plan;
    }
    
    // Generate new execution plan
    plan = await this.generateExecutionPlan(query, analysis);
    
    // Apply optimizations
    plan = await this.applyOptimizations(plan, analysis);
    
    // Cache the plan
    this.planCache.set(analysis.hash, plan);
    
    // Emit optimization event
    const optimizationTime = Date.now() - startTime;
    this.emit('query:optimized', {
      event: PerformanceEvent.QUERY_OPTIMIZED,
      timestamp: Date.now(),
      source: 'QueryOptimizer',
      details: {
        queryHash: analysis.hash,
        optimizationTime,
        optimizations: plan.optimizations.length
      },
      severity: 'INFO'
    } as PerformanceEventData);
    
    return plan;
  }
  
  /**
   * Execute query with optimization and statistics
   */
  async executeQuery<T = unknown>(
    query: string,
    executor: QueryExecutor<T>
  ): Promise<QueryResult<T>> {
    const startTime = Date.now();
    
    // Optimize query
    const plan = await this.optimizeQuery(query);
    
    // Rewrite query if optimizations suggest it
    const optimizedQuery = this.rewriteQuery(query, plan);
    
    // Execute query
    const result = await executor(optimizedQuery);
    
    // Collect statistics
    const executionTime = Date.now() - startTime;
    const stats: QueryStatistics = {
      executionTime,
      rowsExamined: result.rowsExamined ?? 0,
      rowsReturned: result.rows?.length ?? 0,
      cacheHit: false,
      indexesUsed: plan.indexes,
      cpuTime: 0, // Would be collected from actual DB
      ioTime: 0,  // Would be collected from actual DB
      memoryUsed: 0 // Would be collected from actual DB
    };
    
    // Track statistics
    this.trackStatistics(plan.id, stats);
    
    // Check for slow query
    if (executionTime > this.slowQueryThreshold) {
      this.handleSlowQuery(query, plan, stats);
    }
    
    return {
      ...result,
      plan,
      stats
    };
  }
  
  /**
   * Generate execution plan
   */
  private async generateExecutionPlan(
    query: string,
    analysis: QueryAnalysis
  ): Promise<QueryPlan> {
    const plan: QueryPlan = {
      id: analysis.hash,
      query,
      type: analysis.pattern.type,
      estimatedCost: this.estimateCost(analysis.pattern),
      estimatedRows: this.estimateRows(analysis.pattern),
      estimatedTime: this.estimateTime(analysis.pattern),
      indexes: this.suggestIndexes(analysis.pattern),
      optimizations: [],
      warnings: analysis.recommendations
    };
    
    return plan;
  }
  
  /**
   * Apply optimization rules
   */
  private async applyOptimizations(
    plan: QueryPlan,
    analysis: QueryAnalysis
  ): Promise<QueryPlan> {
    const optimizations: QueryOptimization[] = [];
    
    for (const rule of this.optimizationRules) {
      if (rule.matches(analysis.pattern)) {
        const optimization = rule.apply(plan, analysis);
        if (optimization) {
          optimizations.push(optimization);
        }
      }
    }
    
    return {
      ...plan,
      optimizations
    };
  }
  
  /**
   * Rewrite query based on optimizations
   */
  private rewriteQuery(query: string, plan: QueryPlan): string {
    let rewritten = query;
    
    for (const optimization of plan.optimizations) {
      if (optimization.type === 'REWRITE' && optimization.applied) {
        // Apply rewrite rules
        // This would be more sophisticated in production
        rewritten = this.applyRewrite(rewritten, optimization);
      }
    }
    
    return rewritten;
  }
  
  /**
   * Apply query rewrite
   */
  private applyRewrite(query: string, optimization: QueryOptimization): string {
    // Simplified rewrite logic
    // In production, would use proper SQL parser/generator
    return query;
  }
  
  /**
   * Estimate query cost
   */
  private estimateCost(pattern: QueryPattern): number {
    let cost = 100; // Base cost
    
    // Add cost for joins
    cost += pattern.joins.length * 50;
    
    // Add cost for missing indexes
    cost += pattern.conditions.length * 20;
    
    // Add cost for aggregations
    cost += pattern.aggregations.length * 30;
    
    // Add cost for sorting
    cost += pattern.orderBy.length * 25;
    
    return cost;
  }
  
  /**
   * Estimate result rows
   */
  private estimateRows(pattern: QueryPattern): number {
    // Simplified estimation
    // In production, would use table statistics
    let rows = 1000; // Default estimate
    
    // Reduce for WHERE conditions
    rows = Math.floor(rows / Math.pow(2, pattern.conditions.length));
    
    // Apply LIMIT if present
    if (pattern.limit) {
      rows = Math.min(rows, pattern.limit);
    }
    
    return Math.max(1, rows);
  }
  
  /**
   * Estimate execution time
   */
  private estimateTime(pattern: QueryPattern): number {
    // Simplified estimation based on pattern
    let time = 1; // Base time in ms
    
    // Add time for joins
    time += pattern.joins.length * 5;
    
    // Add time for full table scans (no conditions)
    if (pattern.conditions.length === 0) {
      time += 50;
    }
    
    // Add time for sorting
    time += pattern.orderBy.length * 10;
    
    // Add time for aggregations
    time += pattern.aggregations.length * 15;
    
    return time;
  }
  
  /**
   * Suggest indexes for query pattern
   */
  private suggestIndexes(pattern: QueryPattern): string[] {
    const indexes: string[] = [];
    
    // Suggest indexes for WHERE conditions
    for (const condition of pattern.conditions) {
      const column = this.extractColumnFromCondition(condition);
      if (column) {
        indexes.push(`idx_${column}`);
      }
    }
    
    // Suggest indexes for JOIN conditions
    for (const join of pattern.joins) {
      const columns = this.extractColumnsFromJoin(join);
      for (const column of columns) {
        indexes.push(`idx_${column}`);
      }
    }
    
    // Suggest covering index for SELECT columns
    if (pattern.columns.length > 0 && pattern.columns.length <= 5) {
      indexes.push(`idx_covering_${pattern.columns.join('_')}`);
    }
    
    return [...new Set(indexes)];
  }
  
  /**
   * Extract column from WHERE condition
   */
  private extractColumnFromCondition(condition: string): string | null {
    const match = condition.match(/(\w+)\s*[=<>]/);
    return match ? match[1] : null;
  }
  
  /**
   * Extract columns from JOIN condition
   */
  private extractColumnsFromJoin(join: string): string[] {
    const columns: string[] = [];
    const matches = join.matchAll(/(\w+\.\w+)/g);
    for (const match of matches) {
      columns.push(match[1].split('.')[1]);
    }
    return columns;
  }
  
  /**
   * Track query statistics
   */
  private trackStatistics(queryId: string, stats: QueryStatistics): void {
    let history = this.queryStats.get(queryId);
    if (!history) {
      history = [];
      this.queryStats.set(queryId, history);
    }
    
    history.push(stats);
    
    // Keep only last 100 executions
    if (history.length > 100) {
      history.shift();
    }
  }
  
  /**
   * Handle slow query
   */
  private handleSlowQuery(
    query: string,
    plan: QueryPlan,
    stats: QueryStatistics
  ): void {
    this.logger.warn({
      query: plan.id,
      executionTime: stats.executionTime,
      threshold: this.slowQueryThreshold
    }, 'Slow query detected');
    
    this.emit('query:slow', {
      event: PerformanceEvent.QUERY_SLOW,
      timestamp: Date.now(),
      source: 'QueryOptimizer',
      details: {
        queryHash: plan.id,
        executionTime: stats.executionTime,
        threshold: this.slowQueryThreshold,
        suggestions: plan.warnings
      },
      severity: 'WARNING'
    } as PerformanceEventData);
  }
  
  /**
   * Register default optimization rules
   */
  private registerDefaultRules(): void {
    // Index hint rule
    this.optimizationRules.push({
      name: 'IndexHint',
      matches: (pattern) => pattern.conditions.length > 0,
      apply: (plan, analysis) => ({
        type: 'INDEX',
        description: `Use indexes: ${plan.indexes.join(', ')}`,
        impact: 'HIGH',
        applied: false,
        estimatedImprovement: 50
      })
    });
    
    // Query cache rule
    this.optimizationRules.push({
      name: 'QueryCache',
      matches: (pattern) => pattern.type === QueryType.SELECT && !pattern.limit,
      apply: (plan) => ({
        type: 'CACHE',
        description: 'Cache query results',
        impact: 'MEDIUM',
        applied: false,
        estimatedImprovement: 80
      })
    });
    
    // Batch processing rule
    this.optimizationRules.push({
      name: 'BatchProcessing',
      matches: (pattern) => pattern.frequency > 100,
      apply: (plan) => ({
        type: 'BATCH',
        description: 'Batch multiple queries',
        impact: 'HIGH',
        applied: false,
        estimatedImprovement: 60
      })
    });
    
    // Parallel execution rule
    this.optimizationRules.push({
      name: 'ParallelExecution',
      matches: (pattern) => pattern.aggregations.length > 0,
      apply: (plan) => ({
        type: 'PARALLEL',
        description: 'Execute aggregations in parallel',
        impact: 'MEDIUM',
        applied: false,
        estimatedImprovement: 40
      })
    });
  }
  
  /**
   * Start performance monitoring
   */
  private startMonitoring(): void {
    setInterval(() => {
      // Calculate average statistics
      for (const [queryId, history] of this.queryStats.entries()) {
        if (history.length === 0) continue;
        
        const avgTime = history.reduce((sum, s) => sum + s.executionTime, 0) / history.length;
        const pattern = this.analyzer['patterns'].get(queryId);
        
        if (pattern) {
          pattern.avgExecutionTime = avgTime;
        }
      }
    }, 30000); // Every 30 seconds
  }
  
  /**
   * Get query statistics
   */
  getStatistics(queryId: string): QueryStatistics[] {
    return this.queryStats.get(queryId) ?? [];
  }
  
  /**
   * Clear plan cache
   */
  clearCache(): void {
    this.planCache.clear();
    this.logger.info('Query plan cache cleared');
  }
  
  /**
   * Shutdown optimizer
   */
  shutdown(): void {
    this.removeAllListeners();
    this.planCache.clear();
    this.queryStats.clear();
    this.logger.info('Query optimizer shutdown');
  }
}

// ============================================================================
// Types
// ============================================================================

interface QueryPattern {
  type: QueryType;
  tables: string[];
  columns: string[];
  conditions: string[];
  joins: string[];
  aggregations: string[];
  orderBy: string[];
  limit: number | null;
  frequency: number;
  avgExecutionTime: number;
  lastSeen: number;
}

interface QueryAnalysis {
  pattern: QueryPattern;
  normalized: string;
  hash: string;
  recommendations: string[];
}

interface OptimizationRule {
  name: string;
  matches: (pattern: QueryPattern) => boolean;
  apply: (plan: QueryPlan, analysis: QueryAnalysis) => QueryOptimization | null;
}

interface QueryOptimizerConfig {
  slowQueryThreshold?: number;
  maxPlanCacheSize?: number;
  monitoring?: boolean;
}

type QueryExecutor<T> = (query: string) => Promise<{
  rows?: T[];
  rowsExamined?: number;
}>;

interface QueryResult<T> {
  rows?: T[];
  rowsExamined?: number;
  plan: QueryPlan;
  stats: QueryStatistics;
}

// ============================================================================
// Exports
// ============================================================================

export function createQueryOptimizer(
  config?: QueryOptimizerConfig
): QueryOptimizer {
  return new QueryOptimizer(config);
}

export default QueryOptimizer;
