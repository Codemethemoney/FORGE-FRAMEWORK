"use strict";
/**
 * @fileoverview Mapping validator for task-contract validation
 * @module @forge/bmad-mapper/validators
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MappingValidator = void 0;
const logger_1 = require("../utils/logger");
const joi_1 = __importDefault(require("joi"));
/**
 * Validates mappings between tasks and contracts
 */
class MappingValidator {
    constructor() {
        this.logger = (0, logger_1.createLogger)('MappingValidator');
        this.schemas = this.initializeSchemas();
    }
    /**
     * Validate mapping between task and contract
     */
    async validate(task, contract, context) {
        this.logger.debug('Validating mapping', {
            taskId: task.id,
            contractId: contract.id
        });
        const results = [];
        // Structural validation
        results.push(...await this.validateStructure(contract));
        // Semantic validation
        results.push(...await this.validateSemantics(task, contract));
        // Completeness validation
        results.push(...await this.validateCompleteness(task, contract));
        // Consistency validation
        results.push(...await this.validateConsistency(task, contract));
        // Context-specific validation
        if (context.mode === 'strict') {
            results.push(...await this.validateStrict(task, contract));
        }
        return results;
    }
    /**
     * Validate contract structure
     */
    async validateStructure(contract) {
        const results = [];
        // Validate against schema
        const schema = this.schemas.get('contract');
        if (schema) {
            const validation = schema.validate(contract, { abortEarly: false });
            if (validation.error) {
                for (const detail of validation.error.details) {
                    results.push({
                        field: detail.path.join('.'),
                        valid: false,
                        validator: 'structure',
                        errors: [detail.message],
                        warnings: [],
                        severity: 'error'
                    });
                }
            }
            else {
                results.push({
                    field: 'structure',
                    valid: true,
                    validator: 'structure',
                    errors: [],
                    warnings: [],
                    severity: 'info'
                });
            }
        }
        // Check required fields
        const requiredFields = ['id', 'intent', 'scope', 'validation'];
        for (const field of requiredFields) {
            const value = contract[field];
            results.push({
                field,
                valid: value !== undefined && value !== null,
                validator: 'required',
                errors: value ? [] : [`${field} is required`],
                warnings: [],
                severity: 'error'
            });
        }
        return results;
    }
    /**
     * Validate semantic correctness
     */
    async validateSemantics(task, contract) {
        const results = [];
        // Validate intent alignment
        if (contract.intent) {
            const intentValid = this.validateIntentAlignment(task, contract);
            results.push({
                field: 'intent',
                valid: intentValid,
                validator: 'semantics',
                errors: intentValid ? [] : ['Intent does not align with task'],
                warnings: [],
                severity: 'error'
            });
        }
        // Validate scope alignment
        if (contract.scope) {
            const scopeValid = this.validateScopeAlignment(task, contract);
            results.push({
                field: 'scope',
                valid: scopeValid,
                validator: 'semantics',
                errors: scopeValid ? [] : ['Scope does not match task boundaries'],
                warnings: scopeValid ? [] : ['Scope may be too broad'],
                severity: 'warning'
            });
        }
        // Validate complexity mapping
        const complexityValid = this.validateComplexityMapping(task, contract);
        results.push({
            field: 'complexity',
            valid: complexityValid,
            validator: 'semantics',
            errors: complexityValid ? [] : ['Contract complexity mismatch'],
            warnings: [],
            severity: 'warning'
        });
        return results;
    }
    /**
     * Validate completeness of mapping
     */
    async validateCompleteness(task, contract) {
        const results = [];
        // Check if all task requirements are covered
        const requirementsCovered = this.checkRequirementsCoverage(task, contract);
        results.push({
            field: 'requirements',
            valid: requirementsCovered.allCovered,
            validator: 'completeness',
            errors: requirementsCovered.missing.map(r => `Missing requirement: ${r}`),
            warnings: [],
            severity: 'error'
        });
        // Check if acceptance criteria are defined
        const acceptanceDefined = contract.acceptance?.criteria?.length > 0;
        results.push({
            field: 'acceptance',
            valid: acceptanceDefined,
            validator: 'completeness',
            errors: acceptanceDefined ? [] : ['No acceptance criteria defined'],
            warnings: [],
            severity: 'error'
        });
        // Check if validation is specified
        const validationDefined = contract.validation?.validators?.length > 0;
        results.push({
            field: 'validation',
            valid: validationDefined,
            validator: 'completeness',
            errors: validationDefined ? [] : ['No validators specified'],
            warnings: [],
            severity: 'warning'
        });
        return results;
    }
    /**
     * Validate consistency between task and contract
     */
    async validateConsistency(task, contract) {
        const results = [];
        // Check ID consistency
        const idConsistent = contract.metadata?.taskId === task.id;
        results.push({
            field: 'id_mapping',
            valid: idConsistent,
            validator: 'consistency',
            errors: idConsistent ? [] : ['Task ID mismatch in contract'],
            warnings: [],
            severity: 'error'
        });
        // Check dependency consistency
        const depConsistent = this.validateDependencyConsistency(task, contract);
        results.push({
            field: 'dependencies',
            valid: depConsistent,
            validator: 'consistency',
            errors: depConsistent ? [] : ['Dependency mismatch'],
            warnings: [],
            severity: 'warning'
        });
        // Check metadata consistency
        const metaConsistent = this.validateMetadataConsistency(task, contract);
        results.push({
            field: 'metadata',
            valid: metaConsistent,
            validator: 'consistency',
            errors: metaConsistent ? [] : ['Metadata inconsistency'],
            warnings: [],
            severity: 'info'
        });
        return results;
    }
    /**
     * Strict validation for high-assurance mode
     */
    async validateStrict(task, contract) {
        const results = [];
        // All fields must be mapped
        const taskFields = Object.keys(task);
        const contractFields = new Set(this.extractContractFields(contract));
        const unmappedFields = taskFields.filter(f => !this.isFieldMapped(f, contractFields));
        results.push({
            field: 'field_mapping',
            valid: unmappedFields.length === 0,
            validator: 'strict',
            errors: unmappedFields.map(f => `Unmapped field: ${f}`),
            warnings: [],
            severity: 'error'
        });
        // No ambiguity allowed
        const ambiguityCheck = this.checkForAmbiguity(contract);
        results.push({
            field: 'ambiguity',
            valid: !ambiguityCheck.hasAmbiguity,
            validator: 'strict',
            errors: ambiguityCheck.ambiguities,
            warnings: [],
            severity: 'error'
        });
        // Traceability required
        const hasTraceability = contract.metadata?.traceability !== undefined;
        results.push({
            field: 'traceability',
            valid: hasTraceability,
            validator: 'strict',
            errors: hasTraceability ? [] : ['Traceability information missing'],
            warnings: [],
            severity: 'error'
        });
        return results;
    }
    /**
     * Validate intent alignment
     */
    validateIntentAlignment(task, contract) {
        if (!contract.intent?.primary) {
            return false;
        }
        const taskIntent = task.name.toLowerCase();
        const contractIntent = contract.intent.primary.toLowerCase();
        // Check for semantic similarity
        return this.calculateSimilarity(taskIntent, contractIntent) > 0.6;
    }
    /**
     * Validate scope alignment
     */
    validateScopeAlignment(task, contract) {
        if (!contract.scope) {
            return false;
        }
        // Check if scope boundaries are reasonable for task complexity
        const boundaries = contract.scope.boundaries?.length || 0;
        const expectedBoundaries = task.complexity * 2;
        return Math.abs(boundaries - expectedBoundaries) <= 3;
    }
    /**
     * Validate complexity mapping
     */
    validateComplexityMapping(task, contract) {
        const contractComplexity = this.estimateContractComplexity(contract);
        return Math.abs(task.complexity - contractComplexity) <= 1;
    }
    /**
     * Check requirements coverage
     */
    checkRequirementsCoverage(task, contract) {
        const missing = [];
        // Check if task validation criteria are in contract
        if (task.validation?.criteria) {
            for (const criterion of task.validation.criteria) {
                const criterionName = criterion.name || criterion.description;
                const inContract = contract.acceptance?.criteria?.some(c => c.includes(criterionName));
                if (!inContract) {
                    missing.push(criterionName);
                }
            }
        }
        return {
            allCovered: missing.length === 0,
            missing
        };
    }
    /**
     * Validate dependency consistency
     */
    validateDependencyConsistency(task, contract) {
        const taskDeps = new Set(task.dependencies || []);
        const contractDeps = new Set(contract.dependencies || []);
        // All task dependencies should be in contract
        for (const dep of taskDeps) {
            if (!contractDeps.has(dep)) {
                return false;
            }
        }
        return true;
    }
    /**
     * Validate metadata consistency
     */
    validateMetadataConsistency(task, contract) {
        if (!task.metadata || !contract.metadata) {
            return true; // No metadata to validate
        }
        // Check critical metadata fields
        const criticalFields = ['priority', 'deadline', 'owner'];
        for (const field of criticalFields) {
            if (task.metadata[field] &&
                task.metadata[field] !== contract.metadata[field]) {
                return false;
            }
        }
        return true;
    }
    /**
     * Extract all fields from contract
     */
    extractContractFields(contract) {
        const fields = [];
        const extract = (obj, prefix = '') => {
            for (const key in obj) {
                const fullKey = prefix ? `${prefix}.${key}` : key;
                fields.push(fullKey);
                if (typeof obj[key] === 'object' && obj[key] !== null) {
                    extract(obj[key], fullKey);
                }
            }
        };
        extract(contract);
        return fields;
    }
    /**
     * Check if field is mapped
     */
    isFieldMapped(field, contractFields) {
        // Direct mapping
        if (contractFields.has(field)) {
            return true;
        }
        // Check for renamed/transformed fields
        const mappingRules = {
            'name': ['intent.primary', 'title'],
            'description': ['intent.description', 'scope.context'],
            'type': ['metadata.taskType', 'category'],
            'complexity': ['metadata.complexity', 'metadata.taskComplexity'],
            'dependencies': ['dependencies', 'scope.dependencies']
        };
        const possibleMappings = mappingRules[field] || [];
        return possibleMappings.some(m => contractFields.has(m));
    }
    /**
     * Check for ambiguity in contract
     */
    checkForAmbiguity(contract) {
        const ambiguities = [];
        const ambiguousTerms = [
            'maybe', 'possibly', 'might', 'could', 'sometime',
            'eventually', 'roughly', 'approximately', 'unclear'
        ];
        const checkText = (text, field) => {
            if (!text)
                return;
            const lowerText = text.toLowerCase();
            for (const term of ambiguousTerms) {
                if (lowerText.includes(term)) {
                    ambiguities.push(`Ambiguous term "${term}" in ${field}`);
                }
            }
        };
        // Check various fields
        checkText(contract.intent?.primary || '', 'intent');
        checkText(contract.intent?.description || '', 'description');
        for (const boundary of contract.scope?.boundaries || []) {
            checkText(boundary, 'scope.boundaries');
        }
        return {
            hasAmbiguity: ambiguities.length > 0,
            ambiguities
        };
    }
    /**
     * Calculate similarity between two strings
     */
    calculateSimilarity(str1, str2) {
        const words1 = new Set(str1.split(/\s+/));
        const words2 = new Set(str2.split(/\s+/));
        const intersection = new Set([...words1].filter(x => words2.has(x)));
        const union = new Set([...words1, ...words2]);
        return intersection.size / union.size;
    }
    /**
     * Estimate contract complexity
     */
    estimateContractComplexity(contract) {
        let complexity = 1;
        // Factor in scope size
        const boundaries = contract.scope?.boundaries?.length || 0;
        complexity += Math.floor(boundaries / 3);
        // Factor in requirements
        const requirements = contract.acceptance?.criteria?.length || 0;
        complexity += Math.floor(requirements / 5);
        // Factor in dependencies
        const dependencies = contract.dependencies?.length || 0;
        complexity += Math.floor(dependencies / 2);
        return Math.min(5, Math.max(1, complexity));
    }
    /**
     * Initialize validation schemas
     */
    initializeSchemas() {
        const schemas = new Map();
        // Contract schema
        schemas.set('contract', joi_1.default.object({
            id: joi_1.default.string().required(),
            version: joi_1.default.string().required(),
            intent: joi_1.default.object({
                primary: joi_1.default.string().required(),
                description: joi_1.default.string(),
                category: joi_1.default.string()
            }).required(),
            scope: joi_1.default.object({
                boundaries: joi_1.default.array().items(joi_1.default.string()),
                inclusions: joi_1.default.array().items(joi_1.default.string()),
                exclusions: joi_1.default.array().items(joi_1.default.string()),
                dependencies: joi_1.default.array().items(joi_1.default.string())
            }),
            acceptance: joi_1.default.object({
                criteria: joi_1.default.array().items(joi_1.default.string())
            }),
            validation: joi_1.default.object({
                required: joi_1.default.boolean(),
                validators: joi_1.default.array().items(joi_1.default.string())
            }),
            metadata: joi_1.default.object()
        }));
        return schemas;
    }
}
exports.MappingValidator = MappingValidator;
//# sourceMappingURL=mapping-validator.js.map