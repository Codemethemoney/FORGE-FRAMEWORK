/**
 * @fileoverview Template selector for pattern-based mapping
 * @module @forge/bmad-mapper/patterns
 */
import { BMadTask } from '@forge/bmad-core';
import { USAContract } from '@forge/usa-contracts';
import { MappingTemplate, PatternMatch } from '../types/mapper.types';
/**
 * Template selector for intelligent template selection
 */
export declare class TemplateSelector {
    private templates;
    private patterns;
    private readonly logger;
    private readonly templateDir;
    constructor();
    /**
     * Load templates from storage
     */
    loadTemplates(): Promise<void>;
    /**
     * Select best template for given context
     */
    selectTemplate(context: any): Promise<MappingTemplate>;
    /**
     * Extract patterns from successful mapping
     */
    extractPatterns(task: BMadTask, contract: USAContract): Promise<PatternMatch[]>;
    /**
     * Evaluate template against context
     */
    private evaluateTemplate;
    /**
     * Evaluate a single condition
     */
    private evaluateCondition;
    /**
     * Get field value from context
     */
    private getFieldValue;
    /**
     * Find pattern matches
     */
    private findPatternMatches;
    /**
     * Get selection reason
     */
    private getSelectionReason;
    /**
     * Extract domain patterns from text
     */
    private extractDomainPatterns;
    /**
     * Load built-in templates
     */
    private loadBuiltInTemplates;
    /**
     * Get default template
     */
    private getDefaultTemplate;
    /**
     * Add custom template
     */
    addTemplate(template: MappingTemplate): void;
    /**
     * Remove template
     */
    removeTemplate(templateId: string): boolean;
    /**
     * Get all templates
     */
    getTemplates(): MappingTemplate[];
    /**
     * Clear patterns
     */
    clearPatterns(): void;
}
//# sourceMappingURL=template-selector.d.ts.map