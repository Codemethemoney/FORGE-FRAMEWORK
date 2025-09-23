/**
 * @fileoverview Lineage tracker for code generation provenance
 * @module @forge/agent-provenance/lineage
 * @description Tracks the complete lineage of code generation and transformations
 */

import { v4 as uuidv4 } from 'uuid';
import { TCode, TCodeHash } from '@forge/tcode-core';
import {
  ProvenanceEntry,
  Lineage,
  LineageGraph,
  LineageNode,
  LineageEdge,
  LineageSummary,
  RelationshipType,
  ProvenanceType,
  ProvenanceStatus
} from '../types';
import {
  LineageError,
  CircularDependencyError
} from '../errors';

/**
 * Configuration for lineage tracker
 */
export interface LineageTrackerConfig {
  maxDepth?: number;
  maxBreadth?: number;
  enableCycleDetection?: boolean;
  enableOptimization?: boolean;
  cacheSize?: number;
  compressionEnabled?: boolean;
}

/**
 * Lineage tracker implementation
 */
export class LineageTracker {
  private entries: Map<string, ProvenanceEntry> = new Map();
  private graph: Map<string, Set<string>> = new Map(); // adjacency list
  private reverseGraph: Map<string, Set<string>> = new Map(); // reverse adjacency
  private roots: Set<string> = new Set();
  private cache: Map<string, Lineage> = new Map();
  private readonly config: Required<LineageTrackerConfig>;
  private readonly tcode: TCode;

  constructor(config: LineageTrackerConfig = {}) {
    this.config = {
      maxDepth: config.maxDepth ?? 100,
      maxBreadth: config.maxBreadth ?? 1000,
      enableCycleDetection: config.enableCycleDetection ?? true,
      enableOptimization: config.enableOptimization ?? true,
      cacheSize: config.cacheSize ?? 100,
      compressionEnabled: config.compressionEnabled ?? false
    };
    this.tcode = new TCode();
  }

  /**
   * Add a provenance entry to the lineage
   */
  async addEntry(entry: ProvenanceEntry): Promise<void> {
    // Validate entry
    this.validateEntry(entry);

    // Check for cycles if enabled
    if (this.config.enableCycleDetection && entry.parentIds) {
      for (const parentId of entry.parentIds) {
        if (this.detectCycle(parentId, entry.id)) {
          throw new CircularDependencyError(
            this.findCycle(parentId, entry.id),
            { entry }
          );
        }
      }
    }

    // Store entry
    this.entries.set(entry.id, entry);

    // Update graph relationships
    if (!this.graph.has(entry.id)) {
      this.graph.set(entry.id, new Set());
    }
    if (!this.reverseGraph.has(entry.id)) {
      this.reverseGraph.set(entry.id, new Set());
    }

    // Add parent relationships
    if (entry.parentIds && entry.parentIds.length > 0) {
      for (const parentId of entry.parentIds) {
        if (this.entries.has(parentId)) {
          this.graph.get(parentId)?.add(entry.id);
          this.reverseGraph.get(entry.id)?.add(parentId);
        }
      }
    } else {
      // No parents, this is a root
      this.roots.add(entry.id);
    }

    // Add child relationships
    if (entry.childIds && entry.childIds.length > 0) {
      for (const childId of entry.childIds) {
        this.graph.get(entry.id)?.add(childId);
        if (!this.reverseGraph.has(childId)) {
          this.reverseGraph.set(childId, new Set());
        }
        this.reverseGraph.get(childId)?.add(entry.id);
      }
    }

    // Invalidate cache for affected lineages
    this.invalidateCache(entry.id);

    // Optimize graph if enabled
    if (this.config.enableOptimization) {
      await this.optimizeGraph();
    }
  }

  /**
   * Get the complete lineage for a given entry
   */
  async getLineage(entryId: string): Promise<Lineage> {
    // Check cache first
    if (this.cache.has(entryId)) {
      return this.cache.get(entryId)!;
    }

    const entry = this.entries.get(entryId);
    if (!entry) {
      throw new LineageError(`Entry not found: ${entryId}`);
    }

    // Find the root of this lineage
    const rootId = this.findRoot(entryId);

    // Build the complete lineage from the root
    const lineage = await this.buildLineage(rootId);

    // Cache the result if within cache size limit
    if (this.cache.size < this.config.cacheSize) {
      this.cache.set(entryId, lineage);
    }

    return lineage;
  }

