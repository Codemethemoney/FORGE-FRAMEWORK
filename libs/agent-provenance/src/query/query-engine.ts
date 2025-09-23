/**
 * @fileoverview Query engine for provenance data
 * @module @forge/agent-provenance/query
 * @description Advanced querying capabilities for provenance entries
 */

import { v4 as uuidv4 } from 'uuid';
import {
  ProvenanceEntry,
  ProvenanceQuery,
  ProvenanceType,
  ProvenanceStatus,
  Actor,
  Lineage,
  AuditTrail,
  DecisionRecord,
  RelationshipType
} from '../types';
import { QueryError } from '../errors';

/**
 * Query operator types
 */
export enum QueryOperator {
  EQUALS = 'eq',
  NOT_EQUALS = 'neq',
  GREATER_THAN = 'gt',
  GREATER_THAN_OR_EQUAL = 'gte',
  LESS_THAN = 'lt',
  LESS_THAN_OR_EQUAL = 'lte',
  IN = 'in',
  NOT_IN = 'nin',
  CONTAINS = 'contains',
  NOT_CONTAINS = 'ncontains',
  STARTS_WITH = 'startswith',
  ENDS_WITH = 'endswith',
  EXISTS = 'exists',
  NOT_EXISTS = 'nexists',
  MATCHES = 'matches' // regex
}

/**
 * Query condition
 */
export interface QueryCondition {
  field: string;
  operator: QueryOperator;
  value: any;
  caseSensitive?: boolean;
}

/**
 * Advanced query
 */
export interface AdvancedQuery extends ProvenanceQuery {
  conditions?: QueryCondition[];
  aggregations?: QueryAggregation[];
  groupBy?: string[];
  having?: QueryCondition[];
  joins?: QueryJoin[];
}

/**
 * Query aggregation
 */
export interface QueryAggregation {
  field: string;
  function: 'count' | 'sum' | 'avg' | 'min' | 'max' | 'distinct';
  alias?: string;
}

/**
 * Query join
 */
export interface QueryJoin {
  type: 'inner' | 'left' | 'right';
  collection: 'lineage' | 'audit' | 'decisions' | 'attributions';
  on: {
    leftField: string;
    rightField: string;
  };
  conditions?: QueryCondition[];
}

/**
 * Query result
 */
export interface QueryResult {
  entries: ProvenanceEntry[];
  total: number;
  page: number;
  pageSize: number;
  aggregations?: Record<string, any>;
  facets?: QueryFacets;
  executionTime: number;
}

/**
 * Query facets for filtering
 */
export interface QueryFacets {
  types: Array<{ value: ProvenanceType; count: number }>;
  statuses: Array<{ value: ProvenanceStatus; count: number }>;
  actors: Array<{ value: Actor; count: number }>;
  tags: Array<{ value: string; count: number }>;
  dateRanges: Array<{
    label: string;
    from: Date;
    to: Date;
    count: number;
  }>;
}

/**
 * Query cache entry
 */
interface CacheEntry {
  query: string;
  result: QueryResult;
  timestamp: Date;
  ttl: number;
}

/**
 * Query engine implementation
 */
export class ProvenanceQueryEngine {
  private entries: Map<string, ProvenanceEntry> = new Map();
  private indices: Map<string, Map<any, Set<string>>> = new Map();
  private cache: Map<string, CacheEntry> = new Map();
  private cacheSize = 100;
  private defaultPageSize = 50;

  constructor() {
    // Initialize indices
    this.initializeIndices();
  }

  /**
   * Index provenance entries
   */
  async indexEntries(entries: ProvenanceEntry[]): Promise<void> {
    for (const entry of entries) {
      this.entries.set(entry.id, entry);
      await this.indexEntry(entry);
    }
  }

