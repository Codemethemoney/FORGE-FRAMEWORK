/**
 * @file llm-integration.ts
 * @description Integration with LLMs for enhanced clarification
 * @version 1.0.0
 * @license MIT
 */

import { EventEmitter } from 'eventemitter3';
import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import * as pRetry from 'p-retry';
import {
  Question,
  AmbiguityAnalysis,
  LLMConfig,
  QuestionCategory,
  QuestionPriority,
  AnswerType,
  DomainType
} from '../types/clarification.types';
import { ClarificationEventType } from '../types/events';
import { LLMError, LLMRateLimitError } from '../types/errors';

/**
 * LLM response for question generation
 */
interface LLMQuestionResponse {
  questions: Array<{
    text: string;
    category: string;
    priority: string;
    answerType: string;
    helpText?: string;
    options?: string[];
  }>;
  reasoning?: string;
}

/**
 * LLM response for clarification
 */
interface LLMClarificationResponse {
  clarifiedPrompt: string;
  extractedRequirements: string[];
  suggestedQuestions: string[];
  confidence: number;
}

/**
 * LLM Integration - Enhances clarification with AI
 */
export class LLMIntegration extends EventEmitter {
  private config: LLMConfig;
  private openaiClient?: OpenAI;
  private anthropicClient?: Anthropic;
  
  constructor(config: LLMConfig) {
    super();
    this.config = config;
    
    // Initialize clients
    if (config.provider === 'openai' && config.apiKey) {
      this.openaiClient = new OpenAI({ apiKey: config.apiKey });
    } else if (config.provider === 'anthropic' && config.apiKey) {
      this.anthropicClient = new Anthropic({ apiKey: config.apiKey });
    }
  }
  
  /**
   * Generate questions using LLM
   */
  async generateQuestions(
    prompt: string,
    analysis: AmbiguityAnalysis,
    existingQuestions: Question[]
  ): Promise<Question[]> {
    try {
      this.emit(ClarificationEventType.LLM_REQUEST, {
        timestamp: new Date(),
        metadata: { type: 'question_generation' }
      });
      
      const systemPrompt = this.buildQuestionGenerationPrompt();
      const userPrompt = this.formatQuestionGenerationRequest(
        prompt,
        analysis,
        existingQuestions
      );
      
      const response = await this.callLLM<LLMQuestionResponse>(
        systemPrompt,
        userPrompt,
        true
      );
      
      this.emit(ClarificationEventType.LLM_RESPONSE, {
        timestamp: new Date(),
        metadata: { type: 'question_generation', success: true }
      });
      
      return this.parseQuestionResponse(response);
      
    } catch (error) {
      this.emit(ClarificationEventType.LLM_ERROR, {
        timestamp: new Date(),
        metadata: { type: 'question_generation', error: error instanceof Error ? error.message : 'Unknown error' }
      });
      
      if (error instanceof Error && error.message.includes('rate limit')) {
        throw new LLMRateLimitError(this.config.provider);
      }
      
      throw new LLMError(
        this.config.provider,
        error instanceof Error ? error.message : 'Unknown error'
      );
    }
  }
  
  /**
   * Enhance prompt with LLM
   */
  async enhancePrompt(
    originalPrompt: string,
    answers: Map<string, any>
  ): Promise<LLMClarificationResponse> {
    try {
      this.emit(ClarificationEventType.LLM_REQUEST, {
        timestamp: new Date(),
        metadata: { type: 'prompt_enhancement' }
      });
      
      const systemPrompt = this.buildEnhancementPrompt();
      const userPrompt = this.formatEnhancementRequest(originalPrompt, answers);
      
      const response = await this.callLLM<LLMClarificationResponse>(
        systemPrompt,
        userPrompt,
        true
      );
      
      this.emit(ClarificationEventType.LLM_RESPONSE, {
        timestamp: new Date(),
        metadata: { type: 'prompt_enhancement', success: true }
      });
      
      return response;
      
    } catch (error) {
      this.emit(ClarificationEventType.LLM_ERROR, {
        timestamp: new Date(),
        metadata: { type: 'prompt_enhancement', error: error instanceof Error ? error.message : 'Unknown error' }
      });
      
      throw new LLMError(
        this.config.provider,
        error instanceof Error ? error.message : 'Unknown error'
      );
    }
  }
  
