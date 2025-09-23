/**
 * @file question-bank.ts
 * @description Manages question templates and learned patterns
 * @version 1.0.0
 * @license MIT
 */

import { v4 as uuidv4 } from 'uuid';
import * as fs from 'fs/promises';
import * as path from 'path';
import { LRUCache } from 'lru-cache';
import {
  QuestionTemplate,
  QuestionBankEntry,
  LearningPattern,
  DomainType,
  QuestionCategory,
  QuestionPriority,
  AnswerType
} from '../types/clarification.types';

/**
 * Question bank configuration
 */
export interface QuestionBankConfig {
  persistencePath?: string;
  cacheSize: number;
  enableLearning: boolean;
  minSuccessRate: number; // Minimum success rate to keep a pattern
  autoUpdate: boolean;
}

/**
 * Default configuration
 */
const DEFAULT_CONFIG: QuestionBankConfig = {
  persistencePath: './question-bank',
  cacheSize: 1000,
  enableLearning: true,
  minSuccessRate: 0.6,
  autoUpdate: true
};

/**
 * Question Bank - Stores and manages question templates and patterns
 */
export class QuestionBank {
  private config: QuestionBankConfig;
  private templates: Map<string, QuestionTemplate> = new Map();
  private entries: Map<string, QuestionBankEntry> = new Map();
  private patterns: Map<string, LearningPattern> = new Map();
  private domainIndex: Map<DomainType, Set<string>> = new Map();
  private categoryIndex: Map<QuestionCategory, Set<string>> = new Map();
  private cache: LRUCache<string, QuestionBankEntry>;
  
  constructor(config?: Partial<QuestionBankConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    
    this.cache = new LRUCache({
      max: this.config.cacheSize,
      ttl: 3600000 // 1 hour
    });
    
    // Initialize indices
    for (const domain of Object.values(DomainType)) {
      this.domainIndex.set(domain as DomainType, new Set());
    }
    for (const category of Object.values(QuestionCategory)) {
      this.categoryIndex.set(category as QuestionCategory, new Set());
    }
    
    // Load default templates
    this.loadDefaultTemplates();
    
    // Load persisted data if available
    if (this.config.persistencePath) {
      this.loadPersistedData().catch(console.error);
    }
  }
  