  /**
   * Execute query
   */
  async executeQuery(query: AdvancedQuery): Promise<QueryResult> {
    const startTime = Date.now();

    // Check cache
    const cacheKey = this.getCacheKey(query);
    const cached = this.getFromCache(cacheKey);
    if (cached) {
      return cached;
    }

    // Apply filters
    let results = await this.applyFilters(query);

    // Apply joins
    if (query.joins) {
      results = await this.applyJoins(results, query.joins);
    }

    // Apply grouping
    if (query.groupBy) {
      results = await this.applyGrouping(results, query.groupBy);
    }

    // Apply having clause
    if (query.having) {
      results = await this.applyHaving(results, query.having);
    }

    // Apply sorting
    results = this.applySorting(results, query.sortBy, query.sortOrder);

    // Calculate aggregations
    const aggregations = query.aggregations
      ? await this.calculateAggregations(results, query.aggregations)
      : undefined;

    // Calculate facets
    const facets = await this.calculateFacets(results);

    // Apply pagination
    const total = results.length;
    const pageSize = query.limit ?? this.defaultPageSize;
    const page = Math.floor((query.offset ?? 0) / pageSize) + 1;
    const paginated = this.paginate(results, query.offset, query.limit);

    const result: QueryResult = {
      entries: paginated,
      total,
      page,
      pageSize,
      aggregations,
      facets,
      executionTime: Date.now() - startTime
    };

    // Cache result
    this.cacheResult(cacheKey, result);

    return result;
  }

  /**
   * Execute text search
   */
  async searchText(
    searchTerm: string,
    options?: {
      fields?: string[];
      fuzzy?: boolean;
      boost?: Record<string, number>;
    }
  ): Promise<QueryResult> {
    const startTime = Date.now();

    const searchFields = options?.fields ?? [
      'description',
      'action',
      'metadata',
      'tags'
    ];

    const results: Array<{ entry: ProvenanceEntry; score: number }> = [];

    for (const entry of this.entries.values()) {
      let score = 0;

      for (const field of searchFields) {
        const fieldValue = this.getFieldValue(entry, field);
        const fieldScore = this.calculateTextScore(
          searchTerm,
          fieldValue,
          options?.fuzzy ?? false
        );

        // Apply boost if configured
        const boost = options?.boost?.[field] ?? 1.0;
        score += fieldScore * boost;
      }

      if (score > 0) {
        results.push({ entry, score });
      }
    }

    // Sort by relevance score
    results.sort((a, b) => b.score - a.score);

    // Extract entries
    const entries = results.map(r => r.entry);

    return {
      entries: entries.slice(0, 50),
      total: entries.length,
      page: 1,
      pageSize: 50,
      facets: await this.calculateFacets(entries),
      executionTime: Date.now() - startTime
    };
  }

  /**
   * Execute graph traversal query
   */
  async traverseGraph(
    startId: string,
    options?: {
      direction?: 'forward' | 'backward' | 'both';
      maxDepth?: number;
      filters?: QueryCondition[];
      relationshipTypes?: RelationshipType[];
    }
  ): Promise<ProvenanceEntry[]> {
    const visited = new Set<string>();
    const result: ProvenanceEntry[] = [];
    const queue: Array<{ id: string; depth: number }> = [
      { id: startId, depth: 0 }
    ];

    const maxDepth = options?.maxDepth ?? 10;
    const direction = options?.direction ?? 'both';

    while (queue.length > 0) {
      const { id, depth } = queue.shift()!;

      if (visited.has(id) || depth > maxDepth) {
        continue;
      }

      visited.add(id);
      const entry = this.entries.get(id);

      if (!entry) {
        continue;
      }

      // Apply filters if provided
      if (options?.filters && !this.matchesConditions(entry, options.filters)) {
        continue;
      }

      result.push(entry);

      // Add connected entries to queue
      if (direction === 'forward' || direction === 'both') {
        if (entry.childIds) {
          for (const childId of entry.childIds) {
            queue.push({ id: childId, depth: depth + 1 });
          }
        }
        if (entry.relationships) {
          for (const rel of entry.relationships) {
            if (
              !options?.relationshipTypes ||
              options.relationshipTypes.includes(rel.type)
            ) {
              queue.push({ id: rel.targetId, depth: depth + 1 });
            }
          }
        }
      }

      if (direction === 'backward' || direction === 'both') {
        if (entry.parentIds) {
          for (const parentId of entry.parentIds) {
            queue.push({ id: parentId, depth: depth + 1 });
          }
        }
      }
    }

    return result;
  }

