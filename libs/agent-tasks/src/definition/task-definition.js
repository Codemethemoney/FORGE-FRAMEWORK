"use strict";
/**
 * @fileoverview Task Definition Module
 * @module @forge/agent-tasks/definition
 * @version 1.0.0
 *
 * Implements task schemas, validation, and factory patterns for creating
 * well-formed tasks with comprehensive validation and type safety.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.TaskTemplates = exports.DefaultTaskFactory = exports.DependencyValidator = exports.PatternValidator = exports.RangeValidator = exports.TypeValidator = exports.RequiredFieldsValidator = exports.TaskBuilder = void 0;
const crypto_1 = require("crypto");
const types_1 = require("../types");
// ============================================================================
// Task Schema Definitions
// ============================================================================
/**
 * Default task options
 */
const DEFAULT_TASK_OPTIONS = {
    async: true,
    timeout: 30000, // 30 seconds
    retries: 3,
    parallel: false,
    maxConcurrency: 1,
    continueOnError: false,
    rollbackOnFailure: true,
    checkpointEnabled: false
};
/**
 * Default retry policy
 */
const DEFAULT_RETRY_POLICY = {
    maxAttempts: 3,
    backoffType: 'exponential',
    initialDelay: 1000, // 1 second
    maxDelay: 30000, // 30 seconds
    backoffMultiplier: 2,
    retryableErrors: ['TIMEOUT', 'NETWORK_ERROR', 'RATE_LIMIT']
};
// ============================================================================
// Task Builder
// ============================================================================
/**
 * Fluent task builder for creating tasks
 */
class TaskBuilder {
    metadata;
    context;
    options;
    dependencies;
    payload;
    handler;
    validators;
    transformers;
    hooks;
    constructor() {
        this.metadata = {
            id: (0, crypto_1.randomUUID)(),
            type: types_1.TaskType.SEQUENTIAL,
            priority: types_1.TaskPriority.NORMAL,
            createdAt: new Date(),
            updatedAt: new Date(),
            version: '1.0.0'
        };
        this.context = {
            correlationId: (0, crypto_1.randomUUID)(),
            variables: new Map(),
            secrets: new Map()
        };
        this.options = { ...DEFAULT_TASK_OPTIONS };
        this.dependencies = {};
        this.payload = {};
        this.validators = [];
        this.transformers = [];
        this.hooks = {};
    }
    /**
     * Set task name
     */
    withName(name) {
        this.metadata.name = name;
        return this;
    }
    /**
     * Set task description
     */
    withDescription(description) {
        this.metadata.description = description;
        return this;
    }
    /**
     * Set task type
     */
    withType(type) {
        this.metadata.type = type;
        return this;
    }
    /**
     * Set task priority
     */
    withPriority(priority) {
        this.metadata.priority = priority;
        return this;
    }
    /**
     * Add task tags
     */
    withTags(...tags) {
        this.metadata.tags = [...(this.metadata.tags || []), ...tags];
        return this;
    }
    /**
     * Add task labels
     */
    withLabels(labels) {
        this.metadata.labels = { ...(this.metadata.labels || {}), ...labels };
        return this;
    }
    /**
     * Set parent task
     */
    withParent(parentTaskId) {
        this.context.parentTaskId = parentTaskId;
        return this;
    }
    /**
     * Set agent ID
     */
    withAgent(agentId) {
        this.context.agentId = agentId;
        return this;
    }
    /**
     * Set environment variables
     */
    withEnvironment(environment) {
        this.context.environment = { ...(this.context.environment || {}), ...environment };
        return this;
    }
    /**
     * Add context variable
     */
    withVariable(key, value) {
        this.context.variables.set(key, value);
        return this;
    }
    /**
     * Add secret
     */
    withSecret(key, value) {
        this.context.secrets.set(key, value);
        return this;
    }
    /**
     * Set timeout
     */
    withTimeout(timeout) {
        this.options.timeout = timeout;
        this.context.timeout = timeout;
        return this;
    }
    /**
     * Set retry policy
     */
    withRetryPolicy(policy) {
        this.context.retryPolicy = { ...DEFAULT_RETRY_POLICY, ...policy };
        this.options.retries = policy.maxAttempts || this.options.retries;
        return this;
    }
    /**
     * Set task options
     */
    withOptions(options) {
        this.options = { ...this.options, ...options };
        return this;
    }
    /**
     * Add required dependencies
     */
    requires(...taskIds) {
        this.dependencies.requires = [...(this.dependencies.requires || []), ...taskIds];
        return this;
    }
    /**
     * Add blocking dependencies
     */
    blocks(...taskIds) {
        this.dependencies.blocks = [...(this.dependencies.blocks || []), ...taskIds];
        return this;
    }
    /**
     * Add optional dependencies
     */
    optionalRequires(...taskIds) {
        this.dependencies.optional = [...(this.dependencies.optional || []), ...taskIds];
        return this;
    }
    /**
     * Add conditional dependency
     */
    conditionalRequires(dependency) {
        this.dependencies.conditional = [...(this.dependencies.conditional || []), dependency];
        return this;
    }
    /**
     * Set task payload
     */
    withPayload(payload) {
        this.payload = payload;
        return this;
    }
    /**
     * Set task handler
     */
    withHandler(handler) {
        this.handler = handler;
        return this;
    }
    /**
     * Add validator
     */
    withValidator(validator) {
        this.validators.push(validator);
        return this;
    }
    /**
     * Add transformer
     */
    withTransformer(transformer) {
        this.transformers.push(transformer);
        return this;
    }
    /**
     * Add lifecycle hook
     */
    withHook(hook, handler) {
        this.hooks[hook] = handler;
        return this;
    }
    /**
     * Build the task
     */
    build() {
        if (!this.metadata.name) {
            throw new Error('Task name is required');
        }
        return {
            metadata: this.metadata,
            context: this.context,
            options: this.options,
            dependencies: this.dependencies,
            payload: this.payload,
            handler: this.handler,
            validators: this.validators,
            transformers: this.transformers,
            hooks: this.hooks
        };
    }
}
exports.TaskBuilder = TaskBuilder;
// ============================================================================
// Task Validators
// ============================================================================
/**
 * Required fields validator
 */
