/**
 * Contract Parser
 * Parses and validates US-A contracts from JSON and YAML formats
 */

import * as yaml from 'js-yaml';
import Ajv, { ErrorObject } from 'ajv';
import addFormats from 'ajv-formats';
import { USAContract } from '../types/contract.types';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Parser error with enhanced details
 */
export class ContractParseError extends Error {
  public readonly line?: number;
  public readonly column?: number;
  public readonly path?: string;
  public readonly details?: any;

  constructor(
    message: string,
    options?: {
      line?: number;
      column?: number;
      path?: string;
      details?: any;
    }
  ) {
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
  toString(): string {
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
export class ContractParser {
  private ajv: Ajv;
  private validator: any;
  private jsonSchema: any;
  private options: Required<ParserOptions>;

  constructor(options: ParserOptions = {}) {
    this.options = {
      validate: options.validate ?? true,
      strict: options.strict ?? false,
      includeSourceMap: options.includeSourceMap ?? false,
      schemaPath: options.schemaPath ?? path.join(__dirname, '../../../../contracts/schemas/usa-contract.schema.json'),
      maxFileSize: options.maxFileSize ?? 10 * 1024 * 1024, // 10MB
    };

    // Initialize AJV
    this.ajv = new Ajv({
      allErrors: true,
      verbose: true,
      validateFormats: true,
      strict: false,
    });
    addFormats(this.ajv);

    // Load schema if validation is enabled
    if (this.options.validate) {
      this.loadSchema();
    }
  }

  /**
   * Load and compile JSON schema
   */
  private loadSchema(): void {
    try {
      const schemaContent = fs.readFileSync(this.options.schemaPath, 'utf-8');
      this.jsonSchema = JSON.parse(schemaContent);
      this.validator = this.ajv.compile(this.jsonSchema);
    } catch (error) {
      throw new ContractParseError(
        `Failed to load schema from ${this.options.schemaPath}: ${error instanceof Error ? error.message : 'Unknown error'}`,
        { path: this.options.schemaPath }
      );
    }
  }

  /**
   * Parse contract from string content
   */
  public async parse(content: string, format?: 'json' | 'yaml'): Promise<ParseResult> {
    const startTime = Date.now();
    
    // Check content size
    const contentSize = Buffer.byteLength(content, 'utf8');
    if (contentSize > this.options.maxFileSize) {
      throw new ContractParseError(
        `Content size (${contentSize} bytes) exceeds maximum allowed size (${this.options.maxFileSize} bytes)`
      );
    }

    // Auto-detect format if not specified
    const detectedFormat = format || this.detectFormat(content);
    
    let contract: any;
    let parseTime: number;
    const warnings: ParseWarning[] = [];

    // Parse content
    try {
      const parseStart = Date.now();
      if (detectedFormat === 'yaml') {
        contract = this.parseYAML(content);
      } else {
        contract = this.parseJSON(content);
      }
      parseTime = Date.now() - parseStart;
    } catch (error) {
      if (error instanceof ContractParseError) {
        throw error;
      }
      throw new ContractParseError(
        `Failed to parse ${detectedFormat.toUpperCase()}: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }

    // Validate against schema
    let validationTime = 0;
    if (this.options.validate) {
      const validationStart = Date.now();
      const validationResult = await this.validateContract(contract);
      validationTime = Date.now() - validationStart;
      
      if (!validationResult.valid) {
        if (this.options.strict || validationResult.errors.some(e => e.severity === 'error')) {
          throw new ContractParseError(
            'Contract validation failed',
            { details: validationResult.errors }
          );
        } else {
          warnings.push(...validationResult.errors.map(e => ({
            message: e.message,
            path: e.path,
            severity: 'warning' as const,
          })));
        }
      }
      
      warnings.push(...validationResult.warnings);
    }

    // Check for deprecated fields or patterns
    warnings.push(...this.checkDeprecations(contract));

    const totalTime = Date.now() - startTime;

    return {
      contract: contract as USAContract,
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
  public parseYAML(content: string): any {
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
    } catch (error) {
      if (error instanceof yaml.YAMLException) {
        const mark = error.mark;
        throw new ContractParseError(
          error.message,
          {
            line: mark?.line !== undefined ? mark.line + 1 : undefined,
            column: mark?.column !== undefined ? mark.column + 1 : undefined,
          }
        );
      }
      throw error;
    }
  }

  /**
   * Parse JSON content
   */
  public parseJSON(content: string): any {
    try {
      return JSON.parse(content);
    } catch (error) {
      if (error instanceof SyntaxError) {
        // Try to extract line number from error message
        const match = error.message.match(/position (\d+)/);
        const position = match ? parseInt(match[1], 10) : undefined;
        
        let line: number | undefined;
        let column: number | undefined;
        
        if (position !== undefined) {
          const lines = content.substring(0, position).split('\n');
          line = lines.length;
          column = lines[lines.length - 1].length + 1;
        }
        
        throw new ContractParseError(
          error.message,
          { line, column }
        );
      }
      throw error;
    }
  }

  /**
   * Parse from file
   */
  public async parseFile(filePath: string): Promise<ParseResult> {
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
    } catch (error) {
      if (error instanceof ContractParseError) {
        error.path = filePath;
        throw error;
      }
      throw new ContractParseError(
        `Failed to read file: ${error instanceof Error ? error.message : 'Unknown error'}`,
        { path: filePath }
      );
    }
  }

  /**
   * Validate contract against schema
   */
  private async validateContract(contract: any): Promise<{
    valid: boolean;
    errors: Array<{ message: string; path?: string; severity: 'error' | 'warning' }>;
    warnings: ParseWarning[];
  }> {
    const warnings: ParseWarning[] = [];
    const errors: Array<{ message: string; path?: string; severity: 'error' | 'warning' }> = [];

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
  private formatValidationErrors(errors: ErrorObject[]): Array<{
    message: string;
    path?: string;
    severity: 'error' | 'warning';
  }> {
    return errors.map(error => {
      const path = error.instancePath || error.schemaPath;
      let message = error.message || 'Validation failed';
      
      // Enhance error messages
      if (error.keyword === 'required') {
        const missingProperty = (error.params as any).missingProperty;
        message = `Missing required field: ${missingProperty}`;
      } else if (error.keyword === 'enum') {
        const allowedValues = (error.params as any).allowedValues;
        message = `Invalid value. Must be one of: ${allowedValues.join(', ')}`;
      } else if (error.keyword === 'pattern') {
        message = `Invalid format for ${path}`;
      } else if (error.keyword === 'minLength' || error.keyword === 'maxLength') {
        const limit = (error.params as any).limit;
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
  private validateSemantics(contract: any): {
    errors: Array<{ message: string; path?: string; severity: 'error' | 'warning' }>;
    warnings: ParseWarning[];
  } {
    const errors: Array<{ message: string; path?: string; severity: 'error' | 'warning' }> = [];
    const warnings: ParseWarning[] = [];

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
      const criteriaIds = new Set(contract.acceptanceCriteria.map((c: any) => c.id));
      
      contract.acceptanceCriteria.forEach((criterion: any) => {
        if (criterion.dependsOn) {
          criterion.dependsOn.forEach((depId: string) => {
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
      contract.scope.included.patterns.forEach((pattern: string, index: number) => {
        try {
          new RegExp(pattern.replace(/\*/g, '.*'));
        } catch {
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
  private checkDeprecations(contract: any): ParseWarning[] {
    const warnings: ParseWarning[] = [];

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
  private detectFormat(content: string): 'json' | 'yaml' {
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
  public toJSON(contract: USAContract, pretty = true): string {
    return JSON.stringify(contract, null, pretty ? 2 : undefined);
  }

  /**
   * Convert contract to YAML string
   */
  public toYAML(contract: USAContract): string {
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
  public validate(contract: any): {
    valid: boolean;
    errors: Array<{ message: string; path?: string; severity: 'error' | 'warning' }>;
  } {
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
  public getSchemaInfo(): {
    version: string;
    id: string;
    description: string;
  } {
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
