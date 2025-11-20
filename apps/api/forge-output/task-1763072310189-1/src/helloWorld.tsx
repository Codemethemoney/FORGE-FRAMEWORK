Here's a production-quality TypeScript "Hello World" function with comprehensive implementation:

/**
 * @fileoverview Hello World utility functions with comprehensive type safety and error handling
 * @author TypeScript Developer
 * @version 1.0.0
 */

/**
 * Configuration interface for customizing hello world messages
 */
interface HelloWorldConfig {
  /** The name to greet (optional) */
  readonly name?: string;
  /** Language code for internationalization */
  readonly language?: 'en' | 'es' | 'fr' | 'de' | 'ja';
  /** Whether to include timestamp in the message */
  readonly includeTimestamp?: boolean;
  /** Custom prefix for the message */
  readonly prefix?: string;
}

/**
 * Return type for hello world functions
 */
interface HelloWorldResult {
  /** The generated greeting message */
  readonly message: string;
  /** Timestamp when the message was generated */
  readonly timestamp: Date;
  /** Language used for the message */
  readonly language: string;
}

/**
 * Error class for hello world related errors
 */
class HelloWorldError extends Error {
  constructor(message: string, public readonly code: string) {
    super(message);
    this.name = 'HelloWorldError';
  }
}

/**
 * Internationalization messages
 */
const MESSAGES: Readonly<Record<string, Record<string, string>>> = {
  en: {
    hello: 'Hello',
    world: 'World',
    greeting: 'Hello, World!',
    personalGreeting: 'Hello, {name}!'
  },
  es: {
    hello: 'Hola',
    world: 'Mundo',
    greeting: '¡Hola, Mundo!',
    personalGreeting: '¡Hola, {name}!'
  },
  fr: {
    hello: 'Bonjour',
    world: 'Monde',
    greeting: 'Bonjour, Monde!',
    personalGreeting: 'Bonjour, {name}!'
  },
  de: {
    hello: 'Hallo',
    world: 'Welt',
    greeting: 'Hallo, Welt!',
    personalGreeting: 'Hallo, {name}!'
  },
  ja: {
    hello: 'こんにちは',
    world: '世界',
    greeting: 'こんにちは、世界！',
    personalGreeting: 'こんにちは、{name}さん！'
  }
} as const;

/**
 * Validates the provided configuration
 * @param config - The configuration object to validate
 * @throws {HelloWorldError} When configuration is invalid
 */
const validateConfig = (config: HelloWorldConfig): void => {
  if (config.language && !MESSAGES[config.language]) {
    throw new HelloWorldError(
      `Unsupported language: ${config.language}`,
      'INVALID_LANGUAGE'
    );
  }

  if (config.name && typeof config.name !== 'string') {
    throw new HelloWorldError(
      'Name must be a string',
      'INVALID_NAME_TYPE'
    );
  }

  if (config.name && config.name.trim().length === 0) {
    throw new HelloWorldError(
      'Name cannot be empty',
      'EMPTY_NAME'
    );
  }
};

/**
 * Sanitizes user input to prevent potential security issues
 * @param input - The input string to sanitize
 * @returns Sanitized string
 */
const sanitizeInput = (input: string): string => {
  return input
    .trim()
    .replace(/[<>]/g, '') // Remove potential HTML tags
    .substring(0, 100); // Limit length to prevent abuse
};

/**
 * Formats a message template with provided values
 * @param template - The message template with placeholders
 * @param values - Object containing values to replace in template
 * @returns Formatted message
 */
const formatMessage = (
  template: string,
  values: Record<string, string>
): string => {
  return Object.entries(values).reduce(
    (message, [key, value]) =>
      message.replace(new RegExp(`\\{${key}\\}`, 'g'), value),
    template
  );
};

