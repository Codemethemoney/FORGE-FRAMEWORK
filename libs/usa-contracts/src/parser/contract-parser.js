"use strict";
/**
 * Contract Parser
 * Parses and validates US-A contracts from JSON and YAML formats
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ContractParser = exports.ContractParseError = void 0;
const yaml = __importStar(require("js-yaml"));
const ajv_1 = __importDefault(require("ajv"));
const ajv_formats_1 = __importDefault(require("ajv-formats"));
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
/**
 * Parser error with enhanced details
 */
class ContractParseError extends Error {
    line;
    column;
    path;
    details;
    constructor(message, options) {
        super(message);
        this.name = 'ContractParseError';
        this.line = options?.line;
        this.column = options?.column;
        this.path = options?.path;
        this.details = options?.details;
    }
    /**
     * Format error for display
     */
    toString() {
        let result = `${this.name}: ${this.message}`;
        if (this.line !== undefined) {
            result += ` (line ${this.line}`;
            if (this.column !== undefined) {
                result += `:${this.column}`;
            }
            result += ')';
        }
        if (this.path) {
            result += ` in ${this.path}`;
        }
        return result;
    }
}
exports.ContractParseError = ContractParseError;
/**
 * Contract Parser Class
 * Handles parsing and validation of US-A contracts
 */
