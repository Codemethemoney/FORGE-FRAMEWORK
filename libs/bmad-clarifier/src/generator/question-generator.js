"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QuestionGenerator = void 0;
const tslib_1 = require("tslib");
const uuid_1 = require("uuid");
const eventemitter3_1 = require("eventemitter3");
const _ = tslib_1.__importStar(require("lodash"));
const clarification_types_1 = require("../types/clarification.types");
const events_1 = require("../types/events");
const errors_1 = require("../types/errors");
const question_bank_1 = require("../banks/question-bank");
const DEFAULT_CONFIG = {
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
    questionTimeout: 60000
};
class QuestionGenerator extends eventemitter3_1.EventEmitter {
    config;
    questionBank;
    llmIntegration;
    generatedQuestions = new Map();
    questionDependencies = new Map();
    constructor(config, questionBank, llmIntegration) {
        super();
        this.config = { ...DEFAULT_CONFIG, ...config };
        this.questionBank = questionBank || new question_bank_1.QuestionBank();
        this.llmIntegration = llmIntegration;
    }
    async generateQuestions(prompt, analysis, previousAnswers) {
        try {
            const questions = [];
            const ambiguityQuestions = await this.generateAmbiguityQuestions(analysis.ambiguousTerms, analysis.domainHints[0] || clarification_types_1.DomainType.GENERAL);
            questions.push(...ambiguityQuestions);
            const requirementQuestions = await this.generateRequirementQuestions(analysis.missingRequirements, analysis.domainHints[0] || clarification_types_1.DomainType.GENERAL);
            questions.push(...requirementQuestions);
            const assumptionQuestions = await this.generateAssumptionQuestions(analysis.assumptions);
            questions.push(...assumptionQuestions);
            const domainQuestions = await this.generateDomainSpecificQuestions(analysis.domainHints, prompt);
            questions.push(...domainQuestions);
            if (this.config.enableLLM && this.llmIntegration) {
                const llmQuestions = await this.generateLLMQuestions(prompt, analysis, questions);
                questions.push(...llmQuestions);
            }
            if (this.config.enableLearning) {
                const learnedQuestions = await this.applyLearnedPatterns(prompt, analysis, questions);
                questions.push(...learnedQuestions);
            }
            const filteredQuestions = this.filterBasedOnAnswers(questions, previousAnswers);
            const prioritizedQuestions = this.prioritizeQuestions(filteredQuestions);
            const optimizedQuestions = this.optimizeQuestionFlow(prioritizedQuestions);
            const finalQuestions = optimizedQuestions.slice(0, this.config.maxQuestionsPerRound);
            finalQuestions.forEach(q => {
                this.generatedQuestions.set(q.id, q);
                if (q.followUpQuestions) {
                    this.questionDependencies.set(q.id, q.followUpQuestions);
                }
            });
            this.emit(events_1.ClarificationEventType.QUESTION_GENERATED, {
                timestamp: new Date(),
                questionCount: finalQuestions.length,
                metadata: {
                    totalGenerated: questions.length,
                    filtered: questions.length - filteredQuestions.length,
                    limited: optimizedQuestions.length - finalQuestions.length
                }
            });
            return finalQuestions;
        }
        catch (error) {
            throw new errors_1.QuestionGenerationError(error instanceof Error ? error.message : 'Unknown error');
        }
    }
    async generateAmbiguityQuestions(ambiguousTerms, domain) {
        const questions = [];
        ambiguousTerms.forEach((term, index) => {
            const question = {
                id: (0, uuid_1.v4)(),
                text: term.recommendedClarification || `What specifically do you mean by "${term.term}"?`,
                category: clarification_types_1.QuestionCategory.FUNCTIONAL,
                priority: clarification_types_1.QuestionPriority.CRITICAL,
                answerType: term.possibleMeanings.length > 0 ? clarification_types_1.AnswerType.MULTIPLE_CHOICE : clarification_types_1.AnswerType.TEXT,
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
    async generateRequirementQuestions(missingRequirements, domain) {
        const questions = [];
        const requirementQuestionMap = {
            functionality: {
                text: 'What are the main features or functionalities you need?',
                category: clarification_types_1.QuestionCategory.FUNCTIONAL,
                priority: clarification_types_1.QuestionPriority.CRITICAL,
                answerType: clarification_types_1.AnswerType.TEXT,
                helpText: 'List the key features, capabilities, or use cases'
            },
            performance: {
                text: 'What are your performance requirements?',
                category: clarification_types_1.QuestionCategory.SCALE_PERFORMANCE,
                priority: clarification_types_1.QuestionPriority.HIGH,
                answerType: clarification_types_1.AnswerType.TEXT,
                placeholder: 'e.g., <100ms response time, 1000 requests/second',
                helpText: 'Specify response times, throughput, or other performance metrics'
            },
            security: {
                text: 'What security requirements do you have?',
                category: clarification_types_1.QuestionCategory.SECURITY_COMPLIANCE,
                priority: clarification_types_1.QuestionPriority.HIGH,
                answerType: clarification_types_1.AnswerType.MULTIPLE_CHOICE,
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
                category: clarification_types_1.QuestionCategory.SCALE_PERFORMANCE,
                priority: clarification_types_1.QuestionPriority.MEDIUM,
                answerType: clarification_types_1.AnswerType.TEXT,
                placeholder: 'e.g., 100 users initially, growing to 10,000',
                helpText: 'Describe initial and future user/data volumes'
            },
            usability: {
                text: 'Who are your target users and what is their technical level?',
                category: clarification_types_1.QuestionCategory.USER_CONTEXT,
                priority: clarification_types_1.QuestionPriority.HIGH,
                answerType: clarification_types_1.AnswerType.TEXT,
                helpText: 'Describe user demographics, expertise, and accessibility needs'
            },
            reliability: {
                text: 'What are your reliability and availability requirements?',
                category: clarification_types_1.QuestionCategory.NON_FUNCTIONAL,
                priority: clarification_types_1.QuestionPriority.MEDIUM,
                answerType: clarification_types_1.AnswerType.MULTIPLE_CHOICE,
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
                category: clarification_types_1.QuestionCategory.CONSTRAINTS,
                priority: clarification_types_1.QuestionPriority.MEDIUM,
                answerType: clarification_types_1.AnswerType.TEXT,
                placeholder: 'e.g., Chrome/Firefox/Safari, iOS/Android, Windows/Mac',
                helpText: 'List specific versions if applicable'
            },
            maintainability: {
                text: 'What are your maintenance and update expectations?',
                category: clarification_types_1.QuestionCategory.MAINTENANCE,
                priority: clarification_types_1.QuestionPriority.LOW,
                answerType: clarification_types_1.AnswerType.TEXT
            },
            portability: {
                text: 'Do you need the system to be portable across different environments?',
                category: clarification_types_1.QuestionCategory.CONSTRAINTS,
                priority: clarification_types_1.QuestionPriority.LOW,
                answerType: clarification_types_1.AnswerType.YES_NO
            },
            data_requirements: {
                text: 'What data will the system need to handle?',
                category: clarification_types_1.QuestionCategory.DATA_FLOW,
                priority: clarification_types_1.QuestionPriority.HIGH,
                answerType: clarification_types_1.AnswerType.TEXT,
                helpText: 'Describe data types, volumes, sources, and flows'
            },
            integration_points: {
                text: 'What external systems or APIs need to be integrated?',
                category: clarification_types_1.QuestionCategory.INTEGRATION,
                priority: clarification_types_1.QuestionPriority.MEDIUM,
                answerType: clarification_types_1.AnswerType.TEXT,
                placeholder: 'e.g., Payment gateway, CRM, Email service',
                helpText: 'List third-party services, APIs, or existing systems'
            },
            deployment: {
                text: 'Where and how will this be deployed?',
                category: clarification_types_1.QuestionCategory.CONSTRAINTS,
                priority: clarification_types_1.QuestionPriority.MEDIUM,
                answerType: clarification_types_1.AnswerType.MULTIPLE_CHOICE,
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
                category: clarification_types_1.QuestionCategory.NON_FUNCTIONAL,
                priority: clarification_types_1.QuestionPriority.LOW,
                answerType: clarification_types_1.AnswerType.TEXT
            },
            testing: {
                text: 'What are your testing requirements?',
                category: clarification_types_1.QuestionCategory.NON_FUNCTIONAL,
                priority: clarification_types_1.QuestionPriority.MEDIUM,
                answerType: clarification_types_1.AnswerType.TEXT,
                placeholder: 'e.g., Unit tests, integration tests, E2E tests'
            },
            documentation: {
                text: 'What documentation do you need?',
                category: clarification_types_1.QuestionCategory.NON_FUNCTIONAL,
                priority: clarification_types_1.QuestionPriority.LOW,
                answerType: clarification_types_1.AnswerType.MULTIPLE_CHOICE,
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
                const question = {
                    id: (0, uuid_1.v4)(),
                    text: template.text || '',
                    category: template.category || clarification_types_1.QuestionCategory.FUNCTIONAL,
                    priority: template.priority || clarification_types_1.QuestionPriority.MEDIUM,
                    answerType: template.answerType || clarification_types_1.AnswerType.TEXT,
                    required: template.priority === clarification_types_1.QuestionPriority.CRITICAL,
                    order: 100 + index,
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
    async generateAssumptionQuestions(assumptions) {
        const questions = [];
        assumptions
            .filter(a => a.requiresValidation && a.suggestedQuestion)
            .forEach((assumption, index) => {
            const question = {
                id: (0, uuid_1.v4)(),
                text: assumption.suggestedQuestion,
                category: this.mapAssumptionToCategory(assumption.id),
                priority: this.mapImpactToPriority(assumption.impact),
                answerType: this.inferAnswerType(assumption.suggestedQuestion),
                required: assumption.impact === 'high',
                order: 200 + index,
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
    async generateDomainSpecificQuestions(domains, prompt) {
        const questions = [];
        for (const domain of domains) {
            const domainQuestions = await this.questionBank.getQuestionsForDomain(domain);
            const relevantQuestions = domainQuestions
                .filter(q => this.isQuestionRelevant(q.template, prompt))
                .slice(0, 3)
                .map((entry, index) => {
                const question = {
                    id: (0, uuid_1.v4)(),
                    text: entry.template.text,
                    category: entry.template.category,
                    priority: entry.template.priority,
                    answerType: entry.template.answerType,
                    required: entry.template.priority === clarification_types_1.QuestionPriority.CRITICAL,
                    order: 300 + index,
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
    async generateLLMQuestions(prompt, analysis, existingQuestions) {
        if (!this.llmIntegration)
            return [];
        try {
            const llmQuestions = await this.llmIntegration.generateQuestions(prompt, analysis, existingQuestions);
            return llmQuestions.map((q, index) => ({
                ...q,
                id: (0, uuid_1.v4)(),
                order: 400 + index,
                metadata: {
                    ...q.metadata,
                    source: 'generated'
                }
            }));
        }
        catch (error) {
            console.error('LLM question generation failed:', error);
            return [];
        }
    }
    async applyLearnedPatterns(prompt, analysis, existingQuestions) {
        const patterns = await this.questionBank.getLearnedPatterns(analysis.domainHints[0] || clarification_types_1.DomainType.GENERAL);
        const questions = [];
        for (const pattern of patterns) {
            if (this.matchesPattern(prompt, pattern.promptPattern)) {
                const patternQuestions = pattern.successfulQuestions
                    .filter(qId => !existingQuestions.find(q => q.id === qId))
                    .slice(0, 2)
                    .map(async (qId, index) => {
                    const template = await this.questionBank.getQuestionTemplate(qId);
                    if (template) {
                        return {
                            id: (0, uuid_1.v4)(),
                            text: template.text,
                            category: template.category,
                            priority: template.priority,
                            answerType: template.answerType,
                            required: false,
                            order: 500 + index,
                            options: template.options,
                            helpText: template.helpText,
                            metadata: {
                                source: 'learned',
                                confidence: pattern.successRate,
                                domain: pattern.domain
                            }
                        };
                    }
                    return null;
                });
                const resolvedQuestions = await Promise.all(patternQuestions);
                questions.push(...resolvedQuestions.filter(q => q !== null));
            }
        }
        return questions;
    }
    filterBasedOnAnswers(questions, previousAnswers) {
        if (!previousAnswers || previousAnswers.size === 0) {
            return questions;
        }
        return questions.filter(question => {
            if (question.metadata?.relatedTerms) {
                for (const term of question.metadata.relatedTerms) {
                    if (previousAnswers.has(term)) {
                        return false;
                    }
                }
            }
            return true;
        });
    }
    prioritizeQuestions(questions) {
        return _.orderBy(questions, [
            q => this.config.priorityWeights[q.priority],
            q => q.required ? 1 : 0,
            q => q.metadata?.confidence || 0
        ], ['desc', 'desc', 'desc']);
    }
    optimizeQuestionFlow(questions) {
        const optimized = [];
        const categoryGroups = _.groupBy(questions, 'category');
        if (categoryGroups[clarification_types_1.QuestionCategory.FUNCTIONAL]) {
            optimized.push(...categoryGroups[clarification_types_1.QuestionCategory.FUNCTIONAL]
                .filter(q => q.priority === clarification_types_1.QuestionPriority.CRITICAL));
        }
        if (categoryGroups[clarification_types_1.QuestionCategory.USER_CONTEXT]) {
            optimized.push(...categoryGroups[clarification_types_1.QuestionCategory.USER_CONTEXT]);
        }
        if (categoryGroups[clarification_types_1.QuestionCategory.CONSTRAINTS]) {
            optimized.push(...categoryGroups[clarification_types_1.QuestionCategory.CONSTRAINTS]);
        }
        const remaining = questions.filter(q => !optimized.includes(q));
        optimized.push(...this.prioritizeQuestions(remaining));
        optimized.forEach((q, index) => {
            q.order = index;
        });
        return optimized;
    }
    async generateFollowUpQuestions(questionId, answer, context) {
        if (!this.config.enableFollowUps)
            return [];
        const originalQuestion = this.generatedQuestions.get(questionId);
        if (!originalQuestion)
            return [];
        const followUps = [];
        if (originalQuestion.followUpQuestions) {
            for (const followUpId of originalQuestion.followUpQuestions) {
                const template = await this.questionBank.getQuestionTemplate(followUpId);
                if (template) {
                    followUps.push({
                        id: (0, uuid_1.v4)(),
                        text: template.text,
                        category: template.category,
                        priority: clarification_types_1.QuestionPriority.MEDIUM,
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
        if (this.needsDeepening(answer, originalQuestion)) {
            followUps.push({
                id: (0, uuid_1.v4)(),
                text: `Can you provide more details about "${answer}"?`,
                category: originalQuestion.category,
                priority: clarification_types_1.QuestionPriority.LOW,
                answerType: clarification_types_1.AnswerType.TEXT,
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
    mapAssumptionToCategory(assumptionId) {
        const categoryMap = {
            'tech-stack': clarification_types_1.QuestionCategory.TECHNICAL_STACK,
            'user-base': clarification_types_1.QuestionCategory.USER_CONTEXT,
            'mobile-platform': clarification_types_1.QuestionCategory.CONSTRAINTS,
            'scale': clarification_types_1.QuestionCategory.SCALE_PERFORMANCE,
            'timeline': clarification_types_1.QuestionCategory.TIMELINE,
            'budget': clarification_types_1.QuestionCategory.BUDGET
        };
        for (const [key, category] of Object.entries(categoryMap)) {
            if (assumptionId.includes(key)) {
                return category;
            }
        }
        return clarification_types_1.QuestionCategory.FUNCTIONAL;
    }
    mapImpactToPriority(impact) {
        switch (impact) {
            case 'high': return clarification_types_1.QuestionPriority.HIGH;
            case 'medium': return clarification_types_1.QuestionPriority.MEDIUM;
            case 'low': return clarification_types_1.QuestionPriority.LOW;
            default: return clarification_types_1.QuestionPriority.MEDIUM;
        }
    }
    inferAnswerType(question) {
        const lower = question.toLowerCase();
        if (lower.includes('yes or no') || lower.includes('do you')) {
            return clarification_types_1.AnswerType.YES_NO;
        }
        if (lower.includes('which') || lower.includes('select')) {
            return clarification_types_1.AnswerType.MULTIPLE_CHOICE;
        }
        if (lower.includes('how many') || lower.includes('number')) {
            return clarification_types_1.AnswerType.NUMBER;
        }
        if (lower.includes('when') || lower.includes('date')) {
            return clarification_types_1.AnswerType.DATE;
        }
        if (lower.includes('list') || lower.includes('provide multiple')) {
            return clarification_types_1.AnswerType.LIST;
        }
        return clarification_types_1.AnswerType.TEXT;
    }
    isQuestionRelevant(template, prompt) {
        const promptLower = prompt.toLowerCase();
        const keywords = template.text.toLowerCase().split(' ')
            .filter(word => word.length > 4);
        return keywords.some(keyword => promptLower.includes(keyword));
    }
    matchesPattern(prompt, pattern) {
        try {
            const regex = new RegExp(pattern, 'i');
            return regex.test(prompt);
        }
        catch {
            return prompt.toLowerCase().includes(pattern.toLowerCase());
        }
    }
    needsDeepening(answer, question) {
        if (question.answerType === clarification_types_1.AnswerType.TEXT) {
            const text = String(answer);
            if (text.length < 20 && question.priority === clarification_types_1.QuestionPriority.CRITICAL) {
                return true;
            }
            const vagueTerms = ['maybe', 'possibly', 'not sure', 'depends', 'varies'];
            return vagueTerms.some(term => text.toLowerCase().includes(term));
        }
        return false;
    }
}
exports.QuestionGenerator = QuestionGenerator;