  /**
   * Analyze domain using LLM
   */
  async analyzeDomain(prompt: string): Promise<DomainType> {
    try {
      const systemPrompt = `You are a domain classification expert. Analyze the given prompt and determine which domain it belongs to.
      
Available domains:
- web_app: Web applications, websites, web portals
- mobile_app: iOS, Android, or cross-platform mobile applications
- api_service: REST APIs, GraphQL services, microservices
- data_pipeline: ETL, data processing, batch jobs
- ml_model: Machine learning, AI models, predictions
- blockchain: DApps, smart contracts, crypto projects
- iot_system: IoT devices, sensors, embedded systems
- game_dev: Video games, simulations
- desktop_app: Desktop applications
- cloud_infra: Infrastructure, DevOps, cloud services
- analytics: Data analytics, reporting, dashboards
- general: If none of the above fit

Respond with only the domain identifier.`;
      
      const response = await this.callLLM<string>(systemPrompt, prompt, false);
      
      // Validate response
      const validDomains = Object.values(DomainType);
      const domain = response.trim().toLowerCase() as DomainType;
      
      return validDomains.includes(domain) ? domain : DomainType.GENERAL;
      
    } catch (error) {
      console.error('Domain analysis failed:', error);
      return DomainType.GENERAL;
    }
  }
  
  /**
   * Generate follow-up question
   */
  async generateFollowUp(
    question: Question,
    answer: any,
    context: any
  ): Promise<Question | null> {
    try {
      const systemPrompt = `You are a clarification expert. Based on the question asked and the answer provided, determine if a follow-up question is needed for better clarity.
      
If a follow-up is needed, generate one question that digs deeper into the answer provided.
If no follow-up is needed, respond with "NO_FOLLOWUP".

Format follow-up questions as JSON:
{
  "text": "question text",
  "helpText": "why this helps",
  "answerType": "text|yes_no|multiple_choice|number"
}`;
      
      const userPrompt = `Original Question: ${question.text}
Answer Provided: ${JSON.stringify(answer)}
Context: ${JSON.stringify(context)}`;
      
      const response = await this.callLLM<any>(systemPrompt, userPrompt, true);
      
      if (response === 'NO_FOLLOWUP' || !response.text) {
        return null;
      }
      
      return {
        id: '',
        text: response.text,
        category: question.category,
        priority: QuestionPriority.LOW,
        answerType: this.mapAnswerType(response.answerType),
        required: false,
        order: question.order + 0.5,
        parentQuestionId: question.id,
        helpText: response.helpText,
        metadata: {
          source: 'generated',
          confidence: 0.7
        }
      };
      
    } catch (error) {
      console.error('Follow-up generation failed:', error);
      return null;
    }
  }
  
  /**
   * Validate answer using LLM
   */
  async validateAnswer(
    question: Question,
    answer: any
  ): Promise<{ isValid: boolean; reason?: string }> {
    try {
      const systemPrompt = `You are a validation expert. Determine if the provided answer adequately addresses the question.
      
Respond with JSON:
{
  "isValid": true|false,
  "reason": "explanation if invalid"
}`;
      
      const userPrompt = `Question: ${question.text}
Answer Type Expected: ${question.answerType}
Answer Provided: ${JSON.stringify(answer)}`;
      
      const response = await this.callLLM<{ isValid: boolean; reason?: string }>(
        systemPrompt,
        userPrompt,
        true
      );
      
      return response;
      
    } catch (error) {
      // Default to valid if LLM fails
      return { isValid: true };
    }
  }
  
  // Private methods
  
