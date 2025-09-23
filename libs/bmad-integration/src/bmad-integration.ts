/**
 * @fileoverview B-MAD Integration Layer - Core Orchestrator
 * @module @forge/bmad-integration
 * @description System-wide integration and orchestration for the B-MAD pipeline
 */

import { EventEmitter } from 'eventemitter3';
import { v4 as uuidv4 } from 'uuid';
import { LRUCache } from 'lru-cache';
import pLimit from 'p-limit';
import pRetry from 'p-retry';
import winston from 'winston';

// Import B-MAD components
import type { BMadTask, BMadResult, BMadMetadata } from '@forge/bmad-core';
import type { ClarificationResult } from '@forge/bmad-clarifier';
import type { USAContract } from '@forge/usa-contracts';
import type { TCodeURI } from '@forge/tcode-core';
import type { IAgent, AgentTask, AgentResult } from '@forge/agent-core';

/**
 * Pipeline execution result
 */
export interface ExecutionResult {
  id: string;
  prompt: string;
  clarified: ClarificationResult;
  tasks: BMadTask[];
  contracts: USAContract[];
  results: BMadResult[];
  final: BMadResult;
  report: ValidationReport;
  metrics: PipelineMetrics;
  timestamp: Date;
  duration: number;
  success: boolean;
  errors?: Error[];
}

/**
 * Pipeline metrics
 */
export interface PipelineMetrics {
  totalTasks: number;
  completedTasks: number;
  failedTasks: number;
  avgTaskTime: number;
  totalDuration: number;
  memoryUsage: number;
  cpuUsage: number;
  throughput: number;
  confidenceScore: number;
  validationScore: number;
}

/**
 * Validation report interface
 */
export interface ValidationReport {
  id: string;
  summary: string;
  details: ValidationDetail[];
  recommendations: string[];
  visualizations?: any[];
  timestamp: Date;
}

/**
 * Validation detail
 */
export interface ValidationDetail {
  phase: string;
  status: 'passed' | 'failed' | 'warning';
  message: string;
  confidence: number;
  duration: number;
}

/**
 * Integration configuration
 */
export interface IntegrationConfig {
  maxConcurrency?: number;
  retryAttempts?: number;
  retryDelay?: number;
  timeout?: number;
  cacheSize?: number;
  enableMetrics?: boolean;
  enableLogging?: boolean;
  logLevel?: string;
  eventBus?: EventEmitter;
}

/**
 * Pipeline phase definition
 */
export interface PipelinePhase {
  name: string;
  handler: (input: any) => Promise<any>;
  timeout: number;
  retryable: boolean;
  critical: boolean;
}

/**
 * B-MAD Integration Orchestrator
 * Coordinates the entire B-MAD pipeline from clarification to delivery
 */
export class BMadIntegration extends EventEmitter {
  private readonly config: Required<IntegrationConfig>;
  private readonly logger: winston.Logger;
  private readonly cache: LRUCache<string, any>;
  private readonly limiter: pLimit.Limit;
  
  // Component instances (to be injected)
  private clarifier: any;
  private decomposer: any;
  private mapper: any;
  private validator: any;
  private executor: any;
  private aggregator: any;
  private reporter: any;
  private agents: Map<string, IAgent>;
  
  // Pipeline phases
  private readonly phases: Map<string, PipelinePhase>;
  
  // Execution tracking
  private activeExecutions: Map<string, ExecutionContext>;
  private executionHistory: ExecutionResult[];
  
  constructor(config: IntegrationConfig = {}) {
    super();
    
    // Initialize configuration with defaults
    this.config = {
      maxConcurrency: config.maxConcurrency || 10,
      retryAttempts: config.retryAttempts || 3,
      retryDelay: config.retryDelay || 1000,
      timeout: config.timeout || 300000, // 5 minutes
      cacheSize: config.cacheSize || 100,
      enableMetrics: config.enableMetrics !== false,
      enableLogging: config.enableLogging !== false,
      logLevel: config.logLevel || 'info',
      eventBus: config.eventBus || this
    };
    
    // Initialize logger
    this.logger = winston.createLogger({
      level: this.config.logLevel,
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      ),
      transports: [
        new winston.transports.Console({
          format: winston.format.simple()
        })
      ]
    });
    
