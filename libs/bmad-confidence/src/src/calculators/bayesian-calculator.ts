/**
 * Bayesian Calculator for Confidence Scoring
 * Uses Bayesian inference to calculate confidence based on prior and likelihood
 */

import { BaseCalculator } from './base-calculator';
import { ConfidenceScore, ConfidenceFactor } from '../types/confidence-types';
import { BMadTask } from '../core/confidence-engine';

export interface BayesianCalculatorConfig {
  priorWeight: number;
  likelihoodWeight: number;
  evidenceSmoothing: number;
  useLaplaceSmoothing: boolean;
  updatePriors: boolean;
  maxIterations: number;
  convergenceThreshold: number;
}

export interface BayesianEvidence {
  feature: string;
  observed: boolean;
  probability: number;
}

export interface BayesianPrior {
  taskType: string;
  baseProbability: number;
  successCount: number;
  failureCount: number;
  lastUpdated: number;
}

export class BayesianCalculator extends BaseCalculator {
  private priors: Map<string, BayesianPrior>;
  private likelihoods: Map<string, Map<string, number>>;
  private config: BayesianCalculatorConfig;

  constructor(config?: Partial<BayesianCalculatorConfig>) {
    super('bayesian', 1.0, config);
    
    this.config = {
      priorWeight: 0.3,
      likelihoodWeight: 0.7,
      evidenceSmoothing: 0.01,
      useLaplaceSmoothing: true,
      updatePriors: true,
      maxIterations: 10,
      convergenceThreshold: 0.001,
      ...config,
    };

    this.priors = new Map();
    this.likelihoods = new Map();
    
    this.initializePriors();
    this.initializeLikelihoods();
  }

  /**
   * Calculate Bayesian confidence score
   */
  async calculate(task: BMadTask, context?: any): Promise<ConfidenceScore> {
    // Get prior probability
    const prior = this.getPrior(task.type);
    
    // Collect evidence
    const evidence = this.collectEvidence(task);
    
    // Calculate likelihood
    const likelihood = this.calculateLikelihood(evidence, task.type);
    
    // Calculate posterior using Bayes' theorem
    let posterior = this.calculatePosterior(prior, likelihood, evidence);
    
    // Apply iterative refinement if configured
    if (this.config.maxIterations > 1) {
      posterior = await this.iterativeRefinement(
        posterior,
        task,
        evidence,
        this.config.maxIterations
      );
    }

    // Update priors if configured
    if (this.config.updatePriors && context?.actualResult !== undefined) {
      this.updatePrior(task.type, context.actualResult);
    }

    return posterior;
  }

  /**
   * Get prior probability for task type
   */
  private getPrior(taskType: string): number {
    const priorData = this.priors.get(taskType);
    
    if (!priorData) {
      // Use uninformative prior
      return 0.5;
    }

    if (this.config.useLaplaceSmoothing) {
      // Laplace smoothing to avoid zero probabilities
      const alpha = 1; // Smoothing parameter
      const success = priorData.successCount + alpha;
      const total = priorData.successCount + priorData.failureCount + (2 * alpha);
      return success / total;
    } else {
      return priorData.baseProbability;
    }
  }

  /**
   * Collect evidence from task
   */
  private collectEvidence(task: BMadTask): BayesianEvidence[] {
    const evidence: BayesianEvidence[] = [];

    // Clarification evidence
    evidence.push({
      feature: 'has_clarification',
      observed: !!task.clarificationResult,
      probability: task.clarificationResult?.confidence || 0.5,
    });

    if (task.clarificationResult) {
      evidence.push({
        feature: 'clarification_complete',
        observed: task.clarificationResult.completeness >= 0.8,
        probability: task.clarificationResult.completeness,
      });

      evidence.push({
        feature: 'questions_answered',
        observed: task.clarificationResult.questionsAnswered >= task.clarificationResult.questionsAsked * 0.8,
        probability: task.clarificationResult.questionsAsked > 0
          ? task.clarificationResult.questionsAnswered / task.clarificationResult.questionsAsked
          : 1.0,
      });
    }

    // Validation evidence
    evidence.push({
      feature: 'has_validation',
      observed: !!task.validationResults && task.validationResults.length > 0,
      probability: 0.7,
    });

    if (task.validationResults && task.validationResults.length > 0) {
      const passRate = task.validationResults.filter(v => v.passed).length / task.validationResults.length;
      evidence.push({
        feature: 'validation_passed',
        observed: passRate >= 0.7,
        probability: passRate,
      });
    }

    // Complexity evidence
    evidence.push({
      feature: 'low_complexity',
      observed: task.complexity <= 5,
      probability: 1 - (task.complexity / 10),
    });

    // Dependencies evidence
    evidence.push({
      feature: 'few_dependencies',
      observed: (task.dependencies?.length || 0) <= 3,
      probability: Math.exp(-(task.dependencies?.length || 0) / 5),
    });

    // Status evidence
    const statusProgress: Record<string, number> = {
      'pending': 0.1,
      'clarifying': 0.2,
      'decomposing': 0.3,
      'mapping': 0.4,
      'validating': 0.5,
      'executing': 0.7,
      'aggregating': 0.85,
      'complete': 0.95,
    };

    evidence.push({
      feature: 'status_progress',
      observed: (statusProgress[task.status || 'pending'] || 0.1) >= 0.5,
      probability: statusProgress[task.status || 'pending'] || 0.1,
    });

    return evidence;
  }

