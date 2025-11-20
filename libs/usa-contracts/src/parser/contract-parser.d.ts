/**
 * Contract Parser
 * Parses and validates US-A contracts from JSON and YAML formats
 */
import { USAContract } from '../types/contract.types';
/**
 * Parser error with enhanced details
 */
export declare class ContractParseError extends Error {
    readonly line?: number;
    readonly column?: number;
    readonly path?: string;
    readonly details?: any;
    constructor(message: string, options?: {
        line?: number;
        column?: number;
        path?: string;
        details?: any;
    });
    /**
     * Format error for display
     */
    toString(): string;
}
/**
 * Parse result with contract and any warnings
 */
export interface ParseResult {
    contract: USAContract;
    warnings: ParseWarning[];
    metadata: {
        format: 'json' | 'yaml';
        parseTime: number;
        validationTime: number;
        fileSize?: number;
    };
}
/**
 * Parse warning for non-fatal issues
 */
export interface ParseWarning {
    message: string;
    path?: string;
    line?: number;
    severity: 'info' | 'warning';
}
/**
 * Parser configuration options
 */
export interface ParserOptions {
    /** Validate against schema (default: true) */
    validate?: boolean;
    /** Strict mode - fail on warnings (default: false) */
    strict?: boolean;
    /** Include source mapping (default: false) */
    includeSourceMap?: boolean;
    /** Custom schema path */
    schemaPath?: string;
    /** Maximum file size in bytes (default: 10MB) */
    maxFileSize?: number;
}
/**
 * Contract Parser Class
 * Handles parsing and validation of US-A contracts
 */
export declare class ContractParser {
    private ajv;
    private validator;
    private jsonSchema;
    private options;
    constructor(options?: ParserOptions);
    /**
     * Load and compile JSON schema
     */
    private loadSchema;
    /**
     * Parse contract from string content
     */
    parse(content: string, format?: 'json' | 'yaml'): Promise<ParseResult>;
    /**
     * Parse YAML content
     */
    parseYAML(content: string): any;
    /**
     * Parse JSON content
     */
    parseJSON(content: string): any;
    /**
     * Parse from file
     */
    parseFile(filePath: string): Promise<ParseResult>;
    /**
     * Validate contract against schema
     */
    private validateContract;
    /**
     * Format AJV validation errors
     */
    private formatValidationErrors;
    /**
     * Validate semantic correctness beyond schema
     */
    private validateSemantics;
    /**
     * Check for deprecated fields or patterns
     */
    private checkDeprecations;
    /**
     * Detect format from content
     */
    private detectFormat;
    /**
     * Convert contract to JSON string
     */
    toJSON(contract: USAContract, pretty?: boolean): string;
    /**
     * Convert contract to YAML string
     */
    toYAML(contract: USAContract): string;
    /**
     * Validate a contract object directly
     */
    validate(contract: any): {
        valid: boolean;
        errors: Array<{
            message: string;
            path?: string;
            severity: 'error' | 'warning';
        }>;
    };
    /**
     * Get schema information
     */
    getSchemaInfo(): {
        version: string;
        id: string;
        description: string;
    };
}
//# sourceMappingURL=contract-parser.d.ts.map