    // Initialize cache
    this.cache = new LRUCache<string, any>({
      max: this.config.cacheSize,
      ttl: 1000 * 60 * 15 // 15 minutes
    });
    
    // Initialize concurrency limiter
    this.limiter = pLimit(this.config.maxConcurrency);
    
    // Initialize component maps
    this.agents = new Map();
    this.phases = new Map();
    
    // Initialize execution tracking
    this.activeExecutions = new Map();
    this.executionHistory = [];
    
    // Register default pipeline phases
    this.registerDefaultPhases();
    
    this.logger.info('B-MAD Integration initialized', {
      config: this.config
    });
  }
  
  /**
   * Register default pipeline phases
   */
  private registerDefaultPhases(): void {
    this.phases.set('clarification', {
      name: 'Clarification',
      handler: this.clarifyPhase.bind(this),
      timeout: 30000,
      retryable: true,
      critical: false
    });
    
    this.phases.set('decomposition', {
      name: 'Decomposition',
      handler: this.decomposePhase.bind(this),
      timeout: 20000,
      retryable: true,
      critical: true
    });
    
    this.phases.set('mapping', {
      name: 'Mapping',
      handler: this.mapPhase.bind(this),
      timeout: 20000,
      retryable: true,
      critical: true
    });
    
    this.phases.set('validation', {
      name: 'Validation',
      handler: this.validatePhase.bind(this),
      timeout: 15000,
      retryable: true,
      critical: false
    });
    
    this.phases.set('execution', {
      name: 'Execution',
      handler: this.executePhase.bind(this),
      timeout: 120000,
      retryable: false,
      critical: true
    });
    
    this.phases.set('aggregation', {
      name: 'Aggregation',
      handler: this.aggregatePhase.bind(this),
      timeout: 20000,
      retryable: true,
      critical: true
    });
    
    this.phases.set('reporting', {
      name: 'Reporting',
      handler: this.reportPhase.bind(this),
      timeout: 10000,
      retryable: true,
      critical: false
    });
  }
  
  /**
   * Set component instances
   */
  public setComponents(components: {
    clarifier: any;
    decomposer: any;
    mapper: any;
    validator: any;
    executor: any;
    aggregator: any;
    reporter: any;
  }): void {
    this.clarifier = components.clarifier;
    this.decomposer = components.decomposer;
    this.mapper = components.mapper;
    this.validator = components.validator;
    this.executor = components.executor;
    this.aggregator = components.aggregator;
    this.reporter = components.reporter;
    
    this.logger.info('Components registered');
  }
  
  /**
   * Register an agent
   */
  public registerAgent(agent: IAgent): void {
    this.agents.set(agent.id, agent);
    this.logger.info(`Agent registered: ${agent.id}`);
  }
  
  /**
   * Execute the full B-MAD pipeline
   */
  public async executeFullPipeline(
    prompt: string,
    options: {
      skipClarification?: boolean;
      maxDepth?: number;
      confidence?: number;
    } = {}
  ): Promise<ExecutionResult> {
    const executionId = uuidv4();
    const startTime = Date.now();
    
    // Create execution context
    const context = new ExecutionContext(executionId, prompt);
    this.activeExecutions.set(executionId, context);
    
    this.logger.info('Starting pipeline execution', {
      executionId,
      prompt: prompt.substring(0, 100)
    });
    
    this.emit('pipeline:start', { executionId, prompt });
    
    try {
      // Phase 1: Clarification (optional)
      let clarified: ClarificationResult;
      if (!options.skipClarification) {
        clarified = await this.executePhaseWithRetry('clarification', { prompt });
      } else {
        clarified = {
          originalPrompt: prompt,
          clarifiedPrompt: prompt,
          requirements: {},
          questions: [],
          confidence: 1.0,
          completeness: 1.0
        };
      }
      context.clarified = clarified;
      
      // Phase 2: Decomposition
      const tasks = await this.executePhaseWithRetry('decomposition', {
        clarified,
        maxDepth: options.maxDepth || 5
      });
      context.tasks = tasks;
      
      // Phase 3: Mapping to contracts
      const contracts = await this.executePhaseWithRetry('mapping', { tasks });
      context.contracts = contracts;
      
      // Phase 4: Validation
      const validationResults = await this.executePhaseWithRetry('validation', {
        contracts
      });
      context.validations = validationResults;
      
      // Phase 5: Execution (parallel with concurrency control)
      const results = await this.executePhaseWithRetry('execution', {
        contracts,
        tasks
      });
      context.results = results;
      
      // Phase 6: Aggregation
      const final = await this.executePhaseWithRetry('aggregation', { results });
      context.final = final;
      
      // Phase 7: Reporting
      const report = await this.executePhaseWithRetry('reporting', {
        execution: context
      });
      context.report = report;
      
      // Calculate metrics
      const metrics = this.calculateMetrics(context);
      
      // Create final result
      const executionResult: ExecutionResult = {
        id: executionId,
        prompt,
        clarified,
        tasks,
        contracts,
        results,
        final,
        report,
        metrics,
        timestamp: new Date(),
        duration: Date.now() - startTime,
        success: true
      };
      
      // Store in history
      this.executionHistory.push(executionResult);
      
      // Cleanup
      this.activeExecutions.delete(executionId);
      
      this.logger.info('Pipeline execution completed', {
        executionId,
        duration: executionResult.duration,
        metrics
      });
      
      this.emit('pipeline:complete', executionResult);
      
      return executionResult;
      
    } catch (error) {
      const errorResult: ExecutionResult = {
        id: executionId,
        prompt,
        clarified: context.clarified || {} as ClarificationResult,
        tasks: context.tasks || [],
        contracts: context.contracts || [],
        results: context.results || [],
        final: {} as BMadResult,
        report: {} as ValidationReport,
        metrics: {} as PipelineMetrics,
        timestamp: new Date(),
        duration: Date.now() - startTime,
        success: false,
        errors: [error as Error]
      };
      
      this.activeExecutions.delete(executionId);
      this.executionHistory.push(errorResult);
      
      this.logger.error('Pipeline execution failed', {
        executionId,
        error: (error as Error).message
      });
      
      this.emit('pipeline:error', { executionId, error });
      
      throw error;
    }
  }
  
  /**
   * Execute a phase with retry logic
   */
  private async executePhaseWithRetry(
    phaseName: string,
    input: any
  ): Promise<any> {
    const phase = this.phases.get(phaseName);
    if (!phase) {
      throw new Error(`Unknown phase: ${phaseName}`);
    }
    
    const executeWithTimeout = async () => {
      return Promise.race([
        phase.handler(input),
        new Promise((_, reject) =>
          setTimeout(
            () => reject(new Error(`Phase ${phaseName} timed out`)),
            phase.timeout
          )
        )
      ]);
    };
    
    if (phase.retryable) {
      return pRetry(executeWithTimeout, {
        retries: this.config.retryAttempts,
        minTimeout: this.config.retryDelay,
        onFailedAttempt: (error) => {
          this.logger.warn(`Phase ${phaseName} attempt failed`, {
            attempt: error.attemptNumber,
            error: error.message
          });
        }
      });
    } else {
      return executeWithTimeout();
    }
  }
  
  // Phase handlers (simplified - would call actual components)
  
  private async clarifyPhase(input: { prompt: string }): Promise<ClarificationResult> {
    if (!this.clarifier) {
      throw new Error('Clarifier not initialized');
    }
    return this.clarifier.clarify(input.prompt);
  }
  
  private async decomposePhase(input: {
    clarified: ClarificationResult;
    maxDepth: number;
  }): Promise<BMadTask[]> {
    if (!this.decomposer) {
      throw new Error('Decomposer not initialized');
    }
    return this.decomposer.decompose(input.clarified, input.maxDepth);
  }
  
  private async mapPhase(input: { tasks: BMadTask[] }): Promise<USAContract[]> {
    if (!this.mapper) {
      throw new Error('Mapper not initialized');
    }
    return Promise.all(
      input.tasks.map(task => this.mapper.mapToContract(task))
    );
  }
  
  private async validatePhase(input: {
    contracts: USAContract[];
  }): Promise<any[]> {
    if (!this.validator) {
      throw new Error('Validator not initialized');
    }
    return Promise.all(
      input.contracts.map(contract => this.validator.validate(contract))
    );
  }
  
  private async executePhase(input: {
    contracts: USAContract[];
    tasks: BMadTask[];
  }): Promise<BMadResult[]> {
    if (!this.executor) {
      throw new Error('Executor not initialized');
    }
    
    // Execute with concurrency control
    const executeTask = async (task: BMadTask, contract: USAContract) => {
      return this.limiter(() => this.executor.execute(task, contract));
    };
    
    return Promise.all(
      input.tasks.map((task, i) =>
        executeTask(task, input.contracts[i])
      )
    );
  }
  
  private async aggregatePhase(input: {
    results: BMadResult[];
  }): Promise<BMadResult> {
    if (!this.aggregator) {
      throw new Error('Aggregator not initialized');
    }
    return this.aggregator.aggregate(input.results);
  }
  
  private async reportPhase(input: {
    execution: ExecutionContext;
  }): Promise<ValidationReport> {
    if (!this.reporter) {
      throw new Error('Reporter not initialized');
    }
    return this.reporter.generate(input.execution);
  }
  
  /**
   * Calculate pipeline metrics
   */
  private calculateMetrics(context: ExecutionContext): PipelineMetrics {
    const completedTasks = context.results?.filter(r => r.success).length || 0;
    const totalTasks = context.tasks?.length || 0;
    const failedTasks = totalTasks - completedTasks;
    
    // Calculate average task time
    const taskTimes = context.results?.map(r => r.metrics?.duration || 0) || [];
    const avgTaskTime = taskTimes.length > 0
      ? taskTimes.reduce((a, b) => a + b, 0) / taskTimes.length
      : 0;
    
    // Calculate confidence score
    const confidenceScores = context.results?.map(r => r.confidence || 0) || [];
    const confidenceScore = confidenceScores.length > 0
      ? confidenceScores.reduce((a, b) => a + b, 0) / confidenceScores.length
      : 0;
    
    // Memory and CPU usage (simplified - would use actual metrics)
    const memoryUsage = process.memoryUsage().heapUsed / 1024 / 1024; // MB
    const cpuUsage = process.cpuUsage().user / 1000000; // seconds
    
    return {
      totalTasks,
      completedTasks,
      failedTasks,
      avgTaskTime,
      totalDuration: Date.now() - context.startTime,
      memoryUsage,
      cpuUsage,
      throughput: totalTasks / ((Date.now() - context.startTime) / 1000),
      confidenceScore,
      validationScore: completedTasks / totalTasks
    };
  }
  
  /**
   * Get execution status
   */
  public getExecutionStatus(executionId: string): ExecutionContext | undefined {
    return this.activeExecutions.get(executionId);
  }
  
  /**
   * Get execution history
   */
  public getExecutionHistory(limit: number = 10): ExecutionResult[] {
    return this.executionHistory.slice(-limit);
  }
  
  /**
   * Clear cache
   */
  public clearCache(): void {
    this.cache.clear();
    this.logger.info('Cache cleared');
  }
  
  /**
   * Shutdown the integration
   */
  public async shutdown(): Promise<void> {
    // Cancel active executions
    for (const [id, context] of this.activeExecutions) {
      context.cancelled = true;
      this.logger.warn(`Cancelling execution: ${id}`);
    }
    
    // Clear resources
    this.activeExecutions.clear();
    this.cache.clear();
    
    // Shutdown agents
    for (const agent of this.agents.values()) {
      await agent.shutdown?.();
    }
    
    this.logger.info('B-MAD Integration shutdown complete');
    this.emit('shutdown');
  }
}

/**
 * Execution context for tracking pipeline state
 */
class ExecutionContext {
  public readonly id: string;
  public readonly prompt: string;
  public readonly startTime: number;
  public clarified?: ClarificationResult;
  public tasks?: BMadTask[];
  public contracts?: USAContract[];
  public validations?: any[];
  public results?: BMadResult[];
  public final?: BMadResult;
  public report?: ValidationReport;
  public cancelled: boolean = false;
  
  constructor(id: string, prompt: string) {
    this.id = id;
    this.prompt = prompt;
    this.startTime = Date.now();
  }
}

// Export types and main class
export {
  BMadIntegration as default,
  ExecutionContext,
  IntegrationConfig,
  PipelinePhase,
  PipelineMetrics,
  ValidationReport,
  ValidationDetail
};