  private buildQuestionGenerationPrompt(): string {
    return `You are an expert at generating clarifying questions for software projects. Your task is to generate intelligent questions that will help clarify vague or ambiguous requirements.

Guidelines:
1. Ask specific, actionable questions
2. Avoid questions that are too broad or philosophical
3. Focus on practical requirements and constraints
4. Prioritize questions based on their importance
5. Use appropriate answer types (text, yes/no, multiple choice, etc.)

Categories:
- functional: Features and capabilities
- non_functional: Performance, reliability, etc.
- constraints: Limitations and restrictions
- success_criteria: How to measure success
- user_context: Target users and their needs
- scale_performance: Load and performance requirements
- security_compliance: Security and regulatory needs
- integration: External systems and APIs
- data_flow: Data handling and storage
- ui_ux: User interface and experience
- technical_stack: Technology choices
- timeline: Deadlines and milestones
- budget: Cost constraints

Priorities:
- critical: Must be answered to proceed
- high: Important for quality
- medium: Helpful but not essential
- low: Nice to have
- optional: Can be skipped

Answer Types:
- text: Free text input
- yes_no: Binary choice
- multiple_choice: Select from options
- number: Numeric input
- date: Date selection
- list: Multiple items

Respond with a JSON array of questions.`;
  }
  
  private buildEnhancementPrompt(): string {
    return `You are an expert at clarifying and enhancing software project requirements. Your task is to take a vague prompt and the answers to clarifying questions, then produce a comprehensive, clear specification.

Guidelines:
1. Incorporate all provided answers into the clarified prompt
2. Extract concrete requirements from the information
3. Suggest any additional questions that would be helpful
4. Assess your confidence in the clarification (0-1 scale)
5. Be specific and actionable

Respond with JSON containing:
- clarifiedPrompt: Enhanced version of the original prompt
- extractedRequirements: Array of specific requirements
- suggestedQuestions: Additional questions if needed
- confidence: Your confidence score (0-1)`;
  }
  
  private formatQuestionGenerationRequest(
    prompt: string,
    analysis: AmbiguityAnalysis,
    existingQuestions: Question[]
  ): string {
    return `Original Prompt: "${prompt}"

Ambiguity Analysis:
- Vagueness Score: ${analysis.vaguenessScore}
- Missing Requirements: ${analysis.missingRequirements.join(', ')}
- Ambiguous Terms: ${analysis.ambiguousTerms.map(t => t.term).join(', ')}
- Domain: ${analysis.domainHints.join(', ')}
- Complexity: ${analysis.complexity}

Existing Questions (don't repeat these):
${existingQuestions.map(q => `- ${q.text}`).join('\n')}

Generate 3-5 new questions that would help clarify this prompt. Focus on the most critical missing information.

Respond with JSON:
{
  "questions": [
    {
      "text": "question text",
      "category": "category_name",
      "priority": "priority_level",
      "answerType": "answer_type",
      "helpText": "explanation of why this helps",
      "options": ["option1", "option2"] // only for multiple_choice
    }
  ],
  "reasoning": "brief explanation of your question choices"
}`;
  }
  
  private formatEnhancementRequest(
    originalPrompt: string,
    answers: Map<string, any>
  ): string {
    const answersText = Array.from(answers.entries())
      .map(([q, a]) => `Q: ${q}\nA: ${JSON.stringify(a)}`)
      .join('\n\n');
    
    return `Original Prompt: "${originalPrompt}"

Answers to Clarifying Questions:
${answersText}

Based on the original prompt and the answers provided, create a comprehensive clarification.`;
  }
  
  private async callLLM<T>(
    systemPrompt: string,
    userPrompt: string,
    parseJson: boolean
  ): Promise<T> {
    const retryOptions = {
      retries: this.config.retryConfig?.maxRetries || 3,
      minTimeout: this.config.retryConfig?.retryDelay || 1000,
      factor: this.config.retryConfig?.backoffMultiplier || 2,
      onFailedAttempt: (error: any) => {
        console.warn(`LLM call failed (attempt ${error.attemptNumber}):`, error.message);
      }
    };
    
    return pRetry(async () => {
      let response: string;
      
      if (this.config.provider === 'openai' && this.openaiClient) {
        response = await this.callOpenAI(systemPrompt, userPrompt);
      } else if (this.config.provider === 'anthropic' && this.anthropicClient) {
        response = await this.callAnthropic(systemPrompt, userPrompt);
      } else {
        throw new Error(`Unsupported LLM provider: ${this.config.provider}`);
      }
      
      if (parseJson) {
        try {
          // Clean response (remove markdown code blocks if present)
          const cleanedResponse = response
            .replace(/```json\n?/g, '')
            .replace(/```\n?/g, '')
            .trim();
          
          return JSON.parse(cleanedResponse) as T;
        } catch (error) {
          throw new Error(`Failed to parse LLM response as JSON: ${response}`);
        }
      }
      
      return response as T;
    }, retryOptions);
  }
  
