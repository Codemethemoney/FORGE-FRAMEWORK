"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConversationManager = void 0;
const tslib_1 = require("tslib");
const uuid_1 = require("uuid");
const eventemitter3_1 = require("eventemitter3");
const fs = tslib_1.__importStar(require("fs/promises"));
const path = tslib_1.__importStar(require("path"));
const clarification_types_1 = require("../types/clarification.types");
const events_1 = require("../types/events");
const errors_1 = require("../types/errors");
const ambiguity_analyzer_1 = require("../analyzer/ambiguity-analyzer");
const question_generator_1 = require("../generator/question-generator");
const validation_utils_1 = require("../utils/validation-utils");
const DEFAULT_CONFIG = {
    maxRounds: 5,
    sessionTimeout: 3600000,
    minConfidence: 0.85,
    autoSave: true,
    savePath: './sessions',
    saveInterval: 60000,
    enableResume: true,
    sessionTTL: 86400000
};
class ConversationManager extends eventemitter3_1.EventEmitter {
    config;
    sessions = new Map();
    analyzer;
    generator;
    saveTimer;
    constructor(config, analyzer, generator) {
        super();
        this.config = { ...DEFAULT_CONFIG, ...config };
        this.analyzer = analyzer || new ambiguity_analyzer_1.AmbiguityAnalyzer();
        this.generator = generator || new question_generator_1.QuestionGenerator();
        if (this.config.autoSave) {
            this.startAutoSave();
        }
        if (this.config.enableResume) {
            this.loadSessions().catch(console.error);
        }
    }
    async startSession(prompt) {
        const sessionId = (0, uuid_1.v4)();
        const promptId = (0, uuid_1.v4)();
        const analysis = await this.analyzer.analyze(prompt);
        const session = {
            id: sessionId,
            promptId,
            originalPrompt: prompt,
            state: clarification_types_1.ConversationState.INITIALIZED,
            startTime: new Date(),
            lastUpdateTime: new Date(),
            ambiguityAnalysis: analysis,
            detectedDomain: analysis.domainHints[0] || clarification_types_1.DomainType.GENERAL,
            questions: [],
            answers: [],
            skippedQuestions: [],
            requirements: this.initializeRequirements(),
            metrics: {
                totalQuestions: 0,
                answeredQuestions: 0,
                clarificationRounds: 0,
                confidenceProgression: [analysis.confidence]
            },
            isActive: true,
            isPaused: false,
            canResume: true,
            expiresAt: new Date(Date.now() + this.config.sessionTTL)
        };
        this.sessions.set(sessionId, session);
        this.emit(events_1.ClarificationEventType.SESSION_STARTED, {
            timestamp: new Date(),
            sessionId,
            state: session.state,
            prompt
        });
        if (analysis.clarificationNeeded) {
            await this.startClarificationRound(session);
        }
        else {
            await this.finalizeSession(session);
        }
        return session;
    }
    async startClarificationRound(session) {
        if (session.metrics.clarificationRounds >= this.config.maxRounds) {
            await this.finalizeSession(session);
            return;
        }
        session.state = clarification_types_1.ConversationState.QUESTIONING;
        session.metrics.clarificationRounds++;
        const previousAnswers = new Map(session.answers.map(a => [a.questionId, a.value]));
        const questions = await this.generator.generateQuestions(session.originalPrompt, session.ambiguityAnalysis, previousAnswers);
        session.questions.push(...questions);
        session.metrics.totalQuestions = session.questions.length;
        session.lastUpdateTime = new Date();
        this.emit(events_1.ClarificationEventType.CLARIFICATION_ROUND_STARTED, {
            timestamp: new Date(),
            sessionId: session.id,
            round: session.metrics.clarificationRounds,
            confidence: this.calculateConfidence(session),
            completeness: this.calculateCompleteness(session),
            questionsAsked: questions.length,
            questionsAnswered: 0
        });
        for (const question of questions) {
            this.emit(events_1.ClarificationEventType.QUESTION_ASKED, {
                timestamp: new Date(),
                sessionId: session.id,
                question,
                questionCount: session.metrics.totalQuestions,
                remainingQuestions: session.metrics.totalQuestions - session.metrics.answeredQuestions
            });
        }
    }
    async processAnswer(sessionId, questionId, value, confidence) {
        const session = this.getSession(sessionId);
        if (!session.isActive) {
            throw new errors_1.SessionError('Session is not active');
        }
        const question = session.questions.find(q => q.id === questionId);
        if (!question) {
            throw new errors_1.InvalidAnswerError(questionId, 'Question not found');
        }
        const validationResult = (0, validation_utils_1.validateAnswer)(value, question);
        if (!validationResult.isValid) {
            throw new errors_1.InvalidAnswerError(questionId, validationResult.errors.join(', '));
        }
        const answer = {
            questionId,
            value,
            timestamp: new Date(),
            confidence
        };
        session.answers.push(answer);
        session.metrics.answeredQuestions++;
        session.lastUpdateTime = new Date();
        this.updateRequirements(session, question, answer);
        this.emit(events_1.ClarificationEventType.QUESTION_ANSWERED, {
            timestamp: new Date(),
            sessionId,
            answer,
            questionCount: session.metrics.totalQuestions,
            remainingQuestions: session.metrics.totalQuestions - session.metrics.answeredQuestions
        });
        const followUps = await this.generator.generateFollowUpQuestions(questionId, value, session.requirements);
        if (followUps.length > 0) {
            session.questions.push(...followUps);
            session.metrics.totalQuestions += followUps.length;
        }
        const unansweredRequired = session.questions
            .filter(q => q.required && !session.answers.find(a => a.questionId === q.id))
            .length;
        if (unansweredRequired === 0) {
            await this.completeRound(session);
        }
    }
    async skipQuestion(sessionId, questionId) {
        const session = this.getSession(sessionId);
        const question = session.questions.find(q => q.id === questionId);
        if (!question) {
            throw new errors_1.InvalidAnswerError(questionId, 'Question not found');
        }
        if (question.required) {
            throw new errors_1.InvalidAnswerError(questionId, 'Cannot skip required question');
        }
        session.skippedQuestions.push(questionId);
        session.lastUpdateTime = new Date();
        this.emit(events_1.ClarificationEventType.QUESTION_SKIPPED, {
            timestamp: new Date(),
            sessionId,
            question,
            questionCount: session.metrics.totalQuestions,
            remainingQuestions: session.metrics.totalQuestions - session.metrics.answeredQuestions
        });
    }
    async completeRound(session) {
        session.state = clarification_types_1.ConversationState.PROCESSING;
        const confidence = this.calculateConfidence(session);
        const completeness = this.calculateCompleteness(session);
        session.metrics.confidenceProgression.push(confidence);
        this.emit(events_1.ClarificationEventType.CLARIFICATION_ROUND_COMPLETED, {
            timestamp: new Date(),
            sessionId: session.id,
            round: session.metrics.clarificationRounds,
            confidence,
            completeness,
            questionsAsked: session.metrics.totalQuestions,
            questionsAnswered: session.metrics.answeredQuestions
        });
        if (confidence >= this.config.minConfidence ||
            session.metrics.clarificationRounds >= this.config.maxRounds) {
            await this.finalizeSession(session);
        }
        else {
            await this.startClarificationRound(session);
        }
    }
    async finalizeSession(session) {
        session.state = clarification_types_1.ConversationState.FINALIZING;
        const clarifiedPrompt = this.buildClarifiedPrompt(session);
        session.clarifiedPrompt = clarifiedPrompt;
        const confidence = this.calculateConfidence(session);
        const completeness = this.calculateCompleteness(session);
        session.requirements.confidence = confidence;
        session.requirements.completeness = completeness;
        const result = {
            sessionId: session.id,
            originalPrompt: session.originalPrompt,
            clarifiedPrompt,
            requirements: session.requirements,
            confidence,
            completeness,
            metrics: {
                questionsAsked: session.metrics.totalQuestions,
                questionsAnswered: session.metrics.answeredQuestions,
                clarificationRounds: session.metrics.clarificationRounds,
                totalTime: Date.now() - session.startTime.getTime(),
                userSatisfaction: session.metrics.userSatisfactionScore
            }
        };
        session.state = clarification_types_1.ConversationState.COMPLETED;
        session.completionTime = new Date();
        session.isActive = false;
        this.emit(events_1.ClarificationEventType.SESSION_COMPLETED, {
            timestamp: new Date(),
            sessionId: session.id,
            state: session.state
        });
        if (this.config.autoSave) {
            await this.saveSession(session);
        }
        return result;
    }
    async pauseSession(sessionId) {
        const session = this.getSession(sessionId);
        if (!session.isActive) {
            throw new errors_1.SessionError('Session is not active');
        }
        session.isPaused = true;
        session.lastUpdateTime = new Date();
        this.emit(events_1.ClarificationEventType.SESSION_PAUSED, {
            timestamp: new Date(),
            sessionId,
            state: session.state
        });
        if (this.config.autoSave) {
            await this.saveSession(session);
        }
    }
    async resumeSession(sessionId) {
        const session = this.getSession(sessionId);
        if (!session.canResume) {
            throw new errors_1.SessionError('Session cannot be resumed');
        }
        if (session.expiresAt && session.expiresAt < new Date()) {
            throw new errors_1.SessionExpiredError(sessionId);
        }
        session.isPaused = false;
        session.isActive = true;
        session.lastUpdateTime = new Date();
        this.emit(events_1.ClarificationEventType.SESSION_RESUMED, {
            timestamp: new Date(),
            sessionId,
            state: session.state
        });
        return session;
    }
    async cancelSession(sessionId, reason) {
        const session = this.getSession(sessionId);
        session.state = clarification_types_1.ConversationState.CANCELLED;
        session.isActive = false;
        session.canResume = false;
        session.lastUpdateTime = new Date();
        this.emit(events_1.ClarificationEventType.SESSION_CANCELLED, {
            timestamp: new Date(),
            sessionId,
            state: session.state,
            reason
        });
        if (this.config.autoSave) {
            await this.saveSession(session);
        }
    }
    getSession(sessionId) {
        const session = this.sessions.get(sessionId);
        if (!session) {
            throw new errors_1.SessionNotFoundError(sessionId);
        }
        return session;
    }
    getActiveSessions() {
        return Array.from(this.sessions.values())
            .filter(s => s.isActive);
    }
    initializeRequirements() {
        return {
            functional: [],
            nonFunctional: [],
            constraints: [],
            successCriteria: [],
            userContext: {
                targetUsers: [],
                userExpertise: 'intermediate'
            },
            technicalContext: {},
            businessContext: {},
            confidence: 0,
            completeness: 0
        };
    }
    updateRequirements(session, question, answer) {
        const requirements = session.requirements;
        switch (question.category) {
            case 'functional':
                requirements.functional.push({
                    id: (0, uuid_1.v4)(),
                    title: question.text,
                    description: String(answer.value),
                    priority: 'should',
                    acceptance: []
                });
                break;
            case 'non_functional':
                requirements.nonFunctional.push({
                    id: (0, uuid_1.v4)(),
                    category: question.category,
                    requirement: question.text,
                    metric: String(answer.value),
                    target: answer.value,
                    priority: 'medium'
                });
                break;
            case 'constraints':
                requirements.constraints.push({
                    id: (0, uuid_1.v4)(),
                    type: 'technical',
                    description: String(answer.value),
                    impact: 'major'
                });
                break;
            case 'success_criteria':
                requirements.successCriteria.push({
                    id: (0, uuid_1.v4)(),
                    description: String(answer.value),
                    metric: question.text,
                    target: answer.value,
                    verificationMethod: 'manual'
                });
                break;
            case 'user_context':
                if (question.text.includes('user')) {
                    requirements.userContext.targetUsers.push(String(answer.value));
                }
                break;
            case 'scale_performance':
                if (!requirements.technicalContext.performanceTargets) {
                    requirements.technicalContext.performanceTargets = {};
                }
                requirements.technicalContext.performanceTargets[question.text] = answer.value;
                break;
            case 'technical_stack':
                if (!requirements.technicalContext.stack) {
                    requirements.technicalContext.stack = [];
                }
                requirements.technicalContext.stack.push(String(answer.value));
                break;
            case 'timeline':
                if (!requirements.businessContext.timeline) {
                    requirements.businessContext.timeline = {};
                }
                break;
            case 'budget':
                if (!requirements.businessContext.budget) {
                    requirements.businessContext.budget = {};
                }
                break;
        }
        this.emit(events_1.ClarificationEventType.REQUIREMENTS_UPDATED, {
            timestamp: new Date(),
            sessionId: session.id,
            confidence: this.calculateConfidence(session),
            completeness: this.calculateCompleteness(session)
        });
    }
    calculateConfidence(session) {
        const baseConfidence = session.ambiguityAnalysis.confidence;
        const answerRate = session.metrics.answeredQuestions / Math.max(1, session.metrics.totalQuestions);
        const requiredAnswerRate = this.calculateRequiredAnswerRate(session);
        const confidence = (baseConfidence * 0.3) +
            (answerRate * 0.4) +
            (requiredAnswerRate * 0.3);
        return Math.min(confidence, 1);
    }
    calculateRequiredAnswerRate(session) {
        const requiredQuestions = session.questions.filter(q => q.required);
        if (requiredQuestions.length === 0)
            return 1;
        const answeredRequired = requiredQuestions.filter(q => session.answers.find(a => a.questionId === q.id));
        return answeredRequired.length / requiredQuestions.length;
    }
    calculateCompleteness(session) {
        const requirements = session.requirements;
        let completeness = 0;
        let weights = 0;
        if (requirements.functional.length > 0) {
            completeness += 0.3;
        }
        weights += 0.3;
        if (requirements.nonFunctional.length > 0) {
            completeness += 0.2;
        }
        weights += 0.2;
        if (requirements.constraints.length > 0) {
            completeness += 0.1;
        }
        weights += 0.1;
        if (requirements.successCriteria.length > 0) {
            completeness += 0.1;
        }
        weights += 0.1;
        if (requirements.userContext.targetUsers.length > 0) {
            completeness += 0.1;
        }
        weights += 0.1;
        if (requirements.technicalContext.stack && requirements.technicalContext.stack.length > 0) {
            completeness += 0.1;
        }
        weights += 0.1;
        if (requirements.businessContext.objectives && requirements.businessContext.objectives.length > 0) {
            completeness += 0.1;
        }
        weights += 0.1;
        return weights > 0 ? completeness / weights : 0;
    }
    buildClarifiedPrompt(session) {
        const parts = [session.originalPrompt];
        session.questions.forEach(question => {
            const answer = session.answers.find(a => a.questionId === question.id);
            if (answer) {
                parts.push(`\n${question.text}: ${answer.value}`);
            }
        });
        const requirements = session.requirements;
        if (requirements.functional.length > 0) {
            parts.push('\nFunctional Requirements:');
            requirements.functional.forEach(req => {
                parts.push(`- ${req.title}: ${req.description}`);
            });
        }
        if (requirements.nonFunctional.length > 0) {
            parts.push('\nNon-Functional Requirements:');
            requirements.nonFunctional.forEach(req => {
                parts.push(`- ${req.requirement}: ${req.metric}`);
            });
        }
        if (requirements.constraints.length > 0) {
            parts.push('\nConstraints:');
            requirements.constraints.forEach(constraint => {
                parts.push(`- ${constraint.description}`);
            });
        }
        return parts.join('\n');
    }
    startAutoSave() {
        this.saveTimer = setInterval(() => {
            this.saveAllSessions().catch(console.error);
        }, this.config.saveInterval);
    }
    async saveSession(session) {
        if (!this.config.savePath)
            return;
        try {
            const filePath = path.join(this.config.savePath, `${session.id}.json`);
            await fs.mkdir(this.config.savePath, { recursive: true });
            await fs.writeFile(filePath, JSON.stringify(session, null, 2));
        }
        catch (error) {
            console.error(`Failed to save session ${session.id}:`, error);
        }
    }
    async saveAllSessions() {
        const activeSessions = this.getActiveSessions();
        await Promise.all(activeSessions.map(s => this.saveSession(s)));
    }
    async loadSessions() {
        if (!this.config.savePath)
            return;
        try {
            const files = await fs.readdir(this.config.savePath);
            const jsonFiles = files.filter(f => f.endsWith('.json'));
            for (const file of jsonFiles) {
                try {
                    const filePath = path.join(this.config.savePath, file);
                    const content = await fs.readFile(filePath, 'utf-8');
                    const session = JSON.parse(content);
                    session.startTime = new Date(session.startTime);
                    session.lastUpdateTime = new Date(session.lastUpdateTime);
                    if (session.completionTime) {
                        session.completionTime = new Date(session.completionTime);
                    }
                    if (session.expiresAt) {
                        session.expiresAt = new Date(session.expiresAt);
                    }
                    if (!session.expiresAt || session.expiresAt > new Date()) {
                        this.sessions.set(session.id, session);
                    }
                }
                catch (error) {
                    console.error(`Failed to load session from ${file}:`, error);
                }
            }
        }
        catch (error) {
            console.error('Failed to load sessions:', error);
        }
    }
    destroy() {
        if (this.saveTimer) {
            clearInterval(this.saveTimer);
        }
        if (this.config.autoSave) {
            this.saveAllSessions().catch(console.error);
        }
        this.removeAllListeners();
        this.sessions.clear();
    }
}
exports.ConversationManager = ConversationManager;
