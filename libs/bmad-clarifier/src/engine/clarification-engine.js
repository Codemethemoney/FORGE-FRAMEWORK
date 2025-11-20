"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ClarificationEngine = void 0;
exports.getClarificationEngine = getClarificationEngine;
const tslib_1 = require("tslib");
const eventemitter3_1 = require("eventemitter3");
const winston = tslib_1.__importStar(require("winston"));
const lru_cache_1 = require("lru-cache");
const clarification_types_1 = require("../types/clarification.types");
const events_1 = require("../types/events");
const errors_1 = require("../types/errors");
const ambiguity_analyzer_1 = require("../analyzer/ambiguity-analyzer");
const question_generator_1 = require("../generator/question-generator");
const conversation_manager_1 = require("../conversation/conversation-manager");
const question_bank_1 = require("../banks/question-bank");
const pattern_learner_1 = require("../learning/pattern-learner");
const llm_integration_1 = require("../integrations/llm-integration");
const validation_utils_1 = require("../utils/validation-utils");
const DEFAULT_CONFIG = {
    maxQuestions: 15,
    maxRounds: 3,
    questionTimeout: 60000,
    sessionTimeout: 3600000,
    minConfidence: 0.85,
    enableLearning: true,
    enableLLM: false,
    cacheEnabled: true,
    cacheTTL: 3600000,
    persistence: {
        enabled: true,
        path: './clarification-data',
        autoSave: true,
        saveInterval: 60000
    },
    analytics: {
        enabled: true,
        trackPatterns: true,
        trackSuccess: true
    }
};
class ClarificationEngine extends eventemitter3_1.EventEmitter {
    config;
    analyzer;
    generator;
    conversationManager;
    questionBank;
    patternLearner;
    llmIntegration;
    logger;
    cache;
    stats;
    isInitialized = false;
    constructor(config) {
        super();
        this.config = this.validateAndMergeConfig(config);
        this.logger = this.createLogger();
        this.cache = new lru_cache_1.LRUCache({
            max: 1000,
            ttl: this.config.cacheTTL
        });
        this.stats = this.initializeStats();
        this.analyzer = new ambiguity_analyzer_1.AmbiguityAnalyzer();
        this.questionBank = new question_bank_1.QuestionBank({
            persistencePath: this.config.persistence.path
                ? `${this.config.persistence.path}/question-bank`
                : undefined,
            enableLearning: this.config.enableLearning
        });
        this.generator = new question_generator_1.QuestionGenerator({
            maxQuestionsPerRound: Math.ceil(this.config.maxQuestions / this.config.maxRounds),
            enableLLM: this.config.enableLLM,
            enableLearning: this.config.enableLearning
        }, this.questionBank, this.llmIntegration);
        this.conversationManager = new conversation_manager_1.ConversationManager({
            maxRounds: this.config.maxRounds,
            sessionTimeout: this.config.sessionTimeout,
            minConfidence: this.config.minConfidence,
            autoSave: this.config.persistence.autoSave,
            savePath: this.config.persistence.path
                ? `${this.config.persistence.path}/sessions`
                : undefined,
            saveInterval: this.config.persistence.saveInterval
        }, this.analyzer, this.generator);
        this.patternLearner = new pattern_learner_1.PatternLearner({
            enableAutoLearning: this.config.enableLearning,
            persistencePath: this.config.persistence.path
                ? `${this.config.persistence.path}/patterns`
                : undefined
        });
        if (this.config.enableLLM && this.config.llmConfig) {
            this.llmIntegration = new llm_integration_1.LLMIntegration(this.config.llmConfig);
            this.setupLLMEventHandlers();
        }
        this.setupEventHandlers();
        this.logger.info('ClarificationEngine initialized', { config: this.config });
    }
    async initialize() {
        if (this.isInitialized) {
            return;
        }
        try {
            this.logger.info('Initializing ClarificationEngine components');
            if (this.config.persistence.enabled) {
                this.logger.info('Loaded persisted data');
            }
            if (this.config.cacheEnabled) {
                await this.warmUpCache();
            }
            this.isInitialized = true;
            this.logger.info('ClarificationEngine initialization complete');
        }
        catch (error) {
            this.logger.error('Failed to initialize ClarificationEngine', error);
            throw new errors_1.ConfigurationError('Initialization failed', { error: error instanceof Error ? error.message : 'Unknown error' });
        }
    }
    async clarify(prompt) {
        if (!this.isInitialized) {
            await this.initialize();
        }
        const startTime = Date.now();
        try {
            this.logger.info('Starting clarification', { prompt: prompt.substring(0, 100) });
            if (this.config.cacheEnabled) {
                const cachedResult = this.checkCache(prompt);
                if (cachedResult) {
                    this.logger.info('Returning cached result');
                    this.updateStats('cache_hit');
                    return cachedResult;
                }
            }
            const session = await this.conversationManager.startSession(prompt);
            if (!session.ambiguityAnalysis.clarificationNeeded) {
                const result = this.createResult(session);
                this.cacheResult(prompt, result);
                this.updateStats('no_clarification_needed');
                return result;
            }
            if (this.config.enableLearning) {
                const patterns = await this.patternLearner.getPatternsForPrompt(prompt, session.detectedDomain);
                if (patterns.length > 0) {
                    this.logger.info('Applied learned patterns', { count: patterns.length });
                }
            }
            const result = await this.waitForCompletion(session);
            if (this.config.enableLearning && this.config.analytics.trackPatterns) {
                await this.patternLearner.learnFromSession(session, result);
            }
            if (this.config.cacheEnabled) {
                this.cacheResult(prompt, result);
            }
            this.updateStats('session_completed', {
                duration: Date.now() - startTime,
                questionsAsked: result.metrics.questionsAsked,
                confidence: result.confidence,
                domain: session.detectedDomain
            });
            this.logger.info('Clarification complete', {
                sessionId: session.id,
                duration: Date.now() - startTime,
                confidence: result.confidence
            });
            return result;
        }
        catch (error) {
            this.logger.error('Clarification failed', error);
            this.updateStats('session_error');
            throw new errors_1.ClarificationError('Clarification failed', 'CLARIFICATION_FAILED', { error: error instanceof Error ? error.message : 'Unknown error' });
        }
    }
    async analyzePrompt(prompt) {
        if (!this.isInitialized) {
            await this.initialize();
        }
        return this.analyzer.analyze(prompt);
    }
    async answerQuestion(sessionId, questionId, answer, confidence) {
        await this.conversationManager.processAnswer(sessionId, questionId, answer, confidence);
        this.updateStats('question_answered');
    }
    async skipQuestion(sessionId, questionId) {
        await this.conversationManager.skipQuestion(sessionId, questionId);
        this.updateStats('question_skipped');
    }
    getSession(sessionId) {
        return this.conversationManager.getSession(sessionId);
    }
    getActiveSessions() {
        return this.conversationManager.getActiveSessions();
    }
    async pauseSession(sessionId) {
        await this.conversationManager.pauseSession(sessionId);
        this.updateStats('session_paused');
    }
    async resumeSession(sessionId) {
        const session = await this.conversationManager.resumeSession(sessionId);
        this.updateStats('session_resumed');
        return session;
    }
    async cancelSession(sessionId, reason) {
        await this.conversationManager.cancelSession(sessionId, reason);
        this.updateStats('session_cancelled');
    }
    getStatistics() {
        return {
            ...this.stats,
            questionBankStats: this.questionBank.getStatistics(),
            patternLearnerStats: this.patternLearner.getStatistics()
        };
    }
    async suggestImprovements(sessionId) {
        const session = this.getSession(sessionId);
        return this.patternLearner.suggestImprovements(session);
    }
    async exportSession(sessionId) {
        const session = this.getSession(sessionId);
        return {
            session,
            analysis: session.ambiguityAnalysis,
            questions: session.questions,
            answers: session.answers,
            requirements: session.requirements,
            metrics: session.metrics
        };
    }
    clearCache() {
        this.cache.clear();
        this.logger.info('Cache cleared');
    }
    async shutdown() {
        this.logger.info('Shutting down ClarificationEngine');
        if (this.config.persistence.enabled) {
            this.logger.info('Saved all data');
        }
        this.conversationManager.destroy();
        this.removeAllListeners();
        this.cache.clear();
        this.logger.info('ClarificationEngine shutdown complete');
    }
    validateAndMergeConfig(config) {
        const merged = { ...DEFAULT_CONFIG, ...config };
        const schema = (0, validation_utils_1.createConfigSchema)();
        const validation = (0, validation_utils_1.validateConfig)(merged, schema);
        if (!validation.isValid) {
            throw new errors_1.ConfigurationError('Invalid configuration', { errors: validation.errors });
        }
        return merged;
    }
    createLogger() {
        return winston.createLogger({
            level: 'info',
            format: winston.format.combine(winston.format.timestamp(), winston.format.errors({ stack: true }), winston.format.json()),
            defaultMeta: { service: 'clarification-engine' },
            transports: [
                new winston.transports.Console({
                    format: winston.format.combine(winston.format.colorize(), winston.format.simple())
                })
            ]
        });
    }
    initializeStats() {
        return {
            totalSessions: 0,
            completedSessions: 0,
            abandonedSessions: 0,
            averageQuestions: 0,
            averageTime: 0,
            averageConfidence: 0,
            successRate: 0,
            domainDistribution: {},
            categoryDistribution: {},
            topPatterns: [],
            improvementTrends: []
        };
    }
    setupEventHandlers() {
        this.conversationManager.on(events_1.ClarificationEventType.SESSION_STARTED, (payload) => {
            this.emit(events_1.ClarificationEventType.SESSION_STARTED, payload);
        });
        this.conversationManager.on(events_1.ClarificationEventType.SESSION_COMPLETED, (payload) => {
            this.emit(events_1.ClarificationEventType.SESSION_COMPLETED, payload);
        });
        this.conversationManager.on(events_1.ClarificationEventType.QUESTION_ASKED, (payload) => {
            this.emit(events_1.ClarificationEventType.QUESTION_ASKED, payload);
        });
        this.conversationManager.on(events_1.ClarificationEventType.QUESTION_ANSWERED, (payload) => {
            this.emit(events_1.ClarificationEventType.QUESTION_ANSWERED, payload);
        });
        this.analyzer.on(events_1.ClarificationEventType.AMBIGUITY_DETECTED, (payload) => {
            this.emit(events_1.ClarificationEventType.AMBIGUITY_DETECTED, payload);
        });
        this.patternLearner.on(events_1.ClarificationEventType.PATTERN_LEARNED, (payload) => {
            this.emit(events_1.ClarificationEventType.PATTERN_LEARNED, payload);
        });
    }
    setupLLMEventHandlers() {
        if (!this.llmIntegration)
            return;
        this.llmIntegration.on(events_1.ClarificationEventType.LLM_REQUEST, (payload) => {
            this.emit(events_1.ClarificationEventType.LLM_REQUEST, payload);
        });
        this.llmIntegration.on(events_1.ClarificationEventType.LLM_RESPONSE, (payload) => {
            this.emit(events_1.ClarificationEventType.LLM_RESPONSE, payload);
        });
        this.llmIntegration.on(events_1.ClarificationEventType.LLM_ERROR, (payload) => {
            this.emit(events_1.ClarificationEventType.LLM_ERROR, payload);
        });
    }
    async warmUpCache() {
        const commonPrompts = [
            'build a web app',
            'create an API',
            'develop a mobile app',
            'set up a database',
            'implement authentication',
            'add payment processing'
        ];
        for (const prompt of commonPrompts) {
            try {
                const analysis = await this.analyzer.analyze(prompt);
                this.cache.set(`analysis:${prompt}`, analysis);
            }
            catch (error) {
                this.logger.debug('Cache warming error', { prompt, error });
            }
        }
    }
    checkCache(prompt) {
        const cacheKey = `result:${prompt.toLowerCase().trim()}`;
        return this.cache.get(cacheKey) || null;
    }
    cacheResult(prompt, result) {
        const cacheKey = `result:${prompt.toLowerCase().trim()}`;
        this.cache.set(cacheKey, result);
    }
    createResult(session) {
        return {
            sessionId: session.id,
            originalPrompt: session.originalPrompt,
            clarifiedPrompt: session.clarifiedPrompt || session.originalPrompt,
            requirements: session.requirements,
            confidence: session.requirements.confidence || session.ambiguityAnalysis.confidence,
            completeness: session.requirements.completeness || 0,
            metrics: {
                questionsAsked: session.metrics.totalQuestions,
                questionsAnswered: session.metrics.answeredQuestions,
                clarificationRounds: session.metrics.clarificationRounds,
                totalTime: session.completionTime
                    ? session.completionTime.getTime() - session.startTime.getTime()
                    : 0,
                userSatisfaction: session.metrics.userSatisfactionScore
            }
        };
    }
    async waitForCompletion(session) {
        return new Promise((resolve, reject) => {
            const checkInterval = setInterval(() => {
                const currentSession = this.conversationManager.getSession(session.id);
                if (currentSession.state === clarification_types_1.ConversationState.COMPLETED) {
                    clearInterval(checkInterval);
                    resolve(this.createResult(currentSession));
                }
                else if (currentSession.state === clarification_types_1.ConversationState.CANCELLED ||
                    currentSession.state === clarification_types_1.ConversationState.ERROR) {
                    clearInterval(checkInterval);
                    reject(new errors_1.ClarificationError('Session ended without completion', 'SESSION_INCOMPLETE', { state: currentSession.state }));
                }
            }, 1000);
            setTimeout(() => {
                clearInterval(checkInterval);
                reject(new errors_1.ClarificationError('Session timeout', 'SESSION_TIMEOUT', { sessionId: session.id }));
            }, this.config.sessionTimeout);
        });
    }
    updateStats(event, data) {
        if (!this.config.analytics.enabled)
            return;
        switch (event) {
            case 'session_completed':
                this.stats.totalSessions++;
                this.stats.completedSessions++;
                if (data) {
                    const n = this.stats.completedSessions;
                    this.stats.averageQuestions =
                        (this.stats.averageQuestions * (n - 1) + data.questionsAsked) / n;
                    this.stats.averageTime =
                        (this.stats.averageTime * (n - 1) + data.duration) / n;
                    this.stats.averageConfidence =
                        (this.stats.averageConfidence * (n - 1) + data.confidence) / n;
                    const domain = data.domain;
                    this.stats.domainDistribution[domain] =
                        (this.stats.domainDistribution[domain] || 0) + 1;
                }
                break;
            case 'session_cancelled':
            case 'session_error':
                this.stats.totalSessions++;
                this.stats.abandonedSessions++;
                break;
            case 'question_answered':
            case 'question_skipped':
            case 'cache_hit':
            case 'no_clarification_needed':
            case 'session_paused':
            case 'session_resumed':
                break;
        }
        if (this.stats.totalSessions > 0) {
            this.stats.successRate = this.stats.completedSessions / this.stats.totalSessions;
        }
    }
}
exports.ClarificationEngine = ClarificationEngine;
let engineInstance = null;
function getClarificationEngine(config) {
    if (!engineInstance) {
        engineInstance = new ClarificationEngine(config);
    }
    return engineInstance;
}
