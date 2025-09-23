/**
 * @fileoverview Integration Adapters - Connect B-MAD components with external systems
 * @module @forge/bmad-integration/adapters
 */

import { EventEmitter } from 'eventemitter3';
import type { BMadTask, BMadResult } from '@forge/bmad-core';
import type { USAContract } from '@forge/usa-contracts';
import type { TCodeURI } from '@forge/tcode-core';
import type { IAgent, AgentTask, AgentResult } from '@forge/agent-core';

/**
 * Base adapter interface
 */
export interface IAdapter<TInput = any, TOutput = any> {
  name: string;
  version: string;
  transform(input: TInput): Promise<TOutput>;
  validate(input: TInput): boolean;
  initialize(): Promise<void>;
  shutdown(): Promise<void>;
}

/**
 * Base adapter class
 */
export abstract class BaseAdapter<TInput = any, TOutput = any>
  extends EventEmitter
  implements IAdapter<TInput, TOutput> {
  
  public abstract readonly name: string;
  public abstract readonly version: string;
  protected initialized: boolean = false;
  
  /**
   * Initialize the adapter
   */
  public async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }
    
    await this.onInitialize();
    this.initialized = true;
    this.emit('initialized');
  }
  
  /**
   * Shutdown the adapter
   */
  public async shutdown(): Promise<void> {
    if (!this.initialized) {
      return;
    }
    
    await this.onShutdown();
    this.initialized = false;
    this.emit('shutdown');
  }
  
  /**
   * Transform input to output
   */
  public abstract transform(input: TInput): Promise<TOutput>;
  
  /**
   * Validate input
   */
  public abstract validate(input: TInput): boolean;
  
  /**
   * Hook for initialization
   */
  protected abstract onInitialize(): Promise<void>;
  
  /**
   * Hook for shutdown
   */
  protected abstract onShutdown(): Promise<void>;
}

/**
 * Agent adapter - Converts B-MAD tasks to agent tasks
 */
export class AgentAdapter extends BaseAdapter<BMadTask, AgentTask> {
  public readonly name = 'AgentAdapter';
  public readonly version = '1.0.0';
  
  /**
   * Transform B-MAD task to agent task
   */
  public async transform(task: BMadTask): Promise<AgentTask> {
    return {
      id: task.id,
      type: this.mapTaskType(task.type),
      priority: task.metadata?.priority || 1,
      dependencies: task.dependencies || [],
      input: {
        name: task.name,
        description: task.description,
        complexity: task.complexity,
        metadata: task.metadata
      },
      expectedOutput: {
        type: 'bmad_result',
        schema: {}
      },
      constraints: {
        maxExecutionTime: task.metadata?.timeout || 60000,
        maxRetries: 3,
        requiredConfidence: task.confidence || 0.8
      },
      metadata: {
        bmadTaskId: task.id,
        level: task.level,
        parentId: task.parentId
      }
    };
  }
  
  /**
   * Validate B-MAD task
   */
  public validate(task: BMadTask): boolean {
    return !!(
      task.id &&
      task.name &&
      task.type &&
      typeof task.level === 'number'
    );
  }
  
  /**
   * Map task type
   */
  private mapTaskType(bmadType: string): string {
    const typeMapping: Record<string, string> = {
      'atomic': 'execute',
      'composite': 'orchestrate',
      'validation': 'validate',
      'aggregation': 'aggregate'
    };
    
    return typeMapping[bmadType] || 'execute';
  }
  
  protected async onInitialize(): Promise<void> {
    // No special initialization needed
  }
  
  protected async onShutdown(): Promise<void> {
    // No special cleanup needed
  }
}

/**
 * Contract adapter - Converts B-MAD tasks to US-A contracts
 */
export class ContractAdapter extends BaseAdapter<BMadTask, USAContract> {
  public readonly name = 'ContractAdapter';
  public readonly version = '1.0.0';
  
