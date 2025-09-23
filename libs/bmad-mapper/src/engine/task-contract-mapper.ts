/**
 * @fileoverview Main Task-to-Contract Mapping Engine
 * @module @forge/bmad-mapper/engine
 */

import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import { BMadTask } from '@forge/bmad-core';
import { ClarificationResult } from '@forge/bmad-clarifier';
import { USAContract } from '@forge/usa-contracts';
import { Logger } from 'winston';
import { Mutex } from 'async-mutex';
import PQueue from 'p-queue';
import {
  MappingContext,
  MappingDirection,
  MappingMode,
  MappingResult,
  MapperConfig,
  MapperStats,
  RequirementExtraction,
  IntentFormulation,
  ScopeCalculation,
  ComplianceMapping,
  MappingError,
  MappingWarning,
  MappingMetrics,
  MappingTrace,
  ValidationResult,
  ConfidenceLevel,
  TemplateStrategy
} from '../types/mapper.types';
import { TemplateSelector } from '../patterns/template-selector';
import { RuleEngine } from '../rules/rule-engine';
import { RequirementExtractor } from '../transformers/requirement-extractor';
import { IntentFormulator } from '../transformers/intent-formulator';
import { ScopeCalculator } from '../transformers/scope-calculator';
import { ComplianceMapper } from '../transformers/compliance-mapper';
import { MappingValidator } from '../validators/mapping-validator';
import { TraceabilityManager } from '../traceability/traceability-manager';
import { ScopeOptimizer } from '../optimization/scope-optimizer';
import { MappingCache } from '../utils/mapping-cache';
import { createLogger } from '../utils/logger';
import { PerformanceMonitor } from '../utils/performance-monitor';

/**
 * Main mapping engine for task-to-contract transformation
 */
export class TaskContractMapper extends EventEmitter {
  private readonly config: MapperConfig;
  private readonly logger: Logger;
  private readonly cache: MappingCache;
  private readonly templateSelector: TemplateSelector;
  private readonly ruleEngine: RuleEngine;
  private readonly requirementExtractor: RequirementExtractor;
  private readonly intentFormulator: IntentFormulator;
  private readonly scopeCalculator: ScopeCalculator;
  private readonly complianceMapper: ComplianceMapper;
  private readonly validator: MappingValidator;
  private readonly traceabilityManager: TraceabilityManager;
  private readonly scopeOptimizer: ScopeOptimizer;
  private readonly performanceMonitor: PerformanceMonitor;
  private readonly queue: PQueue;
  private readonly mutex: Mutex;
  private stats: MapperStats;