  /**
   * Calculate likelihood P(Evidence|Hypothesis)
   */
  private calculateLikelihood(evidence: BayesianEvidence[], taskType: string): number {
    const taskLikelihoods = this.likelihoods.get(taskType) || new Map();
    let likelihood = 1.0;

    for (const e of evidence) {
      // Get P(feature|success) and P(feature|failure)
      let pFeatureGivenSuccess = taskLikelihoods.get(`${e.feature}_success`) || e.probability;
      let pFeatureGivenFailure = taskLikelihoods.get(`${e.feature}_failure`) || (1 - e.probability);

      if (this.config.useLaplaceSmoothing) {
        // Apply smoothing to avoid zero probabilities
        pFeatureGivenSuccess = (pFeatureGivenSuccess + this.config.evidenceSmoothing) / 
                               (1 + 2 * this.config.evidenceSmoothing);
        pFeatureGivenFailure = (pFeatureGivenFailure + this.config.evidenceSmoothing) / 
                               (1 + 2 * this.config.evidenceSmoothing);
      }

      // Update likelihood based on observation
      if (e.observed) {
        likelihood *= pFeatureGivenSuccess;
      } else {
        likelihood *= (1 - pFeatureGivenSuccess);
      }
    }

    return Math.min(likelihood, 1.0);
  }

  /**
   * Calculate posterior probability using Bayes' theorem
   * P(Success|Evidence) = P(Evidence|Success) * P(Success) / P(Evidence)
   */
  private calculatePosterior(
    prior: number,
    likelihood: number,
    evidence: BayesianEvidence[]
  ): ConfidenceScore {
    // Calculate marginal likelihood P(Evidence)
    // P(E) = P(E|S) * P(S) + P(E|F) * P(F)
    const pEvidenceGivenSuccess = likelihood;
    const pEvidenceGivenFailure = this.calculateFailureLikelihood(evidence);
    
    const marginalLikelihood = 
      pEvidenceGivenSuccess * prior + 
      pEvidenceGivenFailure * (1 - prior);

    // Avoid division by zero
    if (marginalLikelihood === 0) {
      return prior; // Fall back to prior
    }

    // Apply Bayes' theorem
    const posterior = (likelihood * prior) / marginalLikelihood;

    // Apply configured weights
    const weightedPosterior = 
      posterior * this.config.likelihoodWeight + 
      prior * this.config.priorWeight;

    return Math.min(Math.max(weightedPosterior, 0), 1);
  }

  /**
   * Calculate likelihood of failure given evidence
   */
  private calculateFailureLikelihood(evidence: BayesianEvidence[]): number {
    let likelihood = 1.0;

    for (const e of evidence) {
      // Inverse probabilities for failure
      const pFeatureGivenFailure = 1 - e.probability;
      
      if (e.observed) {
        likelihood *= pFeatureGivenFailure;
      } else {
        likelihood *= (1 - pFeatureGivenFailure);
      }
    }

    return Math.min(likelihood, 1.0);
  }

  /**
   * Iterative refinement using expectation-maximization
   */
  private async iterativeRefinement(
    initial: ConfidenceScore,
    task: BMadTask,
    evidence: BayesianEvidence[],
    maxIterations: number
  ): Promise<ConfidenceScore> {
    let current = initial;
    let previous = 0;
    let iteration = 0;

    while (
      iteration < maxIterations && 
      Math.abs(current - previous) > this.config.convergenceThreshold
    ) {
      previous = current;

      // E-step: Update evidence probabilities based on current estimate
      const updatedEvidence = evidence.map(e => ({
        ...e,
        probability: this.updateEvidenceProbability(e, current),
      }));

      // M-step: Recalculate posterior with updated evidence
      const prior = this.getPrior(task.type);
      const likelihood = this.calculateLikelihood(updatedEvidence, task.type);
      current = this.calculatePosterior(prior, likelihood, updatedEvidence);

      iteration++;
    }

    return current;
  }