  /**
   * Load default question templates
   */
  private loadDefaultTemplates(): void {
    const defaultTemplates: QuestionTemplate[] = [
      // Functional requirements
      {
        id: 'func-features',
        category: QuestionCategory.FUNCTIONAL,
        domain: [DomainType.GENERAL],
        text: 'What are the main features or functionalities you need?',
        priority: QuestionPriority.CRITICAL,
        answerType: AnswerType.TEXT,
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
        category: QuestionCategory.FUNCTIONAL,
        domain: [DomainType.WEB_APP, DomainType.MOBILE_APP],
        text: 'Can you describe the main user workflow or journey?',
        priority: QuestionPriority.HIGH,
        answerType: AnswerType.TEXT,
        helpText: 'Walk through how a user would interact with the system'
      },
      
      // Performance requirements
      {
        id: 'perf-response',
        category: QuestionCategory.SCALE_PERFORMANCE,
        domain: [DomainType.WEB_APP, DomainType.API_SERVICE],
        text: 'What response time is acceptable for user interactions?',
        priority: QuestionPriority.HIGH,
        answerType: AnswerType.MULTIPLE_CHOICE,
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
        category: QuestionCategory.SCALE_PERFORMANCE,
        domain: [DomainType.GENERAL],
        text: 'How many concurrent users do you expect?',
        priority: QuestionPriority.MEDIUM,
        answerType: AnswerType.NUMBER,
        placeholder: 'e.g., 100',
        helpText: 'Maximum number of users at the same time'
      },
      
      // User context
      {
        id: 'user-audience',
        category: QuestionCategory.USER_CONTEXT,
        domain: [DomainType.GENERAL],
        text: 'Who are your target users?',
        priority: QuestionPriority.HIGH,
        answerType: AnswerType.TEXT,
        helpText: 'Describe your user demographics, roles, or personas'
      },
      {
        id: 'user-expertise',
        category: QuestionCategory.USER_CONTEXT,
        domain: [DomainType.GENERAL],
        text: 'What is the technical expertise level of your users?',
        priority: QuestionPriority.MEDIUM,
        answerType: AnswerType.MULTIPLE_CHOICE,
        options: [
          'Beginner (non-technical)',
          'Intermediate (some technical knowledge)',
          'Expert (technical users)',
          'Mixed audience'
        ]
      },
      
      // Security requirements
      {
        id: 'sec-auth',
        category: QuestionCategory.SECURITY_COMPLIANCE,
        domain: [DomainType.GENERAL],
        text: 'What authentication method do you need?',
        priority: QuestionPriority.HIGH,
        answerType: AnswerType.MULTIPLE_CHOICE,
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
        category: QuestionCategory.SECURITY_COMPLIANCE,
        domain: [DomainType.GENERAL],
        text: 'Will you be handling sensitive data?',
        priority: QuestionPriority.HIGH,
        answerType: AnswerType.YES_NO,
        helpText: 'Personal information, payment data, health records, etc.'
      },
      
      // Integration requirements
      {
        id: 'int-external',
        category: QuestionCategory.INTEGRATION,
        domain: [DomainType.GENERAL],
        text: 'What external services or APIs need to be integrated?',
        priority: QuestionPriority.MEDIUM,
        answerType: AnswerType.TEXT,
        placeholder: 'e.g., Payment gateway, Email service, CRM',
        helpText: 'List any third-party services or existing systems'
      },
      {
        id: 'int-data-format',
        category: QuestionCategory.INTEGRATION,
        domain: [DomainType.API_SERVICE, DomainType.DATA_PIPELINE],
        text: 'What data formats will you work with?',
        priority: QuestionPriority.MEDIUM,
        answerType: AnswerType.MULTIPLE_CHOICE,
        options: [
          'JSON',
          'XML',
          'CSV',
          'Binary files',
          'Real-time streams',
          'Multiple formats'
        ]
      },
      
      // Data requirements
      {
        id: 'data-volume',
        category: QuestionCategory.DATA_FLOW,
        domain: [DomainType.DATA_PIPELINE, DomainType.ANALYTICS],
        text: 'What is the expected data volume?',
        priority: QuestionPriority.HIGH,
        answerType: AnswerType.TEXT,
        placeholder: 'e.g., 1GB per day, 1M records',
        helpText: 'Helps determine storage and processing requirements'
      },
      {
        id: 'data-retention',
        category: QuestionCategory.DATA_FLOW,
        domain: [DomainType.GENERAL],
        text: 'How long should data be retained?',
        priority: QuestionPriority.MEDIUM,
        answerType: AnswerType.MULTIPLE_CHOICE,
        options: [
          '7 days',
          '30 days',
          '90 days',
          '1 year',
          'Forever',
          'Custom retention policy'
        ]
      },
      
      // UI/UX requirements
      {
        id: 'ui-design',
        category: QuestionCategory.UI_UX,
        domain: [DomainType.WEB_APP, DomainType.MOBILE_APP],
        text: 'Do you have specific design requirements or preferences?',
        priority: QuestionPriority.MEDIUM,
        answerType: AnswerType.TEXT,
        helpText: 'Brand guidelines, color schemes, design system, etc.'
      },
      {
        id: 'ui-responsive',
        category: QuestionCategory.UI_UX,
        domain: [DomainType.WEB_APP],
        text: 'What devices and screen sizes need to be supported?',
        priority: QuestionPriority.HIGH,
        answerType: AnswerType.MULTIPLE_CHOICE,
        options: [
          'Desktop only',
          'Mobile only',
          'Responsive (all devices)',
          'Tablet optimized',
          'Custom requirements'
        ]
      },
      
      // Technical stack
      {
        id: 'tech-preferences',
        category: QuestionCategory.TECHNICAL_STACK,
        domain: [DomainType.GENERAL],
        text: 'Do you have any technology preferences or constraints?',
        priority: QuestionPriority.MEDIUM,
        answerType: AnswerType.TEXT,
        placeholder: 'e.g., Must use React, Prefer Python backend',
        helpText: 'Any specific languages, frameworks, or tools'
      },
      {
        id: 'tech-hosting',
        category: QuestionCategory.TECHNICAL_STACK,
        domain: [DomainType.WEB_APP, DomainType.API_SERVICE],
        text: 'Where will this be hosted?',
        priority: QuestionPriority.MEDIUM,
        answerType: AnswerType.MULTIPLE_CHOICE,
        options: [
          'AWS',
          'Azure',
          'Google Cloud',
          'On-premises',
          'Vercel/Netlify',
          'Not decided yet'
        ]
      },
      
      // Timeline and budget
      {
        id: 'timeline-deadline',
        category: QuestionCategory.TIMELINE,
        domain: [DomainType.GENERAL],
        text: 'What is your target timeline or deadline?',
        priority: QuestionPriority.HIGH,
        answerType: AnswerType.TEXT,
        placeholder: 'e.g., 3 months, by end of Q2',
        helpText: 'When do you need this completed?'
      },
      {
        id: 'timeline-phases',
        category: QuestionCategory.TIMELINE,
        domain: [DomainType.GENERAL],
        text: 'Do you prefer phased delivery or complete solution?',
        priority: QuestionPriority.LOW,
        answerType: AnswerType.MULTIPLE_CHOICE,
        options: [
          'MVP first, then iterate',
          'Phased delivery with milestones',
          'Complete solution at once',
          'Flexible'
        ]
      },
      {
        id: 'budget-range',
        category: QuestionCategory.BUDGET,
        domain: [DomainType.GENERAL],
        text: 'What is your budget range for this project?',
        priority: QuestionPriority.OPTIONAL,
        answerType: AnswerType.TEXT,
        placeholder: 'e.g., $10k-$20k, or "flexible"',
        helpText: 'Optional: Helps scope the solution appropriately'
      },
      
      // Success criteria
      {
        id: 'success-metrics',
        category: QuestionCategory.SUCCESS_CRITERIA,
        domain: [DomainType.GENERAL],
        text: 'How will you measure the success of this project?',
        priority: QuestionPriority.MEDIUM,
        answerType: AnswerType.TEXT,
        helpText: 'Key metrics, goals, or outcomes'
      },
      {
        id: 'success-kpis',
        category: QuestionCategory.SUCCESS_CRITERIA,
        domain: [DomainType.ANALYTICS],
        text: 'What are the key performance indicators (KPIs)?',
        priority: QuestionPriority.HIGH,
        answerType: AnswerType.LIST,
        placeholder: 'List each KPI on a new line',
        helpText: 'Specific measurable metrics'
      },
      
      // Constraints
      {
        id: 'constraint-technical',
        category: QuestionCategory.CONSTRAINTS,
        domain: [DomainType.GENERAL],
        text: 'Are there any technical constraints or limitations?',
        priority: QuestionPriority.MEDIUM,
        answerType: AnswerType.TEXT,
        helpText: 'Legacy systems, browser support, etc.'
      },
      {
        id: 'constraint-regulatory',
        category: QuestionCategory.CONSTRAINTS,
        domain: [DomainType.GENERAL],
        text: 'Are there regulatory or compliance requirements?',
        priority: QuestionPriority.HIGH,
        answerType: AnswerType.TEXT,
        placeholder: 'e.g., GDPR, HIPAA, PCI-DSS',
        helpText: 'Legal or industry-specific requirements'
      },
      
      // Maintenance
      {
        id: 'maint-updates',
        category: QuestionCategory.MAINTENANCE,
        domain: [DomainType.GENERAL],
        text: 'How often will the system need updates?',
        priority: QuestionPriority.LOW,
        answerType: AnswerType.MULTIPLE_CHOICE,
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
        category: QuestionCategory.MAINTENANCE,
        domain: [DomainType.GENERAL],
        text: 'What level of ongoing support is needed?',
        priority: QuestionPriority.LOW,
        answerType: AnswerType.MULTIPLE_CHOICE,
        options: [
          '24/7 support',
          'Business hours support',
          'Best effort support',
          'Self-service only',
          'No support needed'
        ]
      }
    ];
    
    // Add templates to bank
    defaultTemplates.forEach(template => {
      this.addTemplate(template);
    });
  }
  
