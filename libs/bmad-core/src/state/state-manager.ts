/**
 * B-Mad State Manager
 * @module bmad-core/state
 * @description Manages state persistence and recovery for B-Mad tasks
 */

import { BMadTask, TaskStatus, BMadEvent } from '../types/bmad.types';
import { BMadError } from '../errors/bmad-errors';
import * as fs from 'fs/promises';
import * as path from 'path';
import { createHash } from 'crypto';

/**
 * State snapshot for recovery
 */
export interface StateSnapshot {
  id: string;
  timestamp: number;
  tasks: Map<string, BMadTask>;
  events: BMadEvent[];
  metadata: {
    version: string;
    checksum: string;
    taskCount: number;
    eventCount: number;
  };
}

/**
 * State recovery options
 */
export interface RecoveryOptions {
  targetTimestamp?: number;
  includeEvents?: boolean;
  validateChecksum?: boolean;
  maxRetries?: number;
}

/**
 * State manager for persistence and recovery
 */
export class StateManager {
  private static instance: StateManager;
  private tasks: Map<string, BMadTask> = new Map();
  private snapshots: Map<string, StateSnapshot> = new Map();
  private stateDir: string;
  private autoSaveInterval: NodeJS.Timeout | null = null;
  private readonly maxSnapshots = 100;
  private readonly snapshotInterval = 60000; // 1 minute
  private isDirty = false;

  private constructor() {
    this.stateDir = process.env.BMAD_STATE_DIR || './.bmad/state';
    this.initializeStateDirectory();
    this.startAutoSave();
  }

  /**
   * Get singleton instance
   */
  static getInstance(): StateManager {
    if (!StateManager.instance) {
      StateManager.instance = new StateManager();
    }
    return StateManager.instance;
  }

  /**
   * Save task state
   */
  async saveTaskState(task: BMadTask): Promise<void> {
    const startTime = performance.now();
    
    try {
      // Store in memory
      this.tasks.set(task.id, this.deepCloneTask(task));
      this.isDirty = true;

      // Persist to disk if critical status
      if (this.isCriticalStatus(task.status)) {
        await this.persistTask(task);
      }

      // Track performance
      const duration = performance.now() - startTime;
      if (duration > 10) { // > 10ms threshold
        console.warn(`Slow state save: ${duration}ms for task ${task.id}`);
      }
    } catch (error) {
      throw new BMadError(
        'Failed to save task state',
        'STATE_SAVE_ERROR',
        { taskId: task.id, error }
      );
    }
  }

  /**
   * Load task state
   */
  async loadTaskState(taskId: string): Promise<BMadTask | null> {
    // Check memory first
    if (this.tasks.has(taskId)) {
      return this.deepCloneTask(this.tasks.get(taskId)!);
    }

    // Try loading from disk
    try {
      const taskPath = path.join(this.stateDir, 'tasks', `${taskId}.json`);
      const data = await fs.readFile(taskPath, 'utf-8');
      const task = JSON.parse(data) as BMadTask;
      
      // Cache in memory
      this.tasks.set(taskId, task);
      
      return this.deepCloneTask(task);
    } catch (error) {
      return null;
    }
  }

  /**
   * Create state snapshot
   */
  async createSnapshot(id?: string): Promise<string> {
    const snapshotId = id || `snapshot-${Date.now()}`;
    
    const snapshot: StateSnapshot = {
      id: snapshotId,
      timestamp: Date.now(),
      tasks: new Map(this.tasks),
      events: [], // Will be populated by event bus if needed
      metadata: {
        version: '1.0.0',
        checksum: '',
        taskCount: this.tasks.size,
        eventCount: 0
      }
    };

    // Calculate checksum
    snapshot.metadata.checksum = this.calculateChecksum(snapshot);

    // Store snapshot
    this.snapshots.set(snapshotId, snapshot);
    
    // Persist to disk
    await this.persistSnapshot(snapshot);

    // Maintain snapshot limit
    this.pruneSnapshots();

    return snapshotId;
  }

