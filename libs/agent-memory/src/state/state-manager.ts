/**
 * @fileoverview State management with checkpointing and rollback capabilities
 * @module @forge/agent-memory/state/state-manager
 * @version 1.0.0
 */

import { EventEmitter } from 'events';
import { createHash } from 'crypto';
import { 
  AgentState,
  StateCheckpoint,
  StateMetadata,
  AgentId,
  IStorageBackend
} from '../types';
import {
  StateError,
  CheckpointError,
  CheckpointNotFoundError,
  ValidationError,
  StorageError
} from '../errors';
import { pack, unpack } from 'msgpackr';

/**
 * State manager with versioning, checkpointing, and rollback
 */
export class StateManager extends EventEmitter {
  private storage: IStorageBackend;
  private states: Map<AgentId, AgentState>;
  private checkpointLimit: number;
  private autoCheckpointInterval?: NodeJS.Timeout;
  private compressionThreshold: number;

  constructor(storage: IStorageBackend) {
    super();
    this.storage = storage;
    this.states = new Map();
    this.checkpointLimit = 10; // Max checkpoints per agent
    this.compressionThreshold = 10240; // Compress states > 10KB
  }

  /**
   * Initialize state manager
   */
  async initialize(): Promise<void> {
    // Load persisted states
    await this.loadStates();
    
    // Start auto-checkpoint if configured
    this.startAutoCheckpoint();
    
    this.emit('initialized');
  }

  /**
   * Shutdown state manager
   */
  async shutdown(): Promise<void> {
    // Stop auto-checkpoint
    this.stopAutoCheckpoint();
    
    // Save all states
    await this.saveStates();
    
    this.states.clear();
    
    this.emit('shutdown');
  }

  /**
   * Save agent state
   */
  async saveState(
    agentId: AgentId,
    state: Record<string, any>,
    metadata?: Partial<StateMetadata>
  ): Promise<AgentState> {
    let agentState = this.states.get(agentId);
    
    if (agentState) {
      // Update existing state
      const previousVersion = agentState.version;
      agentState.version++;
      agentState.state = this.cloneState(state);
      agentState.modifiedAt = Date.now();
      
      // Update metadata if provided
      if (metadata) {
        agentState.metadata = {
          ...agentState.metadata,
          ...metadata
        };
      }
      
      this.emit('stateUpdated', {
        agentId,
        version: agentState.version,
        previousVersion
      });
    } else {
      // Create new state
      agentState = {
        agentId,
        version: 1,
        state: this.cloneState(state),
        checkpoints: [],
        metadata: {
          persistent: true,
          replicated: false,
          encrypted: false,
          compressed: false,
          maxCheckpoints: this.checkpointLimit,
          ...metadata
        },
        createdAt: Date.now(),
        modifiedAt: Date.now()
      };
      
      this.states.set(agentId, agentState);
      
      this.emit('stateCreated', {
        agentId,
        version: 1
      });
    }
    
    // Save to storage if persistent
    if (agentState.metadata.persistent) {
      await this.persistState(agentState);
    }
    
    return agentState;
  }

  /**
   * Load agent state
   */
  async loadState(agentId: AgentId): Promise<AgentState | undefined> {
    // Check memory first
    let state = this.states.get(agentId);
    
    if (state) {
      return state;
    }
    
    // Try loading from storage
    try {
      const stored = await this.storage.get<any>(`state:${agentId}`);
      
      if (stored) {
        state = this.deserializeState(stored);
        this.states.set(agentId, state);
        return state;
      }
    } catch (error) {
      console.error(`Failed to load state for agent ${agentId}:`, error);
    }
    
    return undefined;
  }

