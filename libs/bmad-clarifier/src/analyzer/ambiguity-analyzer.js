"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AmbiguityAnalyzer = void 0;
const tslib_1 = require("tslib");
const natural = tslib_1.__importStar(require("natural"));
const sentiment_1 = tslib_1.__importDefault(require("sentiment"));
const compromise_1 = tslib_1.__importDefault(require("compromise"));
const eventemitter3_1 = require("eventemitter3");
const clarification_types_1 = require("../types/clarification.types");
const events_1 = require("../types/events");
const errors_1 = require("../types/errors");
const DEFAULT_CONFIG = {
    minPromptLength: 3,
    maxPromptLength: 10000,
    ambiguityThresholds: {
        clear: 0.2,
        low: 0.4,
        medium: 0.6,
        high: 0.8
    },
    enableNLP: true,
    enableSentiment: true
};
class AmbiguityAnalyzer extends eventemitter3_1.EventEmitter {
    config;
    tokenizer;
    sentimentAnalyzer;
    tfidf;
    ambiguousTerms = new Map([
        ['dashboard', ['analytics dashboard', 'admin dashboard', 'user dashboard', 'monitoring dashboard']],
        ['app', ['web application', 'mobile app', 'desktop application', 'progressive web app']],
        ['fast', ['<100ms response', '<1s load time', 'real-time updates', 'high performance']],
        ['secure', ['encryption', 'authentication', 'authorization', 'data protection']],
        ['scalable', ['horizontal scaling', 'vertical scaling', 'auto-scaling', 'distributed']],
        ['modern', ['responsive design', 'SPA', 'microservices', 'cloud-native']],
        ['simple', ['minimal UI', 'easy to use', 'basic features', 'straightforward']],
        ['integrate', ['API integration', 'database sync', 'third-party services', 'data import/export']],
        ['manage', ['CRUD operations', 'workflow management', 'resource allocation', 'administration']],
        ['system', ['software system', 'distributed system', 'management system', 'information system']]
    ]);
    domainIndicators = new Map([
        [clarification_types_1.DomainType.WEB_APP, ['website', 'web app', 'browser', 'responsive', 'frontend', 'backend']],
        [clarification_types_1.DomainType.MOBILE_APP, ['mobile', 'ios', 'android', 'app store', 'native', 'react native']],
        [clarification_types_1.DomainType.API_SERVICE, ['api', 'rest', 'graphql', 'endpoint', 'microservice', 'webhook']],
        [clarification_types_1.DomainType.DATA_PIPELINE, ['etl', 'pipeline', 'data flow', 'transformation', 'ingestion', 'batch']],
        [clarification_types_1.DomainType.ML_MODEL, ['machine learning', 'ml', 'ai', 'model', 'training', 'prediction']],
        [clarification_types_1.DomainType.BLOCKCHAIN, ['blockchain', 'smart contract', 'dapp', 'crypto', 'web3', 'defi']],
        [clarification_types_1.DomainType.IOT_SYSTEM, ['iot', 'sensor', 'mqtt', 'embedded', 'device', 'telemetry']],
        [clarification_types_1.DomainType.GAME_DEV, ['game', 'unity', 'unreal', 'gameplay', 'multiplayer', '3d']],
        [clarification_types_1.DomainType.CLOUD_INFRA, ['aws', 'azure', 'gcp', 'kubernetes', 'docker', 'terraform']],
        [clarification_types_1.DomainType.DEVOPS, ['ci/cd', 'deployment', 'monitoring', 'automation', 'infrastructure']],
        [clarification_types_1.DomainType.ANALYTICS, ['analytics', 'metrics', 'reporting', 'visualization', 'insights']]
    ]);
    constructor(config) {
        super();
        this.config = { ...DEFAULT_CONFIG, ...config };
        this.tokenizer = new natural.WordTokenizer();
        this.sentimentAnalyzer = new sentiment_1.default();
        this.tfidf = new natural.TfIdf();
    }
    async analyze(prompt) {
        const startTime = Date.now();
        this.validatePrompt(prompt);
        this.emit(events_1.ClarificationEventType.ANALYSIS_STARTED, {
            timestamp: new Date(),
            prompt
        });
        const metadata = this.extractMetadata(prompt);
        const ambiguousTerms = this.detectAmbiguousTerms(prompt);
        const missingRequirements = this.detectMissingRequirements(prompt, metadata);
        const assumptions = this.detectAssumptions(prompt);
        const domainHints = this.detectDomainHints(prompt);
        const complexity = this.estimateComplexity(prompt, metadata);
        const vaguenessScore = this.calculateVaguenessScore({
            ambiguousTerms,
            missingRequirements,
            assumptions,
            metadata
        });
        const ambiguityLevel = this.determineAmbiguityLevel(vaguenessScore);
        const suggestions = this.generateSuggestions({
            ambiguousTerms,
            missingRequirements,
            assumptions
        });
        const confidence = 1 - vaguenessScore;
        const estimatedQuestions = this.estimateQuestionsNeeded({
            ambiguousTerms,
            missingRequirements,
            assumptions,
            vaguenessScore
        });
        const analysis = {
            vaguenessScore,
            ambiguityLevel,
            missingRequirements,
            ambiguousTerms,
            assumptions,
            clarificationNeeded: vaguenessScore > this.config.ambiguityThresholds.low,
            estimatedQuestions,
            confidence,
            suggestions,
            domainHints,
            complexity,
            metadata
        };
        const eventPayload = {
            timestamp: new Date(),
            prompt,
            analysis,
            duration: Date.now() - startTime
        };
        this.emit(events_1.ClarificationEventType.ANALYSIS_COMPLETED, eventPayload);
        if (analysis.clarificationNeeded) {
            this.emit(events_1.ClarificationEventType.AMBIGUITY_DETECTED, eventPayload);
        }
        if (domainHints.length > 0) {
            this.emit(events_1.ClarificationEventType.DOMAIN_DETECTED, {
                ...eventPayload,
                metadata: { domains: domainHints }
            });
        }
        return analysis;
    }
    validatePrompt(prompt) {
        if (!prompt || typeof prompt !== 'string') {
            throw new errors_1.InvalidPromptError('Prompt must be a non-empty string');
        }
        const trimmed = prompt.trim();
        if (trimmed.length < this.config.minPromptLength) {
            throw new errors_1.InvalidPromptError(`Prompt too short (min: ${this.config.minPromptLength} chars)`);
        }
        if (trimmed.length > this.config.maxPromptLength) {
            throw new errors_1.InvalidPromptError(`Prompt too long (max: ${this.config.maxPromptLength} chars)`);
        }
    }
    extractMetadata(prompt) {
        const doc = (0, compromise_1.default)(prompt);
        const tokens = this.tokenizer.tokenize(prompt);
        const sentimentResult = this.sentimentAnalyzer.analyze(prompt);
        const technicalTerms = this.extractTechnicalTerms(prompt);
        const entities = this.extractEntities(doc);
        return {
            wordCount: tokens?.length || 0,
            sentenceCount: doc.sentences().length,
            technicalTerms,
            entities,
            sentiment: sentimentResult.score,
            language: 'en'
        };
    }
    extractTechnicalTerms(prompt) {
        const technicalPatterns = [
            /\b(api|rest|graphql|sql|nosql|database|backend|frontend|ui|ux|css|html|javascript|typescript|react|angular|vue|node|python|java|aws|azure|gcp|docker|kubernetes|ci\/cd|devops|ml|ai|blockchain|iot)\b/gi
        ];
        const terms = new Set();
        for (const pattern of technicalPatterns) {
            const matches = prompt.match(pattern);
            if (matches) {
                matches.forEach(term => terms.add(term.toLowerCase()));
            }
        }
        return Array.from(terms);
    }
    extractEntities(doc) {
        const entities = [];
        doc.people().forEach((person) => {
            entities.push(person.text());
        });
        doc.places().forEach((place) => {
            entities.push(place.text());
        });
        doc.organizations().forEach((org) => {
            entities.push(org.text());
        });
        return entities;
    }
    detectAmbiguousTerms(prompt) {
        const ambiguousTermsList = [];
        const lowerPrompt = prompt.toLowerCase();
        this.ambiguousTerms.forEach((meanings, term) => {
            const regex = new RegExp(`\\b${term}\\b`, 'gi');
            let match;
            while ((match = regex.exec(prompt)) !== null) {
                const contextStart = Math.max(0, match.index - 30);
                const contextEnd = Math.min(prompt.length, match.index + term.length + 30);
                const context = prompt.substring(contextStart, contextEnd);
                ambiguousTermsList.push({
                    term: match[0],
                    context,
                    possibleMeanings: meanings,
                    recommendedClarification: `What type of ${term} do you mean? ${meanings.slice(0, 3).join(', ')}?`,
                    position: {
                        start: match.index,
                        end: match.index + term.length
                    }
                });
            }
        });
        const vagueQuantifiers = [
            'many', 'few', 'some', 'several', 'lots', 'various', 'numerous',
            'fast', 'slow', 'big', 'small', 'large', 'high', 'low'
        ];
        vagueQuantifiers.forEach(term => {
            const regex = new RegExp(`\\b${term}\\b`, 'gi');
            let match;
            while ((match = regex.exec(prompt)) !== null) {
                const contextStart = Math.max(0, match.index - 20);
                const contextEnd = Math.min(prompt.length, match.index + term.length + 20);
                const context = prompt.substring(contextStart, contextEnd);
                ambiguousTermsList.push({
                    term: match[0],
                    context,
                    possibleMeanings: ['specific number', 'range', 'percentage'],
                    recommendedClarification: `Can you specify a number or range for "${term}"?`,
                    position: {
                        start: match.index,
                        end: match.index + term.length
                    }
                });
            }
        });
        return ambiguousTermsList;
    }
    detectMissingRequirements(prompt, metadata) {
        const missing = [];
        const lowerPrompt = prompt.toLowerCase();
        if (!lowerPrompt.includes('feature') &&
            !lowerPrompt.includes('function') &&
            !lowerPrompt.includes('capability') &&
            !lowerPrompt.includes('should') &&
            !lowerPrompt.includes('must')) {
            missing.push('functionality');
        }
        if (!lowerPrompt.includes('performance') &&
            !lowerPrompt.includes('speed') &&
            !lowerPrompt.includes('latency') &&
            !lowerPrompt.includes('response time') &&
            !lowerPrompt.includes('throughput')) {
            missing.push('performance');
        }
        if (!lowerPrompt.includes('security') &&
            !lowerPrompt.includes('authentication') &&
            !lowerPrompt.includes('authorization') &&
            !lowerPrompt.includes('encrypt') &&
            !lowerPrompt.includes('secure')) {
            missing.push('security');
        }
        if (!lowerPrompt.includes('scale') &&
            !lowerPrompt.includes('users') &&
            !lowerPrompt.includes('concurrent') &&
            !lowerPrompt.includes('load')) {
            missing.push('scalability');
        }
        if (!lowerPrompt.includes('user') &&
            !lowerPrompt.includes('ui') &&
            !lowerPrompt.includes('ux') &&
            !lowerPrompt.includes('interface') &&
            !lowerPrompt.includes('experience')) {
            missing.push('usability');
        }
        if (metadata.technicalTerms.length > 0 &&
            !lowerPrompt.includes('data') &&
            !lowerPrompt.includes('database') &&
            !lowerPrompt.includes('storage') &&
            !lowerPrompt.includes('model')) {
            missing.push('data_requirements');
        }
        if (!lowerPrompt.includes('integrate') &&
            !lowerPrompt.includes('api') &&
            !lowerPrompt.includes('connect') &&
            !lowerPrompt.includes('third-party')) {
            missing.push('integration_points');
        }
        if (!lowerPrompt.includes('deploy') &&
            !lowerPrompt.includes('host') &&
            !lowerPrompt.includes('cloud') &&
            !lowerPrompt.includes('server') &&
            !lowerPrompt.includes('environment')) {
            missing.push('deployment');
        }
        return missing;
    }
    detectAssumptions(prompt) {
        const assumptions = [];
        const lowerPrompt = prompt.toLowerCase();
        if (lowerPrompt.includes('web') && !lowerPrompt.includes('framework')) {
            assumptions.push({
                id: 'tech-stack-web',
                text: 'Assuming modern web technologies (React/Vue/Angular)',
                confidence: 0.7,
                impact: 'medium',
                requiresValidation: true,
                suggestedQuestion: 'What technology stack do you prefer?'
            });
        }
        if ((lowerPrompt.includes('app') || lowerPrompt.includes('system')) &&
            !lowerPrompt.includes('user')) {
            assumptions.push({
                id: 'user-base',
                text: 'Assuming general public users',
                confidence: 0.5,
                impact: 'high',
                requiresValidation: true,
                suggestedQuestion: 'Who are the target users?'
            });
        }
        if (lowerPrompt.includes('mobile') &&
            !lowerPrompt.includes('ios') &&
            !lowerPrompt.includes('android')) {
            assumptions.push({
                id: 'mobile-platform',
                text: 'Assuming both iOS and Android platforms',
                confidence: 0.8,
                impact: 'high',
                requiresValidation: true,
                suggestedQuestion: 'Which mobile platforms do you need to support?'
            });
        }
        if (!lowerPrompt.includes('users') &&
            !lowerPrompt.includes('scale') &&
            !lowerPrompt.includes('traffic')) {
            assumptions.push({
                id: 'scale',
                text: 'Assuming moderate scale (100-1000 concurrent users)',
                confidence: 0.6,
                impact: 'medium',
                requiresValidation: true,
                suggestedQuestion: 'What is the expected user load?'
            });
        }
        if (!lowerPrompt.includes('deadline') &&
            !lowerPrompt.includes('timeline') &&
            !lowerPrompt.includes('when') &&
            !lowerPrompt.includes('date')) {
            assumptions.push({
                id: 'timeline',
                text: 'Assuming flexible timeline',
                confidence: 0.5,
                impact: 'medium',
                requiresValidation: true,
                suggestedQuestion: 'What is your target timeline or deadline?'
            });
        }
        return assumptions;
    }
    detectDomainHints(prompt) {
        const domains = [];
        const lowerPrompt = prompt.toLowerCase();
        this.domainIndicators.forEach((indicators, domain) => {
            const score = indicators.reduce((acc, indicator) => {
                return acc + (lowerPrompt.includes(indicator) ? 1 : 0);
            }, 0);
            if (score > 0) {
                domains.push(domain);
            }
        });
        return domains.length > 0 ? domains : [clarification_types_1.DomainType.GENERAL];
    }
    estimateComplexity(prompt, metadata) {
        let complexityScore = 0;
        if (metadata.wordCount > 100)
            complexityScore += 2;
        else if (metadata.wordCount > 50)
            complexityScore += 1;
        if (metadata.technicalTerms.length > 5)
            complexityScore += 2;
        else if (metadata.technicalTerms.length > 2)
            complexityScore += 1;
        if (prompt.toLowerCase().includes('integrate'))
            complexityScore += 1;
        if (prompt.toLowerCase().includes('api'))
            complexityScore += 1;
        if (prompt.toLowerCase().includes('scale'))
            complexityScore += 1;
        if (prompt.toLowerCase().includes('distributed'))
            complexityScore += 2;
        if (prompt.toLowerCase().includes('secure'))
            complexityScore += 1;
        if (prompt.toLowerCase().includes('encrypt'))
            complexityScore += 1;
        if (complexityScore >= 7)
            return clarification_types_1.ComplexityLevel.VERY_COMPLEX;
        if (complexityScore >= 5)
            return clarification_types_1.ComplexityLevel.COMPLEX;
        if (complexityScore >= 3)
            return clarification_types_1.ComplexityLevel.MODERATE;
        if (complexityScore >= 1)
            return clarification_types_1.ComplexityLevel.SIMPLE;
        return clarification_types_1.ComplexityLevel.TRIVIAL;
    }
    calculateVaguenessScore(factors) {
        let score = 0;
        const weights = {
            ambiguousTerms: 0.3,
            missingRequirements: 0.4,
            assumptions: 0.2,
            brevity: 0.1
        };
        const ambiguityFactor = Math.min(factors.ambiguousTerms.length / 5, 1);
        score += ambiguityFactor * weights.ambiguousTerms;
        const missingFactor = Math.min(factors.missingRequirements.length / 8, 1);
        score += missingFactor * weights.missingRequirements;
        const assumptionsFactor = Math.min(factors.assumptions.length / 5, 1);
        score += assumptionsFactor * weights.assumptions;
        if (factors.metadata.wordCount < 10) {
            score += weights.brevity;
        }
        else if (factors.metadata.wordCount < 20) {
            score += weights.brevity * 0.5;
        }
        return Math.min(score, 1);
    }
    determineAmbiguityLevel(vaguenessScore) {
        const thresholds = this.config.ambiguityThresholds;
        if (vaguenessScore < thresholds.clear)
            return clarification_types_1.AmbiguityLevel.CLEAR;
        if (vaguenessScore < thresholds.low)
            return clarification_types_1.AmbiguityLevel.LOW;
        if (vaguenessScore < thresholds.medium)
            return clarification_types_1.AmbiguityLevel.MEDIUM;
        if (vaguenessScore < thresholds.high)
            return clarification_types_1.AmbiguityLevel.HIGH;
        return clarification_types_1.AmbiguityLevel.VERY_HIGH;
    }
    generateSuggestions(factors) {
        const suggestions = [];
        if (factors.ambiguousTerms.length > 0) {
            suggestions.push('Clarify the specific meaning of ambiguous terms');
            factors.ambiguousTerms.slice(0, 3).forEach(term => {
                suggestions.push(`Specify what you mean by "${term.term}"`);
            });
        }
        if (factors.missingRequirements.length > 0) {
            const requirementMessages = {
                functionality: 'Describe the specific features and capabilities needed',
                performance: 'Specify performance requirements (response time, throughput)',
                security: 'Define security and authentication requirements',
                scalability: 'Indicate expected user load and scaling needs',
                usability: 'Describe the target users and their experience level',
                data_requirements: 'Specify data models and storage requirements',
                integration_points: 'List any third-party services or APIs to integrate',
                deployment: 'Specify deployment environment and infrastructure'
            };
            factors.missingRequirements.slice(0, 3).forEach(req => {
                const message = requirementMessages[req];
                if (message)
                    suggestions.push(message);
            });
        }
        factors.assumptions.forEach(assumption => {
            if (assumption.suggestedQuestion) {
                suggestions.push(assumption.suggestedQuestion);
            }
        });
        return suggestions;
    }
    estimateQuestionsNeeded(factors) {
        let questions = 0;
        questions += Math.min(factors.ambiguousTerms.length, 5);
        questions += Math.min(factors.missingRequirements.length * 2, 10);
        questions += Math.min(factors.assumptions.filter(a => a.requiresValidation).length, 5);
        if (factors.vaguenessScore > 0.7) {
            questions += 5;
        }
        else if (factors.vaguenessScore > 0.5) {
            questions += 3;
        }
        else if (factors.vaguenessScore > 0.3) {
            questions += 2;
        }
        return Math.min(questions, 15);
    }
}
exports.AmbiguityAnalyzer = AmbiguityAnalyzer;