  /**
   * Find shortest path between two entries
   */
  async findShortestPath(
    startId: string,
    endId: string
  ): Promise<ProvenanceEntry[] | null> {
    const queue: Array<{ id: string; path: string[] }> = [
      { id: startId, path: [startId] }
    ];
    const visited = new Set<string>();

    while (queue.length > 0) {
      const { id, path } = queue.shift()!;

      if (id === endId) {
        // Found path, return entries
        return path
          .map(pid => this.entries.get(pid))
          .filter((e): e is ProvenanceEntry => e !== undefined);
      }

      if (visited.has(id)) {
        continue;
      }

      visited.add(id);
      const entry = this.entries.get(id);

      if (!entry) {
        continue;
      }

      // Add connected entries
      const connected = [
        ...(entry.childIds ?? []),
        ...(entry.parentIds ?? []),
        ...(entry.relationships?.map(r => r.targetId) ?? [])
      ];

      for (const connectedId of connected) {
        if (!visited.has(connectedId)) {
          queue.push({
            id: connectedId,
            path: [...path, connectedId]
          });
        }
      }
    }

    return null; // No path found
  }

  /**
   * Execute temporal query
   */
  async queryTemporal(
    options: {
      startDate: Date;
      endDate: Date;
      granularity: 'hour' | 'day' | 'week' | 'month';
      aggregation?: 'count' | 'types' | 'actors';
      filters?: QueryCondition[];
    }
  ): Promise<{
    buckets: Array<{
      date: Date;
      count: number;
      data: any;
    }>;
    total: number;
  }> {
    // Filter entries by date range
    let entries = Array.from(this.entries.values()).filter(
      e =>
        e.timestamp >= options.startDate &&
        e.timestamp <= options.endDate
    );

    // Apply additional filters
    if (options.filters) {
      entries = entries.filter(e =>
        this.matchesConditions(e, options.filters)
      );
    }

    // Create time buckets
    const buckets = this.createTimeBuckets(
      options.startDate,
      options.endDate,
      options.granularity
    );

    // Aggregate data into buckets
    for (const entry of entries) {
      const bucketIndex = this.findBucketIndex(
        entry.timestamp,
        buckets,
        options.granularity
      );

      if (bucketIndex >= 0) {
        buckets[bucketIndex].count++;

        // Apply specific aggregation
        switch (options.aggregation) {
          case 'types':
            if (!buckets[bucketIndex].data) {
              buckets[bucketIndex].data = {};
            }
            buckets[bucketIndex].data[entry.type] =
              (buckets[bucketIndex].data[entry.type] ?? 0) + 1;
            break;
          case 'actors':
            if (!buckets[bucketIndex].data) {
              buckets[bucketIndex].data = {};
            }
            buckets[bucketIndex].data[entry.actor.id] =
              (buckets[bucketIndex].data[entry.actor.id] ?? 0) + 1;
            break;
          default:
            // Just count
            break;
        }
      }
    }

    return {
      buckets,
      total: entries.length
    };
  }

  /**
   * Export query results
   */
  async exportResults(
    query: ProvenanceQuery,
    format: 'json' | 'csv' | 'xml'
  ): Promise<string> {
    const result = await this.executeQuery(query as AdvancedQuery);

    switch (format) {
      case 'json':
        return JSON.stringify(result.entries, null, 2);
      case 'csv':
        return this.exportToCSV(result.entries);
      case 'xml':
        return this.exportToXML(result.entries);
      default:
        throw new QueryError(`Unsupported export format: ${format}`, query);
    }
  }