  /**
   * Transform B-MAD task to US-A contract
   */
  public async transform(task: BMadTask): Promise<USAContract> {
    return {
      id: `contract-${task.id}`,
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      intent: {
        description: task.description || task.name,
        businessValue: task.metadata?.businessValue || 'medium',
        userStory: this.generateUserStory(task)
      },
      scope: {
        included: this.generateIncludedScope(task),
        excluded: this.generateExcludedScope(task),
        boundaries: {
          maxChangedFiles: 10,
          maxLinesOfCode: 500,
          allowedPaths: task.metadata?.allowedPaths || [],
          prohibitedPaths: task.metadata?.prohibitedPaths || []
        }
      },
      acceptance: {
        criteria: this.generateAcceptanceCriteria(task),
        validations: this.generateValidations(task)
      },
      compliance: {
        required: true,
        rules: this.generateComplianceRules(task)
      },
      rollback: {
        enabled: true,
        checkpoints: [],
        strategy: 'git-revert'
      }
    } as USAContract;
  }
  
  /**
   * Validate B-MAD task for contract generation
   */
  public validate(task: BMadTask): boolean {
    return !!(
      task.id &&
      task.name &&
      (task.description || task.metadata?.requirements)
    );
  }
  
  private generateUserStory(task: BMadTask): string {
    return `As a ${task.metadata?.actor || 'user'}, ` +
           `I want to ${task.name}, ` +
           `so that ${task.metadata?.benefit || 'the task is completed'}`;
  }
  
  private generateIncludedScope(task: BMadTask): string[] {
    const scope: string[] = [];
    
    if (task.name) scope.push(task.name);
    if (task.description) scope.push(task.description);
    if (task.metadata?.requirements) {
      scope.push(...Object.values(task.metadata.requirements));
    }
    
    return scope;
  }
  
  private generateExcludedScope(task: BMadTask): string[] {
    return task.metadata?.exclusions || [
      'Changes to core infrastructure',
      'Breaking changes to APIs',
      'Modifications to security policies'
    ];
  }
  
  private generateAcceptanceCriteria(task: BMadTask): Array<{
    id: string;
    description: string;
    type: string;
    required: boolean;
  }> {
    const criteria: any[] = [];
    
    // Add task-specific criteria
    if (task.validation) {
      criteria.push({
        id: 'validation-passed',
        description: 'All validation checks must pass',
        type: 'validation',
        required: true
      });
    }
    
    // Add confidence criteria
    criteria.push({
      id: 'confidence-threshold',
      description: `Confidence score must be >= ${task.confidence || 0.8}`,
      type: 'metric',
      required: true
    });
    
    // Add custom criteria from metadata
    if (task.metadata?.acceptanceCriteria) {
      criteria.push(...task.metadata.acceptanceCriteria);
    }
    
    return criteria;
  }
  
  private generateValidations(task: BMadTask): Array<{
    type: string;
    config: any;
  }> {
    return [
      {
        type: 'unit_tests',
        config: { coverage: 80 }
      },
      {
        type: 'linting',
        config: { rules: 'strict' }
      },
      {
        type: 'type_checking',
        config: { strict: true }
      }
    ];
  }
  
  private generateComplianceRules(task: BMadTask): Array<{
    id: string;
    description: string;
    severity: string;
  }> {
    return [
      {
        id: 'test-coverage',
        description: 'Code coverage must be at least 80%',
        severity: 'error'
      },
      {
        id: 'no-lint-errors',
        description: 'No linting errors allowed',
        severity: 'error'
      },
      {
        id: 'type-safety',
        description: 'All code must be type-safe',
        severity: 'error'
      }
    ];
  }
  
  protected async onInitialize(): Promise<void> {
    // No special initialization needed
  }
  
  protected async onShutdown(): Promise<void> {
    // No special cleanup needed
  }
}

/**
 * TCode adapter - Integrates with T-Code system
 */
export class TCodeAdapter extends BaseAdapter<BMadTask, TCodeURI> {
  public readonly name = 'TCodeAdapter';
  public readonly version = '1.0.0';
  
