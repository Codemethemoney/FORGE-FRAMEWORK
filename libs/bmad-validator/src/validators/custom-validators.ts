/**
 * @fileoverview Custom validators for B-Mad Validator
 * @module @forge/bmad-validator/validators
 */

import { ValidationResult, ValidationContext } from '../types';
import { BMadValidationError, SchemaValidationError } from '../errors/error-handlers';

/**
 * Base validator interface
 */
export interface Validator<T = any> {
  name: string;
  validate(value: T, context?: ValidationContext): Promise<ValidationResult>;
  isApplicable?(value: any): boolean;
}

/**
 * Abstract base validator class
 */
export abstract class BaseValidator<T = any> implements Validator<T> {
  abstract name: string;
  
  abstract validate(value: T, context?: ValidationContext): Promise<ValidationResult>;
  
  isApplicable(value: any): boolean {
    return true;
  }
  
  protected createSuccessResult(message?: string): ValidationResult {
    return {
      valid: true,
      errors: [],
      warnings: [],
      metadata: {
        validatorName: this.name,
        timestamp: new Date().toISOString()
      },
      message
    };
  }
  
  protected createErrorResult(errors: BMadValidationError[], warnings: BMadValidationError[] = []): ValidationResult {
    return {
      valid: false,
      errors,
      warnings,
      metadata: {
        validatorName: this.name,
        timestamp: new Date().toISOString()
      }
    };
  }
}

/**
 * Email validator
 */
export class EmailValidator extends BaseValidator<string> {
  name = 'EmailValidator';
  private emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  private disposableEmailDomains = new Set([
    'tempmail.com', 'throwaway.email', 'guerrillamail.com',
    'mailinator.com', '10minutemail.com'
  ]);
  
  async validate(value: string, context?: ValidationContext): Promise<ValidationResult> {
    const errors: BMadValidationError[] = [];
    const warnings: BMadValidationError[] = [];
    
    // Check format
    if (!this.emailRegex.test(value)) {
      errors.push(new BMadValidationError(
        `Invalid email format: ${value}`,
        'INVALID_EMAIL_FORMAT',
        'error'
      ));
    }
    
    // Check for disposable email
    const domain = value.split('@')[1];
    if (domain && this.disposableEmailDomains.has(domain)) {
      warnings.push(new BMadValidationError(
        `Disposable email address detected: ${domain}`,
        'DISPOSABLE_EMAIL',
        'warning'
      ));
    }
    
    // Check length
    if (value.length > 254) {
      errors.push(new BMadValidationError(
        'Email address exceeds maximum length of 254 characters',
        'EMAIL_TOO_LONG',
        'error'
      ));
    }
    
    return errors.length > 0 
      ? this.createErrorResult(errors, warnings)
      : this.createSuccessResult('Valid email address');
  }
  
  isApplicable(value: any): boolean {
    return typeof value === 'string';
  }
}

/**
 * URL validator
 */
export class URLValidator extends BaseValidator<string> {
  name = 'URLValidator';
  private allowedProtocols: Set<string>;
  private checkReachability: boolean;
  
  constructor(options: {
    allowedProtocols?: string[];
    checkReachability?: boolean;
  } = {}) {
    super();
    this.allowedProtocols = new Set(options.allowedProtocols || ['http:', 'https:']);
    this.checkReachability = options.checkReachability || false;
  }
  