  /**
   * Add a question template
   */
  addTemplate(template: QuestionTemplate): void {
    this.templates.set(template.id, template);
    
    const entry: QuestionBankEntry = {
      template,
      domain: template.domain,
      category: template.category,
      successRate: 0.7, // Default success rate
      useCount: 0,
      averageValue: 0.7,
      lastUpdated: new Date(),
      tags: []
    };
    
    this.entries.set(template.id, entry);
    
    // Update indices
    template.domain.forEach(domain => {
      this.domainIndex.get(domain)?.add(template.id);
    });
    this.categoryIndex.get(template.category)?.add(template.id);
  }
  
  /**
   * Get question template by ID
   */
  async getQuestionTemplate(id: string): Promise<QuestionTemplate | undefined> {
    return this.templates.get(id);
  }
  
  /**
   * Get questions for a specific domain
   */
  async getQuestionsForDomain(domain: DomainType): Promise<QuestionBankEntry[]> {
    const templateIds = this.domainIndex.get(domain) || new Set();
    const entries: QuestionBankEntry[] = [];
    
    for (const id of templateIds) {
      const cached = this.cache.get(id);
      if (cached) {
        entries.push(cached);
      } else {
        const entry = this.entries.get(id);
        if (entry) {
          this.cache.set(id, entry);
          entries.push(entry);
        }
      }
    }
    
    // Sort by success rate and priority
    return entries.sort((a, b) => {
      const priorityOrder = {
        [QuestionPriority.CRITICAL]: 0,
        [QuestionPriority.HIGH]: 1,
        [QuestionPriority.MEDIUM]: 2,
        [QuestionPriority.LOW]: 3,
        [QuestionPriority.OPTIONAL]: 4
      };
      
      const aPriority = priorityOrder[a.template.priority];
      const bPriority = priorityOrder[b.template.priority];
      
      if (aPriority !== bPriority) {
        return aPriority - bPriority;
      }
      
      return b.successRate - a.successRate;
    });
  }
  
