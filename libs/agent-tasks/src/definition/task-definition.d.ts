/**
 * @fileoverview Task Definition Module
 * @module @forge/agent-tasks/definition
 * @version 1.0.0
 *
 * Implements task schemas, validation, and factory patterns for creating
 * well-formed tasks with comprehensive validation and type safety.
 */
import { Task, TaskConfig, TaskOptions, TaskPriority, TaskType, TaskHandler, TaskValidator, TaskTransformer, TaskHooks, ValidationResult, TaskFactory, ConditionalDependency, RetryPolicy } from '../types';
/**
 * Fluent task builder for creating tasks
 */
export declare class TaskBuilder {
    private metadata;
    private context;
    private options;
    private dependencies;
    private payload;
    private handler?;
    private validators;
    private transformers;
    private hooks;
    constructor();
    /**
     * Set task name
     */
    withName(name: string): TaskBuilder;
    /**
     * Set task description
     */
    withDescription(description: string): TaskBuilder;
    /**
     * Set task type
     */
    withType(type: TaskType): TaskBuilder;
    /**
     * Set task priority
     */
    withPriority(priority: TaskPriority): TaskBuilder;
    /**
     * Add task tags
     */
    withTags(...tags: string[]): TaskBuilder;
    /**
     * Add task labels
     */
    withLabels(labels: Record<string, string>): TaskBuilder;
    /**
     * Set parent task
     */
    withParent(parentTaskId: string): TaskBuilder;
    /**
     * Set agent ID
     */
    withAgent(agentId: string): TaskBuilder;
    /**
     * Set environment variables
     */
    withEnvironment(environment: Record<string, any>): TaskBuilder;
    /**
     * Add context variable
     */
    withVariable(key: string, value: any): TaskBuilder;
    /**
     * Add secret
     */
    withSecret(key: string, value: string): TaskBuilder;
    /**
     * Set timeout
     */
    withTimeout(timeout: number): TaskBuilder;
    /**
     * Set retry policy
     */
    withRetryPolicy(policy: Partial<RetryPolicy>): TaskBuilder;
    /**
     * Set task options
     */
    withOptions(options: Partial<TaskOptions>): TaskBuilder;
    /**
     * Add required dependencies
     */
    requires(...taskIds: string[]): TaskBuilder;
    /**
     * Add blocking dependencies
     */
    blocks(...taskIds: string[]): TaskBuilder;
    /**
     * Add optional dependencies
     */
    optionalRequires(...taskIds: string[]): TaskBuilder;
    /**
     * Add conditional dependency
     */
    conditionalRequires(dependency: ConditionalDependency): TaskBuilder;
    /**
     * Set task payload
     */
    withPayload(payload: any): TaskBuilder;
    /**
     * Set task handler
     */
    withHandler(handler: TaskHandler): TaskBuilder;
    /**
     * Add validator
     */
    withValidator(validator: TaskValidator): TaskBuilder;
    /**
     * Add transformer
     */
    withTransformer(transformer: TaskTransformer): TaskBuilder;
    /**
     * Add lifecycle hook
     */
    withHook<K extends keyof TaskHooks>(hook: K, handler: NonNullable<TaskHooks[K]>): TaskBuilder;
    /**
     * Build the task
     */
    build(): Task;
}
/**
 * Required fields validator
 */
export declare class RequiredFieldsValidator implements TaskValidator {
    private requiredFields;
    constructor(requiredFields: string[]);
    validate(task: Task): Promise<ValidationResult>;
    private getFieldValue;
}
/**
 * Type validator for task payloads
 */
export declare class TypeValidator implements TaskValidator {
    private schema;
    constructor(schema: Record<string, string>);
    validate(task: Task): Promise<ValidationResult>;
    private getFieldValue;
    private getType;
}
/**
 * Range validator for numeric fields
 */
export declare class RangeValidator implements TaskValidator {
    private field;
    private min?;
    private max?;
    constructor(field: string, min?: number, max?: number);
    validate(task: Task): Promise<ValidationResult>;
    private getFieldValue;
}
/**
 * Pattern validator for string fields
 */
export declare class PatternValidator implements TaskValidator {
    private field;
    private pattern;
    private message;
    constructor(field: string, pattern: RegExp, message?: string);
    validate(task: Task): Promise<ValidationResult>;
    private getFieldValue;
}
/**
 * Dependency validator
 */
export declare class DependencyValidator implements TaskValidator {
    validate(task: Task): Promise<ValidationResult>;
}
/**
 * Default task factory implementation
 */
export declare class DefaultTaskFactory implements TaskFactory {
    private validators;
    private defaultHandlers;
    constructor();
    /**
     * Register a default handler
     */
    registerHandler(name: string, handler: TaskHandler): void;
    /**
     * Register a validator
     */
    registerValidator(validator: TaskValidator): void;
    /**
     * Create a single task
     */
    createTask(config: TaskConfig): Task;
    /**
     * Create batch tasks
     */
    createBatchTasks(configs: TaskConfig[]): Task[];
    /**
     * Create pipeline tasks
     */
    createPipelineTasks(configs: TaskConfig[]): Task[];
    /**
     * Create composite task
     */
    createCompositeTask(tasks: Task[]): Task;
    /**
     * Validate task configuration
     */
    validateConfig(config: TaskConfig): Promise<ValidationResult>;
}
/**
 * Common task templates
 */
export declare class TaskTemplates {
    /**
     * Create an HTTP request task
     */
    static httpRequest(url: string, method?: string, options?: any): Task;
    /**
     * Create a file processing task
     */
    static fileProcessing(filePath: string, operation: string): Task;
    /**
     * Create a database query task
     */
    static databaseQuery(query: string, params?: any[]): Task;
    /**
     * Create a notification task
     */
    static notification(recipient: string, message: string, type?: string): Task;
    /**
     * Create a data transformation task
     */
    static dataTransformation(input: any, transformType: string): Task;
    /**
     * Create a validation task
     */
    static validation(data: any, rules: any[]): Task;
    /**
     * Create a cleanup task
     */
    static cleanup(resources: string[]): Task;
}
export { TaskBuilder, DefaultTaskFactory, TaskTemplates, RequiredFieldsValidator, TypeValidator, RangeValidator, PatternValidator, DependencyValidator };
//# sourceMappingURL=task-definition.d.ts.map