  async validate(value: string, context?: ValidationContext): Promise<ValidationResult> {
    const errors: BMadValidationError[] = [];
    
    try {
      const url = new URL(value);
      
      // Check protocol
      if (!this.allowedProtocols.has(url.protocol)) {
        errors.push(new BMadValidationError(
          `Protocol ${url.protocol} is not allowed`,
          'INVALID_URL_PROTOCOL',
          'error'
        ));
      }
      
      // Check for localhost in production
      if (context?.environment === 'production' && 
          (url.hostname === 'localhost' || url.hostname === '127.0.0.1')) {
        errors.push(new BMadValidationError(
          'Localhost URLs are not allowed in production',
          'LOCALHOST_IN_PRODUCTION',
          'error'
        ));
      }
      
      // Check reachability if enabled
      if (this.checkReachability && errors.length === 0) {
        const isReachable = await this.checkURLReachability(value);
        if (!isReachable) {
          errors.push(new BMadValidationError(
            `URL is not reachable: ${value}`,
            'URL_NOT_REACHABLE',
            'warning'
          ));
        }
      }
    } catch (error) {
      errors.push(new BMadValidationError(
        `Invalid URL format: ${value}`,
        'INVALID_URL_FORMAT',
        'error'
      ));
    }
    
    return errors.length > 0 
      ? this.createErrorResult(errors)
      : this.createSuccessResult('Valid URL');
  }
  
  private async checkURLReachability(url: string): Promise<boolean> {
    try {
      const response = await fetch(url, { method: 'HEAD' });
      return response.ok;
    } catch {
      return false;
    }
  }
}

/**
 * Phone number validator
 */
export class PhoneValidator extends BaseValidator<string> {
  name = 'PhoneValidator';
  private countryCode?: string;
  private formats: Map<string, RegExp>;
  
  constructor(countryCode?: string) {
    super();
    this.countryCode = countryCode;
    this.formats = new Map([
      ['US', /^\+?1?[-.\s]?\(?[2-9]\d{2}\)?[-.\s]?\d{3}[-.\s]?\d{4}$/],
      ['UK', /^\+?44?[-.\s]?\(?0?\)?[-.\s]?[1-9]\d{1,4}[-.\s]?\d{3,4}[-.\s]?\d{3,4}$/],
      ['EU', /^\+?[1-9]\d{0,3}[-.\s]?\(?[1-9]\d{0,3}\)?[-.\s]?\d{1,14}$/]
    ]);
  }
  
  async validate(value: string, context?: ValidationContext): Promise<ValidationResult> {
    const errors: BMadValidationError[] = [];
    const cleanNumber = value.replace(/\D/g, '');
    
    // Check length
    if (cleanNumber.length < 10 || cleanNumber.length > 15) {
      errors.push(new BMadValidationError(
        'Phone number must be between 10 and 15 digits',
        'INVALID_PHONE_LENGTH',
        'error'
      ));
    }
    
    // Check format if country code specified
    if (this.countryCode) {
      const format = this.formats.get(this.countryCode);
      if (format && !format.test(value)) {
        errors.push(new BMadValidationError(
          `Invalid phone format for country: ${this.countryCode}`,
          'INVALID_PHONE_FORMAT',
          'error'
        ));
      }
    }
    
    return errors.length > 0 
      ? this.createErrorResult(errors)
      : this.createSuccessResult('Valid phone number');
  }
}

/**
 * Date range validator
 */
export class DateRangeValidator extends BaseValidator<{ start: Date; end: Date }> {
  name = 'DateRangeValidator';
  private minDuration?: number;
  private maxDuration?: number;
  private allowPastDates: boolean;
  
  constructor(options: {
    minDuration?: number;
    maxDuration?: number;
    allowPastDates?: boolean;
  } = {}) {
    super();
    this.minDuration = options.minDuration;
    this.maxDuration = options.maxDuration;
    this.allowPastDates = options.allowPastDates !== false;
  }
  
  async validate(value: { start: Date; end: Date }, context?: ValidationContext): Promise<ValidationResult> {
    const errors: BMadValidationError[] = [];
    const warnings: BMadValidationError[] = [];
    
    const startDate = new Date(value.start);
    const endDate = new Date(value.end);
    const now = new Date();
    
    // Check if start is before end
    if (startDate >= endDate) {
      errors.push(new BMadValidationError(
        'Start date must be before end date',
        'INVALID_DATE_RANGE',
        'error'
      ));
    }
    
    // Check past dates
    if (!this.allowPastDates && startDate < now) {
      errors.push(new BMadValidationError(
        'Start date cannot be in the past',
        'PAST_DATE_NOT_ALLOWED',
        'error'
      ));
    }
    
    // Check duration
    const duration = endDate.getTime() - startDate.getTime();
    const durationDays = duration / (1000 * 60 * 60 * 24);
    
    if (this.minDuration && durationDays < this.minDuration) {
      errors.push(new BMadValidationError(
        `Duration must be at least ${this.minDuration} days`,
        'DURATION_TOO_SHORT',
        'error'
      ));
    }
    
    if (this.maxDuration && durationDays > this.maxDuration) {
      warnings.push(new BMadValidationError(
        `Duration exceeds recommended maximum of ${this.maxDuration} days`,
        'DURATION_TOO_LONG',
        'warning'
      ));
    }
    
    return errors.length > 0 
      ? this.createErrorResult(errors, warnings)
      : this.createSuccessResult('Valid date range');
  }
}

