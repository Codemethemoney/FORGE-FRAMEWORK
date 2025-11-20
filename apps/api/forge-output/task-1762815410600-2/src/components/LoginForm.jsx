import React, { useState, useCallback, useMemo } from 'react';
import './LoginForm.css';

/**
 * Validates email format using regex
 * @param {string} email - Email string to validate
 * @returns {boolean} - True if email is valid
 */
const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

/**
 * Validates password requirements
 * @param {string} password - Password string to validate
 * @returns {boolean} - True if password meets minimum requirements
 */
const validatePassword = (password) => {
  return password.length >= 6;
};

/**
 * Creates form validation state
 * @param {string} email - Current email value
 * @param {string} password - Current password value
 * @returns {Object} - Validation state object
 */
const createValidationState = (email, password) => ({
  email: {
    isValid: validateEmail(email),
    error: email && !validateEmail(email) ? 'Please enter a valid email address' : ''
  },
  password: {
    isValid: validatePassword(password),
    error: password && !validatePassword(password) ? 'Password must be at least 6 characters' : ''
  }
});

/**
 * LoginForm Component - Handles user authentication with forgot password functionality
 * @param {Object} props - Component props
 * @param {Function} props.onLogin - Callback function for login submission
 * @param {Function} props.onForgotPassword - Callback function for forgot password
 * @param {boolean} props.isLoading - Loading state indicator
 * @param {string} props.error - Error message to display
 */
const LoginForm = ({
  onLogin = () => {},
  onForgotPassword = () => {},
  isLoading = false,
  error = ''
}) => {
  // Form state management
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });

  const [touched, setTouched] = useState({
    email: false,
    password: false
  });

  // Memoized validation state to prevent unnecessary recalculations
  const validation = useMemo(() => 
    createValidationState(formData.email, formData.password),
    [formData.email, formData.password]
  );

  // Check if form is valid for submission
  const isFormValid = useMemo(() => 
    validation.email.isValid && validation.password.isValid,
    [validation.email.isValid, validation.password.isValid]
  );

  /**
   * Handles input field changes with immutable state updates
   */
  const handleInputChange = useCallback((field) => (event) => {
    const { value } = event.target;
    setFormData(prevData => ({
      ...prevData,
      [field]: value
    }));
  }, []);

  /**
   * Handles input field blur events for validation feedback
   */
  const handleInputBlur = useCallback((field) => () => {
    setTouched(prevTouched => ({
      ...prevTouched,
      [field]: true
    }));
  }, []);

  /**
   * Handles form submission with validation
   */
  const handleSubmit = useCallback((event) => {
    event.preventDefault();
    
    // Mark all fields as touched for validation display
    setTouched({ email: true, password: true });
    
    // Only submit if form is valid
    if (isFormValid && !isLoading) {
      onLogin({
        email: formData.email.trim(),
        password: formData.password
      });
    }
  }, [formData, isFormValid, isLoading, onLogin]);

  /**
   * Handles forgot password link click
   */
  const handleForgotPassword = useCallback((event) => {
    event.preventDefault();
    onForgotPassword(formData.email.trim());
  }, [formData.email, onForgotPassword]);

  /**
   * Determines if field should show error state
   */
  const shouldShowError = useCallback((field) => {
    return touched[field] && validation[field].error;
  }, [touched, validation]);

  return (
    <div className="login-form-container">
      <form className="login-form" onSubmit={handleSubmit} noValidate>
        <div className="login-form__header">
          <h1 className="login-form__title">Welcome Back</h1>
          <p className="login-form__subtitle">Please sign in to your account</p>
        </div>

        {/* Global error message */}
        {error && (
          <div className="login-form__error login-form__error--global" role="alert">
            {error}
          </div>
        )}

        <div className="login-form__fields">
          {/* Email field */}
          <div className="form-field">
            <label htmlFor="email" className="form-field__label">
              Email Address
            </label>
            <input
              id="email"
              type="email"
              className={`form-field__input ${shouldShowError('email') ? 'form-field__input--error' : ''}`}
              value={formData.email}
              onChange={handleInputChange('email')}
              onBlur={handleInputBlur('email')}
              placeholder="Enter your email"
              disabled={isLoading}
              autoComplete="email"
              aria-describedby={shouldShowError('email') ? 'email-error' : undefined}
              aria-invalid={shouldShowError('email')}
            />
            {shouldShowError('email') && (
              <span id="email-error" className="form-field__error" role="alert">
                {validation.email.error}
              </span>
            )}
          </div>

          {/* Password field */}
          <div className="form-field">
            <label htmlFor="password" className="form-field__label">
              Password
            </label>
            <input
              id="password"
              type="password"
              className={`form-field__input ${shouldShowError('password') ? 'form-field__input--error' : ''}`}
              value={formData.password}
              onChange={handleInputChange('password')}
              onBlur={handleInputBlur('password')}
              placeholder="Enter your password"
              disabled={isLoading}
              autoComplete="current-password"
              aria-describedby={shouldShowError('password') ? 'password-error' : undefined}
              aria-invalid={shouldShowError('password')}
            />
            {shouldShowError('password') && (
              <span id="password-error" className="form-field__error" role="alert">
                {validation.password.error}
              </span>
            )}
          </div>
        </div>

        {/* Forgot password link */}
        <div className="login-form__forgot-password">
          <button
            type="button"
            className="forgot-password-link"
            onClick={handleForgotPassword}
            disabled={isLoading}
          >
            Forgot your password?
          </button>
        </div>

        {/* Submit button */}
        <button
          type="submit"
          className={`login-form__submit ${!isFormValid || isLoading ? 'login-form__submit--disabled' : ''}`}
          disabled={!isFormValid || isLoading}
        >
          {isLoading ? (
            <>
              <span className="loading-spinner" aria-hidden="true"></span>
              Signing in...
            </>
          ) : (
            'Sign In'
          )}
        </button>

        {/* Additional options */}
        <div className="login-form__footer">
          <p className="login-form__signup-prompt">
            Don't have an account? 
            <a href="/signup" className="signup-link">Sign up here</a>
          </p>
        </div>
      </form>
    </div>
  );
};

export default LoginForm;