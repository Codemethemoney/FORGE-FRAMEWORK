/**
 * @fileoverview Conflict Resolver for aggregation conflicts
 * @module @forge/bmad-aggregator/resolvers
 * @version 1.0.0
 */

import { 
  IConflictResolver,
  AggregationConflict,
  AggregationItem,
  ConflictType,
  ConflictResolutionMode,
  ResolvedConflict,
  ResolutionOption
} from '../types';
import { v4 as uuidv4 } from 'uuid';

/**
 * Conflict resolver implementation
 */
export class ConflictResolver implements IConflictResolver {
  private resolutionHistory: Map<string, ResolvedConflict>;
  private resolutionStrategies: Map<ConflictType, (conflict: AggregationConflict) => ResolutionOption[]>;

  constructor() {
    this.resolutionHistory = new Map();
    this.resolutionStrategies = this.initializeStrategies();
  }

  /**
   * Initialize resolution strategies for different conflict types
   */
  private initializeStrategies(): Map<ConflictType, (conflict: AggregationConflict) => ResolutionOption[]> {
    const strategies = new Map<ConflictType, (conflict: AggregationConflict) => ResolutionOption[]>();
    
    strategies.set(ConflictType.DATA_MISMATCH, (conflict) => this.dataResolutions(conflict));
    strategies.set(ConflictType.TYPE_MISMATCH, (conflict) => this.typeResolutions(conflict));
    strategies.set(ConflictType.DEPENDENCY_CONFLICT, (conflict) => this.dependencyResolutions(conflict));
    strategies.set(ConflictType.TIMING_CONFLICT, (conflict) => this.timingResolutions(conflict));
    strategies.set(ConflictType.RESOURCE_CONFLICT, (conflict) => this.resourceResolutions(conflict));
    strategies.set(ConflictType.SEMANTIC_CONFLICT, (conflict) => this.semanticResolutions(conflict));
    strategies.set(ConflictType.VERSION_CONFLICT, (conflict) => this.versionResolutions(conflict));
    
    return strategies;
  }

  /**
   * Detect conflicts in aggregation items
   */
  detectConflicts(items: AggregationItem[]): AggregationConflict[] {
    const conflicts: AggregationConflict[] = [];
    
    // Check for data mismatches
    conflicts.push(...this.detectDataMismatches(items));
    
    // Check for type mismatches
    conflicts.push(...this.detectTypeMismatches(items));
    
    // Check for timing conflicts
    conflicts.push(...this.detectTimingConflicts(items));
    
    // Check for semantic conflicts
    conflicts.push(...this.detectSemanticConflicts(items));
    
    // Check for version conflicts
    conflicts.push(...this.detectVersionConflicts(items));
    
    return conflicts;
  }

  /**
   * Resolve conflicts based on mode
   */
  async resolveConflicts(
    conflicts: AggregationConflict[],
    mode: ConflictResolutionMode
  ): Promise<ResolvedConflict[]> {
    const resolved: ResolvedConflict[] = [];
    
    for (const conflict of conflicts) {
      const resolution = await this.resolveConflict(conflict, mode);
      resolved.push(resolution);
      this.resolutionHistory.set(conflict.id, resolution);
    }
    
    return resolved;
  }

  /**
   * Generate resolution options for a conflict
   */
  generateResolutions(conflict: AggregationConflict): ResolutionOption[] {
    const strategy = this.resolutionStrategies.get(conflict.type);
    
    if (strategy) {
      return strategy(conflict);
    }
    
    // Default resolutions
    return this.defaultResolutions(conflict);
  }

  /**
   * Validate if a resolution is applicable
   */
  validateResolution(conflict: AggregationConflict, resolution: ResolutionOption): boolean {
    // Check if resolution is in the possible options
    if (!conflict.possibleResolutions.find(r => r.id === resolution.id)) {
      return false;
    }
    
    // Check confidence threshold
    if (resolution.confidence < 0.3) {
      return false;
    }
    
    // Check for circular dependencies
    if (resolution.impact.includes(conflict.sources[0])) {
      // Would create circular dependency
      return false;
    }
    
    return true;
  }

