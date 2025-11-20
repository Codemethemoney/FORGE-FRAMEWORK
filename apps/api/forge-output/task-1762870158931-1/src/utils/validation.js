/**
 * Email validation utility
 * @param {string} email - Email to validate
 * @returns {Object} Validation result with isValid boolean and error message
 */
export const validateEmail = (email) => {
  // Check if email is provided
  if (!email || email.trim() === '') {
    return {
      isValid: false,
      error: 'Email is required'
    };
  }

  // Email regex pattern for comprehensive validation
  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
  
  if (!emailRegex.test(email)) {
    return {
      isValid: false,
      error: 'Please enter a valid email address'
    };
  }

  // Check email length
  if (email.length > 254) {
    return {
      isValid: false,
      error: 'Email address is too long'
    };
  }

  return {
    isValid: true,
    error: null
  };
};

/**
 * Password validation utility with comprehensive security checks
 * @param {string} password - Password to validate
 * @returns {Object} Validation result with isValid boolean and error message
 */
export const validatePassword = (password) => {
  // Check if password is provided
  if (!password || password.trim() === '') {
    return {
      isValid: false,
      error: 'Password is required'
    };
  }

  // Minimum length check
  if (password.length < 8) {
    return {
      isValid: false,
      error: 'Password must be at least 8 characters long'
    };
  }

  // Maximum length check (prevent DoS attacks)
  if (password.length > 128) {
    return {
      isValid: false,
      error: 'Password must be less than 128 characters'
    };
  }

  // Check for at least one lowercase letter
  if (!/[a-z]/.test(password)) {
    return {
      isValid: false,
      error: 'Password must contain at least one lowercase letter'
    };
  }

  // Check for at least one uppercase letter
  if (!/[A-Z]/.test(password)) {
    return {
      isValid: false,
      error: 'Password must contain at least one uppercase letter'
    };
  }

  // Check for at least one number
  if (!/\d/.test(password)) {
    return {
      isValid: false,
      error: 'Password must contain at least one number'
    };
  }

  // Check for at least one special character
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    return {
      isValid: false,
      error: 'Password must contain at least one special character'
    };
  }

  // Check for common weak passwords
  const commonPasswords = [
    'password', 'password123', '123456789', 'qwerty123',
    'admin123', 'welcome123', 'password1', '12345678'
  ];
  
  if (commonPasswords.includes(password.toLowerCase())) {
    return {
      isValid: false,
      error: 'Please choose a more secure password'
    };
  }

  return {
    isValid: true,
    error: null
  };
};

/**
 * Calculate password strength score and provide feedback
 * @param {string} password - Password to analyze
 * @returns {Object} Password strength information
 */
export const getPasswordStrength = (password) => {
  if (!password) {
    return {
      score: 0,
      level: 'weak',
      message: 'Enter a password'
    };
  }

  let score = 0;
  const checks = {
    length: password.length >= 8,
    lowercase: /[a-z]/.test(password),
    uppercase: /[A-Z]/.test(password),
    numbers: /\d/.test(password),
    special: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password),
    longLength: password.length >= 12,
    veryLongLength: password.length >= 16
  };

  // Base scoring
  if (checks.length) score += 20;
  if (checks.lowercase) score += 15;
  if (checks.uppercase) score += 15;
  if (checks.numbers) score += 15;
  if (checks.special) score += 15;
  
  // Bonus points
  if (checks.longLength) score += 10;
  if (checks.veryLongLength) score += 10;

  // Determine strength level and message
  let level, message;
  
  if (score < 40) {
    level = 'weak';
    message = 'Weak - Add more character types';
  } else if (score < 70) {
    level = 'fair';
    message = 'Fair - Consider adding more characters';
  } else if (score < 90) {
    level = 'good';
    message = 'Good - Strong password';
  } else {
    level = 'strong';
    message = 'Excellent - Very strong password';
  }

  return {
    score: Math.min(score, 100),
    level,
    message
  };
};

/**
 * Sanitize input to prevent XSS attacks
 * @param {string} input - Input string to sanitize
 * @returns {string} Sanitized string
 */
export const sanitizeInput = (input) => {
  if (typeof input !== 'string') return '';
  
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
};