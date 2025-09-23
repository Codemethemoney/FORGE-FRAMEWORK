/**
 * @fileoverview Task Persistence Implementation
 * @module @forge/agent-tasks/persistence
 * @version 1.0.0
 * 
 * Persistent storage and retrieval of tasks with backup and recovery capabilities.
 */

import { promises as fs } from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';
import {
  Task,
  TaskId,
  TaskPersistence,
  TaskStatus,
  TaskPriority,
  TaskQuery,
  TaskType
} from '../types';

// ============================================================================
// Storage Interfaces
// ============================================================================

interface StorageOptions {
  dataDir: string;
  backupDir: string;
  indexFile: string;
  compression: boolean;
  encryption: boolean;
  maxBackups: number;
}

interface TaskIndex {
  id: TaskId;
  name: string;
  status: TaskStatus;
  priority: TaskPriority;
  type: TaskType;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
  filePath: string;
}

interface StorageMetadata {
  version: string;
  created: Date;
  lastModified: Date;
  taskCount: number;
  indices: TaskIndex[];
}

// ============================================================================
// Task Persistence Implementation
// ============================================================================

/**
 * File-based task persistence with indexing and backup
 */
export class FileBasedTaskPersistence implements TaskPersistence {
  private options: StorageOptions;
  private metadata: StorageMetadata;
  private indices: Map<TaskId, TaskIndex>;
  private isInitialized: boolean;

  constructor(options?: Partial<StorageOptions>) {
    this.options = {
      dataDir: options?.dataDir || './data/tasks',
      backupDir: options?.backupDir || './data/backups',
      indexFile: options?.indexFile || 'index.json',
      compression: options?.compression ?? false,
      encryption: options?.encryption ?? false,
      maxBackups: options?.maxBackups || 10
    };

    this.metadata = {
      version: '1.0.0',
      created: new Date(),
      lastModified: new Date(),
      taskCount: 0,
      indices: []
    };

    this.indices = new Map();
    this.isInitialized = false;
  }

  /**
   * Initialize storage
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    // Create directories if they don't exist
    await this.ensureDirectories();

    // Load index
    await this.loadIndex();

    this.isInitialized = true;
  }

  /**
   * Save a task
   */
  async save(task: Task): Promise<void> {
    await this.ensureInitialized();

    const index: TaskIndex = {
      id: task.metadata.id,
      name: task.metadata.name,
      status: TaskStatus.CREATED,
      priority: task.metadata.priority,
      type: task.metadata.type,
      tags: task.metadata.tags || [],
      createdAt: task.metadata.createdAt,
      updatedAt: task.metadata.updatedAt,
      filePath: this.getTaskFilePath(task.metadata.id)
    };

    // Save task data
    const taskData = await this.serializeTask(task);
    await fs.writeFile(index.filePath, taskData, 'utf-8');

    // Update index
    this.indices.set(task.metadata.id, index);
    this.metadata.indices = Array.from(this.indices.values());
    this.metadata.taskCount = this.indices.size;
    this.metadata.lastModified = new Date();

    // Save index
    await this.saveIndex();
  }

  /**
   * Load a task
   */
  async load(taskId: TaskId): Promise<Task | null> {
    await this.ensureInitialized();

    const index = this.indices.get(taskId);
    if (!index) {
      return null;
    }

    try {
      const taskData = await fs.readFile(index.filePath, 'utf-8');
      return await this.deserializeTask(taskData);
    } catch (error) {
      console.error(`Failed to load task ${taskId}:`, error);
      return null;
    }
  }

  /**
   * Update a task
   */
  async update(taskId: TaskId, updates: Partial<Task>): Promise<boolean> {
    await this.ensureInitialized();

    const task = await this.load(taskId);
    if (!task) {
      return false;
    }

    // Merge updates
    const updatedTask: Task = {
      ...task,
      ...updates,
      metadata: {
        ...task.metadata,
        ...(updates.metadata || {}),
        updatedAt: new Date()
      }
    };

    // Save updated task
    await this.save(updatedTask);
    return true;
  }

