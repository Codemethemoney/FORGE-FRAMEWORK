/**
 * @fileoverview Task Definition Module
 * @module @forge/agent-tasks/definition
 * @version 1.0.0
 * 
 * Implements task schemas, validation, and factory patterns for creating
 * well-formed tasks with comprehensive validation and type safety.
 */

import { randomUUID } from 'crypto';
import {
  Task,
  TaskConfig,
  TaskMetadata,
  TaskContext,
  TaskOptions,
  TaskDependencies,
  TaskPriority,
  TaskType,
  TaskStatus,
  TaskHandler,
  TaskValidator,
  TaskTransformer,
  TaskHooks,
  ValidationResult,
  ValidationError,
  TaskFactory,
  ConditionalDependency,
  RetryPolicy
} from '../types';

// ============================================================================
// Task Schema Definitions
// ============================================================================

/**
 * Default task options
 */
const DEFAULT_TASK_OPTIONS: TaskOptions = {
  async: true,
  timeout: 30000,              // 30 seconds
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
const DEFAULT_RETRY_POLICY: RetryPolicy = {
  maxAttempts: 3,
  backoffType: 'exponential',
  initialDelay: 1000,          // 1 second
  maxDelay: 30000,            // 30 seconds
  backoffMultiplier: 2,
  retryableErrors: ['TIMEOUT', 'NETWORK_ERROR', 'RATE_LIMIT']
};

// ============================================================================
// Task Builder
// ============================================================================

/**
 * Fluent task builder for creating tasks
 */
export class TaskBuilder {
  private metadata: Partial<TaskMetadata>;
  private context: Partial<TaskContext>;
  private options: TaskOptions;
  private dependencies: TaskDependencies;
  private payload: any;
  private handler?: TaskHandler;
  private validators: TaskValidator[];
  private transformers: TaskTransformer[];
  private hooks: TaskHooks;

  constructor() {
    this.metadata = {
      id: randomUUID(),
      type: TaskType.SEQUENTIAL,
      priority: TaskPriority.NORMAL,
      createdAt: new Date(),
      updatedAt: new Date(),
      version: '1.0.0'
    };
    this.context = {
      correlationId: randomUUID(),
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
  withName(name: string): TaskBuilder {
    this.metadata.name = name;
    return this;
  }

  /**
   * Set task description
   */
  withDescription(description: string): TaskBuilder {
    this.metadata.description = description;
    return this;
  }

  /**
   * Set task type
   */
  withType(type: TaskType): TaskBuilder {
    this.metadata.type = type;
    return this;
  }

  /**
   * Set task priority
   */
  withPriority(priority: TaskPriority): TaskBuilder {
    this.metadata.priority = priority;
    return this;
  }

  /**
   * Add task tags
   */
  withTags(...tags: string[]): TaskBuilder {
    this.metadata.tags = [...(this.metadata.tags || []), ...tags];
    return this;
  }

  /**
   * Add task labels
   */
  withLabels(labels: Record<string, string>): TaskBuilder {
    this.metadata.labels = { ...(this.metadata.labels || {}), ...labels };
    return this;
  }

  /**
   * Set parent task
   */
  withParent(parentTaskId: string): TaskBuilder {
    this.context.parentTaskId = parentTaskId;
    return this;
  }

  /**
   * Set agent ID
   */
  withAgent(agentId: string): TaskBuilder {
    this.context.agentId = agentId;
    return this;
  }

  /**
   * Set environment variables
   */
  withEnvironment(environment: Record<string, any>): TaskBuilder {
    this.context.environment = { ...(this.context.environment || {}), ...environment };
    return this;
  }

  /**
   * Add context variable
   */
  withVariable(key: string, value: any): TaskBuilder {
    this.context.variables!.set(key, value);
    return this;
  }

  /**
   * Add secret
   */
  withSecret(key: string, value: string): TaskBuilder {
    this.context.secrets!.set(key, value);
    return this;
  }

  /**
   * Set timeout
   */
  withTimeout(timeout: number): TaskBuilder {
    this.options.timeout = timeout;
    this.context.timeout = timeout;
    return this;
  }

  /**
   * Set retry policy
   */
  withRetryPolicy(policy: Partial<RetryPolicy>): TaskBuilder {
    this.context.retryPolicy = { ...DEFAULT_RETRY_POLICY, ...policy };
    this.options.retries = policy.maxAttempts || this.options.retries;
    return this;
  }

  /**
   * Set task options
   */
  withOptions(options: Partial<TaskOptions>): TaskBuilder {
    this.options = { ...this.options, ...options };
    return this;
  }

  /**
   * Add required dependencies
   */
  requires(...taskIds: string[]): TaskBuilder {
    this.dependencies.requires = [...(this.dependencies.requires || []), ...taskIds];
    return this;
  }

  /**
   * Add blocking dependencies
   */
  blocks(...taskIds: string[]): TaskBuilder {
    this.dependencies.blocks = [...(this.dependencies.blocks || []), ...taskIds];
    return this;
  }

  /**
   * Add optional dependencies
   */
  optionalRequires(...taskIds: string[]): TaskBuilder {
    this.dependencies.optional = [...(this.dependencies.optional || []), ...taskIds];
    return this;
  }

  /**
   * Add conditional dependency
   */
  conditionalRequires(dependency: ConditionalDependency): TaskBuilder {
    this.dependencies.conditional = [...(this.dependencies.conditional || []), dependency];
    return this;
  }

  /**
   * Set task payload
   */
  withPayload(payload: any): TaskBuilder {
    this.payload = payload;
    return this;
  }

  /**
   * Set task handler
   */
  withHandler(handler: TaskHandler): TaskBuilder {
    this.handler = handler;
    return this;
  }

  /**
   * Add validator
   */
  withValidator(validator: TaskValidator): TaskBuilder {
    this.validators.push(validator);
    return this;
  }

  /**
   * Add transformer
   */
  withTransformer(transformer: TaskTransformer): TaskBuilder {
    this.transformers.push(transformer);
    return this;
  }

  /**
   * Add lifecycle hook
   */
  withHook<K extends keyof TaskHooks>(
    hook: K,
    handler: NonNullable<TaskHooks[K]>
  ): TaskBuilder {
    (this.hooks as any)[hook] = handler;
    return this;
  }

  /**
   * Build the task
   */
  build(): Task {
    if (!this.metadata.name) {
      throw new Error('Task name is required');
    }

    return {
      metadata: this.metadata as TaskMetadata,
      context: this.context as TaskContext,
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

// ============================================================================
// Task Validators
// ============================================================================

/**
 * Required fields validator
 */
export class RequiredFieldsValidator implements TaskValidator {
  private requiredFields: string[];

  constructor(requiredFields: string[]) {
    this.requiredFields = requiredFields;
  }

  async validate(task: Task): Promise<ValidationResult> {
    const errors: ValidationError[] = [];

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

  private getFieldValue(obj: any, path: string): any {
    return path.split('.').reduce((acc, part) => acc?.[part], obj);
  }
}

/**
 * Type validator for task payloads
 */
export class TypeValidator implements TaskValidator {
  private schema: Record<string, string>;

  constructor(schema: Record<string, string>) {
    this.schema = schema;
  }

  async validate(task: Task): Promise<ValidationResult> {
    const errors: ValidationError[] = [];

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

  private getFieldValue(obj: any, path: string): any {
    return path.split('.').reduce((acc, part) => acc?.[part], obj);
  }

  private getType(value: any): string {
    if (value === null) return 'null';
    if (Array.isArray(value)) return 'array';
    return typeof value;
  }
}

/**
 * Range validator for numeric fields
 */
export class RangeValidator implements TaskValidator {
  private field: string;
  private min?: number;
  private max?: number;

  constructor(field: string, min?: number, max?: number) {
    this.field = field;
    this.min = min;
    this.max = max;
  }

  async validate(task: Task): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const value = this.getFieldValue(task.payload, this.field);

    if (typeof value !== 'number') {
      errors.push({
        field: this.field,
        message: `Field '${this.field}' must be a number`,
        code: 'NOT_A_NUMBER',
        severity: 'error'
      });
    } else {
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

  private getFieldValue(obj: any, path: string): any {
    return path.split('.').reduce((acc, part) => acc?.[part], obj);
  }
}

/**
 * Pattern validator for string fields
 */
export class PatternValidator implements TaskValidator {
  private field: string;
  private pattern: RegExp;
  private message: string;

  constructor(field: string, pattern: RegExp, message?: string) {
    this.field = field;
    this.pattern = pattern;
    this.message = message || `Field '${field}' does not match required pattern`;
  }

  async validate(task: Task): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const value = this.getFieldValue(task.payload, this.field);

    if (typeof value !== 'string') {
      errors.push({
        field: this.field,
        message: `Field '${this.field}' must be a string`,
        code: 'NOT_A_STRING',
        severity: 'error'
      });
    } else if (!this.pattern.test(value)) {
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

  private getFieldValue(obj: any, path: string): any {
    return path.split('.').reduce((acc, part) => acc?.[part], obj);
  }
}

/**
 * Dependency validator
 */
export class DependencyValidator implements TaskValidator {
  async validate(task: Task): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: string[] = [];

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

// ============================================================================
// Task Factory Implementation
// ============================================================================

/**
 * Default task factory implementation
 */
export class DefaultTaskFactory implements TaskFactory {
  private validators: TaskValidator[];
  private defaultHandlers: Map<string, TaskHandler>;

  constructor() {
    this.validators = [new DependencyValidator()];
    this.defaultHandlers = new Map();
  }

  /**
   * Register a default handler
   */
  registerHandler(name: string, handler: TaskHandler): void {
    this.defaultHandlers.set(name, handler);
  }

  /**
   * Register a validator
   */
  registerValidator(validator: TaskValidator): void {
    this.validators.push(validator);
  }

  /**
   * Create a single task
   */
  createTask(config: TaskConfig): Task {
    const builder = new TaskBuilder()
      .withName(config.name)
      .withType(config.type || TaskType.SEQUENTIAL)
      .withPriority(config.priority || TaskPriority.NORMAL)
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
      } else {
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
  createBatchTasks(configs: TaskConfig[]): Task[] {
    const tasks: Task[] = [];
    const batchId = randomUUID();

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
  createPipelineTasks(configs: TaskConfig[]): Task[] {
    const tasks: Task[] = [];
    const pipelineId = randomUUID();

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
  createCompositeTask(tasks: Task[]): Task {
    const compositeId = randomUUID();

    // Create parent task
    const composite = new TaskBuilder()
      .withName('Composite Task')
      .withType(TaskType.COMPOSITE)
      .withPriority(TaskPriority.NORMAL)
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
  async validateConfig(config: TaskConfig): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: string[] = [];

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
    if (config.type && !Object.values(TaskType).includes(config.type)) {
      errors.push({
        field: 'type',
        message: `Invalid task type: ${config.type}`,
        code: 'INVALID_TYPE',
        severity: 'error'
      });
    }

    // Validate priority
    if (config.priority !== undefined && 
        !Object.values(TaskPriority).includes(config.priority)) {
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

// ============================================================================
// Task Templates
// ============================================================================

/**
 * Common task templates
 */
export class TaskTemplates {
  /**
   * Create an HTTP request task
   */
  static httpRequest(url: string, method = 'GET', options?: any): Task {
    return new TaskBuilder()
      .withName(`HTTP ${method} Request`)
      .withType(TaskType.SEQUENTIAL)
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
  static fileProcessing(filePath: string, operation: string): Task {
    return new TaskBuilder()
      .withName(`File ${operation}`)
      .withType(TaskType.SEQUENTIAL)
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
  static databaseQuery(query: string, params?: any[]): Task {
    return new TaskBuilder()
      .withName('Database Query')
      .withType(TaskType.SEQUENTIAL)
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
  static notification(recipient: string, message: string, type = 'email'): Task {
    return new TaskBuilder()
      .withName(`Send ${type} Notification`)
      .withType(TaskType.SEQUENTIAL)
      .withPriority(TaskPriority.LOW)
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
  static dataTransformation(input: any, transformType: string): Task {
    return new TaskBuilder()
      .withName(`Data Transformation: ${transformType}`)
      .withType(TaskType.SEQUENTIAL)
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
  static validation(data: any, rules: any[]): Task {
    return new TaskBuilder()
      .withName('Data Validation')
      .withType(TaskType.SEQUENTIAL)
      .withPriority(TaskPriority.HIGH)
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
  static cleanup(resources: string[]): Task {
    return new TaskBuilder()
      .withName('Resource Cleanup')
      .withType(TaskType.PARALLEL)
      .withPriority(TaskPriority.LOW)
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

// ============================================================================
// Export
// ============================================================================

export {
  TaskBuilder,
  DefaultTaskFactory,
  TaskTemplates,
  RequiredFieldsValidator,
  TypeValidator,
  RangeValidator,
  PatternValidator,
  DependencyValidator
};