  /**
   * Get query statistics
   */
  getStatistics(): {
    totalEntries: number;
    indexSize: number;
    cacheSize: number;
    cacheHitRate: number;
    indices: Array<{ name: string; size: number }>;
  } {
    const indices = Array.from(this.indices.entries()).map(([name, index]) => ({
      name,
      size: index.size
    }));

    return {
      totalEntries: this.entries.size,
      indexSize: indices.reduce((sum, idx) => sum + idx.size, 0),
      cacheSize: this.cache.size,
      cacheHitRate: 0, // Would need to track hits/misses
      indices
    };
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Private: Initialize indices
   */
  private initializeIndices(): void {
    // Create indices for common query fields
    this.indices.set('type', new Map());
    this.indices.set('status', new Map());
    this.indices.set('actor', new Map());
    this.indices.set('tags', new Map());
    this.indices.set('date', new Map());
  }

  /**
   * Private: Index entry
   */
  private async indexEntry(entry: ProvenanceEntry): Promise<void> {
    // Index by type
    this.addToIndex('type', entry.type, entry.id);

    // Index by status
    this.addToIndex('status', entry.status, entry.id);

    // Index by actor
    this.addToIndex('actor', entry.actor.id, entry.id);

    // Index by tags
    if (entry.tags) {
      for (const tag of entry.tags) {
        this.addToIndex('tags', tag, entry.id);
      }
    }

    // Index by date (day granularity)
    const dateKey = entry.timestamp.toISOString().split('T')[0];
    this.addToIndex('date', dateKey, entry.id);
  }

  /**
   * Private: Add to index
   */
  private addToIndex(indexName: string, key: any, entryId: string): void {
    const index = this.indices.get(indexName);
    if (!index) return;

    if (!index.has(key)) {
      index.set(key, new Set());
    }
    index.get(key)?.add(entryId);
  }

  /**
   * Private: Apply filters
   */
  private async applyFilters(query: ProvenanceQuery): Promise<ProvenanceEntry[]> {
    let results = Array.from(this.entries.values());

    // Apply type filter
    if (query.types && query.types.length > 0) {
      results = results.filter(e => query.types!.includes(e.type));
    }

    // Apply status filter
    if (query.statuses && query.statuses.length > 0) {
      results = results.filter(e => query.statuses!.includes(e.status));
    }

    // Apply actor filter
    if (query.actors && query.actors.length > 0) {
      results = results.filter(e => query.actors!.includes(e.actor.id));
    }

    // Apply date range filter
    if (query.dateRange) {
      results = results.filter(
        e =>
          e.timestamp >= query.dateRange!.start &&
          e.timestamp <= query.dateRange!.end
      );
    }

    // Apply tag filter
    if (query.tags && query.tags.length > 0) {
      results = results.filter(e =>
        e.tags?.some(tag => query.tags!.includes(tag))
      );
    }

    // Apply metadata filter
    if (query.metadata) {
      results = results.filter(e =>
        this.matchesMetadata(e.metadata, query.metadata!)
      );
    }

    // Apply full text search
    if (query.fullTextSearch) {
      results = results.filter(e =>
        this.matchesFullText(e, query.fullTextSearch!)
      );
    }

    // Apply advanced conditions
    const advancedQuery = query as AdvancedQuery;
    if (advancedQuery.conditions) {
      results = results.filter(e =>
        this.matchesConditions(e, advancedQuery.conditions!)
      );
    }

    return results;
  }

  /**
   * Private: Apply joins
   */
  private async applyJoins(
    entries: ProvenanceEntry[],
    joins: QueryJoin[]
  ): Promise<ProvenanceEntry[]> {
    // Simplified join implementation
    // In production, would need access to other collections
    return entries;
  }

  /**
   * Private: Apply grouping
   */
  private async applyGrouping(
    entries: ProvenanceEntry[],
    groupBy: string[]
  ): Promise<ProvenanceEntry[]> {
    // Group entries (simplified)
    const groups = new Map<string, ProvenanceEntry[]>();

    for (const entry of entries) {
      const key = groupBy
        .map(field => this.getFieldValue(entry, field))
        .join('|');
      
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)?.push(entry);
    }

    // Return first entry from each group (simplified)
    return Array.from(groups.values()).map(group => group[0]);
  }

  /**
   * Private: Apply having clause
   */
  private async applyHaving(
    entries: ProvenanceEntry[],
    having: QueryCondition[]
  ): Promise<ProvenanceEntry[]> {
    return entries.filter(e => this.matchesConditions(e, having));
  }

  /**
   * Private: Apply sorting
   */
  private applySorting(
    entries: ProvenanceEntry[],
    sortBy?: string,
    sortOrder?: 'asc' | 'desc'
  ): ProvenanceEntry[] {
    if (!sortBy) {
      return entries;
    }

    const order = sortOrder ?? 'asc';
    const multiplier = order === 'asc' ? 1 : -1;

    return entries.sort((a, b) => {
      const aValue = this.getFieldValue(a, sortBy);
      const bValue = this.getFieldValue(b, sortBy);

      if (aValue < bValue) return -1 * multiplier;
      if (aValue > bValue) return 1 * multiplier;
      return 0;
    });
  }