  /**
   * Delete a task
   */
  async delete(taskId: TaskId): Promise<boolean> {
    await this.ensureInitialized();

    const index = this.indices.get(taskId);
    if (!index) {
      return false;
    }

    try {
      // Delete file
      await fs.unlink(index.filePath);

      // Remove from index
      this.indices.delete(taskId);
      this.metadata.indices = Array.from(this.indices.values());
      this.metadata.taskCount = this.indices.size;
      this.metadata.lastModified = new Date();

      // Save index
      await this.saveIndex();

      return true;
    } catch (error) {
      console.error(`Failed to delete task ${taskId}:`, error);
      return false;
    }
  }

  /**
   * Find tasks by status
   */
  async findByStatus(status: TaskStatus): Promise<Task[]> {
    await this.ensureInitialized();

    const tasks: Task[] = [];
    const indices = Array.from(this.indices.values())
      .filter(index => index.status === status);

    for (const index of indices) {
      const task = await this.load(index.id);
      if (task) {
        tasks.push(task);
      }
    }

    return tasks;
  }

  /**
   * Find tasks by priority
   */
  async findByPriority(priority: TaskPriority): Promise<Task[]> {
    await this.ensureInitialized();

    const tasks: Task[] = [];
    const indices = Array.from(this.indices.values())
      .filter(index => index.priority === priority);

    for (const index of indices) {
      const task = await this.load(index.id);
      if (task) {
        tasks.push(task);
      }
    }

    return tasks;
  }

  /**
   * Find tasks by tags
   */
  async findByTags(tags: string[]): Promise<Task[]> {
    await this.ensureInitialized();

    const tasks: Task[] = [];
    const indices = Array.from(this.indices.values())
      .filter(index => 
        tags.some(tag => index.tags.includes(tag))
      );

    for (const index of indices) {
      const task = await this.load(index.id);
      if (task) {
        tasks.push(task);
      }
    }

    return tasks;
  }

  /**
   * Search tasks
   */
  async search(query: TaskQuery): Promise<Task[]> {
    await this.ensureInitialized();

    let indices = Array.from(this.indices.values());

    // Apply filters
    if (query.status) {
      const statuses = Array.isArray(query.status) ? query.status : [query.status];
      indices = indices.filter(index => 
        statuses.includes(index.status)
      );
    }

    if (query.priority) {
      const priorities = Array.isArray(query.priority) ? query.priority : [query.priority];
      indices = indices.filter(index => 
        priorities.includes(index.priority)
      );
    }

    if (query.type) {
      const types = Array.isArray(query.type) ? query.type : [query.type];
      indices = indices.filter(index => 
        types.includes(index.type)
      );
    }

    if (query.tags && query.tags.length > 0) {
      indices = indices.filter(index => 
        query.tags!.some(tag => index.tags.includes(tag))
      );
    }

    if (query.createdAfter) {
      indices = indices.filter(index => 
        index.createdAt >= query.createdAfter!
      );
    }

    if (query.createdBefore) {
      indices = indices.filter(index => 
        index.createdAt <= query.createdBefore!
      );
    }

    if (query.namePattern) {
      const pattern = new RegExp(query.namePattern, 'i');
      indices = indices.filter(index => 
        pattern.test(index.name)
      );
    }

    // Sort
    if (query.sortBy) {
      indices.sort((a, b) => {
        let comparison = 0;
        
        switch (query.sortBy) {
          case 'createdAt':
            comparison = a.createdAt.getTime() - b.createdAt.getTime();
            break;
          case 'updatedAt':
            comparison = a.updatedAt.getTime() - b.updatedAt.getTime();
            break;
          case 'priority':
            comparison = a.priority - b.priority;
            break;
          case 'name':
            comparison = a.name.localeCompare(b.name);
            break;
        }

        return query.sortOrder === 'desc' ? -comparison : comparison;
      });
    }

    // Apply pagination
    if (query.offset) {
      indices = indices.slice(query.offset);
    }

    if (query.limit) {
      indices = indices.slice(0, query.limit);
    }

    // Load tasks
    const tasks: Task[] = [];
    for (const index of indices) {
      const task = await this.load(index.id);
      if (task) {
        tasks.push(task);
      }
    }

    return tasks;
  }