class RequiredFieldsValidator {
    requiredFields;
    constructor(requiredFields) {
        this.requiredFields = requiredFields;
    }
    async validate(task) {
        const errors = [];
        for (const field of this.requiredFields) {
            const value = this.getFieldValue(task.payload, field);
            if (value === undefined || value === null || value === '') {
                errors.push({
                    field,
                    message: `Field '${field}' is required`,
                    code: 'REQUIRED_FIELD',
                    severity: 'error'
                });
            }
        }
        return {
            valid: errors.length === 0,
            errors
        };
    }
    getFieldValue(obj, path) {
        return path.split('.').reduce((acc, part) => acc?.[part], obj);
    }
}
exports.RequiredFieldsValidator = RequiredFieldsValidator;
/**
 * Type validator for task payloads
 */
class TypeValidator {
    schema;
    constructor(schema) {
        this.schema = schema;
    }
    async validate(task) {
        const errors = [];
        for (const [field, expectedType] of Object.entries(this.schema)) {
            const value = this.getFieldValue(task.payload, field);
            const actualType = this.getType(value);
            if (actualType !== expectedType) {
                errors.push({
                    field,
                    message: `Field '${field}' must be of type '${expectedType}', got '${actualType}'`,
                    code: 'TYPE_MISMATCH',
                    severity: 'error'
                });
            }
        }
        return {
            valid: errors.length === 0,
            errors
        };
    }
    getFieldValue(obj, path) {
        return path.split('.').reduce((acc, part) => acc?.[part], obj);
    }
    getType(value) {
        if (value === null)
            return 'null';
        if (Array.isArray(value))
            return 'array';
        return typeof value;
    }
}
exports.TypeValidator = TypeValidator;
/**
 * Range validator for numeric fields
 */
