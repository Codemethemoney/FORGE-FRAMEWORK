/**
 * @file question-generator.ts
 * @description Generates intelligent questions based on ambiguity analysis
 * @version 1.0.0
 * @license MIT
 */

import { v4 as uuidv4 } from 'uuid';
import { EventEmitter } from 'eventemitter3';
import * as _ from 'lodash';
import {
  Question,
  QuestionTemplate,
  QuestionCategory,
  QuestionPriority,
  AnswerType,
  AmbiguityAnalysis,
  DomainType,
  RequirementType,
  ValidationRule
} from '../types/clarification.types';
import { ClarificationEventType, QuestionEventPayload } from '../types/events';
import { QuestionGenerationError } from '../types/errors';
import { QuestionBank } from '../banks/question-bank';
import { LLMIntegration } from '../integrations/llm-integration';

/**
 * Question generator configuration
 */
export interface QuestionGeneratorConfig {
  maxQuestionsPerRound: number;
  priorityWeights: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    optional: number;
  };
  enableLLM: boolean;
  enableLearning: boolean;
  enableFollowUps: boolean;
  questionTimeout: number;
}

/**
 * Default configuration
 */
const DEFAULT_CONFIG: QuestionGeneratorConfig = {
  maxQuestionsPerRound: 5,
  priorityWeights: {
    critical: 1.0,
    high: 0.8,
    medium: 0.6,
    low: 0.4,
    optional: 0.2
  },
  enableLLM: false,
  enableLearning: true,
  enableFollowUps: true,
  questionTimeout: 60000 // 1 minute
};

/**
 * Question Generator - Creates intelligent questions for clarification
 */
export class QuestionGenerator extends EventEmitter {
  private config: QuestionGeneratorConfig;
  private questionBank: QuestionBank;
  private llmIntegration?: LLMIntegration;
  private generatedQuestions: Map<string, Question> = new Map();
  private questionDependencies: Map<string, string[]> = new Map();
  
