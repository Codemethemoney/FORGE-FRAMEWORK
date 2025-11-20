"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QuestionBank = void 0;
const tslib_1 = require("tslib");
const fs = tslib_1.__importStar(require("fs/promises"));
const path = tslib_1.__importStar(require("path"));
const lru_cache_1 = require("lru-cache");
const clarification_types_1 = require("../types/clarification.types");
const DEFAULT_CONFIG = {
    persistencePath: './question-bank',
    cacheSize: 1000,
    enableLearning: true,
    minSuccessRate: 0.6,
    autoUpdate: true
};
class QuestionBank {
    config;
    templates = new Map();
    entries = new Map();
    patterns = new Map();
    domainIndex = new Map();
    categoryIndex = new Map();
    cache;
    constructor(config) {
        this.config = { ...DEFAULT_CONFIG, ...config };
        this.cache = new lru_cache_1.LRUCache({
            max: this.config.cacheSize,
            ttl: 3600000
        });
        for (const domain of Object.values(clarification_types_1.DomainType)) {
            this.domainIndex.set(domain, new Set());
        }
        for (const category of Object.values(clarification_types_1.QuestionCategory)) {
            this.categoryIndex.set(category, new Set());
        }
        this.loadDefaultTemplates();
        if (this.config.persistencePath) {
            this.loadPersistedData().catch(console.error);
        }
    }
    loadDefaultTemplates() {
        const defaultTemplates = [
            {
                id: 'func-features',
                category: clarification_types_1.QuestionCategory.FUNCTIONAL,
                domain: [clarification_types_1.DomainType.GENERAL],
                text: 'What are the main features or functionalities you need?',
                priority: clarification_types_1.QuestionPriority.CRITICAL,
                answerType: clarification_types_1.AnswerType.TEXT,
                helpText: 'List the key features, capabilities, or use cases',
                validationRules: [
                    {
                        type: 'required',
                        message: 'Please provide at least one feature'
                    },
                    {
                        type: 'min',
                        value: 10,
                        message: 'Please provide more details (minimum 10 characters)'
                    }
                ]
            },
            {
                id: 'func-workflow',
                category: clarification_types_1.QuestionCategory.FUNCTIONAL,
                domain: [clarification_types_1.DomainType.WEB_APP, clarification_types_1.DomainType.MOBILE_APP],
                text: 'Can you describe the main user workflow or journey?',
                priority: clarification_types_1.QuestionPriority.HIGH,
                answerType: clarification_types_1.AnswerType.TEXT,
                helpText: 'Walk through how a user would interact with the system'
            },
            {
                id: 'perf-response',
                category: clarification_types_1.QuestionCategory.SCALE_PERFORMANCE,
                domain: [clarification_types_1.DomainType.WEB_APP, clarification_types_1.DomainType.API_SERVICE],
                text: 'What response time is acceptable for user interactions?',
                priority: clarification_types_1.QuestionPriority.HIGH,
                answerType: clarification_types_1.AnswerType.MULTIPLE_CHOICE,
                options: [
                    '<100ms (instant)',
                    '<500ms (fast)',
                    '<1s (acceptable)',
                    '<3s (tolerable)',
                    'Not critical'
                ],
                helpText: 'This helps us optimize for the right performance targets'
            },
            {
                id: 'perf-concurrent',
                category: clarification_types_1.QuestionCategory.SCALE_PERFORMANCE,
                domain: [clarification_types_1.DomainType.GENERAL],
                text: 'How many concurrent users do you expect?',
                priority: clarification_types_1.QuestionPriority.MEDIUM,
                answerType: clarification_types_1.AnswerType.NUMBER,
                placeholder: 'e.g., 100',
                helpText: 'Maximum number of users at the same time'
            },
            {
                id: 'user-audience',
                category: clarification_types_1.QuestionCategory.USER_CONTEXT,
                domain: [clarification_types_1.DomainType.GENERAL],
                text: 'Who are your target users?',
                priority: clarification_types_1.QuestionPriority.HIGH,
                answerType: clarification_types_1.AnswerType.TEXT,
                helpText: 'Describe your user demographics, roles, or personas'
            },
            {
                id: 'user-expertise',
                category: clarification_types_1.QuestionCategory.USER_CONTEXT,
                domain: [clarification_types_1.DomainType.GENERAL],
                text: 'What is the technical expertise level of your users?',
                priority: clarification_types_1.QuestionPriority.MEDIUM,
                answerType: clarification_types_1.AnswerType.MULTIPLE_CHOICE,
                options: [
                    'Beginner (non-technical)',
                    'Intermediate (some technical knowledge)',
                    'Expert (technical users)',
                    'Mixed audience'
                ]
            },
            {
                id: 'sec-auth',
                category: clarification_types_1.QuestionCategory.SECURITY_COMPLIANCE,
                domain: [clarification_types_1.DomainType.GENERAL],
                text: 'What authentication method do you need?',
                priority: clarification_types_1.QuestionPriority.HIGH,
                answerType: clarification_types_1.AnswerType.MULTIPLE_CHOICE,
                options: [
                    'Simple username/password',
                    'OAuth 2.0 (Google, Facebook, etc.)',
                    'Single Sign-On (SSO)',
                    'Multi-factor authentication',
                    'No authentication needed'
                ]
            },
            {
                id: 'sec-data',
                category: clarification_types_1.QuestionCategory.SECURITY_COMPLIANCE,
                domain: [clarification_types_1.DomainType.GENERAL],
                text: 'Will you be handling sensitive data?',
                priority: clarification_types_1.QuestionPriority.HIGH,
                answerType: clarification_types_1.AnswerType.YES_NO,
                helpText: 'Personal information, payment data, health records, etc.'
            },
            {
                id: 'int-external',
                category: clarification_types_1.QuestionCategory.INTEGRATION,
                domain: [clarification_types_1.DomainType.GENERAL],
                text: 'What external services or APIs need to be integrated?',
                priority: clarification_types_1.QuestionPriority.MEDIUM,
                answerType: clarification_types_1.AnswerType.TEXT,
                placeholder: 'e.g., Payment gateway, Email service, CRM',
                helpText: 'List any third-party services or existing systems'
            },
            {
                id: 'int-data-format',
                category: clarification_types_1.QuestionCategory.INTEGRATION,
                domain: [clarification_types_1.DomainType.API_SERVICE, clarification_types_1.DomainType.DATA_PIPELINE],
                text: 'What data formats will you work with?',
                priority: clarification_types_1.QuestionPriority.MEDIUM,
                answerType: clarification_types_1.AnswerType.MULTIPLE_CHOICE,
                options: [
                    'JSON',
                    'XML',
                    'CSV',
                    'Binary files',
                    'Real-time streams',
                    'Multiple formats'
                ]
            },
            {
                id: 'data-volume',
                category: clarification_types_1.QuestionCategory.DATA_FLOW,
                domain: [clarification_types_1.DomainType.DATA_PIPELINE, clarification_types_1.DomainType.ANALYTICS],
                text: 'What is the expected data volume?',
                priority: clarification_types_1.QuestionPriority.HIGH,
                answerType: clarification_types_1.AnswerType.TEXT,
                placeholder: 'e.g., 1GB per day, 1M records',
                helpText: 'Helps determine storage and processing requirements'
            },
            {
                id: 'data-retention',
                category: clarification_types_1.QuestionCategory.DATA_FLOW,
                domain: [clarification_types_1.DomainType.GENERAL],
                text: 'How long should data be retained?',
                priority: clarification_types_1.QuestionPriority.MEDIUM,
                answerType: clarification_types_1.AnswerType.MULTIPLE_CHOICE,
                options: [
                    '7 days',
                    '30 days',
                    '90 days',
                    '1 year',
                    'Forever',
                    'Custom retention policy'
                ]
            },
            {
                id: 'ui-design',
                category: clarification_types_1.QuestionCategory.UI_UX,
                domain: [clarification_types_1.DomainType.WEB_APP, clarification_types_1.DomainType.MOBILE_APP],
                text: 'Do you have specific design requirements or preferences?',
                priority: clarification_types_1.QuestionPriority.MEDIUM,
                answerType: clarification_types_1.AnswerType.TEXT,
                helpText: 'Brand guidelines, color schemes, design system, etc.'
            },
            {
                id: 'ui-responsive',
                category: clarification_types_1.QuestionCategory.UI_UX,
                domain: [clarification_types_1.DomainType.WEB_APP],
                text: 'What devices and screen sizes need to be supported?',
                priority: clarification_types_1.QuestionPriority.HIGH,
                answerType: clarification_types_1.AnswerType.MULTIPLE_CHOICE,
                options: [
                    'Desktop only',
                    'Mobile only',
                    'Responsive (all devices)',
                    'Tablet optimized',
                    'Custom requirements'
                ]
            },
            {
                id: 'tech-preferences',
                category: clarification_types_1.QuestionCategory.TECHNICAL_STACK,
                domain: [clarification_types_1.DomainType.GENERAL],
                text: 'Do you have any technology preferences or constraints?',
                priority: clarification_types_1.QuestionPriority.MEDIUM,
                answerType: clarification_types_1.AnswerType.TEXT,
                placeholder: 'e.g., Must use React, Prefer Python backend',
                helpText: 'Any specific languages, frameworks, or tools'
            },
            {
                id: 'tech-hosting',
                category: clarification_types_1.QuestionCategory.TECHNICAL_STACK,
                domain: [clarification_types_1.DomainType.WEB_APP, clarification_types_1.DomainType.API_SERVICE],
                text: 'Where will this be hosted?',
                priority: clarification_types_1.QuestionPriority.MEDIUM,
                answerType: clarification_types_1.AnswerType.MULTIPLE_CHOICE,
                options: [
                    'AWS',
                    'Azure',
                    'Google Cloud',
                    'On-premises',
                    'Vercel/Netlify',
                    'Not decided yet'
                ]
            },
            {
                id: 'timeline-deadline',
                category: clarification_types_1.QuestionCategory.TIMELINE,
                domain: [clarification_types_1.DomainType.GENERAL],
                text: 'What is your target timeline or deadline?',
                priority: clarification_types_1.QuestionPriority.HIGH,
                answerType: clarification_types_1.AnswerType.TEXT,
                placeholder: 'e.g., 3 months, by end of Q2',
                helpText: 'When do you need this completed?'
            },
            {
                id: 'timeline-phases',
                category: clarification_types_1.QuestionCategory.TIMELINE,
                domain: [clarification_types_1.DomainType.GENERAL],
                text: 'Do you prefer phased delivery or complete solution?',
                priority: clarification_types_1.QuestionPriority.LOW,
                answerType: clarification_types_1.AnswerType.MULTIPLE_CHOICE,
                options: [
                    'MVP first, then iterate',
                    'Phased delivery with milestones',
                    'Complete solution at once',
                    'Flexible'
                ]
            },
            {
                id: 'budget-range',
                category: clarification_types_1.QuestionCategory.BUDGET,
                domain: [clarification_types_1.DomainType.GENERAL],
                text: 'What is your budget range for this project?',
                priority: clarification_types_1.QuestionPriority.OPTIONAL,
                answerType: clarification_types_1.AnswerType.TEXT,
                placeholder: 'e.g., $10k-$20k, or "flexible"',
                helpText: 'Optional: Helps scope the solution appropriately'
            },
            {
                id: 'success-metrics',
                category: clarification_types_1.QuestionCategory.SUCCESS_CRITERIA,
                domain: [clarification_types_1.DomainType.GENERAL],
                text: 'How will you measure the success of this project?',
                priority: clarification_types_1.QuestionPriority.MEDIUM,
                answerType: clarification_types_1.AnswerType.TEXT,
                helpText: 'Key metrics, goals, or outcomes'
            },
            {
                id: 'success-kpis',
                category: clarification_types_1.QuestionCategory.SUCCESS_CRITERIA,
                domain: [clarification_types_1.DomainType.ANALYTICS],
                text: 'What are the key performance indicators (KPIs)?',
                priority: clarification_types_1.QuestionPriority.HIGH,
                answerType: clarification_types_1.AnswerType.LIST,
                placeholder: 'List each KPI on a new line',
                helpText: 'Specific measurable metrics'
            },
            {
                id: 'constraint-technical',
                category: clarification_types_1.QuestionCategory.CONSTRAINTS,
                domain: [clarification_types_1.DomainType.GENERAL],
                text: 'Are there any technical constraints or limitations?',
                priority: clarification_types_1.QuestionPriority.MEDIUM,
                answerType: clarification_types_1.AnswerType.TEXT,
                helpText: 'Legacy systems, browser support, etc.'
            },
            {
                id: 'constraint-regulatory',
                category: clarification_types_1.QuestionCategory.CONSTRAINTS,
                domain: [clarification_types_1.DomainType.GENERAL],
                text: 'Are there regulatory or compliance requirements?',
                priority: clarification_types_1.QuestionPriority.HIGH,
                answerType: clarification_types_1.AnswerType.TEXT,
                placeholder: 'e.g., GDPR, HIPAA, PCI-DSS',
                helpText: 'Legal or industry-specific requirements'
            },
            {
                id: 'maint-updates',
                category: clarification_types_1.QuestionCategory.MAINTENANCE,
                domain: [clarification_types_1.DomainType.GENERAL],
                text: 'How often will the system need updates?',
                priority: clarification_types_1.QuestionPriority.LOW,
                answerType: clarification_types_1.AnswerType.MULTIPLE_CHOICE,
                options: [
                    'Daily',
                    'Weekly',
                    'Monthly',
                    'Quarterly',
                    'Rarely',
                    'As needed'
                ]
            },
            {
                id: 'maint-support',
                category: clarification_types_1.QuestionCategory.MAINTENANCE,
                domain: [clarification_types_1.DomainType.GENERAL],
                text: 'What level of ongoing support is needed?',
                priority: clarification_types_1.QuestionPriority.LOW,
                answerType: clarification_types_1.AnswerType.MULTIPLE_CHOICE,
                options: [
                    '24/7 support',
                    'Business hours support',
                    'Best effort support',
                    'Self-service only',
                    'No support needed'
                ]
            }
        ];
        defaultTemplates.forEach(template => {
            this.addTemplate(template);
        });
    }
    addTemplate(template) {
        this.templates.set(template.id, template);
        const entry = {
            template,
            domain: template.domain,
            category: template.category,
            successRate: 0.7,
            useCount: 0,
            averageValue: 0.7,
            lastUpdated: new Date(),
            tags: []
        };
        this.entries.set(template.id, entry);
        template.domain.forEach(domain => {
            this.domainIndex.get(domain)?.add(template.id);
        });
        this.categoryIndex.get(template.category)?.add(template.id);
    }
    async getQuestionTemplate(id) {
        return this.templates.get(id);
    }
    async getQuestionsForDomain(domain) {
        const templateIds = this.domainIndex.get(domain) || new Set();
        const entries = [];
        for (const id of templateIds) {
            const cached = this.cache.get(id);
            if (cached) {
                entries.push(cached);
            }
            else {
                const entry = this.entries.get(id);
                if (entry) {
                    this.cache.set(id, entry);
                    entries.push(entry);
                }
            }
        }
        return entries.sort((a, b) => {
            const priorityOrder = {
                [clarification_types_1.QuestionPriority.CRITICAL]: 0,
                [clarification_types_1.QuestionPriority.HIGH]: 1,
                [clarification_types_1.QuestionPriority.MEDIUM]: 2,
                [clarification_types_1.QuestionPriority.LOW]: 3,
                [clarification_types_1.QuestionPriority.OPTIONAL]: 4
            };
            const aPriority = priorityOrder[a.template.priority];
            const bPriority = priorityOrder[b.template.priority];
            if (aPriority !== bPriority) {
                return aPriority - bPriority;
            }
            return b.successRate - a.successRate;
        });
    }
    async getQuestionsForCategory(category) {
        const templateIds = this.categoryIndex.get(category) || new Set();
        const entries = [];
        for (const id of templateIds) {
            const entry = this.entries.get(id);
            if (entry) {
                entries.push(entry);
            }
        }
        return entries.sort((a, b) => b.successRate - a.successRate);
    }
    async recordQuestionUsage(questionId, wasAnswered, answerValue = 0.5) {
        const entry = this.entries.get(questionId);
        if (!entry)
            return;
        entry.useCount++;
        entry.lastUpdated = new Date();
        if (wasAnswered) {
            const alpha = 0.1;
            entry.successRate = (1 - alpha) * entry.successRate + alpha;
            entry.averageValue = (1 - alpha) * entry.averageValue + alpha * answerValue;
        }
        else {
            entry.successRate = Math.max(0, entry.successRate - 0.05);
        }
        if (this.config.autoUpdate && this.config.persistencePath) {
            await this.saveEntry(entry);
        }
    }
    async addLearningPattern(pattern) {
        if (!this.config.enableLearning)
            return;
        this.patterns.set(pattern.id, pattern);
        if (this.config.persistencePath) {
            await this.savePattern(pattern);
        }
    }
    async getLearnedPatterns(domain) {
        const patterns = Array.from(this.patterns.values())
            .filter(p => p.domain === domain && p.successRate >= this.config.minSuccessRate)
            .sort((a, b) => b.successRate - a.successRate);
        return patterns;
    }
    async updatePattern(patternId, success, questionsNeeded) {
        const pattern = this.patterns.get(patternId);
        if (!pattern)
            return;
        pattern.useCount++;
        pattern.lastUsed = new Date();
        const alpha = 0.1;
        pattern.successRate = success
            ? (1 - alpha) * pattern.successRate + alpha
            : Math.max(0, pattern.successRate - 0.05);
        pattern.averageQuestionsNeeded =
            (pattern.averageQuestionsNeeded * (pattern.useCount - 1) + questionsNeeded) / pattern.useCount;
        if (pattern.successRate < this.config.minSuccessRate && pattern.useCount > 10) {
            this.patterns.delete(patternId);
            if (this.config.persistencePath) {
                await this.deletePattern(patternId);
            }
        }
        else if (this.config.persistencePath) {
            await this.savePattern(pattern);
        }
    }
    searchTemplates(query) {
        const lowerQuery = query.toLowerCase();
        const results = [];
        this.templates.forEach(template => {
            if (template.text.toLowerCase().includes(lowerQuery) ||
                template.helpText?.toLowerCase().includes(lowerQuery)) {
                results.push(template);
            }
        });
        return results;
    }
    getStatistics() {
        const entries = Array.from(this.entries.values());
        const totalTemplates = this.templates.size;
        const totalPatterns = this.patterns.size;
        const averageSuccessRate = entries.reduce((sum, e) => sum + e.successRate, 0) / entries.length;
        const mostUsedQuestions = [...entries]
            .sort((a, b) => b.useCount - a.useCount)
            .slice(0, 10);
        const bestPerformingQuestions = [...entries]
            .filter(e => e.useCount > 5)
            .sort((a, b) => b.successRate - a.successRate)
            .slice(0, 10);
        return {
            totalTemplates,
            totalPatterns,
            averageSuccessRate,
            mostUsedQuestions,
            bestPerformingQuestions
        };
    }
    async loadPersistedData() {
        if (!this.config.persistencePath)
            return;
        try {
            const templatesPath = path.join(this.config.persistencePath, 'templates');
            const templateFiles = await this.readDirectory(templatesPath);
            for (const file of templateFiles) {
                if (file.endsWith('.json')) {
                    const content = await fs.readFile(path.join(templatesPath, file), 'utf-8');
                    const template = JSON.parse(content);
                    this.templates.set(template.id, template);
                }
            }
            const entriesPath = path.join(this.config.persistencePath, 'entries');
            const entryFiles = await this.readDirectory(entriesPath);
            for (const file of entryFiles) {
                if (file.endsWith('.json')) {
                    const content = await fs.readFile(path.join(entriesPath, file), 'utf-8');
                    const entry = JSON.parse(content);
                    entry.lastUpdated = new Date(entry.lastUpdated);
                    this.entries.set(entry.template.id, entry);
                }
            }
            const patternsPath = path.join(this.config.persistencePath, 'patterns');
            const patternFiles = await this.readDirectory(patternsPath);
            for (const file of patternFiles) {
                if (file.endsWith('.json')) {
                    const content = await fs.readFile(path.join(patternsPath, file), 'utf-8');
                    const pattern = JSON.parse(content);
                    pattern.lastUsed = new Date(pattern.lastUsed);
                    this.patterns.set(pattern.id, pattern);
                }
            }
        }
        catch (error) {
            console.error('Failed to load persisted question bank data:', error);
        }
    }
    async readDirectory(dir) {
        try {
            return await fs.readdir(dir);
        }
        catch {
            return [];
        }
    }
    async saveEntry(entry) {
        if (!this.config.persistencePath)
            return;
        try {
            const entriesPath = path.join(this.config.persistencePath, 'entries');
            await fs.mkdir(entriesPath, { recursive: true });
            const filePath = path.join(entriesPath, `${entry.template.id}.json`);
            await fs.writeFile(filePath, JSON.stringify(entry, null, 2));
        }
        catch (error) {
            console.error(`Failed to save entry ${entry.template.id}:`, error);
        }
    }
    async savePattern(pattern) {
        if (!this.config.persistencePath)
            return;
        try {
            const patternsPath = path.join(this.config.persistencePath, 'patterns');
            await fs.mkdir(patternsPath, { recursive: true });
            const filePath = path.join(patternsPath, `${pattern.id}.json`);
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
            const filePath = path.join(this.config.persistencePath, 'patterns', `${patternId}.json`);
            await fs.unlink(filePath);
        }
        catch (error) {
            console.error(`Failed to delete pattern ${patternId}:`, error);
        }
    }
}
exports.QuestionBank = QuestionBank;