  /**
   * Create a checkpoint
   */
  async createCheckpoint(
    agentId: AgentId,
    reason: string
  ): Promise<StateCheckpoint> {
    const agentState = await this.loadState(agentId);
    
    if (!agentState) {
      throw new StateError(
        `State not found for agent: ${agentId}`,
        { agentId }
      );
    }
    
    // Create checkpoint
    const checkpoint: StateCheckpoint = {
      id: this.generateCheckpointId(),
      version: agentState.version,
      state: this.cloneState(agentState.state),
      reason,
      createdAt: Date.now(),
      size: this.calculateStateSize(agentState.state)
    };
    
    // Add to checkpoints
    agentState.checkpoints.push(checkpoint);
    
    // Enforce checkpoint limit
    if (agentState.checkpoints.length > agentState.metadata.maxCheckpoints) {
      // Remove oldest checkpoints
      const toRemove = agentState.checkpoints.length - agentState.metadata.maxCheckpoints;
      agentState.checkpoints.splice(0, toRemove);
    }
    
    // Save updated state
    await this.persistState(agentState);
    
    this.emit('checkpointCreated', {
      agentId,
      checkpointId: checkpoint.id,
      version: checkpoint.version,
      reason
    });
    
    return checkpoint;
  }

  /**
   * Restore from checkpoint
   */
  async restoreCheckpoint(
    agentId: AgentId,
    checkpointId: string
  ): Promise<AgentState> {
    const agentState = await this.loadState(agentId);
    
    if (!agentState) {
      throw new StateError(
        `State not found for agent: ${agentId}`,
        { agentId }
      );
    }
    
    // Find checkpoint
    const checkpoint = agentState.checkpoints.find(cp => cp.id === checkpointId);
    
    if (!checkpoint) {
      throw new CheckpointNotFoundError(checkpointId);
    }
    
    // Store current state as a checkpoint before restoring
    const backupCheckpoint: StateCheckpoint = {
      id: this.generateCheckpointId(),
      version: agentState.version,
      state: this.cloneState(agentState.state),
      reason: `Backup before restoring to checkpoint ${checkpointId}`,
      createdAt: Date.now(),
      size: this.calculateStateSize(agentState.state)
    };
    
    // Restore state
    const previousVersion = agentState.version;
    agentState.state = this.cloneState(checkpoint.state);
    agentState.version++;
    agentState.modifiedAt = Date.now();
    
    // Add backup checkpoint
    agentState.checkpoints.push(backupCheckpoint);
    
    // Enforce checkpoint limit
    if (agentState.checkpoints.length > agentState.metadata.maxCheckpoints) {
      const toRemove = agentState.checkpoints.length - agentState.metadata.maxCheckpoints;
      agentState.checkpoints.splice(0, toRemove);
    }
    
    // Save restored state
    await this.persistState(agentState);
    
    this.emit('checkpointRestored', {
      agentId,
      checkpointId,
      previousVersion,
      restoredVersion: checkpoint.version,
      currentVersion: agentState.version
    });
    
    return agentState;
  }

  /**
   * List checkpoints
   */
  async listCheckpoints(agentId: AgentId): Promise<StateCheckpoint[]> {
    const agentState = await this.loadState(agentId);
    
    if (!agentState) {
      return [];
    }
    
    return agentState.checkpoints;
  }

  /**
   * Delete checkpoint
   */
  async deleteCheckpoint(
    agentId: AgentId,
    checkpointId: string
  ): Promise<boolean> {
    const agentState = await this.loadState(agentId);
    
    if (!agentState) {
      return false;
    }
    
    const index = agentState.checkpoints.findIndex(cp => cp.id === checkpointId);
    
    if (index === -1) {
      return false;
    }
    
    agentState.checkpoints.splice(index, 1);
    await this.persistState(agentState);
    
    this.emit('checkpointDeleted', {
      agentId,
      checkpointId
    });
    
    return true;
  }

