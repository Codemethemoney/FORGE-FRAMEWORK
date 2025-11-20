import React, { useState, useCallback, useMemo } from 'react';
import { validateEmail, validatePassword, sanitizeInput } from './utils/validation.js';
import { loginUser } from './utils/auth.js';
import './LoginForm.css';

/**
 * LoginForm Component
 * A secure, accessible login form with comprehensive validation
 * @returns {JSX.Element} The login form component
 */
const LoginForm = () => {
  // Form state management
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  /**
   * Validates individual field based on its name and value
   * @param {string} fieldName - The name of the field to validate
   * @param {string} value - The value to validate
   * @returns {string|null} Error message or null if valid
   */
  const validateField = useCallback((fieldName, value) => {
    const sanitizedValue = sanitizeInput(value);
    
    switch (fieldName) {
      case 'email':
        if (!sanitizedValue) return 'Email is required';
        if (!validateEmail(sanitizedValue)) return 'Please enter a valid email address';
        return null;
      
      case 'password':
        if (!sanitizedValue) return 'Password is required';
        const passwordValidation = validatePassword(sanitizedValue);
        if (!passwordValidation.isValid) return passwordValidation.message;
        return null;
      
      default:
        return null;
    }
  }, []);

  /**
   * Handles input field changes with real-time validation
   * @param {Event} event - The input change event
   */
  const handleInputChange = useCallback((event) => {
    const { name, value } = event.target;
    
    // Update form data
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    // Clear specific field error and validate if form was previously submitted
    if (submitAttempted) {
      setErrors(prev => ({
        ...prev,
        [name]: validateField(name, value)
      }));
    }
  }, [submitAttempted, validateField]);

  /**
   * Toggles password visibility
   */
  const togglePasswordVisibility = useCallback(() => {
    setShowPassword(prev => !prev);
  }, []);

  /**
   * Validates all form fields
   * @returns {Object} Object containing validation errors
   */
  const validateAllFields = useCallback(() => {
    const newErrors = {};
    
    Object.keys(formData).forEach(fieldName => {
      const error = validateField(fieldName, formData[fieldName]);
      if (error) {
        newErrors[fieldName] = error;
      }
    });

    return newErrors;
  }, [formData, validateField]);

  /**
   * Handles form submission with validation and API call
   * @param {Event} event - The form submit event
   */
  const handleSubmit = useCallback(async (event) => {
    event.preventDefault();
    setSubmitAttempted(true);
    
    // Validate all fields
    const validationErrors = validateAllFields();
    setErrors(validationErrors);

    // Stop if there are validation errors
    if (Object.keys(validationErrors).length > 0) {
      // Focus on first error field for better UX
      const firstErrorField = Object.keys(validationErrors)[0];
      const fieldElement = document.querySelector(`input[name="${firstErrorField}"]`);
      if (fieldElement) {
        fieldElement.focus();
      }
      return;
    }

    setIsSubmitting(true);

    try {
      // Sanitize inputs before sending to API
      const sanitizedData = {
        email: sanitizeInput(formData.email),
        password: sanitizeInput(formData.password)
      };

      const result = await loginUser(sanitizedData);
      
      if (result.success) {
        // Handle successful login
        console.log('Login successful:', result);
        // Redirect or update app state here
        window.location.href = '/dashboard';
      } else {
        // Handle login failure
        setErrors({ submit: result.message || 'Login failed. Please try again.' });
      }
    } catch (error) {
      console.error('Login error:', error);
      setErrors({ 
        submit: 'An unexpected error occurred. Please try again later.' 
      });
    } finally {
      setIsSubmitting(false);
    }
  }, [formData, validateAllFields]);

  // Memoized form validation status for performance
  const isFormValid = useMemo(() => {
    return Object.keys(validateAllFields()).length === 0 && 
           formData.email && 
           formData.password;
  }, [formData, validateAllFields]);

  return (
    <div className="login-container">
      <div className="login-form-wrapper">
        <div className="login-header">
          <h1 className="login-title">Welcome Back</h1>
          <p className="login-subtitle">Please sign in to your account</p>
        </div>

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          {/* Email Field */}
          <div className="form-group">
            <label htmlFor="email" className="form-label">
              Email Address
            </label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleInputChange}
              className={`form-input ${errors.email ? 'form-input--error' : ''}`}
              placeholder="Enter your email"
              autoComplete="email"
              required
              aria-invalid={errors.email ? 'true' : 'false'}
              aria-describedby={errors.email ? 'email-error' : undefined}
            />
            {errors.email && (
              <span id="email-error" className="error-message" role="alert">
                {errors.email}
              </span>
            )}
          </div>

          {/* Password Field */}
          <div className="form-group">
            <label htmlFor="password" className="form-label">
              Password
            </label>
            <div className="password-input-wrapper">
              <input
                type={showPassword ? 'text' : 'password'}
                id="password"
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                className={`form-input ${errors.password ? 'form-input--error' : ''}`}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
                aria-invalid={errors.password ? 'true' : 'false'}
                aria-describedby={errors.password ? 'password-error' : undefined}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={togglePasswordVisibility}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                <span className={`password-icon ${showPassword ? 'password-icon--hide' : 'password-icon--show'}`}>
                  {showPassword ? '👁️' : '👁️‍🗨️'}
                </span>
              </button>
            </div>
            {errors.password && (
              <span id="password-error" className="error-message" role="alert">
                {errors.password}
              </span>
            )}
          </div>

          {/* Submit Error */}
          {errors.submit && (
            <div className="submit-error" role="alert">
              {errors.submit}
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            className={`submit-button ${isSubmitting ? 'submit-button--loading' : ''}`}
            disabled={isSubmitting}
            aria-label={isSubmitting ? 'Signing in...' : 'Sign in'}
          >
            {isSubmitting ? (
              <>
                <span className="loading-spinner"></span>
                Signing In...
              </>
            ) : (
              'Sign In'
            )}
          </button>

          {/* Additional Options */}
          <div className="form-footer">
            <a href="/forgot-password" className="forgot-password-link">
              Forgot your password?
            </a>
          </div>
        </form>
      </div>
    </div>
  );
};

export default LoginForm;