  /**
   * Create backup
   */
  async createBackup(): Promise<string> {
    await this.ensureInitialized();

    const backupId = `backup-${Date.now()}-${randomUUID()}`;
    const backupPath = path.join(this.options.backupDir, backupId);

    try {
      // Create backup directory
      await fs.mkdir(backupPath, { recursive: true });

      // Copy all task files
      const files = await fs.readdir(this.options.dataDir);
      for (const file of files) {
        if (file.endsWith('.json')) {
          const srcPath = path.join(this.options.dataDir, file);
          const destPath = path.join(backupPath, file);
          await fs.copyFile(srcPath, destPath);
        }
      }

      // Create backup metadata
      const backupMetadata = {
        id: backupId,
        created: new Date(),
        taskCount: this.indices.size,
        version: this.metadata.version
      };

      await fs.writeFile(
        path.join(backupPath, 'backup.json'),
        JSON.stringify(backupMetadata, null, 2),
        'utf-8'
      );

      // Clean old backups
      await this.cleanOldBackups();

      return backupId;
    } catch (error) {
      console.error(`Failed to create backup:`, error);
      throw error;
    }
  }

  /**
   * Restore backup
   */
  async restoreBackup(backupId: string): Promise<boolean> {
    const backupPath = path.join(this.options.backupDir, backupId);

    try {
      // Check if backup exists
      await fs.access(backupPath);

      // Clear current data
      const files = await fs.readdir(this.options.dataDir);
      for (const file of files) {
        if (file.endsWith('.json')) {
          await fs.unlink(path.join(this.options.dataDir, file));
        }
      }

      // Restore files from backup
      const backupFiles = await fs.readdir(backupPath);
      for (const file of backupFiles) {
        if (file.endsWith('.json') && file !== 'backup.json') {
          const srcPath = path.join(backupPath, file);
          const destPath = path.join(this.options.dataDir, file);
          await fs.copyFile(srcPath, destPath);
        }
      }

      // Reload index
      await this.loadIndex();

      return true;
    } catch (error) {
      console.error(`Failed to restore backup ${backupId}:`, error);
      return false;
    }
  }

  /**
   * List backups
   */
  async listBackups(): Promise<Array<{
    id: string;
    created: Date;
    taskCount: number;
  }>> {
    try {
      const backupDirs = await fs.readdir(this.options.backupDir);
      const backups = [];

      for (const dir of backupDirs) {
        if (dir.startsWith('backup-')) {
          const metadataPath = path.join(this.options.backupDir, dir, 'backup.json');
          try {
            const data = await fs.readFile(metadataPath, 'utf-8');
            const metadata = JSON.parse(data);
            backups.push({
              id: metadata.id,
              created: new Date(metadata.created),
              taskCount: metadata.taskCount
            });
          } catch {
            // Ignore invalid backups
          }
        }
      }

      return backups.sort((a, b) => b.created.getTime() - a.created.getTime());
    } catch (error) {
      console.error('Failed to list backups:', error);
      return [];
    }
  }

  /**
   * Get storage statistics
   */
  async getStatistics(): Promise<{
    totalTasks: number;
    byStatus: Map<TaskStatus, number>;
    byPriority: Map<TaskPriority, number>;
    byType: Map<TaskType, number>;
    storageSize: number;
    oldestTask?: Date;
    newestTask?: Date;
  }> {
    await this.ensureInitialized();

    const byStatus = new Map<TaskStatus, number>();
    const byPriority = new Map<TaskPriority, number>();
    const byType = new Map<TaskType, number>();
    let oldestTask: Date | undefined;
    let newestTask: Date | undefined;

    for (const index of this.indices.values()) {
      // Count by status
      byStatus.set(index.status, (byStatus.get(index.status) || 0) + 1);
      
      // Count by priority
      byPriority.set(index.priority, (byPriority.get(index.priority) || 0) + 1);
      
      // Count by type
      byType.set(index.type, (byType.get(index.type) || 0) + 1);

      // Track oldest and newest
      if (!oldestTask || index.createdAt < oldestTask) {
        oldestTask = index.createdAt;
      }
      if (!newestTask || index.createdAt > newestTask) {
        newestTask = index.createdAt;
      }
    }

    // Calculate storage size
    let storageSize = 0;
    const files = await fs.readdir(this.options.dataDir);
    for (const file of files) {
      const stats = await fs.stat(path.join(this.options.dataDir, file));
      storageSize += stats.size;
    }

    return {
      totalTasks: this.indices.size,
      byStatus,
      byPriority,
      byType,
      storageSize,
      oldestTask,
      newestTask
    };
  }

