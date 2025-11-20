import { v4 as uuidv4 } from 'uuid';
import { BaseAgent } from '../base/base-agent';
import { AgentRole, LogLevel, Priority, } from '../types';
import { TaskExecutionError } from '../errors';
import { messageBroker } from '../communication/message-broker';
import * as crypto from 'crypto';
export class ProvenanceAgent extends BaseAgent {
    provenanceRecords = new Map();
    lineageGraph = new Map();
    auditTrail = [];
    entityIndex = new Map();
    agentIndex = new Map();
    signingKey;
    verificationKey;
    recordCount = 0;
    verificationCount = 0;
    queryCount = 0;
    archiveInterval;
    constructor(config) {
        super({
            name: config?.name || 'ProvenanceAgent',
            role: AgentRole.PROVENANCE,
            version: config?.version || '1.0.0',
            memoryLimit: 256 * 1024 * 1024,
            ...config,
        });
        this.signingKey = crypto.randomBytes(32).toString('hex');
        this.verificationKey = crypto.randomBytes(32).toString('hex');
    }
    async onInitialize(context) {
        this.log(LogLevel.INFO, 'Initializing Provenance Agent', {
            agentId: this.id,
        });
        messageBroker.subscribe(this.id, async (message) => {
            await this.receive(message);
        });
        this.archiveInterval = setInterval(() => {
            this.archiveOldRecords();
        }, 60 * 60 * 1000);
        this.registerMessageHandler('provenance:track', this.handleTrack.bind(this));
        this.registerMessageHandler('provenance:query', this.handleQuery.bind(this));
        this.registerMessageHandler('provenance:verify', this.handleVerify.bind(this));
        this.registerMessageHandler('provenance:lineage', this.handleLineage.bind(this));
        this.registerMessageHandler('provenance:audit', this.handleAudit.bind(this));
    }
    async onStart() {
        this.log(LogLevel.INFO, 'Provenance Agent started');
        await this.createGenesisRecord();
    }
    async onPause() {
        this.log(LogLevel.INFO, 'Provenance Agent paused');
    }
    async onResume() {
        this.log(LogLevel.INFO, 'Provenance Agent resumed');
    }
    async onShutdown() {
        this.log(LogLevel.INFO, 'Provenance Agent shutting down');
        if (this.archiveInterval) {
            clearInterval(this.archiveInterval);
        }
        await this.archiveAllRecords();
        this.provenanceRecords.clear();
        this.lineageGraph.clear();
        this.auditTrail.length = 0;
        this.entityIndex.clear();
        this.agentIndex.clear();
        messageBroker.unsubscribe(this.id);
    }
    onCanHandle(task) {
        return task.type.startsWith('provenance:') ||
            task.type === 'tracking' ||
            task.type === 'attribution';
    }
    async onPlan(task) {
        const subtasks = [];
        switch (task.type) {
            case 'provenance:full-audit':
                subtasks.push(this.createSubtask(task, 'provenance:collect', Priority.HIGH), this.createSubtask(task, 'provenance:verify-all', Priority.HIGH), this.createSubtask(task, 'provenance:build-lineage', Priority.MEDIUM), this.createSubtask(task, 'provenance:generate-report', Priority.LOW));
                break;
            case 'attribution':
                subtasks.push(this.createSubtask(task, 'provenance:trace-origin', Priority.HIGH), this.createSubtask(task, 'provenance:identify-contributors', Priority.MEDIUM), this.createSubtask(task, 'provenance:calculate-credit', Priority.LOW));
                break;
            default:
                return [task];
        }
        return subtasks;
    }
    async onExecute(task) {
        const startTime = Date.now();
        try {
            await this.trackExecution(task);
            let result;
            switch (task.type) {
                case 'provenance:track':
                    result = await this.trackProvenance(task.payload);
                    break;
                case 'provenance:query': {
                    if (!this.isProvenanceQuery(task.payload)) {
                        throw new TaskExecutionError('Invalid provenance query payload', task.id, this.id);
                    }
                    result = await this.queryProvenance(task.payload);
                    break;
                }
                case 'provenance:verify':
                    result = await this.verifyProvenance(task.payload);
                    break;
                case 'provenance:lineage':
                    result = await this.getLineage(task.payload);
                    break;
                case 'provenance:audit':
                    result = await this.generateAuditReport(task.payload);
                    break;
                case 'provenance:collect':
                    result = await this.collectProvenance(task.payload);
                    break;
                case 'provenance:verify-all':
                    result = await this.verifyAllRecords();
                    break;
                case 'provenance:build-lineage':
                    result = await this.buildLineageGraph();
                    break;
                case 'provenance:generate-report':
                    result = await this.generateProvenanceReport();
                    break;
                case 'provenance:trace-origin':
                    result = await this.traceOrigin(task.payload);
                    break;
                case 'provenance:identify-contributors':
                    result = await this.identifyContributors(task.payload);
                    break;
                case 'provenance:calculate-credit':
                    result = await this.calculateCredit(task.payload);
                    break;
                default:
                    throw new Error(`Unknown provenance task type: ${task.type}`);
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
            this.log(LogLevel.ERROR, 'Provenance task execution failed', {
                taskId: task.id,
                error: error instanceof Error ? error.message : String(error),
            });
            return {
                taskId: task.id,
                success: false,
                error: {
                    code: 'PROVENANCE_ERROR',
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
            const dataWithProvenanceId = result.data;
            if (dataWithProvenanceId.provenanceId) {
                const record = this.provenanceRecords.get(dataWithProvenanceId.provenanceId);
                if (record) {
                    return await this.verifyRecord(record);
                }
            }
        }
        return true;
    }
    async onSend(message) {
        await this.trackMessage(message);
        await messageBroker.send(message);
    }
    async onReceive(message) {
        this.log(LogLevel.DEBUG, 'Provenance Agent received message', {
            messageId: message.id,
            from: message.from,
            type: message.type,
        });
        await this.trackMessage(message, true);
    }
    async trackProvenance(payload) {
        const record = {
            id: uuidv4(),
            entityId: payload.entityId,
            entityType: payload.entityType || 'task',
            action: payload.action || 'modified',
            agentId: payload.agentId || this.id,
            agentRole: payload.agentRole || AgentRole.PROVENANCE,
            timestamp: Date.now(),
            parentId: payload.parentId,
            childIds: [],
            attribution: {
                primary: payload.agentId || this.id,
                contributors: payload.contributors || [],
                approvers: payload.approvers || [],
            },
            changeDetails: {
                before: payload.before,
                after: payload.after,
                delta: payload.delta,
                description: payload.description || '',
                impact: payload.impact || 'low',
            },
            signature: '',
            hash: '',
            verified: false,
            metadata: {
                taskId: payload.taskId,
                contractId: payload.contractId,
                tags: payload.tags || [],
                labels: payload.labels || {},
                references: payload.references || [],
            },
        };
        record.hash = this.calculateHash(record);
        record.signature = this.signRecord(record);
        record.verified = await this.verifyRecord(record);
        this.provenanceRecords.set(record.id, record);
        this.recordCount++;
        if (!this.entityIndex.has(record.entityId)) {
            this.entityIndex.set(record.entityId, new Set());
        }
        this.entityIndex.get(record.entityId).add(record.id);
        if (!this.agentIndex.has(record.agentId)) {
            this.agentIndex.set(record.agentId, new Set());
        }
        this.agentIndex.get(record.agentId).add(record.id);
        if (record.parentId) {
            const parent = this.provenanceRecords.get(record.parentId);
            if (parent) {
                parent.childIds.push(record.id);
            }
        }
        this.addToLineageGraph(record);
        this.addAuditEntry({
            id: uuidv4(),
            timestamp: Date.now(),
            agentId: record.agentId,
            action: 'track',
            target: record.entityId,
            result: 'success',
            details: { recordId: record.id },
            signature: this.signData({ action: 'track', recordId: record.id }),
        });
        this.log(LogLevel.DEBUG, 'Tracked provenance', {
            recordId: record.id,
            entityId: record.entityId,
            action: record.action,
        });
        return record;
    }
    async queryProvenance(query) {
        this.queryCount++;
        const results = [];
        for (const record of this.provenanceRecords.values()) {
            if (this.matchesQuery(record, query)) {
                results.push(record);
            }
        }
        results.sort((a, b) => b.timestamp - a.timestamp);
        if (query.limit) {
            return results.slice(0, query.limit);
        }
        return results;
    }
    async verifyProvenance(payload) {
        const recordId = payload.recordId || payload.id;
        const record = this.provenanceRecords.get(recordId);
        if (!record) {
            throw new Error(`Provenance record ${recordId} not found`);
        }
        return await this.verifyRecord(record);
    }
    async getLineage(payload) {
        const entityId = payload.entityId;
        const maxDepth = payload.maxDepth || 10;
        const nodes = [];
        const edges = [];
        const visited = new Set();
        const traverse = (id, depth) => {
            if (visited.has(id) || depth > maxDepth) {
                return;
            }
            visited.add(id);
            const node = this.lineageGraph.get(id);
            if (node) {
                nodes.push(node);
                for (const parentId of node.parents) {
                    edges.push({ from: parentId, to: id });
                    traverse(parentId, depth + 1);
                }
                for (const childId of node.children) {
                    edges.push({ from: id, to: childId });
                    traverse(childId, depth + 1);
                }
            }
        };
        const provenanceIds = this.entityIndex.get(entityId) || new Set();
        for (const provenanceId of provenanceIds) {
            traverse(provenanceId, 0);
        }
        return { nodes, edges };
    }
    async generateAuditReport(payload) {
        const fromTimestamp = payload.fromTimestamp || 0;
        const toTimestamp = payload.toTimestamp || Date.now();
        const entries = this.auditTrail.filter(entry => entry.timestamp >= fromTimestamp && entry.timestamp <= toTimestamp);
        const summary = {
            totalEntries: entries.length,
            successCount: entries.filter(e => e.result === 'success').length,
            failureCount: entries.filter(e => e.result === 'failure').length,
            actionCounts: {},
            agentCounts: {},
        };
        for (const entry of entries) {
            summary.actionCounts[entry.action] = (summary.actionCounts[entry.action] || 0) + 1;
            summary.agentCounts[entry.agentId] = (summary.agentCounts[entry.agentId] || 0) + 1;
        }
        return { entries, summary };
    }
    async collectProvenance(payload) {
        const collected = [];
        const agents = payload.agents || [];
        for (const agentId of agents) {
            const records = this.agentIndex.get(agentId) || new Set();
            for (const recordId of records) {
                const record = this.provenanceRecords.get(recordId);
                if (record) {
                    collected.push(record);
                }
            }
        }
        return collected;
    }
    async verifyAllRecords() {
        let verified = 0;
        let failed = 0;
        for (const record of this.provenanceRecords.values()) {
            if (await this.verifyRecord(record)) {
                verified++;
            }
            else {
                failed++;
            }
        }
        return {
            total: this.provenanceRecords.size,
            verified,
            failed,
        };
    }
    async buildLineageGraph() {
        let nodesCreated = 0;
        for (const record of this.provenanceRecords.values()) {
            if (!this.lineageGraph.has(record.id)) {
                this.addToLineageGraph(record);
                nodesCreated++;
            }
        }
        return nodesCreated;
    }
    async generateProvenanceReport() {
        const stats = {
            totalRecords: this.provenanceRecords.size,
            verifiedRecords: 0,
            recordsByType: {},
            recordsByAgent: {},
            recordsByAction: {},
            averageChainLength: 0,
            orphanedRecords: 0,
        };
        let totalChainLength = 0;
        let chainCount = 0;
        for (const record of this.provenanceRecords.values()) {
            if (record.verified) {
                stats.verifiedRecords++;
            }
            stats.recordsByType[record.entityType] = (stats.recordsByType[record.entityType] || 0) + 1;
            stats.recordsByAgent[record.agentId] = (stats.recordsByAgent[record.agentId] || 0) + 1;
            stats.recordsByAction[record.action] = (stats.recordsByAction[record.action] || 0) + 1;
            if (!record.parentId) {
                const chainLength = this.calculateChainLength(record.id);
                totalChainLength += chainLength;
                chainCount++;
            }
            if (!record.parentId && record.childIds.length === 0) {
                stats.orphanedRecords++;
            }
        }
        stats.averageChainLength = chainCount > 0 ? totalChainLength / chainCount : 0;
        return stats;
    }
    async traceOrigin(payload) {
        const entityId = payload.entityId;
        const records = this.entityIndex.get(entityId) || new Set();
        let origin = null;
        let oldestTime = Date.now();
        for (const recordId of records) {
            const record = this.provenanceRecords.get(recordId);
            if (record && !record.parentId && record.timestamp < oldestTime) {
                origin = record;
                oldestTime = record.timestamp;
            }
        }
        return origin;
    }
    async identifyContributors(payload) {
        const entityId = payload.entityId;
        const contributors = new Set();
        const records = this.entityIndex.get(entityId) || new Set();
        for (const recordId of records) {
            const record = this.provenanceRecords.get(recordId);
            if (record) {
                contributors.add(record.attribution.primary);
                record.attribution.contributors.forEach(c => contributors.add(c));
            }
        }
        return Array.from(contributors);
    }
    async calculateCredit(payload) {
        const entityId = payload.entityId;
        const credit = {};
        const records = this.entityIndex.get(entityId) || new Set();
        const totalRecords = records.size;
        for (const recordId of records) {
            const record = this.provenanceRecords.get(recordId);
            if (record) {
                credit[record.attribution.primary] = (credit[record.attribution.primary] || 0) + 1;
                const contributorCredit = 0.5 / record.attribution.contributors.length;
                for (const contributor of record.attribution.contributors) {
                    credit[contributor] = (credit[contributor] || 0) + contributorCredit;
                }
                const approverCredit = 0.1 / record.attribution.approvers.length;
                for (const approver of record.attribution.approvers) {
                    credit[approver] = (credit[approver] || 0) + approverCredit;
                }
            }
        }
        const total = Object.values(credit).reduce((sum, val) => sum + val, 0);
        if (total > 0) {
            for (const agent in credit) {
                credit[agent] = (credit[agent] / total) * 100;
            }
        }
        return credit;
    }
    matchesQuery(record, query) {
        if (query.entityId && record.entityId !== query.entityId)
            return false;
        if (query.entityType && record.entityType !== query.entityType)
            return false;
        if (query.agentId && record.agentId !== query.agentId)
            return false;
        if (query.action && record.action !== query.action)
            return false;
        if (query.verified !== undefined && record.verified !== query.verified)
            return false;
        if (query.fromTimestamp && record.timestamp < query.fromTimestamp)
            return false;
        if (query.toTimestamp && record.timestamp > query.toTimestamp)
            return false;
        return true;
    }
    calculateHash(record) {
        const data = {
            ...record,
            hash: undefined,
            signature: undefined,
        };
        return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
    }
    signRecord(record) {
        return this.signData(record.hash);
    }
    signData(data) {
        const hmac = crypto.createHmac('sha256', this.signingKey);
        hmac.update(JSON.stringify(data));
        return hmac.digest('hex');
    }
    async verifyRecord(record) {
        this.verificationCount++;
        const calculatedHash = this.calculateHash(record);
        if (calculatedHash !== record.hash) {
            return false;
        }
        const expectedSignature = this.signData(record.hash);
        return expectedSignature === record.signature;
    }
    addToLineageGraph(record) {
        const node = {
            id: record.id,
            type: record.entityType,
            label: `${record.action} by ${record.agentId}`,
            timestamp: record.timestamp,
            parents: record.parentId ? [record.parentId] : [],
            children: record.childIds,
            metadata: {
                agentRole: record.agentRole,
                impact: record.changeDetails.impact,
                verified: record.verified,
            },
        };
        this.lineageGraph.set(record.id, node);
    }
    calculateChainLength(recordId, visited = new Set()) {
        if (visited.has(recordId)) {
            return 0;
        }
        visited.add(recordId);
        const record = this.provenanceRecords.get(recordId);
        if (!record || record.childIds.length === 0) {
            return 1;
        }
        let maxChildLength = 0;
        for (const childId of record.childIds) {
            const childLength = this.calculateChainLength(childId, visited);
            maxChildLength = Math.max(maxChildLength, childLength);
        }
        return 1 + maxChildLength;
    }
    addAuditEntry(entry) {
        this.auditTrail.push(entry);
        if (this.auditTrail.length > 10000) {
            this.auditTrail.shift();
        }
    }
    async createGenesisRecord() {
        const genesis = {
            id: 'genesis',
            entityId: 'system',
            entityType: 'task',
            action: 'created',
            agentId: this.id,
            agentRole: AgentRole.PROVENANCE,
            timestamp: Date.now(),
            childIds: [],
            attribution: {
                primary: this.id,
                contributors: [],
                approvers: [],
            },
            changeDetails: {
                description: 'System genesis',
                impact: 'low',
            },
            signature: '',
            hash: '',
            verified: false,
            metadata: {
                tags: ['genesis', 'system'],
                labels: { type: 'initialization' },
                references: [],
            },
        };
        genesis.hash = this.calculateHash(genesis);
        genesis.signature = this.signRecord(genesis);
        genesis.verified = true;
        this.provenanceRecords.set(genesis.id, genesis);
        this.addToLineageGraph(genesis);
    }
    async trackExecution(task) {
        await this.trackProvenance({
            entityId: task.id,
            entityType: 'task',
            action: 'executed',
            agentId: this.id,
            agentRole: AgentRole.PROVENANCE,
            taskId: task.id,
            description: `Executing ${task.type}`,
            impact: 'low',
        });
    }
    async trackMessage(message, received = false) {
        await this.trackProvenance({
            entityId: message.id,
            entityType: 'data',
            action: received ? 'created' : 'modified',
            agentId: received ? message.from : this.id,
            description: `Message ${received ? 'received from' : 'sent to'} ${received ? message.from : message.to}`,
            impact: 'low',
            metadata: {
                messageType: message.type,
                priority: message.priority,
            },
        });
    }
    archiveOldRecords() {
        const now = Date.now();
        const archiveAge = 24 * 60 * 60 * 1000;
        let archived = 0;
        for (const [id, record] of this.provenanceRecords) {
            if (now - record.timestamp > archiveAge) {
                this.provenanceRecords.delete(id);
                archived++;
            }
        }
        if (archived > 0) {
            this.log(LogLevel.INFO, 'Archived old provenance records', { count: archived });
        }
    }
    async archiveAllRecords() {
        this.log(LogLevel.INFO, 'Archiving all provenance records', {
            count: this.provenanceRecords.size,
        });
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
    async handleTrack(message) {
        const result = await this.trackProvenance(message.payload);
        await messageBroker.respond(message, result);
    }
    async handleQuery(message) {
        if (!this.isProvenanceQuery(message.payload)) {
            throw new TaskExecutionError('Invalid provenance query payload in message handler', '', this.id);
        }
        const result = await this.queryProvenance(message.payload);
        await messageBroker.respond(message, result);
    }
    async handleVerify(message) {
        const result = await this.verifyProvenance(message.payload);
        await messageBroker.respond(message, result);
    }
    async handleLineage(message) {
        const result = await this.getLineage(message.payload);
        await messageBroker.respond(message, result);
    }
    async handleAudit(message) {
        const result = await this.generateAuditReport(message.payload);
        await messageBroker.respond(message, result);
    }
    getProvenanceStats() {
        let verifiedCount = 0;
        const recordsByType = {};
        const recordsByAgent = {};
        const recordsByAction = {};
        for (const record of this.provenanceRecords.values()) {
            if (record.verified)
                verifiedCount++;
            recordsByType[record.entityType] = (recordsByType[record.entityType] || 0) + 1;
            recordsByAgent[record.agentId] = (recordsByAgent[record.agentId] || 0) + 1;
            recordsByAction[record.action] = (recordsByAction[record.action] || 0) + 1;
        }
        return {
            totalRecords: this.provenanceRecords.size,
            verifiedRecords: verifiedCount,
            recordsByType,
            recordsByAgent,
            recordsByAction,
            averageChainLength: 0,
            orphanedRecords: 0,
        };
    }
    isProvenanceQuery(payload) {
        if (typeof payload !== 'object' || payload === null) {
            return false;
        }
        const query = payload;
        if ('entityId' in query && typeof query.entityId !== 'string') {
            return false;
        }
        if ('entityType' in query && typeof query.entityType !== 'string') {
            return false;
        }
        if ('agentId' in query && typeof query.agentId !== 'string') {
            return false;
        }
        if ('fromTimestamp' in query && typeof query.fromTimestamp !== 'number') {
            return false;
        }
        if ('toTimestamp' in query && typeof query.toTimestamp !== 'number') {
            return false;
        }
        if ('action' in query && typeof query.action !== 'string') {
            return false;
        }
        if ('verified' in query && typeof query.verified !== 'boolean') {
            return false;
        }
        if ('limit' in query && typeof query.limit !== 'number') {
            return false;
        }
        return true;
    }
}
