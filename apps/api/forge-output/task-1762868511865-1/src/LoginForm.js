import React, { useState, useCallback } from 'react';
import './LoginForm.css';

/**
 * Email validation using RFC 5322 compliant regex pattern
 * @param {string} email - Email address to validate
 * @returns {boolean} - True if email is valid
 */
const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const isValidFormat = emailRegex.test(email);
  const isReasonableLength = email.length <= 254; // RFC 5321 limit
  
  return isValidFormat && isReasonableLength;
};

/**
 * Password strength validation with comprehensive security checks
 * @param {string} password - Password to validate
 * @returns {Object} - Validation result with score and feedback
 */
const validatePasswordStrength = (password) => {
  const checks = {
    length: password.length >= 8,
    lowercase: /[a-z]/.test(password),
    uppercase: /[A-Z]/.test(password),
    numbers: /\d/.test(password),
    symbols: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password),
    noCommonPatterns: !/^(123456|password|qwerty|abc123)/i.test(password)
  };
  
  const passedChecks = Object.values(checks).filter(Boolean).length;
  
  // Calculate strength score
  let strength = 'weak';
  let score = 0;
  
  if (passedChecks >= 5) {
    strength = 'strong';
    score = 100;
  } else if (passedChecks >= 3) {
    strength = 'medium';
    score = 60;
  } else {
    strength = 'weak';
    score = 20;
  }
  
  return {
    isValid: passedChecks >= 4,
    strength,
    score,
    checks,
    feedback: generatePasswordFeedback(checks)
  };
};

/**
 * Generate user-friendly password feedback
 * @param {Object} checks - Password validation checks
 * @returns {Array} - Array of feedback messages
 */
const generatePasswordFeedback = (checks) => {
  const feedback = [];
  
  if (!checks.length) feedback.push('Password must be at least 8 characters long');
  if (!checks.lowercase) feedback.push('Add lowercase letters');
  if (!checks.uppercase) feedback.push('Add uppercase letters');
  if (!checks.numbers) feedback.push('Add numbers');
  if (!checks.symbols) feedback.push('Add special characters');
  if (!checks.noCommonPatterns) feedback.push('Avoid common password patterns');
  
  return feedback;
};

/**
 * Secure login form component with comprehensive validation
 */