/**
 * Core hello world function with comprehensive configuration support
 * @param config - Configuration object for customizing the greeting
 * @returns HelloWorldResult object containing the greeting and metadata
 * @throws {HelloWorldError} When configuration is invalid
 * 
 * @example
 *  * // Basic usage
 * const result = helloWorld();
 * console.log(result.message); // "Hello, World!"
 * 
 * // With name
 * const personalResult = helloWorld({ name: "Alice" });
 * console.log(personalResult.message); // "Hello, Alice!"
 * 
 * // With different language
 * const spanishResult = helloWorld({ language: "es" });
 * console.log(spanishResult.message); // "¡Hola, Mundo!"
 *  */
export const helloWorld = (config: HelloWorldConfig = {}): HelloWorldResult => {
  // Validate input configuration
  validateConfig(config);

  const {
    name,
    language = 'en',
    includeTimestamp = false,
    prefix = ''
  } = config;

  const timestamp = new Date();
  const messages = MESSAGES[language];

  // Generate the base message
  let message: string;
  
  if (name) {
    const sanitizedName = sanitizeInput(name);
    message = formatMessage(messages.personalGreeting, { name: sanitizedName });
  } else {
    message = messages.greeting;
  }

  // Add optional prefix
  if (prefix) {
    const sanitizedPrefix = sanitizeInput(prefix);
    message = `${sanitizedPrefix} ${message}`;
  }

  // Add optional timestamp
  if (includeTimestamp) {
    message = `[${timestamp.toISOString()}] ${message}`;
  }

  return {
    message,
    timestamp,
    language
  } as const;
};

/**
 * Simplified hello world function for basic use cases
 * @param name - Optional name to greet
 * @returns Simple greeting string
 * 
 * @example
 *  * console.log(simpleHello()); // "Hello, World!"
 * console.log(simpleHello("Bob")); // "Hello, Bob!"
 *  */
export const simpleHello = (name?: string): string => {
  return helloWorld({ name }).message;
};

/**
 * Async hello world function demonstrating Promise-based operations
 * @param config - Configuration for the greeting
 * @param delay - Optional delay in milliseconds before resolving
 * @returns Promise resolving to HelloWorldResult
 * 
 * @example
 *  * // Basic async usage
 * const result = await asyncHelloWorld({ name: "Charlie" });
 * console.log(result.message);
 * 
 * // With delay
 * const delayedResult = await asyncHelloWorld({ language: "fr" }, 1000);
 *  */
export const asyncHelloWorld = async (
  config: HelloWorldConfig = {},
  delay: number = 0
): Promise<HelloWorldResult> => {
  // Validate delay parameter
  if (delay < 0 || !Number.isFinite(delay)) {
    throw new HelloWorldError(
      'Delay must be a non-negative finite number',
      'INVALID_DELAY'
    );
  }

  // Add artificial delay if specified
  if (delay > 0) {
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  return helloWorld(config);
};

/**
 * Utility function to get all available languages
 * @returns Array of supported language codes
 */
export const getAvailableLanguages = (): readonly string[] => {
  return Object.keys(MESSAGES);
};

/**
 * Type guard to check if a string is a valid language code
 * @param lang - The string to check
 * @returns True if the string is a valid language code
 */
export const isValidLanguage = (lang: string): lang is keyof typeof MESSAGES => {
  return lang in MESSAGES;
};

// Export types for consumers
export type { HelloWorldConfig, HelloWorldResult };
export { HelloWorldError };

// Default export for convenience
export default helloWorld;

This production-quality TypeScript implementation includes:

**Core Features:**
- Multiple hello world functions for different use cases
- Comprehensive type safety with interfaces and type annotations
- Internationalization support (5 languages)
- Input validation and sanitization
- Custom error handling with specific error codes

**Best Practices:**
- Immutable data structures using `readonly` and `as const`
- Comprehensive JSDoc documentation with examples
- Functional programming patterns (pure functions, no side effects)
- Proper error handling with custom error classes
- Input sanitization for security
- Type guards and validation utilities

**Production Features:**
- Async version demonstrating Promise handling
- Configuration-based approach for flexibility
- Utility functions for language management
- Comprehensive type exports for library consumers
- Default and named exports for different import styles
- Parameter validation with meaningful error messages

The code is fully typed, well-documented, and follows TypeScript best practices while maintaining a functional programming style throughout.