class RangeValidator {
    field;
    min;
    max;
    constructor(field, min, max) {
        this.field = field;
        this.min = min;
        this.max = max;
    }
    async validate(task) {
        const errors = [];
        const value = this.getFieldValue(task.payload, this.field);
        if (typeof value !== 'number') {
            errors.push({
                field: this.field,
                message: `Field '${this.field}' must be a number`,
                code: 'NOT_A_NUMBER',
                severity: 'error'
            });
        }
        else {
            if (this.min !== undefined && value < this.min) {
                errors.push({
                    field: this.field,
                    message: `Field '${this.field}' must be >= ${this.min}`,
                    code: 'BELOW_MIN',
                    severity: 'error'
                });
            }
            if (this.max !== undefined && value > this.max) {
                errors.push({
                    field: this.field,
                    message: `Field '${this.field}' must be <= ${this.max}`,
                    code: 'ABOVE_MAX',
                    severity: 'error'
                });
            }
        }
        return {
            valid: errors.length === 0,
            errors
        };
    }
    getFieldValue(obj, path) {
        return path.split('.').reduce((acc, part) => acc?.[part], obj);
    }
}
exports.RangeValidator = RangeValidator;
/**
 * Pattern validator for string fields
 */
class PatternValidator {
    field;
    pattern;
    message;
    constructor(field, pattern, message) {
        this.field = field;
        this.pattern = pattern;
        this.message = message || `Field '${field}' does not match required pattern`;
    }
    async validate(task) {
        const errors = [];
        const value = this.getFieldValue(task.payload, this.field);
        if (typeof value !== 'string') {
            errors.push({
                field: this.field,
                message: `Field '${this.field}' must be a string`,
                code: 'NOT_A_STRING',
                severity: 'error'
            });
        }
        else if (!this.pattern.test(value)) {
            errors.push({
                field: this.field,
                message: this.message,
                code: 'PATTERN_MISMATCH',
                severity: 'error'
            });
        }
        return {
            valid: errors.length === 0,
            errors
        };
    }
    getFieldValue(obj, path) {
        return path.split('.').reduce((acc, part) => acc?.[part], obj);
    }
}
exports.PatternValidator = PatternValidator;
/**
 * Dependency validator
 */
class DependencyValidator {
    async validate(task) {
        const errors = [];
        const warnings = [];
        // Check for self-dependencies
        const taskId = task.metadata.id;
        if (task.dependencies.requires?.includes(taskId)) {
            errors.push({
                field: 'dependencies.requires',
                message: 'Task cannot depend on itself',
                code: 'SELF_DEPENDENCY',
                severity: 'error'
            });
        }
        // Check for circular dependencies (simplified check)
        const allDeps = [
            ...(task.dependencies.requires || []),
            ...(task.dependencies.blocks || [])
        ];
        const duplicates = allDeps.filter((dep, index) => allDeps.indexOf(dep) !== index);
        if (duplicates.length > 0) {
            warnings.push(`Duplicate dependencies found: ${duplicates.join(', ')}`);
        }
        // Check conditional dependencies
        for (const cond of task.dependencies.conditional || []) {
            if (!cond.condition || cond.condition.trim() === '') {
                errors.push({
                    field: 'dependencies.conditional',
                    message: 'Conditional dependency must have a condition',
                    code: 'MISSING_CONDITION',
                    severity: 'error'
                });
            }
        }
        return {
            valid: errors.length === 0,
            errors,
            warnings
        };
    }
}
exports.DependencyValidator = DependencyValidator;
// ============================================================================
// Task Factory Implementation
// ============================================================================
/**
 * Default task factory implementation
 */