  /**
   * Private: Paginate results
   */
  private paginate(
    entries: ProvenanceEntry[],
    offset?: number,
    limit?: number
  ): ProvenanceEntry[] {
    const start = offset ?? 0;
    const end = limit ? start + limit : undefined;
    return entries.slice(start, end);
  }

  /**
   * Private: Calculate aggregations
   */
  private async calculateAggregations(
    entries: ProvenanceEntry[],
    aggregations: QueryAggregation[]
  ): Promise<Record<string, any>> {
    const results: Record<string, any> = {};

    for (const agg of aggregations) {
      const alias = agg.alias ?? `${agg.function}_${agg.field}`;
      const values = entries.map(e => this.getFieldValue(e, agg.field));

      switch (agg.function) {
        case 'count':
          results[alias] = values.length;
          break;
        case 'sum':
          results[alias] = values.reduce((sum, v) => sum + (Number(v) || 0), 0);
          break;
        case 'avg':
          const sum = values.reduce((s, v) => s + (Number(v) || 0), 0);
          results[alias] = values.length > 0 ? sum / values.length : 0;
          break;
        case 'min':
          results[alias] = Math.min(...values.map(v => Number(v) || 0));
          break;
        case 'max':
          results[alias] = Math.max(...values.map(v => Number(v) || 0));
          break;
        case 'distinct':
          results[alias] = new Set(values).size;
          break;
      }
    }

    return results;
  }

  /**
   * Private: Calculate facets
   */
  private async calculateFacets(entries: ProvenanceEntry[]): Promise<QueryFacets> {
    // Type facets
    const typeMap = new Map<ProvenanceType, number>();
    for (const entry of entries) {
      typeMap.set(entry.type, (typeMap.get(entry.type) ?? 0) + 1);
    }
    const types = Array.from(typeMap.entries()).map(([value, count]) => ({
      value,
      count
    }));

    // Status facets
    const statusMap = new Map<ProvenanceStatus, number>();
    for (const entry of entries) {
      statusMap.set(entry.status, (statusMap.get(entry.status) ?? 0) + 1);
    }
    const statuses = Array.from(statusMap.entries()).map(([value, count]) => ({
      value,
      count
    }));

    // Actor facets (top 10)
    const actorMap = new Map<string, { actor: Actor; count: number }>();
    for (const entry of entries) {
      const key = entry.actor.id;
      if (!actorMap.has(key)) {
        actorMap.set(key, { actor: entry.actor, count: 0 });
      }
      actorMap.get(key)!.count++;
    }
    const actors = Array.from(actorMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10)
      .map(({ actor, count }) => ({ value: actor, count }));

    // Tag facets (top 20)
    const tagMap = new Map<string, number>();
    for (const entry of entries) {
      if (entry.tags) {
        for (const tag of entry.tags) {
          tagMap.set(tag, (tagMap.get(tag) ?? 0) + 1);
        }
      }
    }
    const tags = Array.from(tagMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([value, count]) => ({ value, count }));

    // Date range facets
    const now = new Date();
    const dateRanges = [
      {
        label: 'Today',
        from: new Date(now.getFullYear(), now.getMonth(), now.getDate()),
        to: new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1),
        count: 0
      },
      {
        label: 'This Week',
        from: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
        to: now,
        count: 0
      },
      {
        label: 'This Month',
        from: new Date(now.getFullYear(), now.getMonth(), 1),
        to: now,
        count: 0
      },
      {
        label: 'This Year',
        from: new Date(now.getFullYear(), 0, 1),
        to: now,
        count: 0
      }
    ];

    for (const entry of entries) {
      for (const range of dateRanges) {
        if (entry.timestamp >= range.from && entry.timestamp <= range.to) {
          range.count++;
        }
      }
    }