  /**
   * Detect data mismatches
   */
  private detectDataMismatches(items: AggregationItem[]): AggregationConflict[] {
    const conflicts: AggregationConflict[] = [];
    const dataGroups = new Map<string, AggregationItem[]>();
    
    // Group items by type
    for (const item of items) {
      if (!dataGroups.has(item.type)) {
        dataGroups.set(item.type, []);
      }
      dataGroups.get(item.type)!.push(item);
    }
    
    // Check for mismatches within each type
    for (const [type, group] of dataGroups) {
      if (group.length < 2) continue;
      
      // Compare data fields
      const fieldConflicts = this.compareDataFields(group);
      
      for (const fieldConflict of fieldConflicts) {
        const conflict: AggregationConflict = {
          id: uuidv4(),
          type: ConflictType.DATA_MISMATCH,
          severity: this.calculateSeverity(fieldConflict),
          sources: fieldConflict.sources,
          description: `Data mismatch in field '${fieldConflict.field}' for type '${type}'`,
          possibleResolutions: [],
          autoResolvable: true,
          metadata: {
            field: fieldConflict.field,
            values: fieldConflict.values
          }
        };
        
        conflict.possibleResolutions = this.dataResolutions(conflict);
        conflicts.push(conflict);
      }
    }
    
    return conflicts;
  }

  /**
   * Compare data fields across items
   */
  private compareDataFields(items: AggregationItem[]): any[] {
    const conflicts: any[] = [];
    
    if (items.length < 2) return conflicts;
    
    // Get all unique fields
    const allFields = new Set<string>();
    for (const item of items) {
      if (typeof item.data === 'object' && item.data !== null) {
        Object.keys(item.data).forEach(key => allFields.add(key));
      }
    }
    
    // Check each field for conflicts
    for (const field of allFields) {
      const values = new Map<string, string[]>();
      
      for (const item of items) {
        if (item.data && item.data.hasOwnProperty(field)) {
          const valueKey = JSON.stringify(item.data[field]);
          if (!values.has(valueKey)) {
            values.set(valueKey, []);
          }
          values.get(valueKey)!.push(item.sourceId);
        }
      }
      
      // If multiple different values, it's a conflict
      if (values.size > 1) {
        conflicts.push({
          field,
          values: Array.from(values.keys()).map(k => JSON.parse(k)),
          sources: items.map(i => i.sourceId)
        });
      }
    }
    
    return conflicts;
  }

  /**
   * Detect type mismatches
   */
  private detectTypeMismatches(items: AggregationItem[]): AggregationConflict[] {
    const conflicts: AggregationConflict[] = [];
    const typeMap = new Map<string, Set<string>>();
    
    for (const item of items) {
      const dataType = this.getDataType(item.data);
      if (!typeMap.has(item.type)) {
        typeMap.set(item.type, new Set());
      }
      typeMap.get(item.type)!.add(dataType);
    }
    
    for (const [itemType, dataTypes] of typeMap) {
      if (dataTypes.size > 1) {
        conflicts.push({
          id: uuidv4(),
          type: ConflictType.TYPE_MISMATCH,
          severity: 'medium',
          sources: items.filter(i => i.type === itemType).map(i => i.sourceId),
          description: `Type mismatch: expected '${itemType}' but found ${Array.from(dataTypes).join(', ')}`,
          possibleResolutions: [],
          autoResolvable: false
        });
      }
    }
    
    return conflicts;
  }

  /**
   * Detect timing conflicts
   */
  private detectTimingConflicts(items: AggregationItem[]): AggregationConflict[] {
    const conflicts: AggregationConflict[] = [];
    
    // Sort by timestamp
    const sorted = [...items].sort((a, b) => 
      a.timestamp.getTime() - b.timestamp.getTime()
    );
    
    // Check for overlapping time windows
    for (let i = 0; i < sorted.length - 1; i++) {
      const current = sorted[i];
      const next = sorted[i + 1];
      
      // If items have duration metadata, check for overlaps
      if (current.metadata?.duration && next.metadata?.startTime) {
        const currentEnd = new Date(current.timestamp.getTime() + current.metadata.duration);
        const nextStart = new Date(next.metadata.startTime);
        
        if (currentEnd > nextStart) {
          conflicts.push({
            id: uuidv4(),
            type: ConflictType.TIMING_CONFLICT,
            severity: 'medium',
            sources: [current.sourceId, next.sourceId],
            description: `Timing overlap between operations`,
            possibleResolutions: [],
            autoResolvable: true,
            metadata: {
              overlap: currentEnd.getTime() - nextStart.getTime()
            }
          });
        }
      }
    }
    
    return conflicts;
  }