  /**
   * Restore from snapshot
   */
  async restoreFromSnapshot(
    snapshotId: string,
    options: RecoveryOptions = {}
  ): Promise<void> {
    const startTime = performance.now();
    
    try {
      // Load snapshot
      const snapshot = await this.loadSnapshot(snapshotId);
      
      if (!snapshot) {
        throw new BMadError(
          'Snapshot not found',
          'SNAPSHOT_NOT_FOUND',
          { snapshotId }
        );
      }

      // Validate checksum if requested
      if (options.validateChecksum) {
        const calculatedChecksum = this.calculateChecksum(snapshot);
        if (calculatedChecksum !== snapshot.metadata.checksum) {
          throw new BMadError(
            'Snapshot checksum validation failed',
            'CHECKSUM_MISMATCH',
            { snapshotId, expected: snapshot.metadata.checksum, actual: calculatedChecksum }
          );
        }
      }

      // Clear current state
      this.tasks.clear();

      // Restore tasks
      snapshot.tasks.forEach((task, id) => {
        this.tasks.set(id, this.deepCloneTask(task));
      });

      // Mark as dirty to trigger save
      this.isDirty = true;

      console.log(`State restored from snapshot ${snapshotId} in ${performance.now() - startTime}ms`);
    } catch (error) {
      throw new BMadError(
        'Failed to restore from snapshot',
        'RESTORE_ERROR',
        { snapshotId, error }
      );
    }
  }

  /**
   * Get all task states
   */
  getAllTasks(): BMadTask[] {
    return Array.from(this.tasks.values()).map(task => this.deepCloneTask(task));
  }

  /**
   * Get tasks by status
   */
  getTasksByStatus(status: TaskStatus): BMadTask[] {
    return Array.from(this.tasks.values())
      .filter(task => task.status === status)
      .map(task => this.deepCloneTask(task));
  }

  /**
   * Clear all state
   */
  async clearState(): Promise<void> {
    this.tasks.clear();
    this.snapshots.clear();
    this.isDirty = false;
    
    // Clear persisted state
    try {
      await fs.rm(this.stateDir, { recursive: true, force: true });
      await this.initializeStateDirectory();
    } catch (error) {
      console.error('Failed to clear persisted state:', error);
    }
  }

  /**
   * Export state to file
   */
  async exportState(filePath: string): Promise<void> {
    const state = {
      tasks: Array.from(this.tasks.entries()),
      snapshots: Array.from(this.snapshots.entries()),
      metadata: {
        exportedAt: Date.now(),
        taskCount: this.tasks.size,
        snapshotCount: this.snapshots.size,
        version: '1.0.0'
      }
    };

    await fs.writeFile(filePath, JSON.stringify(state, null, 2));
  }

  /**
   * Import state from file
   */
  async importState(filePath: string): Promise<void> {
    const data = await fs.readFile(filePath, 'utf-8');
    const state = JSON.parse(data);

    // Clear current state
    this.tasks.clear();
    this.snapshots.clear();

    // Import tasks
    state.tasks.forEach(([id, task]: [string, BMadTask]) => {
      this.tasks.set(id, task);
    });

    // Import snapshots
    state.snapshots.forEach(([id, snapshot]: [string, StateSnapshot]) => {
      this.snapshots.set(id, snapshot);
    });

    this.isDirty = true;
  }

  /**
   * Get state statistics
   */
  getStateStats(): StateStatistics {
    const statusCounts = new Map<TaskStatus, number>();
    let totalComplexity = 0;
    let totalConfidence = 0;

    this.tasks.forEach(task => {
      statusCounts.set(task.status, (statusCounts.get(task.status) || 0) + 1);
      totalComplexity += task.complexity;
      totalConfidence += task.confidence;
    });

    return {
      totalTasks: this.tasks.size,
      statusDistribution: Object.fromEntries(statusCounts),
      averageComplexity: this.tasks.size > 0 ? totalComplexity / this.tasks.size : 0,
      averageConfidence: this.tasks.size > 0 ? totalConfidence / this.tasks.size : 0,
      snapshotCount: this.snapshots.size,
      memoryUsage: this.estimateMemoryUsage()
    };
  }

  /**
   * Initialize state directory
   */
  private async initializeStateDirectory(): Promise<void> {
    try {
      await fs.mkdir(path.join(this.stateDir, 'tasks'), { recursive: true });
      await fs.mkdir(path.join(this.stateDir, 'snapshots'), { recursive: true });
    } catch (error) {
      console.error('Failed to initialize state directory:', error);
    }
  }