    return {
      types,
      statuses,
      actors,
      tags,
      dateRanges
    };
  }

  /**
   * Private: Get field value
   */
  private getFieldValue(entry: any, field: string): any {
    const parts = field.split('.');
    let value = entry;

    for (const part of parts) {
      value = value?.[part];
    }

    return value;
  }

  /**
   * Private: Match conditions
   */
  private matchesConditions(
    entry: ProvenanceEntry,
    conditions: QueryCondition[]
  ): boolean {
    for (const condition of conditions) {
      if (!this.matchesCondition(entry, condition)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Private: Match single condition
   */
  private matchesCondition(
    entry: ProvenanceEntry,
    condition: QueryCondition
  ): boolean {
    const fieldValue = this.getFieldValue(entry, condition.field);
    const conditionValue = condition.value;

    switch (condition.operator) {
      case QueryOperator.EQUALS:
        return fieldValue === conditionValue;
      case QueryOperator.NOT_EQUALS:
        return fieldValue !== conditionValue;
      case QueryOperator.GREATER_THAN:
        return fieldValue > conditionValue;
      case QueryOperator.GREATER_THAN_OR_EQUAL:
        return fieldValue >= conditionValue;
      case QueryOperator.LESS_THAN:
        return fieldValue < conditionValue;
      case QueryOperator.LESS_THAN_OR_EQUAL:
        return fieldValue <= conditionValue;
      case QueryOperator.IN:
        return Array.isArray(conditionValue) && conditionValue.includes(fieldValue);
      case QueryOperator.NOT_IN:
        return Array.isArray(conditionValue) && !conditionValue.includes(fieldValue);
      case QueryOperator.CONTAINS:
        return String(fieldValue).includes(String(conditionValue));
      case QueryOperator.NOT_CONTAINS:
        return !String(fieldValue).includes(String(conditionValue));
      case QueryOperator.STARTS_WITH:
        return String(fieldValue).startsWith(String(conditionValue));
      case QueryOperator.ENDS_WITH:
        return String(fieldValue).endsWith(String(conditionValue));
      case QueryOperator.EXISTS:
        return fieldValue !== undefined && fieldValue !== null;
      case QueryOperator.NOT_EXISTS:
        return fieldValue === undefined || fieldValue === null;
      case QueryOperator.MATCHES:
        return new RegExp(String(conditionValue)).test(String(fieldValue));
      default:
        return false;
    }
  }

  /**
   * Private: Match metadata
   */
  private matchesMetadata(
    entryMetadata: any,
    queryMetadata: Record<string, any>
  ): boolean {
    for (const [key, value] of Object.entries(queryMetadata)) {
      if (entryMetadata[key] !== value) {
        return false;
      }
    }
    return true;
  }

  /**
   * Private: Match full text
   */
  private matchesFullText(entry: ProvenanceEntry, searchTerm: string): boolean {
    const searchLower = searchTerm.toLowerCase();
    const textFields = [
      entry.description,
      entry.action,
      JSON.stringify(entry.metadata),
      ...(entry.tags ?? [])
    ];

    return textFields.some(field =>
      field?.toLowerCase().includes(searchLower)
    );
  }

  /**
   * Private: Calculate text score
   */
  private calculateTextScore(
    searchTerm: string,
    fieldValue: any,
    fuzzy: boolean
  ): number {
    if (!fieldValue) return 0;

    const text = String(fieldValue).toLowerCase();
    const term = searchTerm.toLowerCase();

    // Exact match
    if (text === term) return 10;

    // Contains match
    if (text.includes(term)) return 5;

    // Fuzzy match (simplified)
    if (fuzzy) {
      const distance = this.levenshteinDistance(text, term);
      if (distance <= 3) return 3 - distance;
    }

    return 0;
  }

  /**
   * Private: Levenshtein distance
   */
  private levenshteinDistance(s1: string, s2: string): number {
    const len1 = s1.length;
    const len2 = s2.length;
    const matrix: number[][] = [];

    for (let i = 0; i <= len1; i++) {
      matrix[i] = [i];
    }

    for (let j = 0; j <= len2; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= len1; i++) {
      for (let j = 1; j <= len2; j++) {
        const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j - 1] + cost
        );
      }
    }

    return matrix[len1][len2];
  }

  /**
   * Private: Create time buckets
   */
  private createTimeBuckets(
    startDate: Date,
    endDate: Date,
    granularity: 'hour' | 'day' | 'week' | 'month'
  ): Array<{ date: Date; count: number; data: any }> {
    const buckets: Array<{ date: Date; count: number; data: any }> = [];
    const current = new Date(startDate);

    while (current <= endDate) {
      buckets.push({
        date: new Date(current),
        count: 0,
        data: null
      });

      // Increment based on granularity
      switch (granularity) {
        case 'hour':
          current.setHours(current.getHours() + 1);
          break;
        case 'day':
          current.setDate(current.getDate() + 1);
          break;
        case 'week':
          current.setDate(current.getDate() + 7);
          break;
        case 'month':
          current.setMonth(current.getMonth() + 1);
          break;
      }
    }

    return buckets;
  }

  /**
   * Private: Find bucket index
   */
  private findBucketIndex(
    date: Date,
    buckets: Array<{ date: Date; count: number; data: any }>,
    granularity: 'hour' | 'day' | 'week' | 'month'
  ): number {
    for (let i = 0; i < buckets.length; i++) {
      const bucketDate = buckets[i].date;
      let nextBucketDate: Date;

      if (i < buckets.length - 1) {
        nextBucketDate = buckets[i + 1].date;
      } else {
        // Calculate next bucket date
        nextBucketDate = new Date(bucketDate);
        switch (granularity) {
          case 'hour':
            nextBucketDate.setHours(nextBucketDate.getHours() + 1);
            break;
          case 'day':
            nextBucketDate.setDate(nextBucketDate.getDate() + 1);
            break;
          case 'week':
            nextBucketDate.setDate(nextBucketDate.getDate() + 7);
            break;
          case 'month':
            nextBucketDate.setMonth(nextBucketDate.getMonth() + 1);
            break;
        }
      }

      if (date >= bucketDate && date < nextBucketDate) {
        return i;
      }
    }

    return -1;
  }

  /**
   * Private: Get cache key
   */
  private getCacheKey(query: ProvenanceQuery): string {
    return JSON.stringify(query);
  }

  /**
   * Private: Get from cache
   */
  private getFromCache(key: string): QueryResult | null {
    const entry = this.cache.get(key);

    if (!entry) return null;

    // Check TTL
    const age = Date.now() - entry.timestamp.getTime();
    if (age > entry.ttl) {
      this.cache.delete(key);
      return null;
    }

    return entry.result;
  }

  /**
   * Private: Cache result
   */
  private cacheResult(key: string, result: QueryResult): void {
    // Limit cache size
    if (this.cache.size >= this.cacheSize) {
      // Remove oldest entry
      const oldest = Array.from(this.cache.entries())
        .sort((a, b) => a[1].timestamp.getTime() - b[1].timestamp.getTime())[0];
      if (oldest) {
        this.cache.delete(oldest[0]);
      }
    }

    this.cache.set(key, {
      query: key,
      result,
      timestamp: new Date(),
      ttl: 60000 // 1 minute TTL
    });
  }

  /**
   * Private: Export to CSV
   */
  private exportToCSV(entries: ProvenanceEntry[]): string {
    const headers = [
      'ID',
      'Type',
      'Timestamp',
      'Actor',
      'Action',
      'Description',
      'Status'
    ];

    const rows = entries.map(entry => [
      entry.id,
      entry.type,
      entry.timestamp.toISOString(),
      entry.actor.name,
      entry.action,
      entry.description.replace(/,/g, ';'),
      entry.status
    ]);

    return [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');
  }

  /**
   * Private: Export to XML
   */
  private exportToXML(entries: ProvenanceEntry[]): string {
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<ProvenanceEntries>\n';

    for (const entry of entries) {
      xml += '  <Entry>\n';
      xml += `    <ID>${entry.id}</ID>\n`;
      xml += `    <Type>${entry.type}</Type>\n`;
      xml += `    <Timestamp>${entry.timestamp.toISOString()}</Timestamp>\n`;
      xml += `    <Actor>${entry.actor.name}</Actor>\n`;
      xml += `    <Action>${this.escapeXML(entry.action)}</Action>\n`;
      xml += `    <Description>${this.escapeXML(entry.description)}</Description>\n`;
      xml += `    <Status>${entry.status}</Status>\n`;
      xml += '  </Entry>\n';
    }

    xml += '</ProvenanceEntries>';
    return xml;
  }

  /**
   * Private: Escape XML
   */
  private escapeXML(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
}

export default ProvenanceQueryEngine;