  private async callOpenAI(systemPrompt: string, userPrompt: string): Promise<string> {
    if (!this.openaiClient) {
      throw new Error('OpenAI client not initialized');
    }
    
    const completion = await this.openaiClient.chat.completions.create({
      model: this.config.model || 'gpt-4',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: this.config.temperature || 0.7,
      max_tokens: this.config.maxTokens || 1000
    });
    
    return completion.choices[0]?.message?.content || '';
  }
  
  private async callAnthropic(systemPrompt: string, userPrompt: string): Promise<string> {
    if (!this.anthropicClient) {
      throw new Error('Anthropic client not initialized');
    }
    
    const message = await this.anthropicClient.messages.create({
      model: this.config.model || 'claude-3-opus-20240229',
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
      max_tokens: this.config.maxTokens || 1000,
      temperature: this.config.temperature || 0.7
    });
    
    // Extract text content from the response
    const content = message.content[0];
    if (content.type === 'text') {
      return content.text;
    }
    
    throw new Error('Unexpected response format from Anthropic');
  }
  
  private parseQuestionResponse(response: LLMQuestionResponse): Question[] {
    return response.questions.map(q => ({
      id: '', // Will be set by the generator
      text: q.text,
      category: this.mapCategory(q.category),
      priority: this.mapPriority(q.priority),
      answerType: this.mapAnswerType(q.answerType),
      required: q.priority === 'critical',
      order: 0, // Will be set by the generator
      options: q.options,
      helpText: q.helpText,
      metadata: {
        source: 'generated' as const,
        confidence: 0.8
      }
    }));
  }
  
  private mapCategory(category: string): QuestionCategory {
    const categoryMap: Record<string, QuestionCategory> = {
      functional: QuestionCategory.FUNCTIONAL,
      non_functional: QuestionCategory.NON_FUNCTIONAL,
      constraints: QuestionCategory.CONSTRAINTS,
      success_criteria: QuestionCategory.SUCCESS_CRITERIA,
      user_context: QuestionCategory.USER_CONTEXT,
      scale_performance: QuestionCategory.SCALE_PERFORMANCE,
      security_compliance: QuestionCategory.SECURITY_COMPLIANCE,
      integration: QuestionCategory.INTEGRATION,
      data_flow: QuestionCategory.DATA_FLOW,
      ui_ux: QuestionCategory.UI_UX,
      business_logic: QuestionCategory.BUSINESS_LOGIC,
      technical_stack: QuestionCategory.TECHNICAL_STACK,
      timeline: QuestionCategory.TIMELINE,
      budget: QuestionCategory.BUDGET,
      maintenance: QuestionCategory.MAINTENANCE
    };
    
    return categoryMap[category.toLowerCase()] || QuestionCategory.FUNCTIONAL;
  }
  
  private mapPriority(priority: string): QuestionPriority {
    const priorityMap: Record<string, QuestionPriority> = {
      critical: QuestionPriority.CRITICAL,
      high: QuestionPriority.HIGH,
      medium: QuestionPriority.MEDIUM,
      low: QuestionPriority.LOW,
      optional: QuestionPriority.OPTIONAL
    };
    
    return priorityMap[priority.toLowerCase()] || QuestionPriority.MEDIUM;
  }
  
  private mapAnswerType(answerType: string): AnswerType {
    const typeMap: Record<string, AnswerType> = {
      text: AnswerType.TEXT,
      yes_no: AnswerType.YES_NO,
      multiple_choice: AnswerType.MULTIPLE_CHOICE,
      number: AnswerType.NUMBER,
      date: AnswerType.DATE,
      range: AnswerType.RANGE,
      list: AnswerType.LIST,
      json: AnswerType.JSON,
      code: AnswerType.CODE,
      file: AnswerType.FILE,
      url: AnswerType.URL
    };
    
    return typeMap[answerType.toLowerCase()] || AnswerType.TEXT;
  }
}