class ContractParser {
    ajv;
    validator;
    jsonSchema;
    options;
    constructor(options = {}) {
        this.options = {
            validate: options.validate ?? true,
            strict: options.strict ?? false,
            includeSourceMap: options.includeSourceMap ?? false,
            schemaPath: options.schemaPath ?? path.join(__dirname, '../../../../contracts/schemas/usa-contract.schema.json'),
            maxFileSize: options.maxFileSize ?? 10 * 1024 * 1024, // 10MB
        };
        // Initialize AJV
        this.ajv = new ajv_1.default({
            allErrors: true,
            verbose: true,
            validateFormats: true,
            strict: false,
        });
        (0, ajv_formats_1.default)(this.ajv);
        // Load schema if validation is enabled
        if (this.options.validate) {
            this.loadSchema();
        }
    }
    /**
     * Load and compile JSON schema
     */
    loadSchema() {
        try {
            const schemaContent = fs.readFileSync(this.options.schemaPath, 'utf-8');
            this.jsonSchema = JSON.parse(schemaContent);
            this.validator = this.ajv.compile(this.jsonSchema);
        }
        catch (error) {
            throw new ContractParseError(`Failed to load schema from ${this.options.schemaPath}: ${error instanceof Error ? error.message : 'Unknown error'}`, { path: this.options.schemaPath });
        }
    }
    /**
     * Parse contract from string content
     */
    async parse(content, format) {
        const startTime = Date.now();
        // Check content size
        const contentSize = Buffer.byteLength(content, 'utf8');
        if (contentSize > this.options.maxFileSize) {
            throw new ContractParseError(`Content size (${contentSize} bytes) exceeds maximum allowed size (${this.options.maxFileSize} bytes)`);
        }
        // Auto-detect format if not specified
        const detectedFormat = format || this.detectFormat(content);
        let contract;
        let parseTime;
        const warnings = [];
        // Parse content
        try {
            const parseStart = Date.now();
            if (detectedFormat === 'yaml') {
                contract = this.parseYAML(content);
            }
            else {
                contract = this.parseJSON(content);
            }
            parseTime = Date.now() - parseStart;
        }
        catch (error) {
            if (error instanceof ContractParseError) {
                throw error;
            }
            throw new ContractParseError(`Failed to parse ${detectedFormat.toUpperCase()}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
        // Validate against schema
        let validationTime = 0;
        if (this.options.validate) {
            const validationStart = Date.now();
            const validationResult = await this.validateContract(contract);
            validationTime = Date.now() - validationStart;
            if (!validationResult.valid) {
                if (this.options.strict || validationResult.errors.some(e => e.severity === 'error')) {
                    throw new ContractParseError('Contract validation failed', { details: validationResult.errors });
                }
                else {
                    warnings.push(...validationResult.errors.map(e => ({
                        message: e.message,
                        path: e.path,
                        severity: 'warning',
                    })));
                }
            }
            warnings.push(...validationResult.warnings);
        }
        // Check for deprecated fields or patterns
        warnings.push(...this.checkDeprecations(contract));
        const totalTime = Date.now() - startTime;
        return {
            contract: contract,
            warnings,
            metadata: {
                format: detectedFormat,
                parseTime,
                validationTime,
                fileSize: contentSize,
            },
        };
    }
    /**
     * Parse YAML content
     */
    parseYAML(content) {
        try {
            const doc = yaml.load(content, {
                filename: 'contract.yaml',
                onWarning: (warning) => {
                    console.warn('YAML Warning:', warning.message);
                },
            });
            if (!doc || typeof doc !== 'object') {
                throw new ContractParseError('Invalid YAML: expected object at root');
            }
            return doc;
        }
        catch (error) {
            if (error instanceof yaml.YAMLException) {
                const mark = error.mark;
                throw new ContractParseError(error.message, {
                    line: mark?.line !== undefined ? mark.line + 1 : undefined,
                    column: mark?.column !== undefined ? mark.column + 1 : undefined,
                });
            }
            throw error;
        }
    }
    /**
     * Parse JSON content
     */
    parseJSON(content) {
        try {
            return JSON.parse(content);
        }
        catch (error) {
            if (error instanceof SyntaxError) {
                // Try to extract line number from error message
                const match = error.message.match(/position (\d+)/);
                const position = match ? parseInt(match[1], 10) : undefined;
                let line;
                let column;
                if (position !== undefined) {
                    const lines = content.substring(0, position).split('\n');
                    line = lines.length;
                    column = lines[lines.length - 1].length + 1;
                }
                throw new ContractParseError(error.message, { line, column });
            }
            throw error;
        }
    }
    /**
     * Parse from file
     */
    async parseFile(filePath) {
        try {
            const content = fs.readFileSync(filePath, 'utf-8');
            const format = path.extname(filePath).toLowerCase() === '.yaml' ||
                path.extname(filePath).toLowerCase() === '.yml'
                ? 'yaml' : 'json';
            const result = await this.parse(content, format);
            // Add file path to any errors or warnings
            result.warnings.forEach(w => {
                if (!w.path) {
                    w.path = filePath;
                }
            });
            return result;
        }
        catch (error) {
            if (error instanceof ContractParseError) {
                error.path = filePath;
                throw error;
            }
            throw new ContractParseError(`Failed to read file: ${error instanceof Error ? error.message : 'Unknown error'}`, { path: filePath });
        }
    }
    /**
     * Validate contract against schema
     */
    async validateContract(contract) {
        const warnings = [];
        const errors = [];
        if (!this.validator) {
            warnings.push({
                message: 'Schema validator not initialized',
                severity: 'warning',
            });
            return { valid: true, errors, warnings };
        }
        const valid = this.validator(contract);
        if (!valid && this.validator.errors) {
            errors.push(...this.formatValidationErrors(this.validator.errors));
        }
        // Additional semantic validation
        const semanticIssues = this.validateSemantics(contract);
        errors.push(...semanticIssues.errors);
        warnings.push(...semanticIssues.warnings);
        return {
            valid: errors.length === 0,
            errors,
            warnings,
        };
    }
    /**
     * Format AJV validation errors
     */
    formatValidationErrors(errors) {
        return errors.map(error => {
            const path = error.instancePath || error.schemaPath;
            let message = error.message || 'Validation failed';
            // Enhance error messages
            if (error.keyword === 'required') {
                const missingProperty = error.params.missingProperty;
                message = `Missing required field: ${missingProperty}`;
            }
            else if (error.keyword === 'enum') {
                const allowedValues = error.params.allowedValues;
                message = `Invalid value. Must be one of: ${allowedValues.join(', ')}`;
            }
            else if (error.keyword === 'pattern') {
                message = `Invalid format for ${path}`;
            }
            else if (error.keyword === 'minLength' || error.keyword === 'maxLength') {
                const limit = error.params.limit;
                message = `${path} ${error.keyword === 'minLength' ? 'must be at least' : 'must not exceed'} ${limit} characters`;
            }
            return {
                message,
                path,
                severity: 'error',
            };
        });
    }
    /**
     * Validate semantic correctness beyond schema
     */
    validateSemantics(contract) {
        const errors = [];
        const warnings = [];
        // Check intent clarity
        if (contract.intent?.problem?.summary && contract.intent?.solution?.summary) {
            if (contract.intent.problem.summary.length > contract.intent.problem.description?.length) {
                warnings.push({
                    message: 'Problem summary is longer than description',
                    path: 'intent.problem',
                    severity: 'warning',
                });
            }
        }
        // Check acceptance criteria dependencies
        if (Array.isArray(contract.acceptanceCriteria)) {
            const criteriaIds = new Set(contract.acceptanceCriteria.map((c) => c.id));
            contract.acceptanceCriteria.forEach((criterion) => {
                if (criterion.dependsOn) {
                    criterion.dependsOn.forEach((depId) => {
                        if (!criteriaIds.has(depId)) {
                            errors.push({
                                message: `Acceptance criterion '${criterion.id}' depends on non-existent criterion '${depId}'`,
                                path: `acceptanceCriteria.${criterion.id}.dependsOn`,
                                severity: 'error',
                            });
                        }
                    });
                }
                // Check weight values
                if (criterion.weight !== undefined && (criterion.weight < 0 || criterion.weight > 100)) {
                    errors.push({
                        message: `Invalid weight ${criterion.weight} for criterion '${criterion.id}'. Must be between 0 and 100`,
                        path: `acceptanceCriteria.${criterion.id}.weight`,
                        severity: 'error',
                    });
                }
            });
        }
        // Check scope patterns
        if (contract.scope?.included?.patterns) {
            contract.scope.included.patterns.forEach((pattern, index) => {
                try {
                    new RegExp(pattern.replace(/\*/g, '.*'));
                }
                catch {
                    warnings.push({
                        message: `Invalid glob pattern: ${pattern}`,
                        path: `scope.included.patterns[${index}]`,
                        severity: 'warning',
                    });
                }
            });
        }
        // Check compliance thresholds
        if (contract.compliance?.coverage) {
            const coverage = contract.compliance.coverage;
            ['statements', 'branches', 'functions', 'lines'].forEach(key => {
                if (coverage[key] !== undefined) {
                    if (coverage[key] < 0 || coverage[key] > 100) {
                        errors.push({
                            message: `Invalid coverage threshold for ${key}: ${coverage[key]}`,
                            path: `compliance.coverage.${key}`,
                            severity: 'error',
                        });
                    }
                }
            });
        }
        // Check rollback configuration
        if (contract.execution?.rollback?.enabled && !contract.execution.rollback.strategy) {
            warnings.push({
                message: 'Rollback enabled but no strategy specified',
                path: 'execution.rollback',
                severity: 'warning',
            });
        }
        return { errors, warnings };
    }
    /**
     * Check for deprecated fields or patterns
     */
    checkDeprecations(contract) {
        const warnings = [];
        // Add deprecation checks here as schema evolves
        // Example:
        // if (contract.oldField) {
        //   warnings.push({
        //     message: 'Field "oldField" is deprecated, use "newField" instead',
        //     path: 'oldField',
        //     severity: 'warning',
        //   });
        // }
        return warnings;
    }
    /**
     * Detect format from content
     */
    detectFormat(content) {
        const trimmed = content.trim();
        // Check for JSON indicators
        if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
            return 'json';
        }
        // Check for YAML indicators
        if (trimmed.startsWith('---') ||
            trimmed.includes('\n  ') ||
            trimmed.includes('\n- ') ||
            trimmed.match(/^[a-zA-Z_][a-zA-Z0-9_]*:/m)) {
            return 'yaml';
        }
        // Default to JSON
        return 'json';
    }
    /**
     * Convert contract to JSON string
     */
    toJSON(contract, pretty = true) {
        return JSON.stringify(contract, null, pretty ? 2 : undefined);
    }
    /**
     * Convert contract to YAML string
     */
    toYAML(contract) {
        return yaml.dump(contract, {
            indent: 2,
            lineWidth: 120,
            noRefs: true,
            sortKeys: false,
        });
    }
    /**
     * Validate a contract object directly
     */
    validate(contract) {
        if (!this.validator) {
            throw new Error('Validator not initialized. Enable validation in parser options.');
        }
        const valid = this.validator(contract);
        const errors = valid ? [] : this.formatValidationErrors(this.validator.errors || []);
        return { valid, errors };
    }
    /**
     * Get schema information
     */
    getSchemaInfo() {
        if (!this.jsonSchema) {
            throw new Error('Schema not loaded');
        }
        return {
            version: this.jsonSchema.$schema || 'unknown',
            id: this.jsonSchema.$id || 'unknown',
            description: this.jsonSchema.description || 'US-A Contract Schema',
        };
    }
}
exports.ContractParser = ContractParser;
//# sourceMappingURL=contract-parser.js.map