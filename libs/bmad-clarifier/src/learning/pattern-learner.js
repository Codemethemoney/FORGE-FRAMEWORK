"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PatternLearner = void 0;
const tslib_1 = require("tslib");
const uuid_1 = require("uuid");
const eventemitter3_1 = require("eventemitter3");
const fs = tslib_1.__importStar(require("fs/promises"));
const path = tslib_1.__importStar(require("path"));
const clarification_types_1 = require("../types/clarification.types");
const events_1 = require("../types/events");
const DEFAULT_CONFIG = {
    minSessionsForPattern: 5,
    minSuccessRate: 0.7,
    maxPatternsPerDomain: 50,
    enableAutoLearning: true,
    persistencePath: './learned-patterns',
    learningRate: 0.1,
    decayRate: 0.05
};
class PatternLearner extends eventemitter3_1.EventEmitter {
    config;
    patterns = new Map();
    sessionOutcomes = new Map();
    domainPatternCounts = new Map();
    constructor(config) {
        super();
        this.config = { ...DEFAULT_CONFIG, ...config };
        for (const domain of Object.values(clarification_types_1.DomainType)) {
            this.domainPatternCounts.set(domain, 0);
        }
        if (this.config.persistencePath) {
            this.loadPatterns().catch(console.error);
        }
    }
    async learnFromSession(session, result) {
        if (!this.config.enableAutoLearning)
            return;
        const outcome = {
            sessionId: session.id,
            domain: session.detectedDomain,
            promptPattern: this.extractPromptPattern(session.originalPrompt),
            questionsUsed: session.questions.map(q => q.id),
            questionsAnswered: session.answers.map(a => a.questionId),
            confidence: result.confidence,
            success: result.confidence >= this.config.minSuccessRate,
            timeToComplete: result.metrics.totalTime,
            userSatisfaction: result.metrics.userSatisfaction
        };
        this.sessionOutcomes.set(session.id, outcome);
        const existingPattern = this.findSimilarPattern(outcome);
        if (existingPattern) {
            await this.updatePattern(existingPattern, outcome);
        }
        else {
            await this.createPattern(outcome);
        }
        this.emit(events_1.ClarificationEventType.PATTERN_LEARNED, {
            timestamp: new Date(),
            sessionId: session.id,
            pattern: outcome.promptPattern,
            domain: session.detectedDomain,
            success: outcome.success
        });
        await this.prunePatterns();
    }
    async getPatternsForPrompt(prompt, domain) {
        const promptPattern = this.extractPromptPattern(prompt);
        const similarities = [];
        this.patterns.forEach(pattern => {
            if (pattern.domain === domain || domain === clarification_types_1.DomainType.GENERAL) {
                const similarity = this.calculatePatternSimilarity(promptPattern, pattern.promptPattern);
                if (similarity > 0.6) {
                    similarities.push({ pattern, similarity });
                }
            }
        });
        similarities.sort((a, b) => {
            const scoreA = a.similarity * a.pattern.successRate;
            const scoreB = b.similarity * b.pattern.successRate;
            return scoreB - scoreA;
        });
        const topPatterns = similarities.slice(0, 3).map(s => s.pattern);
        if (topPatterns.length > 0) {
            this.emit(events_1.ClarificationEventType.PATTERN_APPLIED, {
                timestamp: new Date(),
                pattern: topPatterns[0].promptPattern,
                domain,
                success: true
            });
        }
        return topPatterns;
    }
    async getSuccessfulQuestionSequences(domain) {
        const sequences = new Map();
        this.sessionOutcomes.forEach(outcome => {
            if (outcome.domain === domain && outcome.success) {
                const sequenceKey = outcome.questionsAnswered.slice(0, 5).join(',');
                const existing = sequences.get(sequenceKey) || { count: 0, successes: 0 };
                existing.count++;
                if (outcome.success)
                    existing.successes++;
                sequences.set(sequenceKey, existing);
            }
        });
        const results = Array.from(sequences.entries())
            .map(([questions, stats]) => ({
            questions: questions.split(','),
            successRate: stats.successes / stats.count
        }))
            .filter(seq => seq.successRate >= this.config.minSuccessRate)
            .sort((a, b) => b.successRate - a.successRate);
        return results;
    }
    async suggestImprovements(session) {
        const improvements = [];
        const domain = session.detectedDomain;
        const answerRate = session.answers.length / session.questions.length;
        if (answerRate < 0.5) {
            improvements.push('Consider asking fewer questions or making them more relevant');
        }
        const successfulPatterns = Array.from(this.patterns.values())
            .filter(p => p.domain === domain && p.successRate > 0.8);
        if (successfulPatterns.length > 0) {
            const avgQuestions = successfulPatterns.reduce((sum, p) => sum + p.averageQuestionsNeeded, 0) / successfulPatterns.length;
            if (session.questions.length > avgQuestions * 1.5) {
                improvements.push(`Successful sessions typically need only ${Math.round(avgQuestions)} questions`);
            }
        }
        const categoryDistribution = this.analyzeQuestionCategories(session.questions);
        const missingCategories = this.identifyMissingCategories(categoryDistribution, domain);
        if (missingCategories.length > 0) {
            improvements.push(`Consider adding questions about: ${missingCategories.join(', ')}`);
        }
        const criticalQuestions = session.questions.filter(q => q.priority === 'critical').length;
        if (criticalQuestions === 0) {
            improvements.push('Include at least one critical priority question');
        }
        if (improvements.length > 0) {
            this.emit(events_1.ClarificationEventType.IMPROVEMENT_SUGGESTED, {
                timestamp: new Date(),
                sessionId: session.id,
                improvement: improvements[0]
            });
        }
        return improvements;
    }
    getStatistics() {
        const patterns = Array.from(this.patterns.values());
        const totalPatterns = patterns.length;
        const totalSessionsAnalyzed = this.sessionOutcomes.size;
        const patternsPerDomain = new Map();
        patterns.forEach(p => {
            const count = patternsPerDomain.get(p.domain) || 0;
            patternsPerDomain.set(p.domain, count + 1);
        });
        const averageSuccessRate = patterns.length > 0
            ? patterns.reduce((sum, p) => sum + p.successRate, 0) / patterns.length
            : 0;
        const bestPatterns = [...patterns]
            .filter(p => p.useCount > this.config.minSessionsForPattern)
            .sort((a, b) => b.successRate - a.successRate)
            .slice(0, 5);
        const worstPatterns = [...patterns]
            .filter(p => p.useCount > this.config.minSessionsForPattern)
            .sort((a, b) => a.successRate - b.successRate)
            .slice(0, 5);
        return {
            totalPatterns,
            patternsPerDomain,
            averageSuccessRate,
            totalSessionsAnalyzed,
            bestPatterns,
            worstPatterns
        };
    }
    extractPromptPattern(prompt) {
        const words = prompt.toLowerCase().split(/\s+/);
        const stopWords = new Set([
            'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
            'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'been',
            'be', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
            'could', 'should', 'may', 'might', 'must', 'can', 'need', 'want'
        ]);
        const significantWords = words
            .filter(w => !stopWords.has(w) && w.length > 2)
            .slice(0, 10);
        return significantWords.join(' ');
    }
    findSimilarPattern(outcome) {
        let bestMatch;
        let bestSimilarity = 0;
        this.patterns.forEach(pattern => {
            if (pattern.domain === outcome.domain) {
                const similarity = this.calculatePatternSimilarity(outcome.promptPattern, pattern.promptPattern);
                if (similarity > 0.7 && similarity > bestSimilarity) {
                    bestMatch = pattern;
                    bestSimilarity = similarity;
                }
            }
        });
        return bestMatch;
    }
    calculatePatternSimilarity(pattern1, pattern2) {
        const words1 = new Set(pattern1.split(' '));
        const words2 = new Set(pattern2.split(' '));
        const intersection = new Set([...words1].filter(x => words2.has(x)));
        const union = new Set([...words1, ...words2]);
        return union.size > 0 ? intersection.size / union.size : 0;
    }
    async updatePattern(pattern, outcome) {
        pattern.useCount++;
        pattern.lastUsed = new Date();
        const alpha = this.config.learningRate;
        const successValue = outcome.success ? 1 : 0;
        pattern.successRate = (1 - alpha) * pattern.successRate + alpha * successValue;
        pattern.averageQuestionsNeeded =
            (pattern.averageQuestionsNeeded * (pattern.useCount - 1) + outcome.questionsAnswered.length) /
                pattern.useCount;
        if (outcome.success) {
            const questionFrequency = new Map();
            [...pattern.successfulQuestions, ...outcome.questionsAnswered].forEach(q => {
                questionFrequency.set(q, (questionFrequency.get(q) || 0) + 1);
            });
            pattern.successfulQuestions = Array.from(questionFrequency.entries())
                .sort((a, b) => b[1] - a[1])
                .slice(0, 10)
                .map(([q]) => q);
        }
        if (this.config.persistencePath) {
            await this.savePattern(pattern);
        }
    }
    async createPattern(outcome) {
        const domainCount = this.domainPatternCounts.get(outcome.domain) || 0;
        if (domainCount >= this.config.maxPatternsPerDomain) {
            const worstPattern = this.findWorstPattern(outcome.domain);
            if (worstPattern && worstPattern.successRate < outcome.confidence) {
                this.patterns.delete(worstPattern.id);
                this.domainPatternCounts.set(outcome.domain, domainCount - 1);
            }
            else {
                return;
            }
        }
        const pattern = {
            id: (0, uuid_1.v4)(),
            domain: outcome.domain,
            promptPattern: outcome.promptPattern,
            successfulQuestions: outcome.questionsAnswered,
            averageQuestionsNeeded: outcome.questionsAnswered.length,
            successRate: outcome.success ? 1 : 0,
            lastUsed: new Date(),
            useCount: 1
        };
        this.patterns.set(pattern.id, pattern);
        this.domainPatternCounts.set(outcome.domain, (this.domainPatternCounts.get(outcome.domain) || 0) + 1);
        if (this.config.persistencePath) {
            await this.savePattern(pattern);
        }
    }
    findWorstPattern(domain) {
        let worstPattern;
        let worstScore = Infinity;
        this.patterns.forEach(pattern => {
            if (pattern.domain === domain) {
                const score = pattern.successRate * Math.log(pattern.useCount + 1);
                if (score < worstScore) {
                    worstPattern = pattern;
                    worstScore = score;
                }
            }
        });
        return worstPattern;
    }
    async prunePatterns() {
        const patternsToDelete = [];
        const now = Date.now();
        const maxAge = 30 * 24 * 60 * 60 * 1000;
        this.patterns.forEach(pattern => {
            if (pattern.successRate < this.config.minSuccessRate &&
                pattern.useCount > this.config.minSessionsForPattern) {
                patternsToDelete.push(pattern.id);
            }
            if (now - pattern.lastUsed.getTime() > maxAge && pattern.useCount < 5) {
                patternsToDelete.push(pattern.id);
            }
            if (now - pattern.lastUsed.getTime() > 7 * 24 * 60 * 60 * 1000) {
                pattern.successRate = Math.max(0, pattern.successRate - this.config.decayRate);
            }
        });
        for (const id of patternsToDelete) {
            const pattern = this.patterns.get(id);
            if (pattern) {
                this.patterns.delete(id);
                const count = this.domainPatternCounts.get(pattern.domain) || 0;
                this.domainPatternCounts.set(pattern.domain, Math.max(0, count - 1));
                if (this.config.persistencePath) {
                    await this.deletePattern(id);
                }
            }
        }
    }
    analyzeQuestionCategories(questions) {
        const distribution = new Map();
        questions.forEach(q => {
            const count = distribution.get(q.category) || 0;
            distribution.set(q.category, count + 1);
        });
        return distribution;
    }
    identifyMissingCategories(distribution, domain) {
        const missing = [];
        const requiredCategories = {
            [clarification_types_1.DomainType.WEB_APP]: [
                clarification_types_1.QuestionCategory.FUNCTIONAL,
                clarification_types_1.QuestionCategory.UI_UX,
                clarification_types_1.QuestionCategory.USER_CONTEXT
            ],
            [clarification_types_1.DomainType.API_SERVICE]: [
                clarification_types_1.QuestionCategory.FUNCTIONAL,
                clarification_types_1.QuestionCategory.INTEGRATION,
                clarification_types_1.QuestionCategory.SCALE_PERFORMANCE
            ],
            [clarification_types_1.DomainType.DATA_PIPELINE]: [
                clarification_types_1.QuestionCategory.DATA_FLOW,
                clarification_types_1.QuestionCategory.SCALE_PERFORMANCE,
                clarification_types_1.QuestionCategory.INTEGRATION
            ]
        };
        const required = requiredCategories[domain] || [
            clarification_types_1.QuestionCategory.FUNCTIONAL,
            clarification_types_1.QuestionCategory.USER_CONTEXT
        ];
        required.forEach(category => {
            if (!distribution.has(category)) {
                missing.push(category);
            }
        });
        return missing;
    }
    async loadPatterns() {
        if (!this.config.persistencePath)
            return;
        try {
            const files = await fs.readdir(this.config.persistencePath);
            for (const file of files) {
                if (file.endsWith('.json')) {
                    const filePath = path.join(this.config.persistencePath, file);
                    const content = await fs.readFile(filePath, 'utf-8');
                    const pattern = JSON.parse(content);
                    pattern.lastUsed = new Date(pattern.lastUsed);
                    this.patterns.set(pattern.id, pattern);
                    const count = this.domainPatternCounts.get(pattern.domain) || 0;
                    this.domainPatternCounts.set(pattern.domain, count + 1);
                }
            }
        }
        catch (error) {
            console.error('Failed to load patterns:', error);
        }
    }
    async savePattern(pattern) {
        if (!this.config.persistencePath)
            return;
        try {
            await fs.mkdir(this.config.persistencePath, { recursive: true });
            const filePath = path.join(this.config.persistencePath, `${pattern.id}.json`);
            await fs.writeFile(filePath, JSON.stringify(pattern, null, 2));
        }
        catch (error) {
            console.error(`Failed to save pattern ${pattern.id}:`, error);
        }
    }
    async deletePattern(patternId) {
        if (!this.config.persistencePath)
            return;
        try {
            const filePath = path.join(this.config.persistencePath, `${patternId}.json`);
            await fs.unlink(filePath);
        }
        catch (error) {
            console.error(`Failed to delete pattern ${patternId}:`, error);
        }
    }
}
exports.PatternLearner = PatternLearner;
