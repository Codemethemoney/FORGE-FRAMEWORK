"use strict";
/**
 * @fileoverview Main Task-to-Contract Mapping Engine
 * @module @forge/bmad-mapper/engine
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TaskContractMapper = void 0;
const events_1 = require("events");
const uuid_1 = require("uuid");
const async_mutex_1 = require("async-mutex");
const p_queue_1 = __importDefault(require("p-queue"));
const mapper_types_1 = require("../types/mapper.types");
const template_selector_1 = require("../patterns/template-selector");
const rule_engine_1 = require("../rules/rule-engine");
const requirement_extractor_1 = require("../transformers/requirement-extractor");
const intent_formulator_1 = require("../transformers/intent-formulator");
const scope_calculator_1 = require("../transformers/scope-calculator");
const compliance_mapper_1 = require("../transformers/compliance-mapper");
const mapping_validator_1 = require("../validators/mapping-validator");
const traceability_manager_1 = require("../traceability/traceability-manager");
const scope_optimizer_1 = require("../optimization/scope-optimizer");
const mapping_cache_1 = require("../utils/mapping-cache");
const logger_1 = require("../utils/logger");
const performance_monitor_1 = require("../utils/performance-monitor");
/**
 * Main mapping engine for task-to-contract transformation
 */
class TaskContractMapper extends events_1.EventEmitter {
    constructor(config = {}) {
        super();
        this.config = this.initializeConfig(config);
        this.logger = (0, logger_1.createLogger)('TaskContractMapper');
        this.cache = new mapping_cache_1.MappingCache(this.config.cache ? 1000 : 0);
        this.templateSelector = new template_selector_1.TemplateSelector();
        this.ruleEngine = new rule_engine_1.RuleEngine();
        this.requirementExtractor = new requirement_extractor_1.RequirementExtractor();
        this.intentFormulator = new intent_formulator_1.IntentFormulator();
        this.scopeCalculator = new scope_calculator_1.ScopeCalculator();
        this.complianceMapper = new compliance_mapper_1.ComplianceMapper();
        this.validator = new mapping_validator_1.MappingValidator();
        this.traceabilityManager = new traceability_manager_1.TraceabilityManager();
        this.scopeOptimizer = new scope_optimizer_1.ScopeOptimizer();
        this.performanceMonitor = new performance_monitor_1.PerformanceMonitor();
        this.queue = new p_queue_1.default({ concurrency: 5 });
        this.mutex = new async_mutex_1.Mutex();
        this.stats = {
            totalMappings: 0,
            successfulMappings: 0,
            failedMappings: 0,
            averageConfidence: 0,
            averageDuration: 0,
            cacheHits: 0,
            cacheMisses: 0,
            optimizationsApplied: 0,
            patternsLearned: 0
        };
        this.initialize();
    }
    /**
     * Initialize configuration with defaults
     */
    initializeConfig(config) {
        return {
            mode: config.mode || mapper_types_1.MappingMode.ADAPTIVE,
            strategy: config.strategy || mapper_types_1.TemplateStrategy.HYBRID,
            constraintStrategy: config.constraintStrategy || 'bidirectional',
            maxDepth: config.maxDepth || 10,
            timeout: config.timeout || 30000,
            retries: config.retries || 3,
            cache: config.cache !== false,
            validateOutput: config.validateOutput !== false,
            traceability: config.traceability !== false,
            optimization: config.optimization !== false,
            learning: config.learning !== false,
            telemetry: config.telemetry !== false
        };
    }
    /**
     * Initialize the mapping engine
     */
    async initialize() {
        this.logger.info('Initializing Task-to-Contract Mapper', { config: this.config });
        // Load rules and templates
        await this.ruleEngine.loadRules();
        await this.templateSelector.loadTemplates();
        // Set up event handlers
        this.setupEventHandlers();
        this.emit('initialized', { config: this.config });
    }
    /**
     * Map a task to a contract
     */
    async mapTaskToContract(task, clarification) {
        const startTime = Date.now();
        const context = this.createContext(mapper_types_1.MappingDirection.TASK_TO_CONTRACT, clarification);
        try {
            this.logger.info('Mapping task to contract', { taskId: task.id });
            this.emit('mapping:started', { task, context });
            // Check cache
            const cached = await this.checkCache(task, context);
            if (cached) {
                this.stats.cacheHits++;
                return cached;
            }
            this.stats.cacheMisses++;
            // Extract requirements
            const requirements = await this.extractRequirements(task, clarification);
            // Formulate intent
            const intent = await this.formulateIntent(task, requirements);
            // Calculate scope
            const scope = await this.calculateScope(task, requirements);
            // Map compliance
            const compliance = await this.mapCompliance(task.metadata);
            // Create validation requirements
            const validationReqs = await this.createValidation(task.validation);
            // Generate contract
            const contract = await this.generateContract({
                id: this.generateContractId(task.id),
                taskId: task.id,
                intent,
                scope,
                acceptance: this.defineAcceptance(requirements),
                compliance,
                validation: validationReqs,
                metadata: {
                    mappedAt: Date.now(),
                    mappedBy: 'TaskContractMapper',
                    confidence: 0, // Will be calculated
                    taskType: task.type,
                    taskComplexity: task.complexity
                }
            });
            // Validate mapping
            const validations = await this.validateMapping(task, contract, context);
            // Calculate confidence
            const confidence = this.calculateConfidence(validations, requirements, context);
            contract.metadata.confidence = confidence;
            // Apply optimizations
            if (this.config.optimization) {
                const optimized = await this.optimizeContract(contract, task, context);
                if (optimized) {
                    contract = optimized;
                    this.stats.optimizationsApplied++;
                }
            }
            // Create traceability
            const traces = await this.createTraceability(task, contract, context);
            // Build result
            const result = this.buildMappingResult(true, contract, task, confidence, traces, validations, [], [], this.calculateMetrics(startTime, task, contract), context);
            // Cache result
            await this.cacheResult(task, result, context);
            // Update stats
            this.updateStats(result);
            // Learn from mapping
            if (this.config.learning) {
                await this.learnFromMapping(task, contract, result);
            }
            this.emit('mapping:completed', result);
            return result;
        }
        catch (error) {
            const mappingError = this.handleMappingError(error, task, context);
            this.stats.failedMappings++;
            this.emit('mapping:failed', { error: mappingError, task, context });
            return this.buildMappingResult(false, undefined, task, 0, [], [], [mappingError], [], this.calculateMetrics(startTime, task, undefined), context);
        }
    }
    /**
     * Map a contract to a task (reverse mapping)
     */
    async mapContractToTask(contract) {
        const startTime = Date.now();
        const context = this.createContext(mapper_types_1.MappingDirection.CONTRACT_TO_TASK);
        try {
            this.logger.info('Mapping contract to task', { contractId: contract.id });
            this.emit('reverse:started', { contract, context });
            // Extract task properties from contract
            const taskProperties = await this.extractTaskProperties(contract);
            // Create task structure
            const task = {
                id: (0, uuid_1.v4)(),
                name: contract.intent.primary || 'Contract Task',
                description: contract.intent.description || '',
                type: this.inferTaskType(contract),
                complexity: this.inferComplexity(contract),
                level: 0,
                dependencies: contract.dependencies || [],
                children: [],
                contract: contract,
                validation: contract.validation,
                metadata: {
                    contractId: contract.id,
                    mappedAt: Date.now(),
                    source: 'contract',
                    ...taskProperties.metadata
                },
                status: 'pending',
                confidence: 0
            };
            // Validate reverse mapping
            const validations = await this.validateMapping(task, contract, context);
            // Calculate confidence
            const confidence = this.calculateConfidence(validations, undefined, context);
            task.confidence = confidence;
            // Create traceability
            const traces = await this.createTraceability(task, contract, context);
            // Build result
            const result = this.buildMappingResult(true, contract, task, confidence, traces, validations, [], [], this.calculateMetrics(startTime, task, contract), context);
            this.emit('reverse:completed', result);
            return result;
        }
        catch (error) {
            const mappingError = this.handleMappingError(error, undefined, context);
            this.stats.failedMappings++;
            this.emit('reverse:failed', { error: mappingError, contract, context });
            return this.buildMappingResult(false, contract, undefined, 0, [], [], [mappingError], [], this.calculateMetrics(startTime, undefined, contract), context);
        }
    }
    /**
     * Batch map multiple tasks
     */
    async batchMapTasks(tasks, clarifications) {
        this.logger.info(`Batch mapping ${tasks.length} tasks`);
        const results = await this.queue.addAll(tasks.map(task => async () => {
            const clarification = clarifications?.get(task.id);
            return this.mapTaskToContract(task, clarification);
        }));
        return results;
    }
    /**
     * Extract requirements from task
     */
    async extractRequirements(task, clarification) {
        this.logger.debug('Extracting requirements', { taskId: task.id });
        // Use clarification if available
        if (clarification?.requirements) {
            return this.requirementExtractor.extractFromClarification(clarification);
        }
        // Otherwise extract from task
        return this.requirementExtractor.extractFromTask(task);
    }
    /**
     * Formulate intent from task and requirements
     */
    async formulateIntent(task, requirements) {
        this.logger.debug('Formulating intent', { taskId: task.id });
        return this.intentFormulator.formulate(task, requirements);
    }
    /**
     * Calculate scope from task
     */
    async calculateScope(task, requirements) {
        this.logger.debug('Calculating scope', { taskId: task.id });
        return this.scopeCalculator.calculate(task, requirements);
    }
    /**
     * Map compliance requirements
     */
    async mapCompliance(metadata) {
        this.logger.debug('Mapping compliance requirements');
        return this.complianceMapper.map(metadata);
    }
    /**
     * Create validation requirements
     */
    async createValidation(validation) {
        if (!validation) {
            return {
                required: true,
                validators: ['syntax', 'semantics', 'compliance'],
                criteria: []
            };
        }
        return validation;
    }
    /**
     * Define acceptance criteria
     */
    defineAcceptance(requirements) {
        return {
            criteria: requirements.acceptanceCriteria,
            functional: requirements.functional,
            nonFunctional: requirements.nonFunctional,
            constraints: requirements.constraints
        };
    }
    /**
     * Generate contract from components
     */
    async generateContract(components) {
        // Select template
        const template = await this.templateSelector.selectTemplate(components);
        // Apply rules
        const processed = await this.ruleEngine.applyRules(components, template);
        // Build contract
        const contract = {
            ...processed,
            version: '1.0.0',
            status: 'draft',
            createdAt: Date.now(),
            updatedAt: Date.now()
        };
        return contract;
    }
    /**
     * Validate mapping between task and contract
     */
    async validateMapping(task, contract, context) {
        this.logger.debug('Validating mapping', { taskId: task.id, contractId: contract.id });
        return this.validator.validate(task, contract, context);
    }
    /**
     * Calculate confidence score
     */
    calculateConfidence(validations, requirements, context) {
        let confidence = mapper_types_1.ConfidenceLevel.HIGH;
        // Factor in validation results
        const failedValidations = validations.filter(v => !v.valid).length;
        confidence *= Math.max(0.5, 1 - (failedValidations * 0.1));
        // Factor in requirement completeness
        if (requirements) {
            const totalReqs = requirements.functional.length +
                requirements.nonFunctional.length +
                requirements.constraints.length;
            if (totalReqs > 0) {
                const mappedReqs = validations.filter(v => v.valid).length;
                confidence *= mappedReqs / totalReqs;
            }
        }
        // Factor in context confidence
        if (context?.metadata?.confidence) {
            confidence *= context.metadata.confidence;
        }
        return Math.min(0.99, Math.max(0.1, confidence));
    }
    /**
     * Optimize contract
     */
    async optimizeContract(contract, task, context) {
        if (!this.config.optimization) {
            return null;
        }
        const suggestions = await this.scopeOptimizer.optimize(contract, task);
        if (suggestions.length > 0) {
            this.logger.info(`Applying ${suggestions.length} optimizations`);
            return this.scopeOptimizer.applyOptimizations(contract, suggestions);
        }
        return null;
    }
    /**
     * Create traceability records
     */
    async createTraceability(task, contract, context) {
        if (!this.config.traceability) {
            return [];
        }
        return this.traceabilityManager.createTraces(task, contract, context);
    }
    /**
     * Learn from mapping for future improvements
     */
    async learnFromMapping(task, contract, result) {
        if (!this.config.learning || result.confidence < 0.8) {
            return;
        }
        // Extract patterns
        const patterns = await this.templateSelector.extractPatterns(task, contract);
        // Update rule weights
        await this.ruleEngine.updateWeights(result);
        // Store successful mapping
        await this.cache.storePattern(task, contract, result);
        this.stats.patternsLearned++;
        this.logger.info('Learned from mapping', {
            patterns: patterns.length,
            confidence: result.confidence
        });
    }
    /**
     * Create mapping context
     */
    createContext(direction, clarification) {
        return {
            id: (0, uuid_1.v4)(),
            direction,
            mode: this.config.mode,
            strategy: this.config.strategy,
            timestamp: Date.now(),
            metadata: {
                engine: 'TaskContractMapper',
                version: '1.0.0'
            },
            clarification
        };
    }
    /**
     * Generate contract ID from task ID
     */
    generateContractId(taskId) {
        return `contract-${taskId}-${Date.now()}`;
    }
    /**
     * Check cache for existing mapping
     */
    async checkCache(task, context) {
        if (!this.config.cache) {
            return null;
        }
        return this.cache.get(task.id, context);
    }
    /**
     * Cache mapping result
     */
    async cacheResult(task, result, context) {
        if (!this.config.cache) {
            return;
        }
        await this.cache.set(task.id, result, context);
    }
    /**
     * Extract task properties from contract
     */
    async extractTaskProperties(contract) {
        return {
            name: contract.intent?.primary || 'Task',
            description: contract.intent?.description || '',
            metadata: {
                source: 'contract',
                contractVersion: contract.version
            }
        };
    }
    /**
     * Infer task type from contract
     */
    inferTaskType(contract) {
        if (contract.metadata?.taskType) {
            return contract.metadata.taskType;
        }
        // Analyze contract to infer type
        if (contract.scope?.includes('feature'))
            return 'feature';
        if (contract.scope?.includes('fix'))
            return 'bugfix';
        if (contract.scope?.includes('refactor'))
            return 'refactor';
        return 'task';
    }
    /**
     * Infer complexity from contract
     */
    inferComplexity(contract) {
        // Base complexity on scope size and requirements
        const scopeSize = contract.scope?.boundaries?.length || 0;
        const reqCount = contract.acceptance?.criteria?.length || 0;
        const complexity = Math.min(5, Math.max(1, Math.ceil((scopeSize + reqCount) / 5)));
        return complexity;
    }
    /**
     * Calculate metrics
     */
    calculateMetrics(startTime, task, contract) {
        return {
            totalFields: task ? Object.keys(task).length : 0,
            mappedFields: contract ? Object.keys(contract).length : 0,
            failedFields: 0,
            transformations: 0,
            validations: 0,
            duration: Date.now() - startTime,
            memoryUsage: process.memoryUsage().heapUsed,
            confidence: 0
        };
    }
    /**
     * Build mapping result
     */
    buildMappingResult(success, contract, task, confidence, traces, validations, errors, warnings, metrics, context) {
        metrics.confidence = confidence;
        return {
            success,
            contract,
            task,
            confidence,
            mappings: traces,
            validations,
            errors,
            warnings,
            metrics,
            context
        };
    }
    /**
     * Handle mapping error
     */
    handleMappingError(error, task, context) {
        this.logger.error('Mapping failed', { error, taskId: task?.id });
        return {
            code: 'MAPPING_ERROR',
            message: error.message,
            field: undefined,
            value: undefined,
            suggestion: 'Check task structure and try again',
            stack: error.stack
        };
    }
    /**
     * Update statistics
     */
    updateStats(result) {
        this.stats.totalMappings++;
        if (result.success) {
            this.stats.successfulMappings++;
        }
        else {
            this.stats.failedMappings++;
        }
        // Update averages
        const total = this.stats.totalMappings;
        this.stats.averageConfidence =
            (this.stats.averageConfidence * (total - 1) + result.confidence) / total;
        this.stats.averageDuration =
            (this.stats.averageDuration * (total - 1) + result.metrics.duration) / total;
    }
    /**
     * Set up event handlers
     */
    setupEventHandlers() {
        this.on('error', (error) => {
            this.logger.error('Mapper error', error);
        });
        if (this.config.telemetry) {
            this.on('mapping:completed', (result) => {
                this.performanceMonitor.record('mapping.success', result.metrics);
            });
            this.on('mapping:failed', (data) => {
                this.performanceMonitor.record('mapping.failure', { error: data.error });
            });
        }
    }
    /**
     * Get mapper statistics
     */
    getStats() {
        return { ...this.stats };
    }
    /**
     * Reset statistics
     */
    resetStats() {
        this.stats = {
            totalMappings: 0,
            successfulMappings: 0,
            failedMappings: 0,
            averageConfidence: 0,
            averageDuration: 0,
            cacheHits: 0,
            cacheMisses: 0,
            optimizationsApplied: 0,
            patternsLearned: 0
        };
    }
    /**
     * Clear cache
     */
    async clearCache() {
        await this.cache.clear();
        this.logger.info('Cache cleared');
    }
    /**
     * Shutdown mapper
     */
    async shutdown() {
        await this.queue.clear();
        await this.cache.clear();
        this.removeAllListeners();
        this.logger.info('Mapper shutdown complete');
    }
}
exports.TaskContractMapper = TaskContractMapper;
//# sourceMappingURL=task-contract-mapper.js.map