  /**
   * Clear all tasks
   */
  async clear(): Promise<void> {
    await this.ensureInitialized();

    // Delete all task files
    const files = await fs.readdir(this.options.dataDir);
    for (const file of files) {
      if (file.endsWith('.json') && file !== this.options.indexFile) {
        await fs.unlink(path.join(this.options.dataDir, file));
      }
    }

    // Clear indices
    this.indices.clear();
    this.metadata.indices = [];
    this.metadata.taskCount = 0;
    this.metadata.lastModified = new Date();

    // Save empty index
    await this.saveIndex();
  }

  /**
   * Ensure directories exist
   */
  private async ensureDirectories(): Promise<void> {
    await fs.mkdir(this.options.dataDir, { recursive: true });
    await fs.mkdir(this.options.backupDir, { recursive: true });
  }

  /**
   * Ensure initialized
   */
  private async ensureInitialized(): Promise<void> {
    if (!this.isInitialized) {
      await this.initialize();
    }
  }

  /**
   * Load index
   */
  private async loadIndex(): Promise<void> {
    const indexPath = path.join(this.options.dataDir, this.options.indexFile);

    try {
      const data = await fs.readFile(indexPath, 'utf-8');
      this.metadata = JSON.parse(data);
      
      // Rebuild indices map
      this.indices.clear();
      for (const index of this.metadata.indices) {
        // Convert dates
        index.createdAt = new Date(index.createdAt);
        index.updatedAt = new Date(index.updatedAt);
        this.indices.set(index.id, index);
      }
    } catch (error) {
      // Index doesn't exist or is corrupted, start fresh
      console.log('Creating new index');
      this.metadata = {
        version: '1.0.0',
        created: new Date(),
        lastModified: new Date(),
        taskCount: 0,
        indices: []
      };
      this.indices.clear();
    }
  }

  /**
   * Save index
   */
  private async saveIndex(): Promise<void> {
    const indexPath = path.join(this.options.dataDir, this.options.indexFile);
    await fs.writeFile(
      indexPath,
      JSON.stringify(this.metadata, null, 2),
      'utf-8'
    );
  }

  /**
   * Get task file path
   */
  private getTaskFilePath(taskId: TaskId): string {
    return path.join(this.options.dataDir, `task-${taskId}.json`);
  }

  /**
   * Serialize task
   */
  private async serializeTask(task: Task): Promise<string> {
    // Convert functions to strings for serialization
    const serializable = {
      ...task,
      handler: task.handler ? task.handler.toString() : undefined,
      validators: task.validators?.map(v => v.toString()),
      transformers: task.transformers?.map(t => t.toString()),
      hooks: task.hooks ? Object.fromEntries(
        Object.entries(task.hooks).map(([key, value]) => [
          key,
          value ? value.toString() : undefined
        ])
      ) : undefined
    };

    const json = JSON.stringify(serializable, null, 2);

    if (this.options.compression) {
      // Would implement compression here
      return json;
    }

    if (this.options.encryption) {
      // Would implement encryption here
      return json;
    }

    return json;
  }