  /**
   * Get ancestors of an entry
   */
  async getAncestors(
    entryId: string,
    maxDepth?: number
  ): Promise<ProvenanceEntry[]> {
    const ancestors: ProvenanceEntry[] = [];
    const visited = new Set<string>();
    const queue: Array<{ id: string; depth: number }> = [
      { id: entryId, depth: 0 }
    ];

    const depthLimit = maxDepth ?? this.config.maxDepth;

    while (queue.length > 0) {
      const { id, depth } = queue.shift()!;

      if (visited.has(id) || depth > depthLimit) {
        continue;
      }

      visited.add(id);

      const parents = this.reverseGraph.get(id);
      if (parents) {
        for (const parentId of parents) {
          const parent = this.entries.get(parentId);
          if (parent && !visited.has(parentId)) {
            ancestors.push(parent);
            queue.push({ id: parentId, depth: depth + 1 });
          }
        }
      }
    }

    return ancestors;
  }

  /**
   * Get descendants of an entry
   */
  async getDescendants(
    entryId: string,
    maxDepth?: number
  ): Promise<ProvenanceEntry[]> {
    const descendants: ProvenanceEntry[] = [];
    const visited = new Set<string>();
    const queue: Array<{ id: string; depth: number }> = [
      { id: entryId, depth: 0 }
    ];

    const depthLimit = maxDepth ?? this.config.maxDepth;

    while (queue.length > 0) {
      const { id, depth } = queue.shift()!;

      if (visited.has(id) || depth > depthLimit) {
        continue;
      }

      visited.add(id);

      const children = this.graph.get(id);
      if (children) {
        for (const childId of children) {
          const child = this.entries.get(childId);
          if (child && !visited.has(childId)) {
            descendants.push(child);
            queue.push({ id: childId, depth: depth + 1 });
          }
        }
      }
    }

    return descendants;
  }

  /**
   * Find common ancestors between two entries
   */
  async findCommonAncestors(
    entryId1: string,
    entryId2: string
  ): Promise<ProvenanceEntry[]> {
    const ancestors1 = new Set(
      (await this.getAncestors(entryId1)).map(e => e.id)
    );
    const ancestors2 = await this.getAncestors(entryId2);

    return ancestors2.filter(entry => ancestors1.has(entry.id));
  }

  /**
   * Calculate the critical path in the lineage
   */
  async calculateCriticalPath(
    startId: string,
    endId: string
  ): Promise<ProvenanceEntry[]> {
    // Use Dijkstra's algorithm with custom weights
    const distances = new Map<string, number>();
    const previous = new Map<string, string | null>();
    const unvisited = new Set(this.entries.keys());

    // Initialize distances
    for (const id of unvisited) {
      distances.set(id, id === startId ? 0 : Infinity);
      previous.set(id, null);
    }

    while (unvisited.size > 0) {
      // Find unvisited node with minimum distance
      let currentId: string | null = null;
      let minDistance = Infinity;

      for (const id of unvisited) {
        const distance = distances.get(id)!;
        if (distance < minDistance) {
          minDistance = distance;
          currentId = id;
        }
      }

      if (!currentId || minDistance === Infinity) {
        break;
      }

      unvisited.delete(currentId);

      // Update distances to neighbors
      const neighbors = this.graph.get(currentId);
      if (neighbors) {
        for (const neighborId of neighbors) {
          if (unvisited.has(neighborId)) {
            const weight = this.calculateEdgeWeight(currentId, neighborId);
            const altDistance = distances.get(currentId)! + weight;

            if (altDistance < distances.get(neighborId)!) {
              distances.set(neighborId, altDistance);
              previous.set(neighborId, currentId);
            }
          }
        }
      }
    }

    // Reconstruct path
    const path: ProvenanceEntry[] = [];
    let currentId: string | null = endId;

    while (currentId) {
      const entry = this.entries.get(currentId);
      if (entry) {
        path.unshift(entry);
      }
      currentId = previous.get(currentId) ?? null;
    }

    return path;
  }

