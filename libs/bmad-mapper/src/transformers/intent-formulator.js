"use strict";
/**
 * @fileoverview Intent formulator for contract generation
 * @module @forge/bmad-mapper/transformers
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.IntentFormulator = void 0;
const logger_1 = require("../utils/logger");
/**
 * Formulates intent from tasks and requirements
 */
class IntentFormulator {
    constructor() {
        this.logger = (0, logger_1.createLogger)('IntentFormulator');
    }
    /**
     * Formulate intent from task and requirements
     */
    formulate(task, requirements) {
        this.logger.debug('Formulating intent', { taskId: task.id });
        const intent = {
            primary: this.extractPrimaryIntent(task, requirements),
            secondary: this.extractSecondaryIntents(task, requirements),
            context: this.buildContext(task, requirements),
            goals: this.extractGoals(task, requirements),
            constraints: this.extractConstraints(task, requirements)
        };
        return intent;
    }
    /**
     * Extract primary intent
     */
    extractPrimaryIntent(task, requirements) {
        // Priority: task name > first functional requirement > description
        if (task.name && task.name.length > 0) {
            return this.formatIntent(task.name);
        }
        if (requirements.functional.length > 0) {
            return this.formatIntent(requirements.functional[0]);
        }
        if (task.description) {
            const firstSentence = task.description.split(/[.!?]/)[0];
            return this.formatIntent(firstSentence);
        }
        return 'Execute task';
    }
    /**
     * Extract secondary intents
     */
    extractSecondaryIntents(task, requirements) {
        const secondary = [];
        // Add remaining functional requirements
        if (requirements.functional.length > 1) {
            secondary.push(...requirements.functional.slice(1, 4).map(r => this.formatIntent(r)));
        }
        // Add important non-functional requirements
        const importantNF = requirements.nonFunctional
            .filter(nf => this.isImportantNFR(nf))
            .slice(0, 2)
            .map(nf => this.formatIntent(nf));
        secondary.push(...importantNF);
        return secondary;
    }
    /**
     * Build context description
     */
    buildContext(task, requirements) {
        const contextParts = [];
        // Add task type context
        if (task.type) {
            contextParts.push(`Task type: ${task.type}`);
        }
        // Add complexity context
        contextParts.push(`Complexity: ${this.getComplexityLabel(task.complexity)}`);
        // Add dependency context
        if (task.dependencies && task.dependencies.length > 0) {
            contextParts.push(`Dependencies: ${task.dependencies.length} tasks`);
        }
        // Add requirement context
        const totalReqs = requirements.functional.length +
            requirements.nonFunctional.length;
        if (totalReqs > 0) {
            contextParts.push(`Requirements: ${totalReqs} identified`);
        }
        return contextParts.join('. ');
    }
    /**
     * Extract goals from requirements
     */
    extractGoals(task, requirements) {
        const goals = [];
        // Extract goals from acceptance criteria
        for (const criterion of requirements.acceptanceCriteria.slice(0, 5)) {
            const goal = this.extractGoalFromCriterion(criterion);
            if (goal) {
                goals.push(goal);
            }
        }
        // Add default goals based on task type
        if (task.type === 'feature') {
            goals.push('Deliver functional feature');
            goals.push('Ensure backward compatibility');
        }
        else if (task.type === 'bugfix') {
            goals.push('Fix identified issue');
            goals.push('Prevent regression');
        }
        else if (task.type === 'refactor') {
            goals.push('Improve code quality');
            goals.push('Maintain functionality');
        }
        return [...new Set(goals)]; // Remove duplicates
    }
    /**
     * Extract constraints
     */
    extractConstraints(task, requirements) {
        const constraints = [];
        // Add explicit constraints
        constraints.push(...requirements.constraints);
        // Add complexity-based constraints
        if (task.complexity >= 4) {
            constraints.push('Requires senior developer review');
            constraints.push('Must include comprehensive testing');
        }
        // Add time constraints if present
        if (task.metadata?.deadline) {
            constraints.push(`Must complete by ${new Date(task.metadata.deadline).toISOString()}`);
        }
        // Add dependency constraints
        if (task.dependencies && task.dependencies.length > 0) {
            constraints.push(`Blocked by ${task.dependencies.length} dependencies`);
        }
        return constraints;
    }
    /**
     * Format intent string
     */
    formatIntent(text) {
        if (!text)
            return '';
        // Clean and format
        let formatted = text.trim();
        // Remove common prefixes
        formatted = formatted.replace(/^(must|should|shall|will)\s+/i, '');
        // Capitalize first letter
        formatted = formatted.charAt(0).toUpperCase() + formatted.slice(1);
        // Remove trailing punctuation
        formatted = formatted.replace(/[.!?]+$/, '');
        return formatted;
    }
    /**
     * Check if NFR is important
     */
    isImportantNFR(nfr) {
        const importantKeywords = [
            'critical', 'essential', 'mandatory', 'required',
            'security', 'performance', 'compliance', 'legal'
        ];
        const lowerNFR = nfr.toLowerCase();
        return importantKeywords.some(keyword => lowerNFR.includes(keyword));
    }
    /**
     * Get complexity label
     */
    getComplexityLabel(complexity) {
        const labels = {
            1: 'Trivial',
            2: 'Simple',
            3: 'Moderate',
            4: 'Complex',
            5: 'Epic'
        };
        return labels[complexity] || 'Unknown';
    }
    /**
     * Extract goal from acceptance criterion
     */
    extractGoalFromCriterion(criterion) {
        // Look for THEN clause in BDD format
        const thenMatch = criterion.match(/THEN\s+(.+?)(?:\.|$)/i);
        if (thenMatch) {
            return this.formatIntent(thenMatch[1]);
        }
        // Look for outcome patterns
        const outcomeMatch = criterion.match(/(?:must|should|will)\s+(.+?)(?:\.|$)/i);
        if (outcomeMatch) {
            return this.formatIntent(outcomeMatch[1]);
        }
        return null;
    }
}
exports.IntentFormulator = IntentFormulator;
//# sourceMappingURL=intent-formulator.js.map