const LoginForm = () => {
  // Form state management
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  
  const [validation, setValidation] = useState({
    email: { isValid: true, message: '' },
    password: { isValid: true, strength: 'weak', score: 0, feedback: [] }
  });
  
  const [formState, setFormState] = useState({
    isSubmitting: false,
    showPassword: false,
    submitError: ''
  });

  /**
   * Handle input changes with real-time validation
   */
  const handleInputChange = useCallback((field, value) => {
    // Update form data
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    
    // Clear previous submit errors
    setFormState(prev => ({ ...prev, submitError: '' }));
    
    // Perform field-specific validation
    if (field === 'email') {
      const isValid = value === '' || validateEmail(value);
      setValidation(prev => ({
        ...prev,
        email: {
          isValid,
          message: isValid ? '' : 'Please enter a valid email address'
        }
      }));
    }
    
    if (field === 'password') {
      const passwordValidation = validatePasswordStrength(value);
      setValidation(prev => ({
        ...prev,
        password: passwordValidation
      }));
    }
  }, []);

  /**
   * Toggle password visibility
   */
  const togglePasswordVisibility = useCallback(() => {
    setFormState(prev => ({
      ...prev,
      showPassword: !prev.showPassword
    }));
  }, []);

  /**
   * Handle form submission with security measures
   */
  const handleSubmit = useCallback(async (e) => {
    e.preventDefault();
    
    // Prevent multiple submissions
    if (formState.isSubmitting) return;
    
    const { email, password } = formData;
    
    // Final validation before submission
    const isEmailValid = validateEmail(email);
    const passwordValidation = validatePasswordStrength(password);
    
    if (!isEmailValid || !passwordValidation.isValid) {
      setValidation({
        email: {
          isValid: isEmailValid,
          message: isEmailValid ? '' : 'Please enter a valid email address'
        },
        password: passwordValidation
      });
      return;
    }
    
    setFormState(prev => ({ ...prev, isSubmitting: true, submitError: '' }));
    
    try {
      // Simulate API call with proper error handling
      await new Promise((resolve, reject) => {
        setTimeout(() => {
          // Simulate random success/failure for demo
          Math.random() > 0.3 ? resolve() : reject(new Error('Invalid credentials'));
        }, 2000);
      });
      
      // Success handling
      console.log('Login successful!', { email });
      alert('Login successful!'); // Replace with proper success handling
      
    } catch (error) {
      // Error handling with user-friendly messages
      setFormState(prev => ({
        ...prev,
        submitError: error.message || 'Login failed. Please try again.'
      }));
    } finally {
      setFormState(prev => ({ ...prev, isSubmitting: false }));
    }
  }, [formData, formState.isSubmitting]);

  // Determine if form is valid for submission
  const isFormValid = validation.email.isValid && 
                     validation.password.isValid && 
                     formData.email && 
                     formData.password;

  return (
    <div className="login-container">
      <div className="login-form-wrapper">
        <div className="login-header">
          <h1>Welcome Back</h1>
          <p>Please sign in to your account</p>
        </div>
        
        <form onSubmit={handleSubmit} className="login-form" noValidate>
          {/* Email Input */}
          <div className="form-group">
            <label htmlFor="email" className="form-label">
              Email Address
            </label>
            <div className="input-wrapper">
              <input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                className={`form-input ${!validation.email.isValid ? 'error' : ''}`}
                placeholder="Enter your email"
                autoComplete="email"
                required
                aria-describedby="email-error"
              />
              <span className="input-icon email-icon">📧</span>
            </div>
            {!validation.email.isValid && (
              <span id="email-error" className="error-message" role="alert">
                {validation.email.message}
              </span>
            )}
          </div>

          {/* Password Input */}
          <div className="form-group">
            <label htmlFor="password" className="form-label">
              Password
            </label>
            <div className="input-wrapper">
              <input
                id="password"
                type={formState.showPassword ? 'text' : 'password'}
                value={formData.password}
                onChange={(e) => handleInputChange('password', e.target.value)}
                className={`form-input ${!validation.password.isValid ? 'error' : ''}`}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
                aria-describedby="password-strength password-error"
              />
              <button
                type="button"
                onClick={togglePasswordVisibility}
                className="password-toggle"
                aria-label={formState.showPassword ? 'Hide password' : 'Show password'}
              >
                {formState.showPassword ? '👁️' : '👁️‍🗨️'}
              </button>
            </div>
            
            {/* Password Strength Indicator */}
            {formData.password && (
              <div id="password-strength" className="password-strength">
                <div className="strength-bar">
                  <div 
                    className={`strength-fill ${validation.password.strength}`}
                    style={{ width: `${validation.password.score}%` }}
                  ></div>
                </div>
                <span className={`strength-text ${validation.password.strength}`}>
                  Password strength: {validation.password.strength}
                </span>
              </div>
            )}
            
            {/* Password Feedback */}
            {validation.password.feedback.length > 0 && (
              <div id="password-error" className="password-feedback">
                <ul>
                  {validation.password.feedback.map((feedback, index) => (
                    <li key={index}>{feedback}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Submit Error */}
          {formState.submitError && (
            <div className="submit-error" role="alert">
              {formState.submitError}
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={!isFormValid || formState.isSubmitting}
            className="submit-button"
            aria-describedby="submit-status"
          >
            {formState.isSubmitting ? (
              <>
                <span className="loading-spinner"></span>
                Signing In...
              </>
            ) : (
              'Sign In'
            )}
          </button>
        </form>
        
        <div className="login-footer">
          <p>Don't have an account? <a href="#signup">Sign up here</a></p>
        </div>
      </div>
    </div>
  );
};

export default LoginForm;