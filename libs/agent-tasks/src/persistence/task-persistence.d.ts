/**
 * @fileoverview Task Persistence Implementation
 * @module @forge/agent-tasks/persistence
 * @version 1.0.0
 *
 * Persistent storage and retrieval of tasks with backup and recovery capabilities.
 */
import { Task, TaskId, TaskPersistence, TaskStatus, TaskPriority, TaskQuery, TaskType } from '../types';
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
/**
 * File-based task persistence with indexing and backup
 */
export declare class FileBasedTaskPersistence implements TaskPersistence {
    private options;
    private metadata;
    private indices;
    private isInitialized;
    constructor(options?: Partial<StorageOptions>);
    /**
     * Initialize storage
     */
    initialize(): Promise<void>;
    /**
     * Save a task
     */
    save(task: Task): Promise<void>;
    /**
     * Load a task
     */
    load(taskId: TaskId): Promise<Task | null>;
    /**
     * Update a task
     */
    update(taskId: TaskId, updates: Partial<Task>): Promise<boolean>;
    /**
     * Delete a task
     */
    delete(taskId: TaskId): Promise<boolean>;
    /**
     * Find tasks by status
     */
    findByStatus(status: TaskStatus): Promise<Task[]>;
    /**
     * Find tasks by priority
     */
    findByPriority(priority: TaskPriority): Promise<Task[]>;
    /**
     * Find tasks by tags
     */
    findByTags(tags: string[]): Promise<Task[]>;
    /**
     * Search tasks
     */
    search(query: TaskQuery): Promise<Task[]>;
    /**
     * Create backup
     */
    createBackup(): Promise<string>;
    /**
     * Restore backup
     */
    restoreBackup(backupId: string): Promise<boolean>;
    /**
     * List backups
     */
    listBackups(): Promise<Array<{
        id: string;
        created: Date;
        taskCount: number;
    }>>;
    /**
     * Get storage statistics
     */
    getStatistics(): Promise<{
        totalTasks: number;
        byStatus: Map<TaskStatus, number>;
        byPriority: Map<TaskPriority, number>;
        byType: Map<TaskType, number>;
        storageSize: number;
        oldestTask?: Date;
        newestTask?: Date;
    }>;
    /**
     * Clear all tasks
     */
    clear(): Promise<void>;
    /**
     * Ensure directories exist
     */
    private ensureDirectories;
    /**
     * Ensure initialized
     */
    private ensureInitialized;
    /**
     * Load index
     */
    private loadIndex;
    /**
     * Save index
     */
    private saveIndex;
    /**
     * Get task file path
     */
    private getTaskFilePath;
    /**
     * Serialize task
     */
    private serializeTask;
    /**
     * Deserialize task
     */
    private deserializeTask;
    /**
     * Clean old backups
     */
    private cleanOldBackups;
}
/**
 * In-memory task persistence for testing
 */
export declare class InMemoryTaskPersistence implements TaskPersistence {
    private tasks;
    private backups;
    constructor();
    save(task: Task): Promise<void>;
    load(taskId: TaskId): Promise<Task | null>;
    update(taskId: TaskId, updates: Partial<Task>): Promise<boolean>;
    delete(taskId: TaskId): Promise<boolean>;
    findByStatus(status: TaskStatus): Promise<Task[]>;
    findByPriority(priority: TaskPriority): Promise<Task[]>;
    findByTags(tags: string[]): Promise<Task[]>;
    search(query: TaskQuery): Promise<Task[]>;
    createBackup(): Promise<string>;
    restoreBackup(backupId: string): Promise<boolean>;
}
export { StorageOptions, TaskIndex, StorageMetadata, InMemoryTaskPersistence };
//# sourceMappingURL=task-persistence.d.ts.map