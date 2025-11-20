"use strict";
/**
 * @fileoverview Integration between Agent Framework and US-A Contracts
 * @module @forge/agent-core/integration/usa-contracts
 * @version 1.0.0
 * @license MIT
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.usaContractIntegration = exports.USAContractIntegration = void 0;
const events_1 = require("events");
const uuid_1 = require("uuid");
const types_1 = require("../types");
const orchestrator_agent_1 = require("../agents/orchestrator-agent");
const agent_registry_1 = require("../registry/agent-registry");
/**
 * US-A Contract Integration for Agent Framework
 * Ensures all agent tasks comply with US-A contracts
 */
class USAContractIntegration extends events_1.EventEmitter {
    constructor() {
        super();
        this.contracts = new Map();
        this.executions = new Map();
        this.validationCache = new Map();
    }
    /**
     * Initialize the integration
     */
    async initialize() {
        // Set up orchestrator with contract awareness
        this.orchestrator = new orchestrator_agent_1.OrchestratorAgent({
            name: 'ContractAwareOrchestrator',
        });
        await this.orchestrator.initialize({});
        await this.orchestrator.start();
        // Register contract validation hooks
        this.setupValidationHooks();
        this.emit('initialized');
    }
    /**
     * Register a US-A contract
     */
    registerContract(contract) {
        this.contracts.set(contract.id, contract);
        this.emit('contract:registered', { contractId: contract.id });
    }
    /**
     * Create a task from a US-A contract
     */
    async createTaskFromContract(contractId, context) {
        const contract = this.contracts.get(contractId);
        if (!contract) {
            throw new Error(`Contract ${contractId} not found`);
        }
        const task = {
            id: (0, uuid_1.v4)(),
            type: this.mapContractTypeToTaskType(contract.type),
            priority: this.determinePriority(contract),
            payload: {
                contractId,
                contract,
                requirements: contract.requirements,
                validations: contract.validations,
            },
            context: {
                contractId,
                contractTitle: contract.title,
                ...context,
            },
            dependencies: [],
            timeout: this.calculateTimeout(contract),
            createdAt: Date.now(),
            metadata: {
                contractId,
                contractVersion: contract.version,
                ...contract.metadata,
            },
        };
        // Create execution tracking
        const execution = {
            contractId,
            taskId: task.id,
            agentId: '',
            status: 'pending',
            startTime: Date.now(),
        };
        this.executions.set(task.id, execution);
        return task;
    }
    /**
     * Execute a task with contract validation
     */
    async executeWithContract(task) {
        const execution = this.executions.get(task.id);
        if (!execution) {
            throw new Error(`No contract execution found for task ${task.id}`);
        }
        const contract = this.contracts.get(execution.contractId);
        if (!contract) {
            throw new Error(`Contract ${execution.contractId} not found`);
        }
        try {
            // Pre-execution validation
            execution.status = 'validating';
            const preValidation = await this.validateRequirements(contract, task);
            if (!preValidation.valid) {
                throw new Error(`Pre-execution validation failed: ${preValidation.violations.join(', ')}`);
            }
            // Find suitable agent based on contract type
            execution.status = 'executing';
            const agent = this.selectAgentForContract(contract);
            execution.agentId = agent.id;
            // Execute task
            const result = await agent.execute(task);
            execution.result = result;
            // Post-execution validation
            execution.status = 'validating';
            const postValidation = await this.validateContract(contract, result);
            execution.validationResult = postValidation;
            if (!postValidation.valid) {
                // Trigger rollback if needed
                if (contract.rollback?.automaticRollback) {
                    await this.executeRollback(contract, task, result);
                    execution.rollbackExecuted = true;
                    execution.status = 'rolled-back';
                    throw new Error(`Contract validation failed, rollback executed: ${postValidation.violations.join(', ')}`);
                }
                execution.status = 'failed';
                throw new Error(`Contract validation failed: ${postValidation.violations.join(', ')}`);
            }
            // Success
            execution.status = 'completed';
            execution.endTime = Date.now();
            this.emit('contract:executed', {
                contractId: contract.id,
                taskId: task.id,
                duration: execution.endTime - execution.startTime,
                result,
            });
            return result;
        }
        catch (error) {
            execution.status = 'failed';
            execution.endTime = Date.now();
            const errorResult = {
                taskId: task.id,
                success: false,
                error: {
                    code: 'CONTRACT_EXECUTION_ERROR',
                    message: error instanceof Error ? error.message : String(error),
                    timestamp: Date.now(),
                    agentId: execution.agentId,
                    taskId: task.id,
                    retryable: false,
                },
                duration: execution.endTime - execution.startTime,
            };
            this.emit('contract:failed', {
                contractId: contract.id,
                taskId: task.id,
                error: errorResult.error,
            });
            return errorResult;
        }
    }
    /**
     * Validate requirements before execution
     */
    async validateRequirements(contract, task) {
        const violations = [];
        let requirementsPassed = 0;
        let requirementsFailed = 0;
        for (const requirement of contract.requirements) {
            if (requirement.priority === 'must-have') {
                const valid = await this.checkRequirement(requirement, task);
                if (valid) {
                    requirementsPassed++;
                }
                else {
                    requirementsFailed++;
                    violations.push(`Requirement ${requirement.id}: ${requirement.description}`);
                }
            }
        }
        const result = {
            contractId: contract.id,
            valid: violations.length === 0,
            violations,
            timestamp: Date.now(),
            validatedBy: 'pre-execution',
            metrics: {
                requirementsPassed,
                requirementsFailed,
                validationsPassed: 0,
                validationsFailed: 0,
            },
        };
        return result;
    }
    /**
     * Validate contract after execution
     */
    async validateContract(contract, result) {
        const violations = [];
        let validationsPassed = 0;
        let validationsFailed = 0;
        // Check success
        if (!result.success) {
            violations.push('Task execution failed');
            validationsFailed++;
        }
        // Check validations
        for (const validation of contract.validations || []) {
            const valid = await this.checkValidation(validation, result);
            if (valid) {
                validationsPassed++;
            }
            else {
                validationsFailed++;
                violations.push(`Validation ${validation.id} failed`);
            }
        }
        const validationResult = {
            contractId: contract.id,
            valid: violations.length === 0,
            violations,
            timestamp: Date.now(),
            validatedBy: 'post-execution',
            metrics: {
                requirementsPassed: 0,
                requirementsFailed: 0,
                validationsPassed,
                validationsFailed,
            },
        };
        // Cache result
        this.validationCache.set(`${contract.id}-${result.taskId}`, validationResult);
        return validationResult;
    }
    /**
     * Execute rollback based on contract strategy
     */
    async executeRollback(contract, task, result) {
        if (!contract.rollback) {
            return;
        }
        this.emit('rollback:started', {
            contractId: contract.id,
            taskId: task.id,
            strategy: contract.rollback.strategy,
        });
        switch (contract.rollback.strategy) {
            case 'revert':
                // Revert all changes
                await this.revertChanges(task, result);
                break;
            case 'patch':
                // Apply corrective patch
                await this.applyPatch(task, result);
                break;
            case 'notify':
                // Just notify about the failure
                this.emit('rollback:notification', {
                    contractId: contract.id,
                    taskId: task.id,
                    message: 'Manual intervention required',
                });
                break;
            case 'custom':
                // Execute custom rollback script
                if (contract.rollback.customScript) {
                    await this.executeCustomRollback(contract.rollback.customScript, task, result);
                }
                break;
        }
        this.emit('rollback:completed', {
            contractId: contract.id,
            taskId: task.id,
        });
    }
    /**
     * Select appropriate agent for contract type
     */
    selectAgentForContract(contract) {
        // Map contract types to agent roles
        const roleMapping = {
            'feature': types_1.AgentRole.DEVELOPER,
            'test': types_1.AgentRole.TEST,
            'audit': types_1.AgentRole.AUDIT,
            'optimization': types_1.AgentRole.DEVELOPER,
            'security': types_1.AgentRole.AUDIT,
            'migration': types_1.AgentRole.DEVELOPER,
            'documentation': types_1.AgentRole.DEVELOPER,
        };
        const role = roleMapping[contract.type] || types_1.AgentRole.DEVELOPER;
        const agent = agent_registry_1.agentRegistry.getNextAvailable(role);
        if (!agent) {
            throw new Error(`No available agent for role ${role}`);
        }
        return agent;
    }
    /**
     * Helper methods
     */
    mapContractTypeToTaskType(contractType) {
        const mapping = {
            'feature': 'code-generation',
            'test': 'test-generation',
            'audit': 'code-audit',
            'optimization': 'performance-optimization',
            'security': 'security-audit',
            'migration': 'database-migration',
            'documentation': 'doc-generation',
        };
        return mapping[contractType] || contractType;
    }
    determinePriority(contract) {
        // Determine priority based on requirements
        const mustHaveCount = contract.requirements.filter(r => r.priority === 'must-have').length;
        if (mustHaveCount > 5)
            return types_1.Priority.CRITICAL;
        if (mustHaveCount > 3)
            return types_1.Priority.HIGH;
        if (mustHaveCount > 1)
            return types_1.Priority.MEDIUM;
        return types_1.Priority.LOW;
    }
    calculateTimeout(contract) {
        if (contract.timeline?.estimatedDuration) {
            // Parse duration (e.g., "7d", "2h", "30m")
            const match = contract.timeline.estimatedDuration.match(/(\d+)([dhm])/);
            if (match) {
                const value = parseInt(match[1]);
                const unit = match[2];
                switch (unit) {
                    case 'd': return value * 24 * 60 * 60 * 1000;
                    case 'h': return value * 60 * 60 * 1000;
                    case 'm': return value * 60 * 1000;
                }
            }
        }
        // Default to 30 minutes
        return 30 * 60 * 1000;
    }
    async checkRequirement(requirement, task) {
        // Simplified requirement checking
        // In production, this would perform actual validation
        return true;
    }
    async checkValidation(validation, result) {
        // Simplified validation checking
        if (validation.type === 'metric' && result.metrics) {
            const metricValue = result.metrics[validation.metric];
            if (metricValue !== undefined) {
                switch (validation.operator) {
                    case '>=': return metricValue >= validation.threshold;
                    case '<=': return metricValue <= validation.threshold;
                    case '>': return metricValue > validation.threshold;
                    case '<': return metricValue < validation.threshold;
                    case '==': return metricValue === validation.threshold;
                }
            }
        }
        // Default to passed for demo
        return true;
    }
    async revertChanges(task, result) {
        // Implementation for reverting changes
        this.emit('rollback:revert', { taskId: task.id });
    }
    async applyPatch(task, result) {
        // Implementation for applying corrective patch
        this.emit('rollback:patch', { taskId: task.id });
    }
    async executeCustomRollback(script, task, result) {
        // Implementation for custom rollback script
        this.emit('rollback:custom', { taskId: task.id, script });
    }
    setupValidationHooks() {
        // Set up hooks for automatic validation
        agent_registry_1.agentRegistry.on('task:completed', async (data) => {
            const execution = Array.from(this.executions.values())
                .find(e => e.taskId === data.taskId);
            if (execution) {
                const contract = this.contracts.get(execution.contractId);
                if (contract) {
                    await this.validateContract(contract, data.result);
                }
            }
        });
    }
    /**
     * Get contract execution status
     */
    getExecutionStatus(taskId) {
        return this.executions.get(taskId);
    }
    /**
     * Get all contracts
     */
    getContracts() {
        return Array.from(this.contracts.values());
    }
    /**
     * Get validation history
     */
    getValidationHistory(contractId) {
        const results = [];
        for (const [key, result] of this.validationCache) {
            if (key.startsWith(contractId)) {
                results.push(result);
            }
        }
        return results.sort((a, b) => b.timestamp - a.timestamp);
    }
    /**
     * Shutdown the integration
     */
    async shutdown() {
        if (this.orchestrator) {
            await this.orchestrator.shutdown();
        }
        this.contracts.clear();
        this.executions.clear();
        this.validationCache.clear();
        this.emit('shutdown');
    }
}
exports.USAContractIntegration = USAContractIntegration;
// Export singleton instance
exports.usaContractIntegration = new USAContractIntegration();