  constructor(config: Partial<MapperConfig> = {}) {
    super();
    
    this.config = this.initializeConfig(config);
    this.logger = createLogger('TaskContractMapper');
    this.cache = new MappingCache(this.config.cache ? 1000 : 0);
    this.templateSelector = new TemplateSelector();
    this.ruleEngine = new RuleEngine();
    this.requirementExtractor = new RequirementExtractor();
    this.intentFormulator = new IntentFormulator();
    this.scopeCalculator = new ScopeCalculator();
    this.complianceMapper = new ComplianceMapper();
    this.validator = new MappingValidator();
    this.traceabilityManager = new TraceabilityManager();
    this.scopeOptimizer = new ScopeOptimizer();
    this.performanceMonitor = new PerformanceMonitor();
    this.queue = new PQueue({ concurrency: 5 });
    this.mutex = new Mutex();
    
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
  private initializeConfig(config: Partial<MapperConfig>): MapperConfig {
    return {
      mode: config.mode || MappingMode.ADAPTIVE,
      strategy: config.strategy || TemplateStrategy.HYBRID,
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
  private async initialize(): Promise<void> {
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
  public async mapTaskToContract(
    task: BMadTask,
    clarification?: ClarificationResult
  ): Promise<MappingResult> {
    const startTime = Date.now();
    const context = this.createContext(MappingDirection.TASK_TO_CONTRACT, clarification);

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
      const result = this.buildMappingResult(
        true,
        contract,
        task,
        confidence,
        traces,
        validations,
        [],
        [],
        this.calculateMetrics(startTime, task, contract),
        context
      );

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

    } catch (error) {
      const mappingError = this.handleMappingError(error as Error, task, context);
      this.stats.failedMappings++;
      
      this.emit('mapping:failed', { error: mappingError, task, context });
      
      return this.buildMappingResult(
        false,
        undefined,
        task,
        0,
        [],
        [],
        [mappingError],
        [],
        this.calculateMetrics(startTime, task, undefined),
        context
      );
    }
  }

  /**
   * Map a contract to a task (reverse mapping)
   */
  public async mapContractToTask(
    contract: USAContract
  ): Promise<MappingResult> {
    const startTime = Date.now();
    const context = this.createContext(MappingDirection.CONTRACT_TO_TASK);

    try {
      this.logger.info('Mapping contract to task', { contractId: contract.id });
      this.emit('reverse:started', { contract, context });

      // Extract task properties from contract
      const taskProperties = await this.extractTaskProperties(contract);
      
      // Create task structure
      const task: BMadTask = {
        id: uuidv4(),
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
      const result = this.buildMappingResult(
        true,
        contract,
        task,
        confidence,
        traces,
        validations,
        [],
        [],
        this.calculateMetrics(startTime, task, contract),
        context
      );

      this.emit('reverse:completed', result);
      return result;

    } catch (error) {
      const mappingError = this.handleMappingError(error as Error, undefined, context);
      this.stats.failedMappings++;
      
      this.emit('reverse:failed', { error: mappingError, contract, context });
      
      return this.buildMappingResult(
        false,
        contract,
        undefined,
        0,
        [],
        [],
        [mappingError],
        [],
        this.calculateMetrics(startTime, undefined, contract),
        context
      );
    }
  }

  /**
   * Batch map multiple tasks
   */
  public async batchMapTasks(
    tasks: BMadTask[],
    clarifications?: Map<string, ClarificationResult>
  ): Promise<MappingResult[]> {
    this.logger.info(`Batch mapping ${tasks.length} tasks`);
    
    const results = await this.queue.addAll(
      tasks.map(task => async () => {
        const clarification = clarifications?.get(task.id);
        return this.mapTaskToContract(task, clarification);
      })
    );

    return results;
  }

  /**
   * Extract requirements from task
   */
  private async extractRequirements(
    task: BMadTask,
    clarification?: ClarificationResult
  ): Promise<RequirementExtraction> {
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
  private async formulateIntent(
    task: BMadTask,
    requirements: RequirementExtraction
  ): Promise<IntentFormulation> {
    this.logger.debug('Formulating intent', { taskId: task.id });
    return this.intentFormulator.formulate(task, requirements);
  }

  /**
   * Calculate scope from task
   */
  private async calculateScope(
    task: BMadTask,
    requirements: RequirementExtraction
  ): Promise<ScopeCalculation> {
    this.logger.debug('Calculating scope', { taskId: task.id });
    return this.scopeCalculator.calculate(task, requirements);
  }

  /**
   * Map compliance requirements
   */
  private async mapCompliance(metadata: any): Promise<ComplianceMapping> {
    this.logger.debug('Mapping compliance requirements');
    return this.complianceMapper.map(metadata);
  }

  /**
   * Create validation requirements
   */
  private async createValidation(validation: any): Promise<any> {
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
  private defineAcceptance(requirements: RequirementExtraction): any {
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
  private async generateContract(components: any): Promise<USAContract> {
    // Select template
    const template = await this.templateSelector.selectTemplate(components);
    
    // Apply rules
    const processed = await this.ruleEngine.applyRules(components, template);
    
    // Build contract
    const contract: USAContract = {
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
  private async validateMapping(
    task: BMadTask,
    contract: USAContract,
    context: MappingContext
  ): Promise<ValidationResult[]> {
    this.logger.debug('Validating mapping', { taskId: task.id, contractId: contract.id });
    return this.validator.validate(task, contract, context);
  }

  /**
   * Calculate confidence score
   */
  private calculateConfidence(
    validations: ValidationResult[],
    requirements?: RequirementExtraction,
    context?: MappingContext
  ): number {
    let confidence = ConfidenceLevel.HIGH;

    // Factor in validation results
    const failedValidations = validations.filter(v => !v.valid).length;
    confidence *= Math.max(0.5, 1 - (failedValidations * 0.1));

    // Factor in requirement completeness
    if (requirements) {
      const totalReqs = 
        requirements.functional.length + 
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
  private async optimizeContract(
    contract: USAContract,
    task: BMadTask,
    context: MappingContext
  ): Promise<USAContract | null> {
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
  private async createTraceability(
    task: BMadTask,
    contract: USAContract,
    context: MappingContext
  ): Promise<MappingTrace[]> {
    if (!this.config.traceability) {
      return [];
    }

    return this.traceabilityManager.createTraces(task, contract, context);
  }

  /**
   * Learn from mapping for future improvements
   */
  private async learnFromMapping(
    task: BMadTask,
    contract: USAContract,
    result: MappingResult
  ): Promise<void> {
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
  private createContext(
    direction: MappingDirection,
    clarification?: ClarificationResult
  ): MappingContext {
    return {
      id: uuidv4(),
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
  private generateContractId(taskId: string): string {
    return `contract-${taskId}-${Date.now()}`;
  }

  /**
   * Check cache for existing mapping
   */
  private async checkCache(
    task: BMadTask,
    context: MappingContext
  ): Promise<MappingResult | null> {
    if (!this.config.cache) {
      return null;
    }

    return this.cache.get(task.id, context);
  }

  /**
   * Cache mapping result
   */
  private async cacheResult(
    task: BMadTask,
    result: MappingResult,
    context: MappingContext
  ): Promise<void> {
    if (!this.config.cache) {
      return;
    }

    await this.cache.set(task.id, result, context);
  }

  /**
   * Extract task properties from contract
   */
  private async extractTaskProperties(contract: USAContract): Promise<any> {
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
  private inferTaskType(contract: USAContract): string {
    if (contract.metadata?.taskType) {
      return contract.metadata.taskType;
    }
    
    // Analyze contract to infer type
    if (contract.scope?.includes('feature')) return 'feature';
    if (contract.scope?.includes('fix')) return 'bugfix';
    if (contract.scope?.includes('refactor')) return 'refactor';
    
    return 'task';
  }

  /**
   * Infer complexity from contract
   */
  private inferComplexity(contract: USAContract): number {
    // Base complexity on scope size and requirements
    const scopeSize = contract.scope?.boundaries?.length || 0;
    const reqCount = contract.acceptance?.criteria?.length || 0;
    
    const complexity = Math.min(5, Math.max(1, Math.ceil((scopeSize + reqCount) / 5)));
    return complexity;
  }

  /**
   * Calculate metrics
   */
  private calculateMetrics(
    startTime: number,
    task?: BMadTask,
    contract?: USAContract
  ): MappingMetrics {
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
  private buildMappingResult(
    success: boolean,
    contract: USAContract | undefined,
    task: BMadTask | undefined,
    confidence: number,
    traces: MappingTrace[],
    validations: ValidationResult[],
    errors: MappingError[],
    warnings: MappingWarning[],
    metrics: MappingMetrics,
    context: MappingContext
  ): MappingResult {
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
  private handleMappingError(
    error: Error,
    task: BMadTask | undefined,
    context: MappingContext
  ): MappingError {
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
  private updateStats(result: MappingResult): void {
    this.stats.totalMappings++;
    
    if (result.success) {
      this.stats.successfulMappings++;
    } else {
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
  private setupEventHandlers(): void {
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
  public getStats(): MapperStats {
    return { ...this.stats };
  }

  /**
   * Reset statistics
   */
  public resetStats(): void {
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
  public async clearCache(): Promise<void> {
    await this.cache.clear();
    this.logger.info('Cache cleared');
  }

  /**
   * Shutdown mapper
   */
  public async shutdown(): Promise<void> {
    await this.queue.clear();
    await this.cache.clear();
    this.removeAllListeners();
    this.logger.info('Mapper shutdown complete');
  }
}