/**
 * JSON validator
 */
export class JSONValidator extends BaseValidator<string> {
  name = 'JSONValidator';
  private schema?: any;
  private maxSize?: number;
  
  constructor(options: { schema?: any; maxSize?: number } = {}) {
    super();
    this.schema = options.schema;
    this.maxSize = options.maxSize;
  }
  
  async validate(value: string, context?: ValidationContext): Promise<ValidationResult> {
    const errors: BMadValidationError[] = [];
    
    // Check size
    if (this.maxSize && value.length > this.maxSize) {
      errors.push(new BMadValidationError(
        `JSON exceeds maximum size of ${this.maxSize} bytes`,
        'JSON_TOO_LARGE',
        'error'
      ));
    }
    
    try {
      const parsed = JSON.parse(value);
      
      // Validate against schema if provided
      if (this.schema) {
        const schemaErrors = await this.validateSchema(parsed, this.schema);
        errors.push(...schemaErrors);
      }
      
      // Check for security issues
      const securityIssues = this.checkSecurityIssues(parsed);
      errors.push(...securityIssues);
      
    } catch (error) {
      errors.push(new BMadValidationError(
        `Invalid JSON: ${error.message}`,
        'INVALID_JSON',
        'error'
      ));
    }
    
    return errors.length > 0 
      ? this.createErrorResult(errors)
      : this.createSuccessResult('Valid JSON');
  }
  
  private async validateSchema(data: any, schema: any): Promise<BMadValidationError[]> {
    // Simplified schema validation - in production, use a proper JSON Schema validator
    const errors: BMadValidationError[] = [];
    
    if (schema.required) {
      for (const field of schema.required) {
        if (!(field in data)) {
          errors.push(new SchemaValidationError(
            `Required field missing: ${field}`,
            '',
            field,
            []
          ));
        }
      }
    }
    
    return errors;
  }
  
  private checkSecurityIssues(data: any): BMadValidationError[] {
    const errors: BMadValidationError[] = [];
    const suspicious = ['__proto__', 'constructor', 'prototype'];
    
    const checkObject = (obj: any, path: string = ''): void => {
      for (const key in obj) {
        if (suspicious.includes(key)) {
          errors.push(new BMadValidationError(
            `Potential security issue: suspicious key '${key}' at ${path}`,
            'SECURITY_ISSUE',
            'error'
          ));
        }
        
        if (typeof obj[key] === 'object' && obj[key] !== null) {
          checkObject(obj[key], path ? `${path}.${key}` : key);
        }
      }
    };
    
    checkObject(data);
    return errors;
  }
}

/**
 * Credit card validator
 */
export class CreditCardValidator extends BaseValidator<string> {
  name = 'CreditCardValidator';
  private acceptedTypes: Set<string>;
  
  constructor(acceptedTypes?: string[]) {
    super();
    this.acceptedTypes = new Set(acceptedTypes || ['visa', 'mastercard', 'amex', 'discover']);
  }
  
