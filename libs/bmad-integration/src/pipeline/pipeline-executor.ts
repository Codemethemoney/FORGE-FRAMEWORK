/**
 * @fileoverview Pipeline Executor - Handles execution flow and orchestration
 * @module @forge/bmad-integration/pipeline
 */

import { EventEmitter } from 'eventemitter3';
import { v4 as uuidv4 } from 'uuid';
import pLimit from 'p-limit';

import type { BMadTask, BMadResult } from '@forge/bmad-core';
import type { USAContract } from '@forge/usa-contracts';
import type { IAgent, AgentTask, AgentResult } from '@forge/agent-core';

/**
 * Pipeline execution stage
 */
export enum PipelineStage {
  INITIALIZING = 'initializing',
  CLARIFYING = 'clarifying',
  DECOMPOSING = 'decomposing',
  MAPPING = 'mapping',
  VALIDATING = 'validating',
  EXECUTING = 'executing',
  AGGREGATING = 'aggregating',
  REPORTING = 'reporting',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled'
}

/**
 * Pipeline execution options
 */
export interface PipelineOptions {
  parallel?: boolean;
  maxParallel?: number;
  timeout?: number;
  skipValidation?: boolean;
  dryRun?: boolean;
  checkpoints?: boolean;
}

/**
 * Pipeline checkpoint
 */
export interface PipelineCheckpoint {
  id: string;
  stage: PipelineStage;
  timestamp: Date;
  data: any;
  canResume: boolean;
}

/**
 * Pipeline executor class
 */
export class PipelineExecutor extends EventEmitter {
  private readonly id: string;
  private currentStage: PipelineStage;
  private checkpoints: Map<PipelineStage, PipelineCheckpoint>;
  private readonly limiter: pLimit.Limit;
  private abortController: AbortController;
  private startTime: number;
  private metrics: Map<string, any>;
  
  constructor(private options: PipelineOptions = {}) {
    super();
    this.id = uuidv4();
    this.currentStage = PipelineStage.INITIALIZING;
    this.checkpoints = new Map();
    this.limiter = pLimit(options.maxParallel || 5);
    this.abortController = new AbortController();
    this.startTime = Date.now();
    this.metrics = new Map();
  }
  
  /**
   * Execute a pipeline stage
   */
  public async executeStage<T, R>(
    stage: PipelineStage,
    handler: (input: T, signal: AbortSignal) => Promise<R>,
    input: T
  ): Promise<R> {
    this.transitionTo(stage);
    
    const stageStart = Date.now();
    this.emit('stage:start', { stage, input });
    
    try {
      // Check if cancelled
      if (this.abortController.signal.aborted) {
        throw new Error('Pipeline cancelled');
      }
      
      // Execute with timeout if specified
      let result: R;
      if (this.options.timeout) {
        result = await Promise.race([
          handler(input, this.abortController.signal),
          this.createTimeout(stage)
        ]);
      } else {
        result = await handler(input, this.abortController.signal);
      }
      
      // Create checkpoint if enabled
      if (this.options.checkpoints) {
        this.createCheckpoint(stage, result);
      }
      
      // Record metrics
      const duration = Date.now() - stageStart;
      this.metrics.set(`${stage}:duration`, duration);
      
      this.emit('stage:complete', { stage, result, duration });
      
      return result;
      
    } catch (error) {
      this.transitionTo(PipelineStage.FAILED);
      this.emit('stage:error', { stage, error });
      throw error;
    }
  }
  
  /**
   * Execute tasks in parallel with concurrency control
   */
  public async executeParallel<T, R>(
    tasks: T[],
    handler: (task: T) => Promise<R>,
    options?: {
      batchSize?: number;
      onProgress?: (completed: number, total: number) => void;
    }
  ): Promise<R[]> {
    const results: R[] = [];
    let completed = 0;
    
    if (options?.batchSize) {
      // Execute in batches
      for (let i = 0; i < tasks.length; i += options.batchSize) {
        const batch = tasks.slice(i, i + options.batchSize);
        const batchResults = await Promise.all(
          batch.map(task => 
            this.limiter(() => handler(task))
          )
        );
        results.push(...batchResults);
        
        completed += batch.length;
        options.onProgress?.(completed, tasks.length);
        
        // Check if cancelled between batches
        if (this.abortController.signal.aborted) {
          throw new Error('Pipeline cancelled');
        }
      }
    } else {
      // Execute all with concurrency limit
      const promises = tasks.map(task =>
        this.limiter(async () => {
          const result = await handler(task);
          completed++;
          options?.onProgress?.(completed, tasks.length);
          return result;
        })
      );
      
      const allResults = await Promise.all(promises);
      results.push(...allResults);
    }
    
    return results;
  }
  
  /**
   * Execute a conditional branch
   */
  public async executeBranch<T>(
    condition: () => boolean | Promise<boolean>,
    trueBranch: () => Promise<T>,
    falseBranch?: () => Promise<T>
  ): Promise<T | undefined> {
    const shouldExecuteTrueBranch = await condition();
    
    if (shouldExecuteTrueBranch) {
      return trueBranch();
    } else if (falseBranch) {
      return falseBranch();
    }
    
    return undefined;
  }
  
