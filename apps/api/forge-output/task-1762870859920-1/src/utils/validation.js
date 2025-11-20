/**
 * Email validation with comprehensive regex and additional checks
 */
export const validateEmail = (email) => {
  if (!email) {
    return { isValid: false, message: 'Email is required' };
  }

  // Remove whitespace
  email = email.trim();

  // Basic format validation
  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
  
  if (!emailRegex.test(email)) {
    return { isValid: false, message: 'Please enter a valid email address' };
  }

  // Length validation
  if (email.length > 254) {
    return { isValid: false, message: 'Email address is too long' };
  }

  // Local part length validation
  const localPart = email.split('@')[0];
  if (localPart.length > 64) {
    return { isValid: false, message: 'Email local part is too long' };
  }

  // Check for consecutive dots
  if (email.includes('..')) {
    return { isValid: false, message: 'Email cannot contain consecutive dots' };
  }

  // Check for valid domain
  const domain = email.split('@')[1];
  if (!domain || domain.length < 2) {
    return { isValid: false, message: 'Invalid email domain' };
  }

  return { isValid: true, message: 'Valid email address' };
};

/**
 * Password strength checker with detailed analysis
 */
export const checkPasswordStrength = (password) => {
  if (!password) {
    return { score: 0, level: 'none', feedback: [] };
  }

  let score = 0;
  const feedback = [];

  // Length check
  if (password.length >= 8) score += 1;
  else feedback.push('Use at least 8 characters');

  if (password.length >= 12) score += 1;
  else if (password.length >= 8) feedback.push('Longer passwords are more secure');

  // Character variety checks
  if (/[a-z]/.test(password)) score += 1;
  else feedback.push('Include lowercase letters');

  if (/[A-Z]/.test(password)) score += 1;
  else feedback.push('Include uppercase letters');

  if (/[0-9]/.test(password)) score += 1;
  else feedback.push('Include numbers');

  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  else feedback.push('Include special characters');

  // Advanced checks
  if (password.length >= 16) score += 1;
  if (/(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9])/.test(password)) score += 1;

  // Penalty for common patterns
  if (/(.)\1{2,}/.test(password)) {
    score -= 1;
    feedback.push('Avoid repeated characters');
  }

  if (/123|abc|qwe/i.test(password)) {
    score -= 1;
    feedback.push('Avoid common sequences');
  }

  // Normalize score
  score = Math.max(0, Math.min(4, score));

  const levels = ['weak', 'fair', 'good', 'strong'];
  const level = levels[score] || 'weak';

  return { score, level, feedback };
};

/**
 * Input sanitization to prevent XSS attacks
 */
export const sanitizeInput = (input) => {
  if (typeof input !== 'string') return input;

  return input
    .replace(/[<>]/g, '') // Remove potential HTML tags
    .replace(/javascript:/gi, '') // Remove javascript: protocol
    .replace(/on\w+=/gi, '') // Remove event handlers
    .trim();
};

/**
 * Validate password against common patterns
 */
export const isCommonPassword = (password) => {
  const commonPasswords = [
    'password', '123456', '123456789', 'qwerty', 'abc123',
    'password123', 'admin', 'letmein', 'welcome', 'monkey'
  ];

  return commonPasswords.includes(password.toLowerCase());
};

/**
 * Check for password in known breach databases (mock implementation)
 */
export const checkPasswordBreach = async (password) => {
  // In production, this would check against APIs like HaveIBeenPwned
  // This is a mock implementation
  return new Promise((resolve) => {
    setTimeout(() => {
      const isBreached = isCommonPassword(password);
      resolve({ isBreached, message: isBreached ? 'This password has been found in data breaches' : 'Password not found in known breaches' });
    }, 500);
  });
};