  async validate(value: string, context?: ValidationContext): Promise<ValidationResult> {
    const errors: BMadValidationError[] = [];
    const cleanNumber = value.replace(/\D/g, '');
    
    // Check length
    if (cleanNumber.length < 13 || cleanNumber.length > 19) {
      errors.push(new BMadValidationError(
        'Invalid credit card number length',
        'INVALID_CC_LENGTH',
        'error'
      ));
      return this.createErrorResult(errors);
    }
    
    // Detect card type
    const cardType = this.detectCardType(cleanNumber);
    if (!cardType || !this.acceptedTypes.has(cardType)) {
      errors.push(new BMadValidationError(
        `Card type not accepted: ${cardType || 'unknown'}`,
        'CARD_TYPE_NOT_ACCEPTED',
        'error'
      ));
    }
    
    // Luhn algorithm validation
    if (!this.validateLuhn(cleanNumber)) {
      errors.push(new BMadValidationError(
        'Invalid credit card number',
        'INVALID_CC_NUMBER',
        'error'
      ));
    }
    
    return errors.length > 0 
      ? this.createErrorResult(errors)
      : this.createSuccessResult(`Valid ${cardType} card`);
  }
  
  private detectCardType(number: string): string | null {
    if (/^4/.test(number)) return 'visa';
    if (/^5[1-5]/.test(number)) return 'mastercard';
    if (/^3[47]/.test(number)) return 'amex';
    if (/^6(?:011|5)/.test(number)) return 'discover';
    return null;
  }
  
  private validateLuhn(number: string): boolean {
    let sum = 0;
    let isEven = false;
    
    for (let i = number.length - 1; i >= 0; i--) {
      let digit = parseInt(number[i], 10);
      
      if (isEven) {
        digit *= 2;
        if (digit > 9) {
          digit -= 9;
        }
      }
      
      sum += digit;
      isEven = !isEven;
    }
    
    return sum % 10 === 0;
  }
}

/**
 * File validator
 */
export class FileValidator extends BaseValidator<File | { name: string; size: number; type: string }> {
  name = 'FileValidator';
  private allowedTypes: Set<string>;
  private maxSize: number;
  private minSize: number;
  private allowedExtensions: Set<string>;
  
  constructor(options: {
    allowedTypes?: string[];
    maxSize?: number;
    minSize?: number;
    allowedExtensions?: string[];
  } = {}) {
    super();
    this.allowedTypes = new Set(options.allowedTypes || []);
    this.maxSize = options.maxSize || 10 * 1024 * 1024; // 10MB default
    this.minSize = options.minSize || 0;
    this.allowedExtensions = new Set(options.allowedExtensions || []);
  }
  
  async validate(value: File | { name: string; size: number; type: string }, context?: ValidationContext): Promise<ValidationResult> {
    const errors: BMadValidationError[] = [];
    const warnings: BMadValidationError[] = [];
    
    // Check size
    if (value.size > this.maxSize) {
      errors.push(new BMadValidationError(
        `File size exceeds maximum of ${this.maxSize / 1024 / 1024}MB`,
        'FILE_TOO_LARGE',
        'error'
      ));
    }
    
    if (value.size < this.minSize) {
      errors.push(new BMadValidationError(
        `File size below minimum of ${this.minSize} bytes`,
        'FILE_TOO_SMALL',
        'error'
      ));
    }
    
    // Check type
    if (this.allowedTypes.size > 0 && !this.allowedTypes.has(value.type)) {
      errors.push(new BMadValidationError(
        `File type '${value.type}' is not allowed`,
        'INVALID_FILE_TYPE',
        'error'
      ));
    }
    
    // Check extension
    const extension = value.name.split('.').pop()?.toLowerCase();
    if (extension) {
      if (this.allowedExtensions.size > 0 && !this.allowedExtensions.has(extension)) {
        errors.push(new BMadValidationError(
          `File extension '.${extension}' is not allowed`,
          'INVALID_FILE_EXTENSION',
          'error'
        ));
      }
      
      // Check for potentially dangerous extensions
      const dangerousExtensions = ['exe', 'bat', 'cmd', 'sh', 'ps1'];
      if (dangerousExtensions.includes(extension)) {
        warnings.push(new BMadValidationError(
          `Potentially dangerous file extension: .${extension}`,
          'DANGEROUS_FILE_EXTENSION',
          'warning'
        ));
      }
    }
    
    return errors.length > 0 
      ? this.createErrorResult(errors, warnings)
      : this.createSuccessResult('Valid file');
  }
}