  /**
   * Get questions for a category
   */
  async getQuestionsForCategory(category: QuestionCategory): Promise<QuestionBankEntry[]> {
    const templateIds = this.categoryIndex.get(category) || new Set();
    const entries: QuestionBankEntry[] = [];
    
    for (const id of templateIds) {
      const entry = this.entries.get(id);
      if (entry) {
        entries.push(entry);
      }
    }
    
    return entries.sort((a, b) => b.successRate - a.successRate);
  }
  
  /**
   * Record question usage and feedback
   */
  async recordQuestionUsage(
    questionId: string,
    wasAnswered: boolean,
    answerValue: number = 0.5 // 0-1 scale of how valuable the answer was
  ): Promise<void> {
    const entry = this.entries.get(questionId);
    if (!entry) return;
    
    entry.useCount++;
    entry.lastUpdated = new Date();
    
    if (wasAnswered) {
      // Update success rate with exponential moving average
      const alpha = 0.1; // Learning rate
      entry.successRate = (1 - alpha) * entry.successRate + alpha;
      entry.averageValue = (1 - alpha) * entry.averageValue + alpha * answerValue;
    } else {
      // Decrease success rate if not answered
      entry.successRate = Math.max(0, entry.successRate - 0.05);
    }
    
    // Save if auto-update is enabled
    if (this.config.autoUpdate && this.config.persistencePath) {
      await this.saveEntry(entry);
    }
  }
  
  /**
   * Add a learning pattern
   */
  async addLearningPattern(pattern: LearningPattern): Promise<void> {
    if (!this.config.enableLearning) return;
    
    this.patterns.set(pattern.id, pattern);
    
    if (this.config.persistencePath) {
      await this.savePattern(pattern);
    }
  }
  
  /**
   * Get learned patterns for a domain
   */
  async getLearnedPatterns(domain: DomainType): Promise<LearningPattern[]> {
    const patterns = Array.from(this.patterns.values())
      .filter(p => p.domain === domain && p.successRate >= this.config.minSuccessRate)
      .sort((a, b) => b.successRate - a.successRate);
    
    return patterns;
  }
  
  /**
   * Update pattern with usage
   */
  async updatePattern(
    patternId: string,
    success: boolean,
    questionsNeeded: number
  ): Promise<void> {
    const pattern = this.patterns.get(patternId);
    if (!pattern) return;
    
    pattern.useCount++;
    pattern.lastUsed = new Date();
    
    // Update success rate
    const alpha = 0.1;
    pattern.successRate = success 
      ? (1 - alpha) * pattern.successRate + alpha
      : Math.max(0, pattern.successRate - 0.05);
    
    // Update average questions needed
    pattern.averageQuestionsNeeded = 
      (pattern.averageQuestionsNeeded * (pattern.useCount - 1) + questionsNeeded) / pattern.useCount;
    
    // Remove pattern if success rate too low
    if (pattern.successRate < this.config.minSuccessRate && pattern.useCount > 10) {
      this.patterns.delete(patternId);
      if (this.config.persistencePath) {
        await this.deletePattern(patternId);
      }
    } else if (this.config.persistencePath) {
      await this.savePattern(pattern);
    }
  }
  