  /**
   * Start auto-save timer
   */
  private startAutoSave(): void {
    this.autoSaveInterval = setInterval(async () => {
      if (this.isDirty) {
        await this.createSnapshot();
        this.isDirty = false;
      }
    }, this.snapshotInterval);
  }

  /**
   * Stop auto-save timer
   */
  stopAutoSave(): void {
    if (this.autoSaveInterval) {
      clearInterval(this.autoSaveInterval);
      this.autoSaveInterval = null;
    }
  }

  /**
   * Persist task to disk
   */
  private async persistTask(task: BMadTask): Promise<void> {
    const taskPath = path.join(this.stateDir, 'tasks', `${task.id}.json`);
    await fs.writeFile(taskPath, JSON.stringify(task, null, 2));
  }

  /**
   * Persist snapshot to disk
   */
  private async persistSnapshot(snapshot: StateSnapshot): Promise<void> {
    const snapshotPath = path.join(this.stateDir, 'snapshots', `${snapshot.id}.json`);
    
    // Convert Map to array for JSON serialization
    const serializableSnapshot = {
      ...snapshot,
      tasks: Array.from(snapshot.tasks.entries())
    };
    
    await fs.writeFile(snapshotPath, JSON.stringify(serializableSnapshot, null, 2));
  }

  /**
   * Load snapshot from disk
   */
  private async loadSnapshot(snapshotId: string): Promise<StateSnapshot | null> {
    // Check memory first
    if (this.snapshots.has(snapshotId)) {
      return this.snapshots.get(snapshotId)!;
    }

    // Try loading from disk
    try {
      const snapshotPath = path.join(this.stateDir, 'snapshots', `${snapshotId}.json`);
      const data = await fs.readFile(snapshotPath, 'utf-8');
      const serializedSnapshot = JSON.parse(data);
      
      // Convert array back to Map
      const snapshot: StateSnapshot = {
        ...serializedSnapshot,
        tasks: new Map(serializedSnapshot.tasks)
      };
      
      return snapshot;
    } catch (error) {
      return null;
    }
  }

  /**
   * Calculate checksum for snapshot
   */
  private calculateChecksum(snapshot: StateSnapshot): string {
    const data = JSON.stringify(Array.from(snapshot.tasks.entries()));
    return createHash('sha256').update(data).digest('hex');
  }

  /**
   * Deep clone task
   */
  private deepCloneTask(task: BMadTask): BMadTask {
    return JSON.parse(JSON.stringify(task));
  }

  /**
   * Check if status is critical (requires immediate persistence)
   */
  private isCriticalStatus(status: TaskStatus): boolean {
    return [
      TaskStatus.DELIVERED,
      TaskStatus.FAILED,
      TaskStatus.CANCELLED
    ].includes(status);
  }

  /**
   * Prune old snapshots
   */
  private pruneSnapshots(): void {
    if (this.snapshots.size > this.maxSnapshots) {
      // Sort by timestamp and remove oldest
      const sorted = Array.from(this.snapshots.values())
        .sort((a, b) => a.timestamp - b.timestamp);
      
      const toRemove = sorted.slice(0, sorted.length - this.maxSnapshots);
      toRemove.forEach(snapshot => {
        this.snapshots.delete(snapshot.id);
        // Also remove from disk
        const snapshotPath = path.join(this.stateDir, 'snapshots', `${snapshot.id}.json`);
        fs.unlink(snapshotPath).catch(() => {}); // Ignore errors
      });
    }
  }

  /**
   * Estimate memory usage
   */
  private estimateMemoryUsage(): number {
    // Rough estimation based on task count and average task size
    const avgTaskSize = 2048; // 2KB average per task
    const avgSnapshotSize = this.tasks.size * avgTaskSize;
    return (this.tasks.size * avgTaskSize) + (this.snapshots.size * avgSnapshotSize);
  }
}

/**
 * State statistics
 */
export interface StateStatistics {
  totalTasks: number;
  statusDistribution: Record<string, number>;
  averageComplexity: number;
  averageConfidence: number;
  snapshotCount: number;
  memoryUsage: number;
}