/**
 * Password strength validator
 */
export class PasswordValidator extends BaseValidator<string> {
  name = 'PasswordValidator';
  private minLength: number;
  private requireUppercase: boolean;
  private requireLowercase: boolean;
  private requireNumbers: boolean;
  private requireSpecialChars: boolean;
  private bannedPasswords: Set<string>;
  
  constructor(options: {
    minLength?: number;
    requireUppercase?: boolean;
    requireLowercase?: boolean;
    requireNumbers?: boolean;
    requireSpecialChars?: boolean;
    bannedPasswords?: string[];
  } = {}) {
    super();
    this.minLength = options.minLength || 8;
    this.requireUppercase = options.requireUppercase !== false;
    this.requireLowercase = options.requireLowercase !== false;
    this.requireNumbers = options.requireNumbers !== false;
    this.requireSpecialChars = options.requireSpecialChars !== false;
    this.bannedPasswords = new Set(options.bannedPasswords || [
      'password', '12345678', 'qwerty', 'abc123', 'password123'
    ]);
  }
  
  async validate(value: string, context?: ValidationContext): Promise<ValidationResult> {
    const errors: BMadValidationError[] = [];
    const warnings: BMadValidationError[] = [];
    
    // Check length
    if (value.length < this.minLength) {
      errors.push(new BMadValidationError(
        `Password must be at least ${this.minLength} characters long`,
        'PASSWORD_TOO_SHORT',
        'error'
      ));
    }
    
    // Check complexity requirements
    if (this.requireUppercase && !/[A-Z]/.test(value)) {
      errors.push(new BMadValidationError(
        'Password must contain at least one uppercase letter',
        'PASSWORD_NO_UPPERCASE',
        'error'
      ));
    }
    
    if (this.requireLowercase && !/[a-z]/.test(value)) {
      errors.push(new BMadValidationError(
        'Password must contain at least one lowercase letter',
        'PASSWORD_NO_LOWERCASE',
        'error'
      ));
    }
    
    if (this.requireNumbers && !/\d/.test(value)) {
      errors.push(new BMadValidationError(
        'Password must contain at least one number',
        'PASSWORD_NO_NUMBER',
        'error'
      ));
    }
    
    if (this.requireSpecialChars && !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(value)) {
      errors.push(new BMadValidationError(
        'Password must contain at least one special character',
        'PASSWORD_NO_SPECIAL',
        'error'
      ));
    }
    
    // Check against banned passwords
    if (this.bannedPasswords.has(value.toLowerCase())) {
      errors.push(new BMadValidationError(
        'This password is too common and not allowed',
        'PASSWORD_BANNED',
        'error'
      ));
    }
    
    // Calculate password strength
    const strength = this.calculateStrength(value);
    if (strength < 50) {
      warnings.push(new BMadValidationError(
        `Password strength is weak (${strength}/100)`,
        'PASSWORD_WEAK',
        'warning'
      ));
    }
    
    return errors.length > 0 
      ? this.createErrorResult(errors, warnings)
      : this.createSuccessResult(`Strong password (strength: ${strength}/100)`);
  }
  
  private calculateStrength(password: string): number {
    let strength = 0;
    
    // Length bonus
    strength += Math.min(password.length * 4, 40);
    
    // Complexity bonus
    if (/[a-z]/.test(password)) strength += 10;
    if (/[A-Z]/.test(password)) strength += 10;
    if (/\d/.test(password)) strength += 10;
    if (/[^a-zA-Z0-9]/.test(password)) strength += 20;
    
    // Pattern penalty
    if (/(.)\1{2,}/.test(password)) strength -= 10; // Repeated characters
    if (/^[a-zA-Z]+$/.test(password)) strength -= 10; // Only letters
    if (/^[0-9]+$/.test(password)) strength -= 10; // Only numbers
    
    return Math.max(0, Math.min(100, strength));
  }
}