  /**
   * Transform task to T-Code URI
   */
  public async transform(task: BMadTask): Promise<TCodeURI> {
    return {
      protocol: 'tcode',
      version: '1.0',
      codeHash: await this.generateCodeHash(task),
      symbolPath: this.generateSymbolPath(task),
      contextWindow: {
        before: 10,
        after: 10
      },
      metadata: {
        taskId: task.id,
        timestamp: Date.now()
      }
    } as TCodeURI;
  }
  
  /**
   * Validate task for T-Code generation
   */
  public validate(task: BMadTask): boolean {
    return !!(task.id && task.name);
  }
  
  private async generateCodeHash(task: BMadTask): Promise<string> {
    // Simplified hash generation
    const content = JSON.stringify({
      id: task.id,
      name: task.name,
      type: task.type
    });
    
    // Would use actual hashing in production
    return Buffer.from(content).toString('base64').substring(0, 16);
  }
  
  private generateSymbolPath(task: BMadTask): string {
    const parts: string[] = [];
    
    if (task.parentId) {
      parts.push(`parent:${task.parentId}`);
    }
    
    parts.push(`task:${task.id}`);
    parts.push(`type:${task.type}`);
    
    return parts.join('/');
  }
  
  protected async onInitialize(): Promise<void> {
    // Would connect to T-Code system
  }
  
  protected async onShutdown(): Promise<void> {
    // Would disconnect from T-Code system
  }
}

/**
 * Result adapter - Converts agent results to B-MAD results
 */
export class ResultAdapter extends BaseAdapter<AgentResult, BMadResult> {
  public readonly name = 'ResultAdapter';
  public readonly version = '1.0.0';
  
  /**
   * Transform agent result to B-MAD result
   */
  public async transform(result: AgentResult): Promise<BMadResult> {
    return {
      taskId: result.taskId,
      success: result.status === 'completed',
      outputs: Array.isArray(result.output) ? result.output : [result.output],
      metrics: {
        duration: result.telemetry.endTime - result.telemetry.startTime,
        memory: result.telemetry.metrics.memoryUsed || 0,
        operations: result.telemetry.metrics.operationCount || 0
      },
      validations: result.validations || [],
      artifacts: result.artifacts || [],
      confidence: result.confidence || 0,
      metadata: {
        agentId: result.agentId,
        status: result.status,
        errors: result.telemetry.errors
      }
    } as BMadResult;
  }
  
  /**
   * Validate agent result
   */
  public validate(result: AgentResult): boolean {
    return !!(
      result.taskId &&
      result.status &&
      result.telemetry
    );
  }
  
  protected async onInitialize(): Promise<void> {
    // No special initialization needed
  }
  
  protected async onShutdown(): Promise<void> {
    // No special cleanup needed
  }
}

/**
 * Adapter registry - Manages all adapters
 */
export class AdapterRegistry {
  private adapters: Map<string, IAdapter> = new Map();
  private static instance: AdapterRegistry;
  
  /**
   * Get singleton instance
   */
  public static getInstance(): AdapterRegistry {
    if (!AdapterRegistry.instance) {
      AdapterRegistry.instance = new AdapterRegistry();
    }
    return AdapterRegistry.instance;
  }
  
  /**
   * Register an adapter
   */
  public register(adapter: IAdapter): void {
    this.adapters.set(adapter.name, adapter);
  }
  
  /**
   * Get an adapter
   */
  public get<T extends IAdapter>(name: string): T | undefined {
    return this.adapters.get(name) as T;
  }
  
  /**
   * Initialize all adapters
   */
  public async initializeAll(): Promise<void> {
    const promises = Array.from(this.adapters.values()).map(
      adapter => adapter.initialize()
    );
    await Promise.all(promises);
  }
  
  /**
   * Shutdown all adapters
   */
  public async shutdownAll(): Promise<void> {
    const promises = Array.from(this.adapters.values()).map(
      adapter => adapter.shutdown()
    );
    await Promise.all(promises);
  }
  
  /**
   * List all registered adapters
   */
  public list(): string[] {
    return Array.from(this.adapters.keys());
  }
}

// Export types and classes
export {
  IAdapter,
  BaseAdapter,
  AgentAdapter,
  ContractAdapter,
  TCodeAdapter,
  ResultAdapter,
  AdapterRegistry
};
