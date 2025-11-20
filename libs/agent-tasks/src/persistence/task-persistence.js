"use strict";
/**
 * @fileoverview Task Persistence Implementation
 * @module @forge/agent-tasks/persistence
 * @version 1.0.0
 *
 * Persistent storage and retrieval of tasks with backup and recovery capabilities.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.InMemoryTaskPersistence = exports.FileBasedTaskPersistence = void 0;
const fs_1 = require("fs");
const path = __importStar(require("path"));
const crypto_1 = require("crypto");
const types_1 = require("../types");
// ============================================================================
// Task Persistence Implementation
// ============================================================================
/**
 * File-based task persistence with indexing and backup
 */
class FileBasedTaskPersistence {
    options;
    metadata;
    indices;
    isInitialized;
    constructor(options) {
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
    async initialize() {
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
    async save(task) {
        await this.ensureInitialized();
        const index = {
            id: task.metadata.id,
            name: task.metadata.name,
            status: types_1.TaskStatus.CREATED,
            priority: task.metadata.priority,
            type: task.metadata.type,
            tags: task.metadata.tags || [],
            createdAt: task.metadata.createdAt,
            updatedAt: task.metadata.updatedAt,
            filePath: this.getTaskFilePath(task.metadata.id)
        };
        // Save task data
        const taskData = await this.serializeTask(task);
        await fs_1.promises.writeFile(index.filePath, taskData, 'utf-8');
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
    async load(taskId) {
        await this.ensureInitialized();
        const index = this.indices.get(taskId);
        if (!index) {
            return null;
        }
        try {
            const taskData = await fs_1.promises.readFile(index.filePath, 'utf-8');
            return await this.deserializeTask(taskData);
        }
        catch (error) {
            console.error(`Failed to load task ${taskId}:`, error);
            return null;
        }
    }
    /**
     * Update a task
     */
    async update(taskId, updates) {
        await this.ensureInitialized();
        const task = await this.load(taskId);
        if (!task) {
            return false;
        }
        // Merge updates
        const updatedTask = {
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
    async delete(taskId) {
        await this.ensureInitialized();
        const index = this.indices.get(taskId);
        if (!index) {
            return false;
        }
        try {
            // Delete file
            await fs_1.promises.unlink(index.filePath);
            // Remove from index
            this.indices.delete(taskId);
            this.metadata.indices = Array.from(this.indices.values());
            this.metadata.taskCount = this.indices.size;
            this.metadata.lastModified = new Date();
            // Save index
            await this.saveIndex();
            return true;
        }
        catch (error) {
            console.error(`Failed to delete task ${taskId}:`, error);
            return false;
        }
    }
    /**
     * Find tasks by status
     */
    async findByStatus(status) {
        await this.ensureInitialized();
        const tasks = [];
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
    async findByPriority(priority) {
        await this.ensureInitialized();
        const tasks = [];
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
    async findByTags(tags) {
        await this.ensureInitialized();
        const tasks = [];
        const indices = Array.from(this.indices.values())
            .filter(index => tags.some(tag => index.tags.includes(tag)));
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
    async search(query) {
        await this.ensureInitialized();
        let indices = Array.from(this.indices.values());
        // Apply filters
        if (query.status) {
            const statuses = Array.isArray(query.status) ? query.status : [query.status];
            indices = indices.filter(index => statuses.includes(index.status));
        }
        if (query.priority) {
            const priorities = Array.isArray(query.priority) ? query.priority : [query.priority];
            indices = indices.filter(index => priorities.includes(index.priority));
        }
        if (query.type) {
            const types = Array.isArray(query.type) ? query.type : [query.type];
            indices = indices.filter(index => types.includes(index.type));
        }
        if (query.tags && query.tags.length > 0) {
            indices = indices.filter(index => query.tags.some(tag => index.tags.includes(tag)));
        }
        if (query.createdAfter) {
            indices = indices.filter(index => index.createdAt >= query.createdAfter);
        }
        if (query.createdBefore) {
            indices = indices.filter(index => index.createdAt <= query.createdBefore);
        }
        if (query.namePattern) {
            const pattern = new RegExp(query.namePattern, 'i');
            indices = indices.filter(index => pattern.test(index.name));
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
        const tasks = [];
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
    async createBackup() {
        await this.ensureInitialized();
        const backupId = `backup-${Date.now()}-${(0, crypto_1.randomUUID)()}`;
        const backupPath = path.join(this.options.backupDir, backupId);
        try {
            // Create backup directory
            await fs_1.promises.mkdir(backupPath, { recursive: true });
            // Copy all task files
            const files = await fs_1.promises.readdir(this.options.dataDir);
            for (const file of files) {
                if (file.endsWith('.json')) {
                    const srcPath = path.join(this.options.dataDir, file);
                    const destPath = path.join(backupPath, file);
                    await fs_1.promises.copyFile(srcPath, destPath);
                }
            }
            // Create backup metadata
            const backupMetadata = {
                id: backupId,
                created: new Date(),
                taskCount: this.indices.size,
                version: this.metadata.version
            };
            await fs_1.promises.writeFile(path.join(backupPath, 'backup.json'), JSON.stringify(backupMetadata, null, 2), 'utf-8');
            // Clean old backups
            await this.cleanOldBackups();
            return backupId;
        }
        catch (error) {
            console.error(`Failed to create backup:`, error);
            throw error;
        }
    }
    /**
     * Restore backup
     */
    async restoreBackup(backupId) {
        const backupPath = path.join(this.options.backupDir, backupId);
        try {
            // Check if backup exists
            await fs_1.promises.access(backupPath);
            // Clear current data
            const files = await fs_1.promises.readdir(this.options.dataDir);
            for (const file of files) {
                if (file.endsWith('.json')) {
                    await fs_1.promises.unlink(path.join(this.options.dataDir, file));
                }
            }
            // Restore files from backup
            const backupFiles = await fs_1.promises.readdir(backupPath);
            for (const file of backupFiles) {
                if (file.endsWith('.json') && file !== 'backup.json') {
                    const srcPath = path.join(backupPath, file);
                    const destPath = path.join(this.options.dataDir, file);
                    await fs_1.promises.copyFile(srcPath, destPath);
                }
            }
            // Reload index
            await this.loadIndex();
            return true;
        }
        catch (error) {
            console.error(`Failed to restore backup ${backupId}:`, error);
            return false;
        }
    }
    /**
     * List backups
     */
    async listBackups() {
        try {
            const backupDirs = await fs_1.promises.readdir(this.options.backupDir);
            const backups = [];
            for (const dir of backupDirs) {
                if (dir.startsWith('backup-')) {
                    const metadataPath = path.join(this.options.backupDir, dir, 'backup.json');
                    try {
                        const data = await fs_1.promises.readFile(metadataPath, 'utf-8');
                        const metadata = JSON.parse(data);
                        backups.push({
                            id: metadata.id,
                            created: new Date(metadata.created),
                            taskCount: metadata.taskCount
                        });
                    }
                    catch {
                        // Ignore invalid backups
                    }
                }
            }
            return backups.sort((a, b) => b.created.getTime() - a.created.getTime());
        }
        catch (error) {
            console.error('Failed to list backups:', error);
            return [];
        }
    }
    /**
     * Get storage statistics
     */
    async getStatistics() {
        await this.ensureInitialized();
        const byStatus = new Map();
        const byPriority = new Map();
        const byType = new Map();
        let oldestTask;
        let newestTask;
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
        const files = await fs_1.promises.readdir(this.options.dataDir);
        for (const file of files) {
            const stats = await fs_1.promises.stat(path.join(this.options.dataDir, file));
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
    async clear() {
        await this.ensureInitialized();
        // Delete all task files
        const files = await fs_1.promises.readdir(this.options.dataDir);
        for (const file of files) {
            if (file.endsWith('.json') && file !== this.options.indexFile) {
                await fs_1.promises.unlink(path.join(this.options.dataDir, file));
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
    async ensureDirectories() {
        await fs_1.promises.mkdir(this.options.dataDir, { recursive: true });
        await fs_1.promises.mkdir(this.options.backupDir, { recursive: true });
    }
    /**
     * Ensure initialized
     */
    async ensureInitialized() {
        if (!this.isInitialized) {
            await this.initialize();
        }
    }
    /**
     * Load index
     */
    async loadIndex() {
        const indexPath = path.join(this.options.dataDir, this.options.indexFile);
        try {
            const data = await fs_1.promises.readFile(indexPath, 'utf-8');
            this.metadata = JSON.parse(data);
            // Rebuild indices map
            this.indices.clear();
            for (const index of this.metadata.indices) {
                // Convert dates
                index.createdAt = new Date(index.createdAt);
                index.updatedAt = new Date(index.updatedAt);
                this.indices.set(index.id, index);
            }
        }
        catch (error) {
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
    async saveIndex() {
        const indexPath = path.join(this.options.dataDir, this.options.indexFile);
        await fs_1.promises.writeFile(indexPath, JSON.stringify(this.metadata, null, 2), 'utf-8');
    }
    /**
     * Get task file path
     */
    getTaskFilePath(taskId) {
        return path.join(this.options.dataDir, `task-${taskId}.json`);
    }
    /**
     * Serialize task
     */
    async serializeTask(task) {
        // Convert functions to strings for serialization
        const serializable = {
            ...task,
            handler: task.handler ? task.handler.toString() : undefined,
            validators: task.validators?.map(v => v.toString()),
            transformers: task.transformers?.map(t => t.toString()),
            hooks: task.hooks ? Object.fromEntries(Object.entries(task.hooks).map(([key, value]) => [
                key,
                value ? value.toString() : undefined
            ])) : undefined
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
    async deserializeTask(data) {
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
    async cleanOldBackups() {
        const backups = await this.listBackups();
        if (backups.length > this.options.maxBackups) {
            const toDelete = backups.slice(this.options.maxBackups);
            for (const backup of toDelete) {
                const backupPath = path.join(this.options.backupDir, backup.id);
                try {
                    await fs_1.promises.rm(backupPath, { recursive: true, force: true });
                }
                catch (error) {
                    console.error(`Failed to delete old backup ${backup.id}:`, error);
                }
            }
        }
    }
}
exports.FileBasedTaskPersistence = FileBasedTaskPersistence;
// ============================================================================
// In-Memory Persistence (for testing)
// ============================================================================
/**
 * In-memory task persistence for testing
 */
class InMemoryTaskPersistence {
    tasks;
    backups;
    constructor() {
        this.tasks = new Map();
        this.backups = new Map();
    }
    async save(task) {
        this.tasks.set(task.metadata.id, { ...task });
    }
    async load(taskId) {
        const task = this.tasks.get(taskId);
        return task ? { ...task } : null;
    }
    async update(taskId, updates) {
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
    async delete(taskId) {
        return this.tasks.delete(taskId);
    }
    async findByStatus(status) {
        return Array.from(this.tasks.values())
            .filter(task => task.metadata.status === status);
    }
    async findByPriority(priority) {
        return Array.from(this.tasks.values())
            .filter(task => task.metadata.priority === priority);
    }
    async findByTags(tags) {
        return Array.from(this.tasks.values())
            .filter(task => tags.some(tag => task.metadata.tags?.includes(tag)));
    }
    async search(query) {
        let tasks = Array.from(this.tasks.values());
        // Apply filters (simplified)
        if (query.status) {
            const statuses = Array.isArray(query.status) ? query.status : [query.status];
            tasks = tasks.filter(task => statuses.includes(task.metadata.status || types_1.TaskStatus.CREATED));
        }
        // Apply sorting
        if (query.sortBy === 'createdAt') {
            tasks.sort((a, b) => a.metadata.createdAt.getTime() - b.metadata.createdAt.getTime());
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
    async createBackup() {
        const backupId = `backup-${Date.now()}`;
        this.backups.set(backupId, new Map(this.tasks));
        return backupId;
    }
    async restoreBackup(backupId) {
        const backup = this.backups.get(backupId);
        if (!backup) {
            return false;
        }
        this.tasks = new Map(backup);
        return true;
    }
}
exports.InMemoryTaskPersistence = InMemoryTaskPersistence;
//# sourceMappingURL=task-persistence.js.map