/**
 * Composite validator that runs multiple validators
 */
export class CompositeValidator<T = any> extends BaseValidator<T> {
  name = 'CompositeValidator';
  private validators: Validator<T>[];
  private mode: 'all' | 'any';
  
  constructor(validators: Validator<T>[], mode: 'all' | 'any' = 'all') {
    super();
    this.validators = validators;
    this.mode = mode;
  }
  
  async validate(value: T, context?: ValidationContext): Promise<ValidationResult> {
    const allErrors: BMadValidationError[] = [];
    const allWarnings: BMadValidationError[] = [];
    let hasValidResult = false;
    
    for (const validator of this.validators) {
      if (validator.isApplicable && !validator.isApplicable(value)) {
        continue;
      }
      
      const result = await validator.validate(value, context);
      
      if (result.valid) {
        hasValidResult = true;
        if (this.mode === 'any') {
          return result;
        }
      }
      
      allErrors.push(...(result.errors || []));
      allWarnings.push(...(result.warnings || []));
    }
    
    if (this.mode === 'all' && allErrors.length === 0) {
      return this.createSuccessResult('All validations passed');
    }
    
    if (this.mode === 'any' && hasValidResult) {
      return this.createSuccessResult('At least one validation passed');
    }
    
    return this.createErrorResult(allErrors, allWarnings);
  }
}

/**
 * Validator registry
 */
export class ValidatorRegistry {
  private validators = new Map<string, Validator>();
  
  /**
   * Register a validator
   */
  register(name: string, validator: Validator): void {
    this.validators.set(name, validator);
  }
  
  /**
   * Get a validator by name
   */
  get(name: string): Validator | undefined {
    return this.validators.get(name);
  }
  
  /**
   * Run validators for a value
   */
  async validate(
    value: any,
    validatorNames: string[],
    context?: ValidationContext
  ): Promise<ValidationResult[]> {
    const results: ValidationResult[] = [];
    
    for (const name of validatorNames) {
      const validator = this.get(name);
      if (validator) {
        if (!validator.isApplicable || validator.isApplicable(value)) {
          const result = await validator.validate(value, context);
          results.push(result);
        }
      }
    }
    
    return results;
  }
  
  /**
   * List all registered validators
   */
  list(): string[] {
    return Array.from(this.validators.keys());
  }
}

/**
 * Default validator registry with pre-registered validators
 */
export const defaultRegistry = new ValidatorRegistry();

// Register default validators
defaultRegistry.register('email', new EmailValidator());
defaultRegistry.register('url', new URLValidator());
defaultRegistry.register('phone', new PhoneValidator());
defaultRegistry.register('date-range', new DateRangeValidator());
defaultRegistry.register('json', new JSONValidator());
defaultRegistry.register('credit-card', new CreditCardValidator());
defaultRegistry.register('file', new FileValidator());
defaultRegistry.register('password', new PasswordValidator());

/**
 * Validator factory
 */
export class ValidatorFactory {
  static createEmailValidator(options?: any): EmailValidator {
    return new EmailValidator();
  }
  
  static createURLValidator(options?: any): URLValidator {
    return new URLValidator(options);
  }
  
  static createPhoneValidator(countryCode?: string): PhoneValidator {
    return new PhoneValidator(countryCode);
  }
  
  static createDateRangeValidator(options?: any): DateRangeValidator {
    return new DateRangeValidator(options);
  }
  
  static createJSONValidator(options?: any): JSONValidator {
    return new JSONValidator(options);
  }
  
  static createCreditCardValidator(acceptedTypes?: string[]): CreditCardValidator {
    return new CreditCardValidator(acceptedTypes);
  }
  
  static createFileValidator(options?: any): FileValidator {
    return new FileValidator(options);
  }
  
  static createPasswordValidator(options?: any): PasswordValidator {
    return new PasswordValidator(options);
  }
  
  static createCompositeValidator<T>(validators: Validator<T>[], mode?: 'all' | 'any'): CompositeValidator<T> {
    return new CompositeValidator(validators, mode);
  }
}