  /**
   * Get state diff between versions or checkpoints
   */
  async getStateDiff(
    agentId: AgentId,
    fromVersion: number | string,
    toVersion?: number | string
  ): Promise<{
    added: string[];
    modified: string[];
    deleted: string[];
    changes: Array<{
      path: string;
      oldValue: any;
      newValue: any;
    }>;
  }> {
    const agentState = await this.loadState(agentId);
    
    if (!agentState) {
      throw new StateError(
        `State not found for agent: ${agentId}`,
        { agentId }
      );
    }
    
    let fromState: Record<string, any>;
    let toState: Record<string, any>;
    
    // Get from state
    if (typeof fromVersion === 'string') {
      const checkpoint = agentState.checkpoints.find(cp => cp.id === fromVersion);
      if (!checkpoint) {
        throw new CheckpointNotFoundError(fromVersion);
      }
      fromState = checkpoint.state;
    } else {
      const checkpoint = agentState.checkpoints.find(cp => cp.version === fromVersion);
      if (!checkpoint) {
        throw new CheckpointError(`Version ${fromVersion} not found`);
      }
      fromState = checkpoint.state;
    }
    
    // Get to state (current if not specified)
    if (toVersion === undefined) {
      toState = agentState.state;
    } else if (typeof toVersion === 'string') {
      const checkpoint = agentState.checkpoints.find(cp => cp.id === toVersion);
      if (!checkpoint) {
        throw new CheckpointNotFoundError(toVersion);
      }
      toState = checkpoint.state;
    } else {
      const checkpoint = agentState.checkpoints.find(cp => cp.version === toVersion);
      if (!checkpoint) {
        throw new CheckpointError(`Version ${toVersion} not found`);
      }
      toState = checkpoint.state;
    }
    
    // Calculate diff
    return this.calculateDiff(fromState, toState);
  }

  /**
   * Merge states
   */
  async mergeState(
    agentId: AgentId,
    partialState: Record<string, any>,
    strategy: 'shallow' | 'deep' = 'shallow'
  ): Promise<AgentState> {
    const agentState = await this.loadState(agentId);
    
    if (!agentState) {
      // Create new state
      return this.saveState(agentId, partialState);
    }
    
    // Merge based on strategy
    if (strategy === 'shallow') {
      agentState.state = {
        ...agentState.state,
        ...partialState
      };
    } else {
      agentState.state = this.deepMerge(agentState.state, partialState);
    }
    
    agentState.version++;
    agentState.modifiedAt = Date.now();
    
    await this.persistState(agentState);
    
    this.emit('stateMerged', {
      agentId,
      version: agentState.version,
      strategy
    });
    
    return agentState;
  }

  /**
   * Delete state
   */
  async deleteState(agentId: AgentId): Promise<boolean> {
    const existed = this.states.has(agentId);
    
    // Delete from memory
    this.states.delete(agentId);
    
    // Delete from storage
    await this.storage.delete(`state:${agentId}`);
    
    // Delete checkpoints
    const checkpointKeys = await this.storage.keys(`checkpoint:${agentId}:*`);
    for (const key of checkpointKeys) {
      await this.storage.delete(key);
    }
    
    if (existed) {
      this.emit('stateDeleted', { agentId });
    }
    
    return existed;
  }

  /**
   * Generate checkpoint ID
   */
  private generateCheckpointId(): string {
    return createHash('sha256')
      .update(Date.now().toString())
      .update(Math.random().toString())
      .digest('hex')
      .substring(0, 16);
  }

  /**
   * Clone state object
   */
  private cloneState(state: Record<string, any>): Record<string, any> {
    try {
      // Use msgpack for deep cloning
      return unpack(pack(state));
    } catch {
      // Fallback to JSON
      return JSON.parse(JSON.stringify(state));
    }
  }

  /**
   * Calculate state size
   */
  private calculateStateSize(state: Record<string, any>): number {
    try {
      return Buffer.byteLength(JSON.stringify(state));
    } catch {
      return 0;
    }
  }

  /**
   * Persist state to storage
   */
  private async persistState(agentState: AgentState): Promise<void> {
    const serialized = this.serializeState(agentState);
    await this.storage.set(`state:${agentState.agentId}`, serialized);
  }

  /**
   * Serialize state for storage
   */
  private serializeState(state: AgentState): any {
    const size = this.calculateStateSize(state.state);
    
    if (size > this.compressionThreshold && state.metadata.compressed) {
      // Use msgpack for compression
      return {
        ...state,
        state: pack(state.state).toString('base64'),
        __compressed: true
      };
    }
    
    return state;
  }

  /**
   * Deserialize state from storage
   */
  private deserializeState(data: any): AgentState {
    if (data.__compressed) {
      // Decompress state
      const packed = Buffer.from(data.state, 'base64');
      return {
        ...data,
        state: unpack(packed),
        __compressed: undefined
      };
    }
    
    return data;
  }

