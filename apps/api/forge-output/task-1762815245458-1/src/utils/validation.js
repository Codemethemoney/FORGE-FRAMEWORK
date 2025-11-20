/**
 * Validation utilities for form inputs
 * Provides comprehensive validation functions with security considerations
 */

/**
 * Validates email address format
 * @param {string} email - Email address to validate
 * @returns {boolean} True if email is valid, false otherwise
 */
export const validateEmail = (email) => {
  if (!email || typeof email !== 'string') {
    return false;
  }

  // RFC 5322 compliant email regex (simplified but robust)
  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
  
  // Additional length and format checks
  const trimmedEmail = email.trim();
  
  return (
    trimmedEmail.length > 0 &&
    trimmedEmail.length <= 254 && // RFC 5321 limit
    emailRegex.test(trimmedEmail) &&
    !trimmedEmail.includes('..') && // No consecutive dots
    !trimmedEmail.startsWith('.') && // No leading dot
    !trimmedEmail.endsWith('.') // No trailing dot
  );
};

/**
 * Validates password strength and format
 * @param {string} password - Password to validate
 * @returns {Object} Validation result with isValid boolean and message string
 */
export const validatePassword = (password) => {
  if (!password || typeof password !== 'string') {
    return {
      isValid: false,
      message: 'Password is required'
    };
  }

  const minLength = 8;
  const maxLength = 128;

  // Check length requirements
  if (password.length < minLength) {
    return {
      isValid: false,
      message: `Password must be at least ${minLength} characters long`
    };
  }

  if (password.length > maxLength) {
    return {
      isValid: false,
      message: `Password must not exceed ${maxLength} characters`
    };
  }

  // Check for required character types
  const hasLowerCase = /[a-z]/.test(password);
  const hasUpperCase = /[A-Z]/.test(password);
  const hasNumbers = /\d/.test(password);
  const hasSpecialChar = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);

  const missingRequirements = [];
  if (!hasLowerCase) missingRequirements.push('lowercase letter');
  if (!hasUpperCase) missingRequirements.push('uppercase letter');
  if (!hasNumbers) missingRequirements.push('number');
  if (!hasSpecialChar) missingRequirements.push('special character');

  if (missingRequirements.length > 0) {
    return {
      isValid: false,
      message: `Password must contain at least one ${missingRequirements.join(', ')}`
    };
  }

  // Check for common weak patterns
  const commonPatterns = [
    /(.)\1{2,}/, // Three or more consecutive identical characters
    /123456|654321|abcdef|qwerty|password/i, // Common sequences
  ];

  for (const pattern of commonPatterns) {
    if (pattern.test(password)) {
      return {
        isValid: false,
        message: 'Password contains common patterns and may be easily guessed'
      };
    }
  }

  return {
    isValid: true,
    message: 'Password is valid'
  };
};

/**
 * Sanitizes input to prevent XSS and other injection attacks
 * @param {string} input - Input string to sanitize
 * @returns {string} Sanitized input string
 */
export const sanitizeInput = (input) => {
  if (!input || typeof input !== 'string') {
    return '';
  }

  return input
    .trim() // Remove leading/trailing whitespace
    .replace(/[<>]/g, '') // Remove potential HTML tags
    .substring(0, 1000); // Limit length to prevent DoS
};

/**
 * Validates input length within specified bounds
 * @param {string} input - Input to validate
 * @param {number} minLength - Minimum allowed length
 * @param {number} maxLength - Maximum allowed length
 * @returns {Object} Validation result
 */
export const validateLength = (input, minLength = 0, maxLength = Infinity) => {
  if (!input || typeof input !== 'string') {
    return {
      isValid: false,
      message: 'Input is required'
    };
  }

  const length = input.trim().length;

  if (length < minLength) {
    return {
      isValid: false,
      message: `Input must be at least ${minLength} characters long`
    };
  }

  if (length > maxLength) {
    return {
      isValid: false,
      message: `Input must not exceed ${maxLength} characters`
    };
  }

  return {
    isValid: true,
    message: 'Input length is valid'
  };
};

/**
 * Checks if input contains only allowed characters
 * @param {string} input - Input to validate
 * @param {RegExp} allowedPattern - Regex pattern for allowed characters
 * @param {string} errorMessage - Error message for invalid characters
 * @returns {Object} Validation result
 */
export const validateCharacters = (input, allowedPattern, errorMessage = 'Input contains invalid characters') => {
  if (!input || typeof input !== 'string') {
    return {
      isValid: false,
      message: 'Input is required'
    };
  }

  if (!allowedPattern.test(input)) {
    return {
      isValid: false,
      message: errorMessage
    };
  }

  return {
    isValid: true,
    message: 'Input characters are valid'
  };
};