  /**
   * Find lineage hotspots (entries with many connections)
   */
  async findHotspots(threshold = 5): Promise<Array<{
    entryId: string;
    connections: number;
  }>> {
    const hotspots: Array<{ entryId: string; connections: number }> = [];

    for (const [entryId, children] of this.graph.entries()) {
      const parents = this.reverseGraph.get(entryId) ?? new Set();
      const connections = children.size + parents.size;

      if (connections >= threshold) {
        hotspots.push({ entryId, connections });
      }
    }

    return hotspots.sort((a, b) => b.connections - a.connections);
  }

  /**
   * Merge two lineages
   */
  async mergeLineages(
    lineage1: Lineage,
    lineage2: Lineage
  ): Promise<Lineage> {
    const mergedEntries = new Map<string, ProvenanceEntry>();
    
    // Merge entries
    for (const entry of lineage1.entries) {
      mergedEntries.set(entry.id, entry);
    }
    for (const entry of lineage2.entries) {
      mergedEntries.set(entry.id, entry);
    }

    // Rebuild graph
    const graph = this.buildGraph(Array.from(mergedEntries.values()));
    const summary = this.buildSummary(
      Array.from(mergedEntries.values()),
      graph
    );

    // Determine root (earliest entry)
    const rootEntry = Array.from(mergedEntries.values())
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())[0];