  constructor(
    config?: Partial<QuestionGeneratorConfig>,
    questionBank?: QuestionBank,
    llmIntegration?: LLMIntegration
  ) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.questionBank = questionBank || new QuestionBank();
    this.llmIntegration = llmIntegration;
  }
  
  /**
   * Generate questions based on ambiguity analysis
   */
  async generateQuestions(
    prompt: string,
    analysis: AmbiguityAnalysis,
    previousAnswers?: Map<string, any>
  ): Promise<Question[]> {
    try {
      const questions: Question[] = [];
      
      // Generate critical questions for ambiguous terms
      const ambiguityQuestions = await this.generateAmbiguityQuestions(
        analysis.ambiguousTerms,
        analysis.domainHints[0] || DomainType.GENERAL
      );
      questions.push(...ambiguityQuestions);
      
      // Generate requirement questions
      const requirementQuestions = await this.generateRequirementQuestions(
        analysis.missingRequirements,
        analysis.domainHints[0] || DomainType.GENERAL
      );
      questions.push(...requirementQuestions);
      
      // Generate assumption validation questions
      const assumptionQuestions = await this.generateAssumptionQuestions(
        analysis.assumptions
      );
      questions.push(...assumptionQuestions);
      
      // Generate domain-specific questions
      const domainQuestions = await this.generateDomainSpecificQuestions(
        analysis.domainHints,
        prompt
      );
      questions.push(...domainQuestions);
      
      // Use LLM for additional questions if enabled
      if (this.config.enableLLM && this.llmIntegration) {
        const llmQuestions = await this.generateLLMQuestions(
          prompt,
          analysis,
          questions
        );
        questions.push(...llmQuestions);
      }
      
      // Apply learning patterns if enabled
      if (this.config.enableLearning) {
        const learnedQuestions = await this.applyLearnedPatterns(
          prompt,
          analysis,
          questions
        );
        questions.push(...learnedQuestions);
      }
      
      // Filter based on previous answers
      const filteredQuestions = this.filterBasedOnAnswers(
        questions,
        previousAnswers
      );
      
      // Prioritize and order questions
      const prioritizedQuestions = this.prioritizeQuestions(filteredQuestions);
      
      // Optimize question flow
      const optimizedQuestions = this.optimizeQuestionFlow(prioritizedQuestions);
      
      // Limit to max questions per round
      const finalQuestions = optimizedQuestions.slice(0, this.config.maxQuestionsPerRound);
      
      // Store generated questions
      finalQuestions.forEach(q => {
        this.generatedQuestions.set(q.id, q);
        if (q.followUpQuestions) {
          this.questionDependencies.set(q.id, q.followUpQuestions);
        }
      });
      
      // Emit event
      this.emit(ClarificationEventType.QUESTION_GENERATED, {
        timestamp: new Date(),
        questionCount: finalQuestions.length,
        metadata: {
          totalGenerated: questions.length,
          filtered: questions.length - filteredQuestions.length,
          limited: optimizedQuestions.length - finalQuestions.length
        }
      } as QuestionEventPayload);
      
      return finalQuestions;
      
    } catch (error) {
      throw new QuestionGenerationError(
        error instanceof Error ? error.message : 'Unknown error'
      );
    }
  }
  
  /**
   * Generate questions for ambiguous terms
   */
  private async generateAmbiguityQuestions(
    ambiguousTerms: AmbiguityAnalysis['ambiguousTerms'],
    domain: DomainType
  ): Promise<Question[]> {
    const questions: Question[] = [];
    
    ambiguousTerms.forEach((term, index) => {
      const question: Question = {
        id: uuidv4(),
        text: term.recommendedClarification || `What specifically do you mean by "${term.term}"?`,
        category: QuestionCategory.FUNCTIONAL,
        priority: QuestionPriority.CRITICAL,
        answerType: term.possibleMeanings.length > 0 ? AnswerType.MULTIPLE_CHOICE : AnswerType.TEXT,
        required: true,
        order: index,
        options: term.possibleMeanings.length > 0 ? term.possibleMeanings : undefined,
        helpText: `This helps us understand the specific meaning of "${term.term}" in your context`,
        validationRules: [
          {
            type: 'required',
            message: 'Please specify what you mean by this term'
          }
        ],
        metadata: {
          source: 'generated',
          confidence: 0.9,
          domain,
          relatedTerms: [term.term]
        }
      };
      
      questions.push(question);
    });
    
    return questions;
  }
  
  /**
   * Generate questions for missing requirements
   */
  private async generateRequirementQuestions(
    missingRequirements: RequirementType[],
    domain: DomainType
  ): Promise<Question[]> {
    const questions: Question[] = [];
    
    const requirementQuestionMap: Record<RequirementType, Partial<Question>> = {
      functionality: {
        text: 'What are the main features or functionalities you need?',
        category: QuestionCategory.FUNCTIONAL,
        priority: QuestionPriority.CRITICAL,
        answerType: AnswerType.TEXT,
        helpText: 'List the key features, capabilities, or use cases'
      },
      performance: {
        text: 'What are your performance requirements?',
        category: QuestionCategory.SCALE_PERFORMANCE,
        priority: QuestionPriority.HIGH,
        answerType: AnswerType.TEXT,
        placeholder: 'e.g., <100ms response time, 1000 requests/second',
        helpText: 'Specify response times, throughput, or other performance metrics'
      },
      security: {
        text: 'What security requirements do you have?',
        category: QuestionCategory.SECURITY_COMPLIANCE,
        priority: QuestionPriority.HIGH,
        answerType: AnswerType.MULTIPLE_CHOICE,
        options: [
          'Basic authentication',
          'OAuth 2.0 / SSO',
          'Multi-factor authentication',
          'End-to-end encryption',
          'Role-based access control',
          'Compliance (GDPR, HIPAA, etc.)',
          'Other'
        ],
        helpText: 'Select all that apply or specify other requirements'
      },
      scalability: {
        text: 'What is your expected scale and growth?',
        category: QuestionCategory.SCALE_PERFORMANCE,
        priority: QuestionPriority.MEDIUM,
        answerType: AnswerType.TEXT,
        placeholder: 'e.g., 100 users initially, growing to 10,000',
        helpText: 'Describe initial and future user/data volumes'
      },
      usability: {
        text: 'Who are your target users and what is their technical level?',
        category: QuestionCategory.USER_CONTEXT,
        priority: QuestionPriority.HIGH,
        answerType: AnswerType.TEXT,
        helpText: 'Describe user demographics, expertise, and accessibility needs'
      },
      reliability: {
        text: 'What are your reliability and availability requirements?',
        category: QuestionCategory.NON_FUNCTIONAL,
        priority: QuestionPriority.MEDIUM,
        answerType: AnswerType.MULTIPLE_CHOICE,
        options: [
          '99% uptime (3.65 days downtime/year)',
          '99.9% uptime (8.76 hours downtime/year)',
          '99.99% uptime (52.56 minutes downtime/year)',
          '99.999% uptime (5.26 minutes downtime/year)',
          'Best effort',
          'Not critical'
        ]
      },
      compatibility: {
        text: 'What systems, browsers, or devices need to be supported?',
        category: QuestionCategory.CONSTRAINTS,
        priority: QuestionPriority.MEDIUM,
        answerType: AnswerType.TEXT,
        placeholder: 'e.g., Chrome/Firefox/Safari, iOS/Android, Windows/Mac',
        helpText: 'List specific versions if applicable'
      },
      maintainability: {
        text: 'What are your maintenance and update expectations?',
        category: QuestionCategory.MAINTENANCE,
        priority: QuestionPriority.LOW,
        answerType: AnswerType.TEXT
      },
      portability: {
        text: 'Do you need the system to be portable across different environments?',
        category: QuestionCategory.CONSTRAINTS,
        priority: QuestionPriority.LOW,
        answerType: AnswerType.YES_NO
      },
      data_requirements: {
        text: 'What data will the system need to handle?',
        category: QuestionCategory.DATA_FLOW,
        priority: QuestionPriority.HIGH,
        answerType: AnswerType.TEXT,
        helpText: 'Describe data types, volumes, sources, and flows'
      },
      integration_points: {
        text: 'What external systems or APIs need to be integrated?',
        category: QuestionCategory.INTEGRATION,
        priority: QuestionPriority.MEDIUM,
        answerType: AnswerType.TEXT,
        placeholder: 'e.g., Payment gateway, CRM, Email service',
        helpText: 'List third-party services, APIs, or existing systems'
      },
      deployment: {
        text: 'Where and how will this be deployed?',
        category: QuestionCategory.CONSTRAINTS,
        priority: QuestionPriority.MEDIUM,
        answerType: AnswerType.MULTIPLE_CHOICE,
        options: [
          'Cloud (AWS/Azure/GCP)',
          'On-premises servers',
          'Hybrid cloud',
          'Serverless',
          'Container orchestration (Kubernetes)',
          'Traditional hosting',
          'Not sure yet'
        ]
      },
      monitoring: {
        text: 'What monitoring and observability do you need?',
        category: QuestionCategory.NON_FUNCTIONAL,
        priority: QuestionPriority.LOW,
        answerType: AnswerType.TEXT
      },
      testing: {
        text: 'What are your testing requirements?',
        category: QuestionCategory.NON_FUNCTIONAL,
        priority: QuestionPriority.MEDIUM,
        answerType: AnswerType.TEXT,
        placeholder: 'e.g., Unit tests, integration tests, E2E tests'
      },
      documentation: {
        text: 'What documentation do you need?',
        category: QuestionCategory.NON_FUNCTIONAL,
        priority: QuestionPriority.LOW,
        answerType: AnswerType.MULTIPLE_CHOICE,
        options: [
          'API documentation',
          'User guides',
          'Technical documentation',
          'Code comments only',
          'Video tutorials',
          'None needed'
        ]
      }
    };
    
    missingRequirements.forEach((req, index) => {
      const template = requirementQuestionMap[req];
      if (template) {
        const question: Question = {
          id: uuidv4(),
          text: template.text || '',
          category: template.category || QuestionCategory.FUNCTIONAL,
          priority: template.priority || QuestionPriority.MEDIUM,
          answerType: template.answerType || AnswerType.TEXT,
          required: template.priority === QuestionPriority.CRITICAL,
          order: 100 + index, // After ambiguity questions
          options: template.options,
          defaultValue: template.defaultValue,
          placeholder: template.placeholder,
          helpText: template.helpText,
          validationRules: [
            {
              type: 'required',
              message: `Please provide ${req} requirements`
            }
          ],
          metadata: {
            source: 'template',
            confidence: 0.85,
            domain,
            relatedTerms: [req]
          }
        };
        
        questions.push(question);
      }
    });
    
    return questions;
  }
  
  /**
   * Generate questions for assumptions
   */
  private async generateAssumptionQuestions(
    assumptions: AmbiguityAnalysis['assumptions']
  ): Promise<Question[]> {
    const questions: Question[] = [];
    
    assumptions
      .filter(a => a.requiresValidation && a.suggestedQuestion)
      .forEach((assumption, index) => {
        const question: Question = {
          id: uuidv4(),
          text: assumption.suggestedQuestion!,
          category: this.mapAssumptionToCategory(assumption.id),
          priority: this.mapImpactToPriority(assumption.impact),
          answerType: this.inferAnswerType(assumption.suggestedQuestion!),
          required: assumption.impact === 'high',
          order: 200 + index, // After requirement questions
          helpText: `We're assuming: ${assumption.text}`,
          validationRules: assumption.impact === 'high' ? [
            {
              type: 'required',
              message: 'This is important for project success'
            }
          ] : [],
          metadata: {
            source: 'generated',
            confidence: assumption.confidence,
            relatedTerms: [assumption.id]
          }
        };
        
        questions.push(question);
      });
    
    return questions;
  }
  
  /**
   * Generate domain-specific questions
   */
  private async generateDomainSpecificQuestions(
    domains: DomainType[],
    prompt: string
  ): Promise<Question[]> {
    const questions: Question[] = [];
    
    for (const domain of domains) {
      const domainQuestions = await this.questionBank.getQuestionsForDomain(domain);
      
      // Filter relevant questions based on prompt
      const relevantQuestions = domainQuestions
        .filter(q => this.isQuestionRelevant(q.template, prompt))
        .slice(0, 3) // Limit domain questions
        .map((entry, index) => {
          const question: Question = {
            id: uuidv4(),
            text: entry.template.text,
            category: entry.template.category,
            priority: entry.template.priority,
            answerType: entry.template.answerType,
            required: entry.template.priority === QuestionPriority.CRITICAL,
            order: 300 + index, // After assumption questions
            options: entry.template.options,
            defaultValue: entry.template.defaultValue,
            placeholder: entry.template.placeholder,
            helpText: entry.template.helpText,
            validationRules: entry.template.validationRules,
            metadata: {
              source: 'template',
              confidence: entry.successRate,
              domain,
              relatedTerms: entry.tags || []
            }
          };
          
          return question;
        });
      
      questions.push(...relevantQuestions);
    }
    
    return questions;
  }
  
  /**
   * Generate questions using LLM
   */
  private async generateLLMQuestions(
    prompt: string,
    analysis: AmbiguityAnalysis,
    existingQuestions: Question[]
  ): Promise<Question[]> {
    if (!this.llmIntegration) return [];
    
    try {
      const llmQuestions = await this.llmIntegration.generateQuestions(
        prompt,
        analysis,
        existingQuestions
      );
      
      return llmQuestions.map((q, index) => ({
        ...q,
        id: uuidv4(),
        order: 400 + index, // After domain questions
        metadata: {
          ...q.metadata,
          source: 'generated'
        }
      }));
    } catch (error) {
      console.error('LLM question generation failed:', error);
      return [];
    }
  }
  
  /**
   * Apply learned patterns
   */
  private async applyLearnedPatterns(
    prompt: string,
    analysis: AmbiguityAnalysis,
    existingQuestions: Question[]
  ): Promise<Question[]> {
    const patterns = await this.questionBank.getLearnedPatterns(
      analysis.domainHints[0] || DomainType.GENERAL
    );
    
    const questions: Question[] = [];
    
    for (const pattern of patterns) {
      if (this.matchesPattern(prompt, pattern.promptPattern)) {
        const patternQuestions = pattern.successfulQuestions
          .filter(qId => !existingQuestions.find(q => q.id === qId))
          .slice(0, 2) // Limit learned questions
          .map(async (qId, index) => {
            const template = await this.questionBank.getQuestionTemplate(qId);
            if (template) {
              return {
                id: uuidv4(),
                text: template.text,
                category: template.category,
                priority: template.priority,
                answerType: template.answerType,
                required: false,
                order: 500 + index, // After LLM questions
                options: template.options,
                helpText: template.helpText,
                metadata: {
                  source: 'learned' as const,
                  confidence: pattern.successRate,
                  domain: pattern.domain
                }
              } as Question;
            }
            return null;
          });
        
        const resolvedQuestions = await Promise.all(patternQuestions);
        questions.push(...resolvedQuestions.filter(q => q !== null) as Question[]);
      }
    }
    
    return questions;
  }
  
  /**
   * Filter questions based on previous answers
   */
  private filterBasedOnAnswers(
    questions: Question[],
    previousAnswers?: Map<string, any>
  ): Question[] {
    if (!previousAnswers || previousAnswers.size === 0) {
      return questions;
    }
    
    return questions.filter(question => {
      // Check if question has conditions
      if (question.metadata?.relatedTerms) {
        // Skip questions about terms already clarified
        for (const term of question.metadata.relatedTerms) {
          if (previousAnswers.has(term)) {
            return false;
          }
        }
      }
      
      return true;
    });
  }
  
  /**
   * Prioritize questions
   */
  private prioritizeQuestions(questions: Question[]): Question[] {
    return _.orderBy(questions, [
      q => this.config.priorityWeights[q.priority],
      q => q.required ? 1 : 0,
      q => q.metadata?.confidence || 0
    ], ['desc', 'desc', 'desc']);
  }
  
  /**
   * Optimize question flow
   */
  private optimizeQuestionFlow(questions: Question[]): Question[] {
    const optimized: Question[] = [];
    const categoryGroups = _.groupBy(questions, 'category');
    
    // Start with critical functional questions
    if (categoryGroups[QuestionCategory.FUNCTIONAL]) {
      optimized.push(...categoryGroups[QuestionCategory.FUNCTIONAL]
        .filter(q => q.priority === QuestionPriority.CRITICAL));
    }
    
    // Then user context
    if (categoryGroups[QuestionCategory.USER_CONTEXT]) {
      optimized.push(...categoryGroups[QuestionCategory.USER_CONTEXT]);
    }
    
    // Then constraints
    if (categoryGroups[QuestionCategory.CONSTRAINTS]) {
      optimized.push(...categoryGroups[QuestionCategory.CONSTRAINTS]);
    }
    
    // Add remaining questions by priority
    const remaining = questions.filter(q => !optimized.includes(q));
    optimized.push(...this.prioritizeQuestions(remaining));
    
    // Update order numbers
    optimized.forEach((q, index) => {
      q.order = index;
    });
    
    return optimized;
  }
  
  /**
   * Generate follow-up questions
   */
  async generateFollowUpQuestions(
    questionId: string,
    answer: any,
    context: any
  ): Promise<Question[]> {
    if (!this.config.enableFollowUps) return [];
    
    const originalQuestion = this.generatedQuestions.get(questionId);
    if (!originalQuestion) return [];
    
    const followUps: Question[] = [];
    
    // Check for predefined follow-ups
    if (originalQuestion.followUpQuestions) {
      for (const followUpId of originalQuestion.followUpQuestions) {
        const template = await this.questionBank.getQuestionTemplate(followUpId);
        if (template) {
          followUps.push({
            id: uuidv4(),
            text: template.text,
            category: template.category,
            priority: QuestionPriority.MEDIUM,
            answerType: template.answerType,
            required: false,
            order: originalQuestion.order + 1,
            parentQuestionId: questionId,
            options: template.options,
            helpText: template.helpText,
            metadata: {
              source: 'template',
              confidence: 0.8
            }
          });
        }
      }
    }
    
    // Generate dynamic follow-ups based on answer
    if (this.needsDeepening(answer, originalQuestion)) {
      followUps.push({
        id: uuidv4(),
        text: `Can you provide more details about "${answer}"?`,
        category: originalQuestion.category,
        priority: QuestionPriority.LOW,
        answerType: AnswerType.TEXT,
        required: false,
        order: originalQuestion.order + 1,
        parentQuestionId: questionId,
        helpText: 'Additional details will help us better understand your needs',
        metadata: {
          source: 'generated',
          confidence: 0.7
        }
      });
    }
    
    return followUps;
  }
  
  // Helper methods
  
  private mapAssumptionToCategory(assumptionId: string): QuestionCategory {
    const categoryMap: Record<string, QuestionCategory> = {
      'tech-stack': QuestionCategory.TECHNICAL_STACK,
      'user-base': QuestionCategory.USER_CONTEXT,
      'mobile-platform': QuestionCategory.CONSTRAINTS,
      'scale': QuestionCategory.SCALE_PERFORMANCE,
      'timeline': QuestionCategory.TIMELINE,
      'budget': QuestionCategory.BUDGET
    };
    
    for (const [key, category] of Object.entries(categoryMap)) {
      if (assumptionId.includes(key)) {
        return category;
      }
    }
    
    return QuestionCategory.FUNCTIONAL;
  }
  
  private mapImpactToPriority(impact: 'low' | 'medium' | 'high'): QuestionPriority {
    switch (impact) {
      case 'high': return QuestionPriority.HIGH;
      case 'medium': return QuestionPriority.MEDIUM;
      case 'low': return QuestionPriority.LOW;
      default: return QuestionPriority.MEDIUM;
    }
  }
  
  private inferAnswerType(question: string): AnswerType {
    const lower = question.toLowerCase();
    
    if (lower.includes('yes or no') || lower.includes('do you')) {
      return AnswerType.YES_NO;
    }
    if (lower.includes('which') || lower.includes('select')) {
      return AnswerType.MULTIPLE_CHOICE;
    }
    if (lower.includes('how many') || lower.includes('number')) {
      return AnswerType.NUMBER;
    }
    if (lower.includes('when') || lower.includes('date')) {
      return AnswerType.DATE;
    }
    if (lower.includes('list') || lower.includes('provide multiple')) {
      return AnswerType.LIST;
    }
    
    return AnswerType.TEXT;
  }
  
  private isQuestionRelevant(template: QuestionTemplate, prompt: string): boolean {
    // Simple relevance check - could be enhanced with NLP
    const promptLower = prompt.toLowerCase();
    
    // Check if any keywords from the template appear in the prompt
    const keywords = template.text.toLowerCase().split(' ')
      .filter(word => word.length > 4); // Only check meaningful words
    
    return keywords.some(keyword => promptLower.includes(keyword));
  }
  
  private matchesPattern(prompt: string, pattern: string): boolean {
    // Simple pattern matching - could be enhanced with regex or NLP
    try {
      const regex = new RegExp(pattern, 'i');
      return regex.test(prompt);
    } catch {
      // Fallback to simple contains check
      return prompt.toLowerCase().includes(pattern.toLowerCase());
    }
  }
  
  private needsDeepening(answer: any, question: Question): boolean {
    // Determine if answer needs clarification
    if (question.answerType === AnswerType.TEXT) {
      const text = String(answer);
      // Very short answers might need elaboration
      if (text.length < 20 && question.priority === QuestionPriority.CRITICAL) {
        return true;
      }
      // Answers with vague terms
      const vagueTerms = ['maybe', 'possibly', 'not sure', 'depends', 'varies'];
      return vagueTerms.some(term => text.toLowerCase().includes(term));
    }
    
    return false;
  }
}