  /**
   * Update evidence probability based on current estimate
   */
  private updateEvidenceProbability(
    evidence: BayesianEvidence,
    currentEstimate: ConfidenceScore
  ): number {
    // Weighted average of original probability and current estimate
    const weight = 0.3; // How much to trust current estimate
    return evidence.probability * (1 - weight) + currentEstimate * weight;
  }

  /**
   * Update prior based on actual result
   */
  private updatePrior(taskType: string, success: boolean): void {
    let prior = this.priors.get(taskType);
    
    if (!prior) {
      prior = {
        taskType,
        baseProbability: 0.5,
        successCount: 0,
        failureCount: 0,
        lastUpdated: Date.now(),
      };
      this.priors.set(taskType, prior);
    }

    if (success) {
      prior.successCount++;
    } else {
      prior.failureCount++;
    }

    // Update base probability using exponential moving average
    const alpha = 0.1; // Learning rate
    const observed = success ? 1 : 0;
    prior.baseProbability = prior.baseProbability * (1 - alpha) + observed * alpha;
    prior.lastUpdated = Date.now();
  }

  /**
   * Initialize default priors
   */
  private initializePriors(): void {
    const defaultPriors: Array<[string, BayesianPrior]> = [
      ['clarification', {
        taskType: 'clarification',
        baseProbability: 0.6,
        successCount: 0,
        failureCount: 0,
        lastUpdated: Date.now(),
      }],
      ['decomposition', {
        taskType: 'decomposition',
        baseProbability: 0.65,
        successCount: 0,
        failureCount: 0,
        lastUpdated: Date.now(),
      }],
      ['mapping', {
        taskType: 'mapping',
        baseProbability: 0.7,
        successCount: 0,
        failureCount: 0,
        lastUpdated: Date.now(),
      }],
      ['validation', {
        taskType: 'validation',
        baseProbability: 0.75,
        successCount: 0,
        failureCount: 0,
        lastUpdated: Date.now(),
      }],
      ['execution', {
        taskType: 'execution',
        baseProbability: 0.7,
        successCount: 0,
        failureCount: 0,
        lastUpdated: Date.now(),
      }],
      ['aggregation', {
        taskType: 'aggregation',
        baseProbability: 0.8,
        successCount: 0,
        failureCount: 0,
        lastUpdated: Date.now(),
      }],
    ];

    for (const [type, prior] of defaultPriors) {
      this.priors.set(type, prior);
    }
  }

  /**
   * Initialize default likelihoods
   */
  private initializeLikelihoods(): void {
    // Initialize likelihood tables for each task type
    const taskTypes = ['clarification', 'decomposition', 'mapping', 'validation', 'execution', 'aggregation'];
    
    for (const taskType of taskTypes) {
      const likelihoods = new Map<string, number>();
      
      // Default likelihoods for features given success/failure
      likelihoods.set('has_clarification_success', 0.9);
      likelihoods.set('has_clarification_failure', 0.3);
      likelihoods.set('clarification_complete_success', 0.85);
      likelihoods.set('clarification_complete_failure', 0.2);
      likelihoods.set('questions_answered_success', 0.8);
      likelihoods.set('questions_answered_failure', 0.4);
      likelihoods.set('has_validation_success', 0.95);
      likelihoods.set('has_validation_failure', 0.4);
      likelihoods.set('validation_passed_success', 0.9);
      likelihoods.set('validation_passed_failure', 0.2);
      likelihoods.set('low_complexity_success', 0.7);
      likelihoods.set('low_complexity_failure', 0.3);
      likelihoods.set('few_dependencies_success', 0.75);
      likelihoods.set('few_dependencies_failure', 0.35);
      likelihoods.set('status_progress_success', 0.8);
      likelihoods.set('status_progress_failure', 0.3);
      
      this.likelihoods.set(taskType, likelihoods);
    }
  }

  /**
   * Get current priors
   */
  getPriors(): Map<string, BayesianPrior> {
    return new Map(this.priors);
  }

  /**
   * Reset priors to default
   */
  resetPriors(): void {
    this.priors.clear();
    this.initializePriors();
  }

  /**
   * Export priors for persistence
   */
  exportPriors(): string {
    const priorsArray = Array.from(this.priors.entries());
    return JSON.stringify(priorsArray);
  }

  /**
   * Import priors from persistence
   */
  importPriors(data: string): void {
    try {
      const priorsArray = JSON.parse(data) as Array<[string, BayesianPrior]>;
      this.priors = new Map(priorsArray);
    } catch (error) {
      console.error('Failed to import priors:', error);
    }
  }
}