  /**
   * Search templates by text
   */
  searchTemplates(query: string): QuestionTemplate[] {
    const lowerQuery = query.toLowerCase();
    const results: QuestionTemplate[] = [];
    
    this.templates.forEach(template => {
      if (template.text.toLowerCase().includes(lowerQuery) ||
          template.helpText?.toLowerCase().includes(lowerQuery)) {
        results.push(template);
      }
    });
    
    return results;
  }
  
  /**
   * Get statistics
   */
  getStatistics(): {
    totalTemplates: number;
    totalPatterns: number;
    averageSuccessRate: number;
    mostUsedQuestions: QuestionBankEntry[];
    bestPerformingQuestions: QuestionBankEntry[];
  } {
    const entries = Array.from(this.entries.values());
    
    const totalTemplates = this.templates.size;
    const totalPatterns = this.patterns.size;
    const averageSuccessRate = entries.reduce((sum, e) => sum + e.successRate, 0) / entries.length;
    
    const mostUsedQuestions = [...entries]
      .sort((a, b) => b.useCount - a.useCount)
      .slice(0, 10);
    
    const bestPerformingQuestions = [...entries]
      .filter(e => e.useCount > 5) // Only consider questions used at least 5 times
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
  
  // Persistence methods
  
  private async loadPersistedData(): Promise<void> {
    if (!this.config.persistencePath) return;
    
    try {
      // Load templates
      const templatesPath = path.join(this.config.persistencePath, 'templates');
      const templateFiles = await this.readDirectory(templatesPath);
      
      for (const file of templateFiles) {
        if (file.endsWith('.json')) {
          const content = await fs.readFile(path.join(templatesPath, file), 'utf-8');
          const template = JSON.parse(content) as QuestionTemplate;
          this.templates.set(template.id, template);
        }
      }
      
      // Load entries
      const entriesPath = path.join(this.config.persistencePath, 'entries');
      const entryFiles = await this.readDirectory(entriesPath);
      
      for (const file of entryFiles) {
        if (file.endsWith('.json')) {
          const content = await fs.readFile(path.join(entriesPath, file), 'utf-8');
          const entry = JSON.parse(content) as QuestionBankEntry;
          entry.lastUpdated = new Date(entry.lastUpdated);
          this.entries.set(entry.template.id, entry);
        }
      }
      
      // Load patterns
      const patternsPath = path.join(this.config.persistencePath, 'patterns');
      const patternFiles = await this.readDirectory(patternsPath);
      
      for (const file of patternFiles) {
        if (file.endsWith('.json')) {
          const content = await fs.readFile(path.join(patternsPath, file), 'utf-8');
          const pattern = JSON.parse(content) as LearningPattern;
          pattern.lastUsed = new Date(pattern.lastUsed);
          this.patterns.set(pattern.id, pattern);
        }
      }
    } catch (error) {
      console.error('Failed to load persisted question bank data:', error);
    }
  }
  
  private async readDirectory(dir: string): Promise<string[]> {
    try {
      return await fs.readdir(dir);
    } catch {
      return [];
    }
  }
  
  private async saveEntry(entry: QuestionBankEntry): Promise<void> {
    if (!this.config.persistencePath) return;
    
    try {
      const entriesPath = path.join(this.config.persistencePath, 'entries');
      await fs.mkdir(entriesPath, { recursive: true });
      
      const filePath = path.join(entriesPath, `${entry.template.id}.json`);
      await fs.writeFile(filePath, JSON.stringify(entry, null, 2));
    } catch (error) {
      console.error(`Failed to save entry ${entry.template.id}:`, error);
    }
  }
  
  private async savePattern(pattern: LearningPattern): Promise<void> {
    if (!this.config.persistencePath) return;
    
    try {
      const patternsPath = path.join(this.config.persistencePath, 'patterns');
      await fs.mkdir(patternsPath, { recursive: true });
      
      const filePath = path.join(patternsPath, `${pattern.id}.json`);
      await fs.writeFile(filePath, JSON.stringify(pattern, null, 2));
    } catch (error) {
      console.error(`Failed to save pattern ${pattern.id}:`, error);
    }
  }
  
  private async deletePattern(patternId: string): Promise<void> {
    if (!this.config.persistencePath) return;
    
    try {
      const filePath = path.join(this.config.persistencePath, 'patterns', `${patternId}.json`);
      await fs.unlink(filePath);
    } catch (error) {
      console.error(`Failed to delete pattern ${patternId}:`, error);
    }
  }
}
