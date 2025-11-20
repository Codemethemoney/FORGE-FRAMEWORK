import { v4 as uuidv4 } from 'uuid';
import { BaseAgent } from '../base/base-agent';
import { AgentRole, LogLevel, Priority, } from '../types';
import { TaskExecutionError } from '../errors';
import { messageBroker } from '../communication/message-broker';
import * as crypto from 'crypto';
export class MemoryAgent extends BaseAgent {
    shortTermMemory = new Map();
    longTermMemory = new Map();
    workingMemory = new Map();
    contextSnapshots = new Map();
    accessLog = [];
    hitCount = 0;
    missCount = 0;
    evictionCount = 0;
    totalAccessTime = 0;
    accessCount = 0;
    maxShortTermSize = 50 * 1024 * 1024;
    maxLongTermSize = 200 * 1024 * 1024;
    maxWorkingSize = 10 * 1024 * 1024;
    cleanupInterval;
    compactionInterval;
    constructor(config) {
        super({
            name: config?.name || 'MemoryAgent',
            role: AgentRole.MEMORY,
            version: config?.version || '1.0.0',
            memoryLimit: 512 * 1024 * 1024,
            ...config,
        });
    }
    async onInitialize(context) {
        this.log(LogLevel.INFO, 'Initializing Memory Agent', {
            agentId: this.id,
            memoryLimits: {
                shortTerm: this.maxShortTermSize,
                longTerm: this.maxLongTermSize,
                working: this.maxWorkingSize,
            },
        });
        messageBroker.subscribe(this.id, async (message) => {
            await this.receive(message);
        });
        this.cleanupInterval = setInterval(() => {
            this.performCleanup();
        }, 5 * 60 * 1000);
        this.compactionInterval = setInterval(() => {
            this.performCompaction();
        }, 30 * 60 * 1000);
        this.registerMessageHandler('memory:store', this.handleStore.bind(this));
        this.registerMessageHandler('memory:retrieve', this.handleRetrieve.bind(this));
        this.registerMessageHandler('memory:query', this.handleQuery.bind(this));
        this.registerMessageHandler('memory:snapshot', this.handleSnapshot.bind(this));
        this.registerMessageHandler('memory:restore', this.handleRestore.bind(this));
    }
    async onStart() {
        this.log(LogLevel.INFO, 'Memory Agent started');
    }
    async onPause() {
        this.log(LogLevel.INFO, 'Memory Agent paused');
    }
    async onResume() {
        this.log(LogLevel.INFO, 'Memory Agent resumed');
    }
    async onShutdown() {
        this.log(LogLevel.INFO, 'Memory Agent shutting down');
        if (this.cleanupInterval) {
            clearInterval(this.cleanupInterval);
        }
        if (this.compactionInterval) {
            clearInterval(this.compactionInterval);
        }
        await this.persistCriticalMemory();
        this.shortTermMemory.clear();
        this.longTermMemory.clear();
        this.workingMemory.clear();
        this.contextSnapshots.clear();
        messageBroker.unsubscribe(this.id);
    }
    onCanHandle(task) {
        return task.type.startsWith('memory:') || task.type === 'context-management';
    }
    async onPlan(task) {
        const subtasks = [];
        switch (task.type) {
            case 'memory:consolidate':
                subtasks.push(this.createSubtask(task, 'memory:analyze', Priority.HIGH), this.createSubtask(task, 'memory:compact', Priority.MEDIUM), this.createSubtask(task, 'memory:optimize', Priority.LOW));
                break;
            case 'context-management':
                subtasks.push(this.createSubtask(task, 'memory:snapshot', Priority.HIGH), this.createSubtask(task, 'memory:validate', Priority.MEDIUM));
                break;
            default:
                return [task];
        }
        return subtasks;
    }
    async onExecute(task) {
        const startTime = Date.now();
        try {
            let result;
            switch (task.type) {
                case 'memory:store':
                    result = await this.storeMemory(task.payload);
                    break;
                case 'memory:retrieve':
                    result = await this.retrieveMemory(task.payload);
                    break;
                case 'memory:query': {
                    if (!this.isMemoryQuery(task.payload)) {
                        throw new TaskExecutionError('Invalid memory query payload', task.id, this.id);
                    }
                    result = await this.queryMemory(task.payload);
                    break;
                }
                case 'memory:snapshot':
                    result = await this.createSnapshot(task.payload);
                    break;
                case 'memory:restore':
                    result = await this.restoreSnapshot(task.payload);
                    break;
                case 'memory:analyze':
                    result = await this.analyzeMemory();
                    break;
                case 'memory:compact':
                    result = await this.compactMemory();
                    break;
                case 'memory:optimize':
                    result = await this.optimizeMemory();
                    break;
                default:
                    throw new Error(`Unknown memory task type: ${task.type}`);
            }
            return {
                taskId: task.id,
                success: true,
                data: result,
                duration: Date.now() - startTime,
                metrics: this.getMetrics(),
            };
        }
        catch (error) {
            this.log(LogLevel.ERROR, 'Memory task execution failed', {
                taskId: task.id,
                error: error instanceof Error ? error.message : String(error),
            });
            return {
                taskId: task.id,
                success: false,
                error: {
                    code: 'MEMORY_ERROR',
                    message: error instanceof Error ? error.message : String(error),
                    timestamp: Date.now(),
                    taskId: task.id,
                    agentId: this.id,
                    retryable: false,
                },
                duration: Date.now() - startTime,
                metrics: this.getMetrics(),
            };
        }
    }
    async onValidate(result) {
        if (!result.success) {
            return false;
        }
        if (result.data) {
            const dataWithChecksum = result.data;
            if (dataWithChecksum.checksum) {
                const calculatedChecksum = this.calculateChecksum(dataWithChecksum.value);
                return calculatedChecksum === dataWithChecksum.checksum;
            }
        }
        return true;
    }
    async onSend(message) {
        await messageBroker.send(message);
    }
    async onReceive(message) {
        this.log(LogLevel.DEBUG, 'Memory Agent received message', {
            messageId: message.id,
            from: message.from,
            type: message.type,
        });
    }
    async storeMemory(payload) {
        const entry = {
            id: uuidv4(),
            key: payload.key,
            value: payload.value,
            type: payload.type || 'working',
            agentId: payload.agentId,
            taskId: payload.taskId,
            timestamp: Date.now(),
            lastAccessed: Date.now(),
            accessCount: 0,
            ttl: payload.ttl,
            checksum: this.calculateChecksum(payload.value),
            metadata: payload.metadata || {},
        };
        const store = this.getMemoryStore(entry.type);
        await this.ensureMemoryLimit(store, entry.type);
        store.set(entry.key, entry);
        this.log(LogLevel.DEBUG, 'Stored memory entry', {
            key: entry.key,
            type: entry.type,
            size: JSON.stringify(entry.value).length,
        });
        return entry;
    }
    async retrieveMemory(payload) {
        const startTime = Date.now();
        const key = payload.key;
        const type = payload.type;
        let entry;
        if (type) {
            const store = this.getMemoryStore(type);
            entry = store.get(key);
        }
        else {
            entry = this.workingMemory.get(key) ||
                this.shortTermMemory.get(key) ||
                this.longTermMemory.get(key);
        }
        const accessTime = Date.now() - startTime;
        this.totalAccessTime += accessTime;
        this.accessCount++;
        if (entry) {
            entry.lastAccessed = Date.now();
            entry.accessCount++;
            this.accessLog.push({
                key,
                timestamp: Date.now(),
                agentId: payload.agentId,
            });
            this.hitCount++;
            if (entry.type === 'short-term' && entry.accessCount > 10) {
                await this.promoteToLongTerm(entry);
            }
            return entry;
        }
        this.missCount++;
        return null;
    }
    async queryMemory(query) {
        const results = [];
        const allStores = [this.workingMemory, this.shortTermMemory, this.longTermMemory];
        for (const store of allStores) {
            for (const entry of store.values()) {
                if (this.matchesQuery(entry, query)) {
                    results.push(entry);
                }
            }
        }
        results.sort((a, b) => b.timestamp - a.timestamp);
        if (query.limit) {
            return results.slice(0, query.limit);
        }
        return results;
    }
    async createSnapshot(payload) {
        const snapshot = {
            id: uuidv4(),
            taskId: payload.taskId,
            agentStates: new Map(),
            globalState: {},
            timestamp: Date.now(),
            checksum: '',
        };
        for (const [key, entry] of this.workingMemory) {
            if (entry.taskId === payload.taskId) {
                if (!snapshot.agentStates.has(entry.agentId)) {
                    snapshot.agentStates.set(entry.agentId, {});
                }
                snapshot.agentStates.get(entry.agentId)[key] = entry.value;
            }
        }
        for (const [key, entry] of this.shortTermMemory) {
            if (!entry.agentId || entry.agentId === 'global') {
                snapshot.globalState[key] = entry.value;
            }
        }
        snapshot.checksum = this.calculateChecksum(snapshot);
        this.contextSnapshots.set(snapshot.id, snapshot);
        this.log(LogLevel.INFO, 'Created context snapshot', {
            snapshotId: snapshot.id,
            taskId: payload.taskId,
            agentCount: snapshot.agentStates.size,
        });
        return snapshot;
    }
    async restoreSnapshot(payload) {
        const snapshot = this.contextSnapshots.get(payload.snapshotId);
        if (!snapshot) {
            throw new Error(`Snapshot ${payload.snapshotId} not found`);
        }
        const calculatedChecksum = this.calculateChecksum({
            ...snapshot,
            checksum: undefined,
        });
        if (calculatedChecksum !== snapshot.checksum) {
            throw new Error('Snapshot checksum verification failed');
        }
        for (const [key, entry] of this.workingMemory) {
            if (entry.taskId === snapshot.taskId) {
                this.workingMemory.delete(key);
            }
        }
        for (const [agentId, state] of snapshot.agentStates) {
            for (const [key, value] of Object.entries(state)) {
                await this.storeMemory({
                    key,
                    value,
                    type: 'working',
                    agentId,
                    taskId: snapshot.taskId,
                });
            }
        }
        for (const [key, value] of Object.entries(snapshot.globalState)) {
            await this.storeMemory({
                key,
                value,
                type: 'short-term',
                agentId: 'global',
            });
        }
        this.log(LogLevel.INFO, 'Restored context snapshot', {
            snapshotId: payload.snapshotId,
            taskId: snapshot.taskId,
        });
        return true;
    }
    async analyzeMemory() {
        const stats = {
            totalEntries: this.shortTermMemory.size + this.longTermMemory.size + this.workingMemory.size,
            shortTermCount: this.shortTermMemory.size,
            longTermCount: this.longTermMemory.size,
            workingCount: this.workingMemory.size,
            totalSize: this.calculateTotalSize(),
            hitRate: this.hitCount / (this.hitCount + this.missCount) || 0,
            evictionCount: this.evictionCount,
            averageAccessTime: this.accessCount > 0 ? this.totalAccessTime / this.accessCount : 0,
        };
        return stats;
    }
    async compactMemory() {
        let removed = 0;
        const merged = 0;
        const now = Date.now();
        for (const store of [this.workingMemory, this.shortTermMemory, this.longTermMemory]) {
            for (const [key, entry] of store) {
                if (entry.ttl && now - entry.timestamp > entry.ttl) {
                    store.delete(key);
                    removed++;
                }
            }
        }
        this.log(LogLevel.INFO, 'Memory compaction completed', {
            removed,
            merged,
        });
        return { removed, merged };
    }
    async optimizeMemory() {
        const optimizations = [];
        for (const [key, entry] of this.shortTermMemory) {
            if (entry.accessCount > 20) {
                this.longTermMemory.set(key, { ...entry, type: 'long-term' });
                this.shortTermMemory.delete(key);
                optimizations.push(`Promoted ${key} to long-term memory`);
            }
        }
        for (const [key, entry] of this.longTermMemory) {
            const ageInHours = (Date.now() - entry.lastAccessed) / (1000 * 60 * 60);
            if (ageInHours > 24 && entry.accessCount < 5) {
                this.shortTermMemory.set(key, { ...entry, type: 'short-term' });
                this.longTermMemory.delete(key);
                optimizations.push(`Demoted ${key} to short-term memory`);
            }
        }
        return { optimizations };
    }
    getMemoryStore(type) {
        switch (type) {
            case 'short-term':
                return this.shortTermMemory;
            case 'long-term':
                return this.longTermMemory;
            case 'working':
                return this.workingMemory;
        }
    }
    matchesQuery(entry, query) {
        if (query.agentId && entry.agentId !== query.agentId)
            return false;
        if (query.taskId && entry.taskId !== query.taskId)
            return false;
        if (query.type && entry.type !== query.type)
            return false;
        if (query.keyPattern && !entry.key.match(new RegExp(query.keyPattern)))
            return false;
        if (query.fromTimestamp && entry.timestamp < query.fromTimestamp)
            return false;
        if (query.toTimestamp && entry.timestamp > query.toTimestamp)
            return false;
        return true;
    }
    calculateChecksum(data) {
        const json = JSON.stringify(data);
        return crypto.createHash('sha256').update(json).digest('hex');
    }
    calculateTotalSize() {
        let totalSize = 0;
        for (const store of [this.workingMemory, this.shortTermMemory, this.longTermMemory]) {
            for (const entry of store.values()) {
                totalSize += JSON.stringify(entry).length;
            }
        }
        return totalSize;
    }
    async ensureMemoryLimit(store, type) {
        const maxSize = type === 'working' ? this.maxWorkingSize :
            type === 'short-term' ? this.maxShortTermSize :
                this.maxLongTermSize;
        let currentSize = 0;
        for (const entry of store.values()) {
            currentSize += JSON.stringify(entry).length;
        }
        while (currentSize > maxSize && store.size > 0) {
            let oldestKey = null;
            let oldestTime = Date.now();
            for (const [key, entry] of store) {
                if (entry.lastAccessed < oldestTime) {
                    oldestTime = entry.lastAccessed;
                    oldestKey = key;
                }
            }
            if (oldestKey) {
                const removed = store.get(oldestKey);
                if (removed) {
                    currentSize -= JSON.stringify(removed).length;
                    store.delete(oldestKey);
                    this.evictionCount++;
                }
            }
        }
    }
    async promoteToLongTerm(entry) {
        this.shortTermMemory.delete(entry.key);
        entry.type = 'long-term';
        this.longTermMemory.set(entry.key, entry);
        this.log(LogLevel.DEBUG, 'Promoted entry to long-term memory', {
            key: entry.key,
            accessCount: entry.accessCount,
        });
    }
    performCleanup() {
        const now = Date.now();
        let cleaned = 0;
        for (const store of [this.workingMemory, this.shortTermMemory, this.longTermMemory]) {
            for (const [key, entry] of store) {
                if (entry.ttl && now - entry.timestamp > entry.ttl) {
                    store.delete(key);
                    cleaned++;
                }
            }
        }
        if (this.accessLog.length > 1000) {
            this.accessLog.splice(0, this.accessLog.length - 1000);
        }
        if (cleaned > 0) {
            this.log(LogLevel.INFO, 'Memory cleanup completed', { cleaned });
        }
    }
    performCompaction() {
        this.compactMemory().catch(error => {
            this.log(LogLevel.ERROR, 'Memory compaction failed', { error });
        });
    }
    async persistCriticalMemory() {
        const criticalEntries = [];
        for (const entry of this.longTermMemory.values()) {
            if (entry.metadata.critical) {
                criticalEntries.push(entry);
            }
        }
        if (criticalEntries.length > 0) {
            this.log(LogLevel.INFO, 'Persisted critical memory entries', {
                count: criticalEntries.length,
            });
        }
    }
    createSubtask(parentTask, type, priority) {
        return {
            id: uuidv4(),
            type,
            priority,
            payload: parentTask.payload,
            context: parentTask.context,
            dependencies: [],
            timeout: parentTask.timeout,
            createdAt: Date.now(),
            parentTaskId: parentTask.id,
        };
    }
    async handleStore(message) {
        const result = await this.storeMemory(message.payload);
        await messageBroker.respond(message, result);
    }
    async handleRetrieve(message) {
        const result = await this.retrieveMemory(message.payload);
        await messageBroker.respond(message, result);
    }
    async handleQuery(message) {
        if (!this.isMemoryQuery(message.payload)) {
            throw new TaskExecutionError('Invalid memory query payload in message handler', '', this.id);
        }
        const result = await this.queryMemory(message.payload);
        await messageBroker.respond(message, result);
    }
    async handleSnapshot(message) {
        const result = await this.createSnapshot(message.payload);
        await messageBroker.respond(message, result);
    }
    async handleRestore(message) {
        const result = await this.restoreSnapshot(message.payload);
        await messageBroker.respond(message, result);
    }
    getMemoryStats() {
        return {
            totalEntries: this.shortTermMemory.size + this.longTermMemory.size + this.workingMemory.size,
            shortTermCount: this.shortTermMemory.size,
            longTermCount: this.longTermMemory.size,
            workingCount: this.workingMemory.size,
            totalSize: this.calculateTotalSize(),
            hitRate: this.hitCount / (this.hitCount + this.missCount) || 0,
            evictionCount: this.evictionCount,
            averageAccessTime: this.accessCount > 0 ? this.totalAccessTime / this.accessCount : 0,
        };
    }
    isMemoryQuery(payload) {
        if (typeof payload !== 'object' || payload === null) {
            return false;
        }
        const query = payload;
        if ('agentId' in query && typeof query.agentId !== 'string') {
            return false;
        }
        if ('taskId' in query && typeof query.taskId !== 'string') {
            return false;
        }
        if ('type' in query &&
            !['short-term', 'long-term', 'working'].includes(query.type)) {
            return false;
        }
        if ('keyPattern' in query && typeof query.keyPattern !== 'string') {
            return false;
        }
        if ('fromTimestamp' in query && typeof query.fromTimestamp !== 'number') {
            return false;
        }
        if ('toTimestamp' in query && typeof query.toTimestamp !== 'number') {
            return false;
        }
        if ('limit' in query && typeof query.limit !== 'number') {
            return false;
        }
        return true;
    }
}