  /**
   * Deserialize task
   */
  private async deserializeTask(data: string): Promise<Task> {
    let json = data;

    if (this.options.encryption) {
      // Would implement decryption here
    }

    if (this.options.compression) {
      // Would implement decompression here
    }

    const parsed = JSON.parse(json);

    // Convert date strings back to Date objects
    parsed.metadata.createdAt = new Date(parsed.metadata.createdAt);
    parsed.metadata.updatedAt = new Date(parsed.metadata.updatedAt);

    // Note: Functions cannot be properly deserialized from JSON
    // In a real implementation, you'd need a different strategy
    // for persisting handlers, validators, etc.

    return parsed;
  }

  /**
   * Clean old backups
   */
  private async cleanOldBackups(): Promise<void> {
    const backups = await this.listBackups();

    if (backups.length > this.options.maxBackups) {
      const toDelete = backups.slice(this.options.maxBackups);
      
      for (const backup of toDelete) {
        const backupPath = path.join(this.options.backupDir, backup.id);
        try {
          await fs.rm(backupPath, { recursive: true, force: true });
        } catch (error) {
          console.error(`Failed to delete old backup ${backup.id}:`, error);
        }
      }
    }
  }
}

// ============================================================================
// In-Memory Persistence (for testing)
// ============================================================================

/**
 * In-memory task persistence for testing
 */
export class InMemoryTaskPersistence implements TaskPersistence {
  private tasks: Map<TaskId, Task>;
  private backups: Map<string, Map<TaskId, Task>>;

  constructor() {
    this.tasks = new Map();
    this.backups = new Map();
  }

  async save(task: Task): Promise<void> {
    this.tasks.set(task.metadata.id, { ...task });
  }

  async load(taskId: TaskId): Promise<Task | null> {
    const task = this.tasks.get(taskId);
    return task ? { ...task } : null;
  }

  async update(taskId: TaskId, updates: Partial<Task>): Promise<boolean> {
    const task = this.tasks.get(taskId);
    if (!task) {
      return false;
    }

    const updated = {
      ...task,
      ...updates,
      metadata: {
        ...task.metadata,
        ...(updates.metadata || {}),
        updatedAt: new Date()
      }
    };

    this.tasks.set(taskId, updated);
    return true;
  }

  async delete(taskId: TaskId): Promise<boolean> {
    return this.tasks.delete(taskId);
  }

  async findByStatus(status: TaskStatus): Promise<Task[]> {
    return Array.from(this.tasks.values())
      .filter(task => task.metadata.status === status);
  }

  async findByPriority(priority: TaskPriority): Promise<Task[]> {
    return Array.from(this.tasks.values())
      .filter(task => task.metadata.priority === priority);
  }

  async findByTags(tags: string[]): Promise<Task[]> {
    return Array.from(this.tasks.values())
      .filter(task => 
        tags.some(tag => task.metadata.tags?.includes(tag))
      );
  }

  async search(query: TaskQuery): Promise<Task[]> {
    let tasks = Array.from(this.tasks.values());

    // Apply filters (simplified)
    if (query.status) {
      const statuses = Array.isArray(query.status) ? query.status : [query.status];
      tasks = tasks.filter(task => 
        statuses.includes(task.metadata.status || TaskStatus.CREATED)
      );
    }

    // Apply sorting
    if (query.sortBy === 'createdAt') {
      tasks.sort((a, b) => 
        a.metadata.createdAt.getTime() - b.metadata.createdAt.getTime()
      );
    }

    if (query.sortOrder === 'desc') {
      tasks.reverse();
    }

    // Apply pagination
    if (query.offset) {
      tasks = tasks.slice(query.offset);
    }

    if (query.limit) {
      tasks = tasks.slice(0, query.limit);
    }

    return tasks;
  }

  async createBackup(): Promise<string> {
    const backupId = `backup-${Date.now()}`;
    this.backups.set(backupId, new Map(this.tasks));
    return backupId;
  }

  async restoreBackup(backupId: string): Promise<boolean> {
    const backup = this.backups.get(backupId);
    if (!backup) {
      return false;
    }

    this.tasks = new Map(backup);
    return true;
  }
}

// ============================================================================
// Export
// ============================================================================

export {
  StorageOptions,
  TaskIndex,
  StorageMetadata,
  InMemoryTaskPersistence
};