    return {
      rootId: rootEntry.id,
      entries: Array.from(mergedEntries.values()),
      graph,
      summary
    };
  }

  /**
   * Prune the lineage graph to remove old entries
   */
  async pruneLineage(
    cutoffDate: Date,
    preserveRoots = true
  ): Promise<number> {
    const entriesToRemove: string[] = [];

    for (const [entryId, entry] of this.entries) {
      if (entry.timestamp < cutoffDate) {
        if (!preserveRoots || !this.roots.has(entryId)) {
          entriesToRemove.push(entryId);
        }
      }
    }

    for (const entryId of entriesToRemove) {
      await this.removeEntry(entryId);
    }

    return entriesToRemove.length;
  }

  /**
   * Export lineage to various formats
   */
  async exportLineage(
    lineage: Lineage,
    format: 'dot' | 'graphml' | 'json'
  ): Promise<string> {
    switch (format) {
      case 'dot':
        return this.exportToDot(lineage);
      case 'graphml':
        return this.exportToGraphML(lineage);
      case 'json':
        return JSON.stringify(lineage, null, 2);
      default:
        throw new LineageError(`Unsupported export format: ${format}`);
    }
  }

  /**
   * Private: Validate entry
   */
  private validateEntry(entry: ProvenanceEntry): void {
    if (!entry.id) {
      throw new LineageError('Entry must have an ID');
    }
    if (!entry.type) {
      throw new LineageError('Entry must have a type');
    }
    if (!entry.timestamp) {
      throw new LineageError('Entry must have a timestamp');
    }
    if (!entry.actor) {
      throw new LineageError('Entry must have an actor');
    }
  }

  /**
   * Private: Detect cycles in the graph
   */
  private detectCycle(fromId: string, toId: string): boolean {
    // Check if adding edge from fromId to toId creates a cycle
    const visited = new Set<string>();
    const stack = [toId];

    while (stack.length > 0) {
      const current = stack.pop()!;

      if (current === fromId) {
        return true; // Cycle detected
      }

      if (!visited.has(current)) {
        visited.add(current);
        const children = this.graph.get(current);
        if (children) {
          stack.push(...children);
        }
      }
    }

    return false;
  }

  /**
   * Private: Find the cycle path
   */
  private findCycle(fromId: string, toId: string): string[] {
    const path: string[] = [fromId];
    const visited = new Set<string>();
    const stack: Array<{ id: string; path: string[] }> = [
      { id: toId, path: [toId] }
    ];

    while (stack.length > 0) {
      const { id, path: currentPath } = stack.pop()!;

      if (id === fromId) {
        return [...path, ...currentPath];
      }

      if (!visited.has(id)) {
        visited.add(id);
        const children = this.graph.get(id);
        if (children) {
          for (const childId of children) {
            stack.push({ id: childId, path: [...currentPath, childId] });
          }
        }
      }
    }

    return path;
  }

  /**
   * Private: Find root of a lineage
   */
  private findRoot(entryId: string): string {
    let current = entryId;
    const visited = new Set<string>();

    while (true) {
      if (visited.has(current)) {
        break; // Cycle, return current as root
      }
      visited.add(current);

      const parents = this.reverseGraph.get(current);
      if (!parents || parents.size === 0) {
        break; // No more parents, current is root
      }

      // Follow first parent (could be improved with better heuristics)
      current = Array.from(parents)[0];
    }

    return current;
  }

  /**
   * Private: Build complete lineage from root
   */
  private async buildLineage(rootId: string): Promise<Lineage> {
    const entries: ProvenanceEntry[] = [];
    const visited = new Set<string>();
    const queue = [rootId];

    // BFS to collect all entries
    while (queue.length > 0) {
      const currentId = queue.shift()!;

      if (visited.has(currentId)) {
        continue;
      }

      visited.add(currentId);
      const entry = this.entries.get(currentId);

      if (entry) {
        entries.push(entry);
        const children = this.graph.get(currentId);
        if (children) {
          queue.push(...children);
        }
      }
    }

    // Build graph structure
    const graph = this.buildGraph(entries);
    const summary = this.buildSummary(entries, graph);

    return {
      rootId,
      entries,
      graph,
      summary
    };
  }

  /**
   * Private: Build graph structure
   */
  private buildGraph(entries: ProvenanceEntry[]): LineageGraph {
    const nodes: LineageNode[] = [];
    const edges: LineageEdge[] = [];
    const levels = new Map<string, number>();

    // Calculate levels using BFS
    const entryMap = new Map(entries.map(e => [e.id, e]));
    const roots = entries.filter(
      e => !e.parentIds || e.parentIds.length === 0
    );

    for (const root of roots) {
      const queue: Array<{ entry: ProvenanceEntry; level: number }> = [
        { entry: root, level: 0 }
      ];

      while (queue.length > 0) {
        const { entry, level } = queue.shift()!;

        if (!levels.has(entry.id) || levels.get(entry.id)! > level) {
          levels.set(entry.id, level);

          if (entry.childIds) {
            for (const childId of entry.childIds) {
              const child = entryMap.get(childId);
              if (child) {
                queue.push({ entry: child, level: level + 1 });
              }
            }
          }
        }
      }
    }

    // Create nodes
    for (const entry of entries) {
      const level = levels.get(entry.id) ?? 0;
      nodes.push({
        id: entry.id,
        entry,
        level,
        position: this.calculatePosition(entry.id, level, entries),
        children: entry.childIds ?? [],
        parents: entry.parentIds ?? []
      });
    }

    // Create edges
    for (const entry of entries) {
      if (entry.relationships) {
        for (const rel of entry.relationships) {
          edges.push({
            id: `${entry.id}-${rel.targetId}`,
            source: entry.id,
            target: rel.targetId,
            type: rel.type,
            weight: rel.strength
          });
        }
      }

      // Add parent-child edges
      if (entry.childIds) {
        for (const childId of entry.childIds) {
          edges.push({
            id: `${entry.id}-${childId}`,
            source: entry.id,
            target: childId,
            type: RelationshipType.DERIVES_FROM
          });
        }
      }
    }

    const maxDepth = Math.max(...Array.from(levels.values()), 0);
    const breadthByLevel = new Map<number, number>();
    for (const level of levels.values()) {
      breadthByLevel.set(level, (breadthByLevel.get(level) ?? 0) + 1);
    }
    const maxBreadth = Math.max(...Array.from(breadthByLevel.values()), 0);

    return {
      nodes,
      edges,
      metadata: {
        depth: maxDepth,
        breadth: maxBreadth,
        totalNodes: nodes.length,
        totalEdges: edges.length
      }
    };
  }

  /**
   * Private: Build summary
   */
  private buildSummary(
    entries: ProvenanceEntry[],
    graph: LineageGraph
  ): LineageSummary {
    const typeDistribution: Record<ProvenanceType, number> = {} as any;
    const statusDistribution: Record<ProvenanceStatus, number> = {} as any;
    const actors = new Set<string>();

    for (const entry of entries) {
      // Type distribution
      typeDistribution[entry.type] = (typeDistribution[entry.type] ?? 0) + 1;

      // Status distribution
      statusDistribution[entry.status] = 
        (statusDistribution[entry.status] ?? 0) + 1;

      // Unique actors
      actors.add(entry.actor.id);
    }

    // Find timespan
    const timestamps = entries.map(e => e.timestamp.getTime());
    const timespan = {
      start: new Date(Math.min(...timestamps)),
      end: new Date(Math.max(...timestamps))
    };

    // Find hotspots
    const connectionCounts = new Map<string, number>();
    for (const edge of graph.edges) {
      connectionCounts.set(
        edge.source,
        (connectionCounts.get(edge.source) ?? 0) + 1
      );
      connectionCounts.set(
        edge.target,
        (connectionCounts.get(edge.target) ?? 0) + 1
      );
    }

    const hotspots = Array.from(connectionCounts.entries())
      .map(([entryId, connections]) => ({ entryId, connections }))
      .sort((a, b) => b.connections - a.connections)
      .slice(0, 10);

    return {
      totalEntries: entries.length,
      uniqueActors: actors.size,
      timespan,
      typeDistribution,
      statusDistribution,
      hotspots
    };
  }

  /**
   * Private: Calculate position for visualization
   */
  private calculatePosition(
    entryId: string,
    level: number,
    entries: ProvenanceEntry[]
  ): { x: number; y: number } {
    // Simple grid layout
    const levelEntries = entries.filter(e => {
      const entryLevel = this.getEntryLevel(e, entries);
      return entryLevel === level;
    });

    const index = levelEntries.findIndex(e => e.id === entryId);
    const spacing = 100;

    return {
      x: index * spacing,
      y: level * spacing
    };
  }

  /**
   * Private: Get entry level
   */
  private getEntryLevel(
    entry: ProvenanceEntry,
    entries: ProvenanceEntry[]
  ): number {
    if (!entry.parentIds || entry.parentIds.length === 0) {
      return 0;
    }

    const parentLevels = entry.parentIds
      .map(pid => {
        const parent = entries.find(e => e.id === pid);
        return parent ? this.getEntryLevel(parent, entries) : 0;
      });

    return Math.max(...parentLevels) + 1;
  }

  /**
   * Private: Calculate edge weight
   */
  private calculateEdgeWeight(fromId: string, toId: string): number {
    const fromEntry = this.entries.get(fromId);
    const toEntry = this.entries.get(toId);

    if (!fromEntry || !toEntry) {
      return 1;
    }

    // Weight based on time difference
    const timeDiff = Math.abs(
      toEntry.timestamp.getTime() - fromEntry.timestamp.getTime()
    );

    // Normalize to 0-1 range (1 hour = 1.0)
    return Math.min(timeDiff / (60 * 60 * 1000), 10);
  }

  /**
   * Private: Invalidate cache
   */
  private invalidateCache(entryId: string): void {
    // Clear cache for this entry and its descendants
    this.cache.delete(entryId);

    const descendants = this.graph.get(entryId);
    if (descendants) {
      for (const descendantId of descendants) {
        this.invalidateCache(descendantId);
      }
    }
  }

  /**
   * Private: Optimize graph
   */
  private async optimizeGraph(): Promise<void> {
    // Remove redundant edges (transitive reduction)
    for (const [source, targets] of this.graph.entries()) {
      for (const target of targets) {
        // Check if there's a path from source to target through other nodes
        const indirectPath = this.hasIndirectPath(source, target);
        if (indirectPath) {
          // Remove direct edge as it's redundant
          targets.delete(target);
          this.reverseGraph.get(target)?.delete(source);
        }
      }
    }

    // Compact the graph if needed
    if (this.entries.size > this.config.maxBreadth) {
      await this.compactGraph();
    }
  }

  /**
   * Private: Check for indirect path
   */
  private hasIndirectPath(source: string, target: string): boolean {
    const visited = new Set<string>();
    const stack = [];

    const children = this.graph.get(source);
    if (!children) return false;

    for (const child of children) {
      if (child !== target) {
        stack.push(child);
      }
    }

    while (stack.length > 0) {
      const current = stack.pop()!;

      if (current === target) {
        return true;
      }

      if (!visited.has(current)) {
        visited.add(current);
        const currentChildren = this.graph.get(current);
        if (currentChildren) {
          stack.push(...currentChildren);
        }
      }
    }

    return false;
  }

  /**
   * Private: Compact graph
   */
  private async compactGraph(): Promise<void> {
    // Implement graph compaction strategy
    // This could involve merging similar nodes, removing old entries, etc.
    
    // For now, just clear cache if it's too large
    if (this.cache.size > this.config.cacheSize) {
      const entriesToRemove = this.cache.size - this.config.cacheSize;
      const cacheEntries = Array.from(this.cache.entries());
      
      for (let i = 0; i < entriesToRemove; i++) {
        this.cache.delete(cacheEntries[i][0]);
      }
    }
  }

  /**
   * Private: Remove entry
   */
  private async removeEntry(entryId: string): Promise<void> {
    // Remove from entries
    this.entries.delete(entryId);

    // Remove from graph
    const children = this.graph.get(entryId);
    if (children) {
      for (const childId of children) {
        this.reverseGraph.get(childId)?.delete(entryId);
      }
    }
    this.graph.delete(entryId);

    const parents = this.reverseGraph.get(entryId);
    if (parents) {
      for (const parentId of parents) {
        this.graph.get(parentId)?.delete(entryId);
      }
    }
    this.reverseGraph.delete(entryId);

    // Remove from roots if present
    this.roots.delete(entryId);

    // Invalidate cache
    this.cache.delete(entryId);
  }

  /**
   * Private: Export to DOT format
   */
  private exportToDot(lineage: Lineage): string {
    let dot = 'digraph Lineage {\n';
    dot += '  rankdir=TB;\n';
    dot += '  node [shape=box];\n\n';

    // Add nodes
    for (const node of lineage.graph.nodes) {
      const label = `${node.entry.type}\\n${node.entry.action}`;
      const color = this.getNodeColor(node.entry.status);
      dot += `  "${node.id}" [label="${label}", fillcolor="${color}", style="filled"];\n`;
    }

    dot += '\n';

    // Add edges
    for (const edge of lineage.graph.edges) {
      const style = edge.type === RelationshipType.DERIVES_FROM ? 'solid' : 'dashed';
      dot += `  "${edge.source}" -> "${edge.target}" [style="${style}"];\n`;
    }

    dot += '}';
    return dot;
  }

  /**
   * Private: Export to GraphML format
   */
  private exportToGraphML(lineage: Lineage): string {
    let graphml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    graphml += '<graphml xmlns="http://graphml.graphdrawing.org/xmlns">\n';
    graphml += '  <graph edgedefault="directed">\n';

    // Add nodes
    for (const node of lineage.graph.nodes) {
      graphml += `    <node id="${node.id}">\n`;
      graphml += `      <data key="type">${node.entry.type}</data>\n`;
      graphml += `      <data key="action">${node.entry.action}</data>\n`;
      graphml += `      <data key="status">${node.entry.status}</data>\n`;
      graphml += `      <data key="level">${node.level}</data>\n`;
      graphml += `    </node>\n`;
    }

    // Add edges
    for (const edge of lineage.graph.edges) {
      graphml += `    <edge source="${edge.source}" target="${edge.target}">\n`;
      graphml += `      <data key="type">${edge.type}</data>\n`;
      if (edge.weight !== undefined) {
        graphml += `      <data key="weight">${edge.weight}</data>\n`;
      }
      graphml += `    </edge>\n`;
    }

    graphml += '  </graph>\n';
    graphml += '</graphml>';
    return graphml;
  }

  /**
   * Private: Get node color based on status
   */
  private getNodeColor(status: ProvenanceStatus): string {
    switch (status) {
      case ProvenanceStatus.SUCCESS:
        return '#90EE90';
      case ProvenanceStatus.FAILURE:
        return '#FFB6C1';
      case ProvenanceStatus.WARNING:
        return '#FFD700';
      case ProvenanceStatus.IN_PROGRESS:
        return '#87CEEB';
      case ProvenanceStatus.PENDING:
        return '#D3D3D3';
      default:
        return '#FFFFFF';
    }
  }
}

export default LineageTracker;