  /**
   * Detect semantic conflicts
   */
  private detectSemanticConflicts(items: AggregationItem[]): AggregationConflict[] {
    const conflicts: AggregationConflict[] = [];
    
    // Check for contradictory operations
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const itemA = items[i];
        const itemB = items[j];
        
        if (this.areSemanticallyCon conflicting(itemA, itemB)) {
          conflicts.push({
            id: uuidv4(),
            type: ConflictType.SEMANTIC_CONFLICT,
            severity: 'high',
            sources: [itemA.sourceId, itemB.sourceId],
            description: `Semantic conflict: operations are contradictory`,
            possibleResolutions: [],
            autoResolvable: false
          });
        }
      }
    }
    
    return conflicts;
  }

  /**
   * Detect version conflicts
   */
  private detectVersionConflicts(items: AggregationItem[]): AggregationConflict[] {
    const conflicts: AggregationConflict[] = [];
    const versionMap = new Map<string, Set<string>>();
    
    for (const item of items) {
      if (item.metadata?.version) {
        const key = `${item.type}:${item.metadata.entityId || 'global'}`;
        if (!versionMap.has(key)) {
          versionMap.set(key, new Set());
        }
        versionMap.get(key)!.add(item.metadata.version);
      }
    }
    
    for (const [key, versions] of versionMap) {
      if (versions.size > 1) {
        conflicts.push({
          id: uuidv4(),
          type: ConflictType.VERSION_CONFLICT,
          severity: 'high',
          sources: items
            .filter(i => `${i.type}:${i.metadata?.entityId || 'global'}` === key)
            .map(i => i.sourceId),
          description: `Version conflict for ${key}: ${Array.from(versions).join(' vs ')}`,
          possibleResolutions: [],
          autoResolvable: true,
          metadata: {
            versions: Array.from(versions)
          }
        });
      }
    }
    
    return conflicts;
  }

  /**
   * Resolve a single conflict
   */
  private async resolveConflict(
    conflict: AggregationConflict,
    mode: ConflictResolutionMode
  ): Promise<ResolvedConflict> {
    let resolution: ResolutionOption | null = null;
    let resolvedBy: 'automatic' | 'manual' | 'ai' = 'automatic';
    
    switch (mode) {
      case 'automatic':
        if (conflict.autoResolvable) {
          resolution = this.selectBestResolution(conflict);
        }
        break;
        
      case 'confidence_based':
        resolution = this.selectByConfidence(conflict);
        break;
        
      case 'priority_based':
        resolution = this.selectByPriority(conflict);
        break;
        
      case 'consensus':
        resolution = this.selectByConsensus(conflict);
        break;
        
      case 'hybrid':
        resolution = this.hybridSelection(conflict);
        resolvedBy = resolution ? 'ai' : 'manual';
        break;
        
      case 'manual':
      default:
        resolvedBy = 'manual';
        break;
    }
    
    // Apply resolution if found
    let success = false;
    let impact: string[] = [];
    
    if (resolution) {
      try {
        await resolution.apply();
        success = true;
        impact = resolution.impact;
      } catch (error) {
        success = false;
      }
    }
    
    return {
      conflict,
      resolution: resolution || this.createManualResolution(conflict),
      resolvedAt: new Date(),
      resolvedBy,
      success,
      impact
    };
  }

  /**
   * Select best resolution automatically
   */
  private selectBestResolution(conflict: AggregationConflict): ResolutionOption | null {
    if (conflict.possibleResolutions.length === 0) {
      conflict.possibleResolutions = this.generateResolutions(conflict);
    }
    
    // Sort by confidence and return highest
    const sorted = conflict.possibleResolutions.sort((a, b) => b.confidence - a.confidence);
    return sorted[0] || null;
  }

  /**
   * Select resolution by confidence
   */
  private selectByConfidence(conflict: AggregationConflict): ResolutionOption | null {
    const resolutions = conflict.possibleResolutions.length > 0 
      ? conflict.possibleResolutions 
      : this.generateResolutions(conflict);
    
    // Filter by minimum confidence threshold
    const confident = resolutions.filter(r => r.confidence >= 0.7);
    
    if (confident.length === 0) return null;
    
    return confident[0];
  }

  /**
   * Select resolution by priority
   */
  private selectByPriority(conflict: AggregationConflict): ResolutionOption | null {
    // Use severity as priority indicator
    if (conflict.severity === 'low') {
      // Low severity - use simplest resolution
      return conflict.possibleResolutions.find(r => r.strategy === 'ignore') || null;
    }
    
    if (conflict.severity === 'critical') {
      // Critical - use most conservative resolution
      return conflict.possibleResolutions.find(r => r.strategy === 'isolate') || null;
    }
    
    return this.selectBestResolution(conflict);
  }

  /**
   * Select by consensus
   */
  private selectByConsensus(conflict: AggregationConflict): ResolutionOption | null {
    // For now, use majority vote simulation
    return this.selectBestResolution(conflict);
  }

  /**
   * Hybrid selection using multiple strategies
   */
  private hybridSelection(conflict: AggregationConflict): ResolutionOption | null {
    const strategies = [
      () => this.selectByConfidence(conflict),
      () => this.selectByPriority(conflict),
      () => this.selectByConsensus(conflict)
    ];
    
    const results = strategies.map(s => s());
    
    // Vote on results
    const votes = new Map<string, number>();
    for (const result of results) {
      if (result) {
        const key = result.id;
        votes.set(key, (votes.get(key) || 0) + 1);
      }
    }
    
    // Return most voted
    let maxVotes = 0;
    let winner: ResolutionOption | null = null;
    
    for (const [key, voteCount] of votes) {
      if (voteCount > maxVotes) {
        maxVotes = voteCount;
        winner = conflict.possibleResolutions.find(r => r.id === key) || null;
      }
    }
    
    return winner;
  }

  /**
   * Create manual resolution placeholder
   */
  private createManualResolution(conflict: AggregationConflict): ResolutionOption {
    return {
      id: uuidv4(),
      strategy: 'manual',
      confidence: 0,
      description: 'Manual intervention required',
      impact: conflict.sources,
      apply: async () => {
        throw new Error('Manual resolution required');
      }
    };
  }

  /**
   * Generate data conflict resolutions
   */
  private dataResolutions(conflict: AggregationConflict): ResolutionOption[] {
    return [
      {
        id: uuidv4(),
        strategy: 'merge',
        confidence: 0.8,
        description: 'Merge conflicting data fields',
        impact: conflict.sources,
        apply: async () => {
          // Merge logic
          return { merged: true };
        }
      },
      {
        id: uuidv4(),
        strategy: 'latest',
        confidence: 0.7,
        description: 'Use most recent data',
        impact: conflict.sources.slice(0, -1),
        apply: async () => {
          // Use latest logic
          return { useLatest: true };
        }
      },
      {
        id: uuidv4(),
        strategy: 'highest_confidence',
        confidence: 0.9,
        description: 'Use data with highest confidence',
        impact: conflict.sources,
        apply: async () => {
          // Use highest confidence logic
          return { useHighestConfidence: true };
        }
      }
    ];
  }

  /**
   * Generate type conflict resolutions
   */
  private typeResolutions(conflict: AggregationConflict): ResolutionOption[] {
    return [
      {
        id: uuidv4(),
        strategy: 'coerce',
        confidence: 0.6,
        description: 'Coerce to common type',
        impact: conflict.sources,
        apply: async () => {
          return { coerced: true };
        }
      },
      {
        id: uuidv4(),
        strategy: 'isolate',
        confidence: 0.8,
        description: 'Keep types separate',
        impact: [],
        apply: async () => {
          return { isolated: true };
        }
      }
    ];
  }

  /**
   * Generate dependency conflict resolutions
   */
  private dependencyResolutions(conflict: AggregationConflict): ResolutionOption[] {
    return [
      {
        id: uuidv4(),
        strategy: 'reorder',
        confidence: 0.9,
        description: 'Reorder to resolve dependencies',
        impact: conflict.sources,
        apply: async () => {
          return { reordered: true };
        }
      },
      {
        id: uuidv4(),
        strategy: 'break_cycle',
        confidence: 0.7,
        description: 'Break circular dependency',
        impact: [conflict.sources[0]],
        apply: async () => {
          return { cycleBreak: true };
        }
      }
    ];
  }

  /**
   * Generate timing conflict resolutions
   */
  private timingResolutions(conflict: AggregationConflict): ResolutionOption[] {
    return [
      {
        id: uuidv4(),
        strategy: 'sequence',
        confidence: 0.85,
        description: 'Sequence operations',
        impact: conflict.sources,
        apply: async () => {
          return { sequenced: true };
        }
      },
      {
        id: uuidv4(),
        strategy: 'parallel',
        confidence: 0.7,
        description: 'Allow parallel execution',
        impact: [],
        apply: async () => {
          return { parallel: true };
        }
      }
    ];
  }

  /**
   * Generate resource conflict resolutions
   */
  private resourceResolutions(conflict: AggregationConflict): ResolutionOption[] {
    return [
      {
        id: uuidv4(),
        strategy: 'share',
        confidence: 0.6,
        description: 'Share resource',
        impact: conflict.sources,
        apply: async () => {
          return { shared: true };
        }
      },
      {
        id: uuidv4(),
        strategy: 'duplicate',
        confidence: 0.8,
        description: 'Duplicate resource',
        impact: [],
        apply: async () => {
          return { duplicated: true };
        }
      }
    ];
  }

  /**
   * Generate semantic conflict resolutions
   */
  private semanticResolutions(conflict: AggregationConflict): ResolutionOption[] {
    return [
      {
        id: uuidv4(),
        strategy: 'reconcile',
        confidence: 0.5,
        description: 'Reconcile semantic differences',
        impact: conflict.sources,
        apply: async () => {
          return { reconciled: true };
        }
      },
      {
        id: uuidv4(),
        strategy: 'choose_primary',
        confidence: 0.7,
        description: 'Choose primary interpretation',
        impact: [conflict.sources[0]],
        apply: async () => {
          return { primary: true };
        }
      }
    ];
  }

  /**
   * Generate version conflict resolutions
   */
  private versionResolutions(conflict: AggregationConflict): ResolutionOption[] {
    return [
      {
        id: uuidv4(),
        strategy: 'latest_version',
        confidence: 0.9,
        description: 'Use latest version',
        impact: conflict.sources,
        apply: async () => {
          return { useLatest: true };
        }
      },
      {
        id: uuidv4(),
        strategy: 'merge_versions',
        confidence: 0.6,
        description: 'Merge version changes',
        impact: conflict.sources,
        apply: async () => {
          return { merged: true };
        }
      }
    ];
  }

  /**
   * Default resolutions for unknown conflict types
   */
  private defaultResolutions(conflict: AggregationConflict): ResolutionOption[] {
    return [
      {
        id: uuidv4(),
        strategy: 'ignore',
        confidence: 0.3,
        description: 'Ignore conflict',
        impact: [],
        apply: async () => {
          return { ignored: true };
        }
      },
      {
        id: uuidv4(),
        strategy: 'manual',
        confidence: 0,
        description: 'Require manual resolution',
        impact: conflict.sources,
        apply: async () => {
          throw new Error('Manual resolution required');
        }
      }
    ];
  }

  /**
   * Calculate conflict severity
   */
  private calculateSeverity(fieldConflict: any): 'low' | 'medium' | 'high' | 'critical' {
    // Based on number of conflicting values and field importance
    const valueCount = fieldConflict.values.length;
    
    if (valueCount <= 2) return 'low';
    if (valueCount <= 4) return 'medium';
    if (valueCount <= 6) return 'high';
    return 'critical';
  }

  /**
   * Get data type of a value
   */
  private getDataType(value: any): string {
    if (value === null) return 'null';
    if (Array.isArray(value)) return 'array';
    return typeof value;
  }

  /**
   * Check if two items are semantically conflicting
   */
  private areSemanticallyCon conflicting(itemA: AggregationItem, itemB: AggregationItem): boolean {
    // Check for opposite operations
    if (itemA.metadata?.operation && itemB.metadata?.operation) {
      const opposites = [
        ['create', 'delete'],
        ['add', 'remove'],
        ['enable', 'disable'],
        ['start', 'stop']
      ];
      
      for (const [op1, op2] of opposites) {
        if ((itemA.metadata.operation === op1 && itemB.metadata.operation === op2) ||
            (itemA.metadata.operation === op2 && itemB.metadata.operation === op1)) {
          return true;
        }
      }
    }
    
    return false;
  }
}