class DefaultTaskFactory {
    validators;
    defaultHandlers;
    constructor() {
        this.validators = [new DependencyValidator()];
        this.defaultHandlers = new Map();
    }
    /**
     * Register a default handler
     */
    registerHandler(name, handler) {
        this.defaultHandlers.set(name, handler);
    }
    /**
     * Register a validator
     */
    registerValidator(validator) {
        this.validators.push(validator);
    }
    /**
     * Create a single task
     */
    createTask(config) {
        const builder = new TaskBuilder()
            .withName(config.name)
            .withType(config.type || types_1.TaskType.SEQUENTIAL)
            .withPriority(config.priority || types_1.TaskPriority.NORMAL)
            .withPayload(config.payload || {});
        // Set options
        if (config.options) {
            builder.withOptions(config.options);
        }
        // Set handler
        if (config.handler) {
            if (typeof config.handler === 'string') {
                const handler = this.defaultHandlers.get(config.handler);
                if (handler) {
                    builder.withHandler(handler);
                }
            }
            else {
                builder.withHandler(config.handler);
            }
        }
        // Set dependencies
        if (config.dependencies) {
            builder.requires(...config.dependencies);
        }
        // Set tags
        if (config.tags) {
            builder.withTags(...config.tags);
        }
        // Set metadata
        if (config.metadata) {
            builder.withLabels(config.metadata);
        }
        // Add validators
        for (const validator of this.validators) {
            builder.withValidator(validator);
        }
        return builder.build();
    }
    /**
     * Create batch tasks
     */
    createBatchTasks(configs) {
        const tasks = [];
        const batchId = (0, crypto_1.randomUUID)();
        for (let i = 0; i < configs.length; i++) {
            const task = this.createTask(configs[i]);
            // Add batch metadata
            task.metadata.labels = {
                ...task.metadata.labels,
                batchId,
                batchIndex: i.toString(),
                batchSize: configs.length.toString()
            };
            tasks.push(task);
        }
        return tasks;
    }
    /**
     * Create pipeline tasks
     */
    createPipelineTasks(configs) {
        const tasks = [];
        const pipelineId = (0, crypto_1.randomUUID)();
        for (let i = 0; i < configs.length; i++) {
            const task = this.createTask(configs[i]);
            // Add pipeline metadata
            task.metadata.labels = {
                ...task.metadata.labels,
                pipelineId,
                pipelineStage: i.toString(),
                pipelineLength: configs.length.toString()
            };
            // Add dependency on previous task
            if (i > 0) {
                task.dependencies.requires = [
                    ...(task.dependencies.requires || []),
                    tasks[i - 1].metadata.id
                ];
            }
            tasks.push(task);
        }
        return tasks;
    }
    /**
     * Create composite task
     */
    createCompositeTask(tasks) {
        const compositeId = (0, crypto_1.randomUUID)();
        // Create parent task
        const composite = new TaskBuilder()
            .withName('Composite Task')
            .withType(types_1.TaskType.COMPOSITE)
            .withPriority(types_1.TaskPriority.NORMAL)
            .withLabels({
            compositeId,
            childCount: tasks.length.toString()
        })
            .build();
        // Set all tasks as children
        for (const task of tasks) {
            task.context.parentTaskId = composite.metadata.id;
            task.metadata.labels = {
                ...task.metadata.labels,
                compositeId
            };
        }
        // Store child task IDs
        composite.payload = {
            childTasks: tasks.map(t => t.metadata.id)
        };
        return composite;
    }
    /**
     * Validate task configuration
     */
    async validateConfig(config) {
        const errors = [];
        const warnings = [];
        // Validate name
        if (!config.name || config.name.trim() === '') {
            errors.push({
                field: 'name',
                message: 'Task name is required',
                code: 'MISSING_NAME',
                severity: 'error'
            });
        }
        // Validate type
        if (config.type && !Object.values(types_1.TaskType).includes(config.type)) {
            errors.push({
                field: 'type',
                message: `Invalid task type: ${config.type}`,
                code: 'INVALID_TYPE',
                severity: 'error'
            });
        }
        // Validate priority
        if (config.priority !== undefined &&
            !Object.values(types_1.TaskPriority).includes(config.priority)) {
            errors.push({
                field: 'priority',
                message: `Invalid task priority: ${config.priority}`,
                code: 'INVALID_PRIORITY',
                severity: 'error'
            });
        }
        // Validate handler
        if (config.handler && typeof config.handler === 'string') {
            if (!this.defaultHandlers.has(config.handler)) {
                warnings.push(`Handler '${config.handler}' is not registered`);
            }
        }
        // Validate options
        if (config.options) {
            if (config.options.timeout && config.options.timeout <= 0) {
                errors.push({
                    field: 'options.timeout',
                    message: 'Timeout must be positive',
                    code: 'INVALID_TIMEOUT',
                    severity: 'error'
                });
            }
            if (config.options.maxConcurrency && config.options.maxConcurrency <= 0) {
                errors.push({
                    field: 'options.maxConcurrency',
                    message: 'Max concurrency must be positive',
                    code: 'INVALID_CONCURRENCY',
                    severity: 'error'
                });
            }
        }
        return {
            valid: errors.length === 0,
            errors,
            warnings
        };
    }
}
exports.DefaultTaskFactory = DefaultTaskFactory;
// ============================================================================
// Task Templates
// ============================================================================
/**
 * Common task templates
 */