  /**
   * Execute with rollback capability
   */
  public async executeWithRollback<T>(
    execute: () => Promise<T>,
    rollback: (error: Error) => Promise<void>
  ): Promise<T> {
    try {
      return await execute();
    } catch (error) {
      this.emit('rollback:start', { error });
      
      try {
        await rollback(error as Error);
        this.emit('rollback:complete');
      } catch (rollbackError) {
        this.emit('rollback:error', { 
          originalError: error, 
          rollbackError 
        });
        throw rollbackError;
      }
      
      throw error;
    }
  }
  
  /**
   * Create a pipeline from components
   */
  public createPipeline<T = any>(): PipelineBuilder<T> {
    return new PipelineBuilder(this);
  }
  
  /**
   * Resume from checkpoint
   */
  public async resumeFromCheckpoint(
    stage: PipelineStage
  ): Promise<any> {
    const checkpoint = this.checkpoints.get(stage);
    
    if (!checkpoint) {
      throw new Error(`No checkpoint found for stage: ${stage}`);
    }
    
    if (!checkpoint.canResume) {
      throw new Error(`Stage ${stage} cannot be resumed`);
    }
    
    this.emit('resume', { stage, checkpoint });
    this.transitionTo(stage);
    
    return checkpoint.data;
  }
  
  /**
   * Cancel the pipeline execution
   */
  public cancel(): void {
    this.abortController.abort();
    this.transitionTo(PipelineStage.CANCELLED);
    this.emit('cancelled');
  }
  
  /**
   * Get current stage
   */
  public getCurrentStage(): PipelineStage {
    return this.currentStage;
  }
  
  /**
   * Get execution metrics
   */
  public getMetrics(): Record<string, any> {
    return Object.fromEntries(this.metrics);
  }
  
  /**
   * Get execution duration
   */
  public getDuration(): number {
    return Date.now() - this.startTime;
  }
  
  /**
   * Transition to a new stage
   */
  private transitionTo(stage: PipelineStage): void {
    const previousStage = this.currentStage;
    this.currentStage = stage;
    
    this.emit('stage:transition', {
      from: previousStage,
      to: stage
    });
  }
  
  /**
   * Create a checkpoint
   */
  private createCheckpoint(stage: PipelineStage, data: any): void {
    const checkpoint: PipelineCheckpoint = {
      id: uuidv4(),
      stage,
      timestamp: new Date(),
      data,
      canResume: this.isResumableStage(stage)
    };
    
    this.checkpoints.set(stage, checkpoint);
    this.emit('checkpoint:created', checkpoint);
  }
  
  /**
   * Check if stage is resumable
   */
  private isResumableStage(stage: PipelineStage): boolean {
    const nonResumableStages = [
      PipelineStage.EXECUTING,
      PipelineStage.FAILED,
      PipelineStage.CANCELLED
    ];
    
    return !nonResumableStages.includes(stage);
  }
  
  /**
   * Create timeout promise
   */
  private createTimeout(stage: PipelineStage): Promise<never> {
    return new Promise((_, reject) =>
      setTimeout(
        () => reject(new Error(`Stage ${stage} timed out`)),
        this.options.timeout
      )
    );
  }
}

/**
 * Pipeline builder for fluent API
 */
export class PipelineBuilder<T = any> {
  private steps: Array<(input: any) => Promise<any>> = [];
  
  constructor(private executor: PipelineExecutor) {}
  
  /**
   * Add a transformation step
   */
  public pipe<R>(
    handler: (input: T) => Promise<R> | R
  ): PipelineBuilder<R> {
    this.steps.push(async (input) => handler(input));
    return this as any;
  }
  
  /**
   * Add a tap step (side effect)
   */
  public tap(
    handler: (input: T) => Promise<void> | void
  ): PipelineBuilder<T> {
    this.steps.push(async (input) => {
      await handler(input);
      return input;
    });
    return this;
  }
  
  /**
   * Add a filter step
   */
  public filter(
    predicate: (input: T) => boolean | Promise<boolean>
  ): PipelineBuilder<T> {
    this.steps.push(async (input) => {
      const shouldPass = await predicate(input);
      if (!shouldPass) {
        throw new Error('Filter condition not met');
      }
      return input;
    });
    return this;
  }
  
  /**
   * Add error handling
   */
  public catch(
    handler: (error: Error) => T | Promise<T>
  ): PipelineBuilder<T> {
    this.steps.push(async (input) => {
      try {
        return input;
      } catch (error) {
        return handler(error as Error);
      }
    });
    return this;
  }
  
  /**
   * Execute the pipeline
   */
  public async execute(initialInput: any): Promise<T> {
    let result = initialInput;
    
    for (const step of this.steps) {
      result = await step(result);
    }
    
    return result;
  }
}

// Export types and classes
export {
  PipelineExecutor as default,
  PipelineStage,
  PipelineOptions,
  PipelineCheckpoint,
  PipelineBuilder
};