  /**
   * Calculate diff between states
   */
  private calculateDiff(
    fromState: Record<string, any>,
    toState: Record<string, any>
  ): any {
    const added: string[] = [];
    const modified: string[] = [];
    const deleted: string[] = [];
    const changes: any[] = [];
    
    // Check for added and modified
    for (const key in toState) {
      if (!(key in fromState)) {
        added.push(key);
        changes.push({
          path: key,
          oldValue: undefined,
          newValue: toState[key]
        });
      } else if (JSON.stringify(fromState[key]) !== JSON.stringify(toState[key])) {
        modified.push(key);
        changes.push({
          path: key,
          oldValue: fromState[key],
          newValue: toState[key]
        });
      }
    }
    
    // Check for deleted
    for (const key in fromState) {
      if (!(key in toState)) {
        deleted.push(key);
        changes.push({
          path: key,
          oldValue: fromState[key],
          newValue: undefined
        });
      }
    }
    
    return { added, modified, deleted, changes };
  }

  /**
   * Deep merge objects
   */
  private deepMerge(target: any, source: any): any {
    const result = { ...target };
    
    for (const key in source) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        if (target[key] && typeof target[key] === 'object' && !Array.isArray(target[key])) {
          result[key] = this.deepMerge(target[key], source[key]);
        } else {
          result[key] = source[key];
        }
      } else {
        result[key] = source[key];
      }
    }
    
    return result;
  }

  /**
   * Load all states from storage
   */
  private async loadStates(): Promise<void> {
    const keys = await this.storage.keys('state:*');
    
    for (const key of keys) {
      try {
        const data = await this.storage.get<any>(key);
        if (data) {
          const state = this.deserializeState(data);
          this.states.set(state.agentId, state);
        }
      } catch (error) {
        console.error(`Failed to load state ${key}:`, error);
      }
    }
  }

  /**
   * Save all states to storage
   */
  private async saveStates(): Promise<void> {
    for (const state of this.states.values()) {
      if (state.metadata.persistent) {
        await this.persistState(state);
      }
    }
  }

  /**
   * Start auto-checkpoint interval
   */
  private startAutoCheckpoint(intervalMs: number = 300000): void {
    this.autoCheckpointInterval = setInterval(async () => {
      await this.autoCheckpoint();
    }, intervalMs);
  }

  /**
   * Stop auto-checkpoint interval
   */
  private stopAutoCheckpoint(): void {
    if (this.autoCheckpointInterval) {
      clearInterval(this.autoCheckpointInterval);
      this.autoCheckpointInterval = undefined;
    }
  }

  /**
   * Perform auto-checkpoint
   */
  private async autoCheckpoint(): Promise<void> {
    const checkpointed: string[] = [];
    
    for (const [agentId, state] of this.states) {
      if (state.metadata.persistent && state.modifiedAt > state.createdAt) {
        try {
          await this.createCheckpoint(agentId, 'Auto-checkpoint');
          checkpointed.push(agentId);
        } catch (error) {
          console.error(`Failed to auto-checkpoint agent ${agentId}:`, error);
        }
      }
    }
    
    if (checkpointed.length > 0) {
      this.emit('autoCheckpoint', {
        count: checkpointed.length,
        agentIds: checkpointed
      });
    }
  }

  /**
   * Get statistics
   */
  getStats(): {
    totalStates: number;
    totalCheckpoints: number;
    totalSize: number;
    averageStateSize: number;
    averageCheckpoints: number;
  } {
    let totalCheckpoints = 0;
    let totalSize = 0;
    
    for (const state of this.states.values()) {
      totalCheckpoints += state.checkpoints.length;
      totalSize += this.calculateStateSize(state.state);
      
      for (const checkpoint of state.checkpoints) {
        totalSize += checkpoint.size;
      }
    }
    
    return {
      totalStates: this.states.size,
      totalCheckpoints,
      totalSize,
      averageStateSize: this.states.size > 0 ? totalSize / this.states.size : 0,
      averageCheckpoints: this.states.size > 0 ? totalCheckpoints / this.states.size : 0
    };
  }
}