class TaskTemplates {
    /**
     * Create an HTTP request task
     */
    static httpRequest(url, method = 'GET', options) {
        return new TaskBuilder()
            .withName(`HTTP ${method} Request`)
            .withType(types_1.TaskType.SEQUENTIAL)
            .withPayload({
            url,
            method,
            ...options
        })
            .withTags('http', 'network')
            .build();
    }
    /**
     * Create a file processing task
     */
    static fileProcessing(filePath, operation) {
        return new TaskBuilder()
            .withName(`File ${operation}`)
            .withType(types_1.TaskType.SEQUENTIAL)
            .withPayload({
            filePath,
            operation
        })
            .withTags('file', 'io')
            .build();
    }
    /**
     * Create a database query task
     */
    static databaseQuery(query, params) {
        return new TaskBuilder()
            .withName('Database Query')
            .withType(types_1.TaskType.SEQUENTIAL)
            .withPayload({
            query,
            params
        })
            .withTags('database', 'sql')
            .build();
    }
    /**
     * Create a notification task
     */
    static notification(recipient, message, type = 'email') {
        return new TaskBuilder()
            .withName(`Send ${type} Notification`)
            .withType(types_1.TaskType.SEQUENTIAL)
            .withPriority(types_1.TaskPriority.LOW)
            .withPayload({
            recipient,
            message,
            type
        })
            .withTags('notification', type)
            .build();
    }
    /**
     * Create a data transformation task
     */
    static dataTransformation(input, transformType) {
        return new TaskBuilder()
            .withName(`Data Transformation: ${transformType}`)
            .withType(types_1.TaskType.SEQUENTIAL)
            .withPayload({
            input,
            transformType
        })
            .withTags('data', 'transformation')
            .build();
    }
    /**
     * Create a validation task
     */
    static validation(data, rules) {
        return new TaskBuilder()
            .withName('Data Validation')
            .withType(types_1.TaskType.SEQUENTIAL)
            .withPriority(types_1.TaskPriority.HIGH)
            .withPayload({
            data,
            rules
        })
            .withTags('validation', 'quality')
            .build();
    }
    /**
     * Create a cleanup task
     */
    static cleanup(resources) {
        return new TaskBuilder()
            .withName('Resource Cleanup')
            .withType(types_1.TaskType.PARALLEL)
            .withPriority(types_1.TaskPriority.LOW)
            .withPayload({
            resources
        })
            .withTags('cleanup', 'maintenance')
            .withOptions({
            continueOnError: true
        })
            .build();
    }
}
exports.TaskTemplates = TaskTemplates;
//# sourceMappingURL=task-definition.js.map