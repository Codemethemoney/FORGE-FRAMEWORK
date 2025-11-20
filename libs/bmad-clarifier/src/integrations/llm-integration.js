"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LLMIntegration = void 0;
const tslib_1 = require("tslib");
const eventemitter3_1 = require("eventemitter3");
const openai_1 = tslib_1.__importDefault(require("openai"));
const sdk_1 = tslib_1.__importDefault(require("@anthropic-ai/sdk"));
const p_retry_1 = tslib_1.__importDefault(require("p-retry"));
const clarification_types_1 = require("../types/clarification.types");
const events_1 = require("../types/events");
const errors_1 = require("../types/errors");
class LLMIntegration extends eventemitter3_1.EventEmitter {
    config;
    openaiClient;
    anthropicClient;
    constructor(config) {
        super();
        this.config = config;
        if (config.provider === 'openai' && config.apiKey) {
            this.openaiClient = new openai_1.default({ apiKey: config.apiKey });
        }
        else if (config.provider === 'anthropic' && config.apiKey) {
            this.anthropicClient = new sdk_1.default({ apiKey: config.apiKey });
        }
    }
    async generateQuestions(prompt, analysis, existingQuestions) {
        try {
            this.emit(events_1.ClarificationEventType.LLM_REQUEST, {
                timestamp: new Date(),
                metadata: { type: 'question_generation' }
            });
            const systemPrompt = this.buildQuestionGenerationPrompt();
            const userPrompt = this.formatQuestionGenerationRequest(prompt, analysis, existingQuestions);
            const response = await this.callLLM(systemPrompt, userPrompt, true);
            this.emit(events_1.ClarificationEventType.LLM_RESPONSE, {
                timestamp: new Date(),
                metadata: { type: 'question_generation', success: true }
            });
            return this.parseQuestionResponse(response);
        }
        catch (error) {
            this.emit(events_1.ClarificationEventType.LLM_ERROR, {
                timestamp: new Date(),
                metadata: { type: 'question_generation', error: error instanceof Error ? error.message : 'Unknown error' }
            });
            if (error instanceof Error && error.message.includes('rate limit')) {
                throw new errors_1.LLMRateLimitError(this.config.provider);
            }
            throw new errors_1.LLMError(this.config.provider, error instanceof Error ? error.message : 'Unknown error');
        }
    }
    async enhancePrompt(originalPrompt, answers) {
        try {
            this.emit(events_1.ClarificationEventType.LLM_REQUEST, {
                timestamp: new Date(),
                metadata: { type: 'prompt_enhancement' }
            });
            const systemPrompt = this.buildEnhancementPrompt();
            const userPrompt = this.formatEnhancementRequest(originalPrompt, answers);
            const response = await this.callLLM(systemPrompt, userPrompt, true);
            this.emit(events_1.ClarificationEventType.LLM_RESPONSE, {
                timestamp: new Date(),
                metadata: { type: 'prompt_enhancement', success: true }
            });
            return response;
        }
        catch (error) {
            this.emit(events_1.ClarificationEventType.LLM_ERROR, {
                timestamp: new Date(),
                metadata: { type: 'prompt_enhancement', error: error instanceof Error ? error.message : 'Unknown error' }
            });
            throw new errors_1.LLMError(this.config.provider, error instanceof Error ? error.message : 'Unknown error');
        }
    }
    async analyzeDomain(prompt) {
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
            const response = await this.callLLM(systemPrompt, prompt, false);
            const validDomains = Object.values(clarification_types_1.DomainType);
            const domain = response.trim().toLowerCase();
            return validDomains.includes(domain) ? domain : clarification_types_1.DomainType.GENERAL;
        }
        catch (error) {
            console.error('Domain analysis failed:', error);
            return clarification_types_1.DomainType.GENERAL;
        }
    }
    async generateFollowUp(question, answer, context) {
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
            const response = await this.callLLM(systemPrompt, userPrompt, true);
            if (response === 'NO_FOLLOWUP' || !response.text) {
                return null;
            }
            return {
                id: '',
                text: response.text,
                category: question.category,
                priority: clarification_types_1.QuestionPriority.LOW,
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
        }
        catch (error) {
            console.error('Follow-up generation failed:', error);
            return null;
        }
    }
    async validateAnswer(question, answer) {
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
            const response = await this.callLLM(systemPrompt, userPrompt, true);
            return response;
        }
        catch (error) {
            return { isValid: true };
        }
    }
    buildQuestionGenerationPrompt() {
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
    buildEnhancementPrompt() {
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
    formatQuestionGenerationRequest(prompt, analysis, existingQuestions) {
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
    formatEnhancementRequest(originalPrompt, answers) {
        const answersText = Array.from(answers.entries())
            .map(([q, a]) => `Q: ${q}\nA: ${JSON.stringify(a)}`)
            .join('\n\n');
        return `Original Prompt: "${originalPrompt}"

Answers to Clarifying Questions:
${answersText}

Based on the original prompt and the answers provided, create a comprehensive clarification.`;
    }
    async callLLM(systemPrompt, userPrompt, parseJson) {
        const retryOptions = {
            retries: this.config.retryConfig?.maxRetries || 3,
            minTimeout: this.config.retryConfig?.retryDelay || 1000,
            factor: this.config.retryConfig?.backoffMultiplier || 2,
            onFailedAttempt: (error) => {
                console.warn(`LLM call failed (attempt ${error.attemptNumber}):`, error.message);
            }
        };
        return (0, p_retry_1.default)(async () => {
            let response;
            if (this.config.provider === 'openai' && this.openaiClient) {
                response = await this.callOpenAI(systemPrompt, userPrompt);
            }
            else if (this.config.provider === 'anthropic' && this.anthropicClient) {
                response = await this.callAnthropic(systemPrompt, userPrompt);
            }
            else {
                throw new Error(`Unsupported LLM provider: ${this.config.provider}`);
            }
            if (parseJson) {
                try {
                    const cleanedResponse = response
                        .replace(/```json\n?/g, '')
                        .replace(/```\n?/g, '')
                        .trim();
                    return JSON.parse(cleanedResponse);
                }
                catch (error) {
                    throw new Error(`Failed to parse LLM response as JSON: ${response}`);
                }
            }
            return response;
        }, retryOptions);
    }
    async callOpenAI(systemPrompt, userPrompt) {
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
    async callAnthropic(systemPrompt, userPrompt) {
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
        const content = message.content[0];
        if (content.type === 'text') {
            return content.text;
        }
        throw new Error('Unexpected response format from Anthropic');
    }
    parseQuestionResponse(response) {
        return response.questions.map(q => ({
            id: '',
            text: q.text,
            category: this.mapCategory(q.category),
            priority: this.mapPriority(q.priority),
            answerType: this.mapAnswerType(q.answerType),
            required: q.priority === 'critical',
            order: 0,
            options: q.options,
            helpText: q.helpText,
            metadata: {
                source: 'generated',
                confidence: 0.8
            }
        }));
    }
    mapCategory(category) {
        const categoryMap = {
            functional: clarification_types_1.QuestionCategory.FUNCTIONAL,
            non_functional: clarification_types_1.QuestionCategory.NON_FUNCTIONAL,
            constraints: clarification_types_1.QuestionCategory.CONSTRAINTS,
            success_criteria: clarification_types_1.QuestionCategory.SUCCESS_CRITERIA,
            user_context: clarification_types_1.QuestionCategory.USER_CONTEXT,
            scale_performance: clarification_types_1.QuestionCategory.SCALE_PERFORMANCE,
            security_compliance: clarification_types_1.QuestionCategory.SECURITY_COMPLIANCE,
            integration: clarification_types_1.QuestionCategory.INTEGRATION,
            data_flow: clarification_types_1.QuestionCategory.DATA_FLOW,
            ui_ux: clarification_types_1.QuestionCategory.UI_UX,
            business_logic: clarification_types_1.QuestionCategory.BUSINESS_LOGIC,
            technical_stack: clarification_types_1.QuestionCategory.TECHNICAL_STACK,
            timeline: clarification_types_1.QuestionCategory.TIMELINE,
            budget: clarification_types_1.QuestionCategory.BUDGET,
            maintenance: clarification_types_1.QuestionCategory.MAINTENANCE
        };
        return categoryMap[category.toLowerCase()] || clarification_types_1.QuestionCategory.FUNCTIONAL;
    }
    mapPriority(priority) {
        const priorityMap = {
            critical: clarification_types_1.QuestionPriority.CRITICAL,
            high: clarification_types_1.QuestionPriority.HIGH,
            medium: clarification_types_1.QuestionPriority.MEDIUM,
            low: clarification_types_1.QuestionPriority.LOW,
            optional: clarification_types_1.QuestionPriority.OPTIONAL
        };
        return priorityMap[priority.toLowerCase()] || clarification_types_1.QuestionPriority.MEDIUM;
    }
    mapAnswerType(answerType) {
        const typeMap = {
            text: clarification_types_1.AnswerType.TEXT,
            yes_no: clarification_types_1.AnswerType.YES_NO,
            multiple_choice: clarification_types_1.AnswerType.MULTIPLE_CHOICE,
            number: clarification_types_1.AnswerType.NUMBER,
            date: clarification_types_1.AnswerType.DATE,
            range: clarification_types_1.AnswerType.RANGE,
            list: clarification_types_1.AnswerType.LIST,
            json: clarification_types_1.AnswerType.JSON,
            code: clarification_types_1.AnswerType.CODE,
            file: clarification_types_1.AnswerType.FILE,
            url: clarification_types_1.AnswerType.URL
        };
        return typeMap[answerType.toLowerCase()] || clarification_types_1.AnswerType.TEXT;
    }
}
exports.LLMIntegration = LLMIntegration;
