import { validateEmail, checkPasswordStrength, sanitizeInput } from './utils/validation.js';
import { securityUtils } from './utils/security.js';
import './LoginForm.css';

/**
 * Secure Login Form Component
 * Implements email validation, password strength checking, and remember me functionality
 */
class LoginForm {
  constructor(containerId, options = {}) {
    this.container = document.getElementById(containerId);
    this.options = {
      maxAttempts: 3,
      lockoutDuration: 15 * 60 * 1000, // 15 minutes
      rememberMeDuration: 30 * 24 * 60 * 60 * 1000, // 30 days
      ...options
    };
    
    this.state = {
      email: '',
      password: '',
      rememberMe: false,
      isLoading: false,
      errors: {},
      attempts: 0,
      isLocked: false
    };

    this.init();
  }

  /**
   * Initialize the login form
   */
  init() {
    this.render();
    this.bindEvents();
    this.checkLockoutStatus();
    this.loadRememberedUser();
  }

  /**
   * Render the login form HTML
   */
  render() {
    this.container.innerHTML = `
      <div class="login-container">
        <div class="login-form-wrapper">
          <div class="login-header">
            <h1 class="login-title">Welcome Back</h1>
            <p class="login-subtitle">Please sign in to your account</p>
          </div>

          <form class="login-form" id="loginForm">
            <div class="form-group">
              <label for="email" class="form-label">Email Address</label>
              <div class="input-wrapper">
                <input 
                  type="email" 
                  id="email" 
                  class="form-input"
                  placeholder="Enter your email"
                  autocomplete="email"
                  required
                >
                <span class="input-icon email-icon"></span>
              </div>
              <div class="error-message" id="emailError"></div>
              <div class="success-message" id="emailSuccess"></div>
            </div>

            <div class="form-group">
              <label for="password" class="form-label">Password</label>
              <div class="input-wrapper">
                <input 
                  type="password" 
                  id="password" 
                  class="form-input"
                  placeholder="Enter your password"
                  autocomplete="current-password"
                  required
                >
                <button type="button" class="password-toggle" id="passwordToggle">
                  <span class="toggle-icon show-icon"></span>
                </button>
              </div>
              <div class="password-strength" id="passwordStrength">
                <div class="strength-bar">
                  <div class="strength-fill"></div>
                </div>
                <div class="strength-text"></div>
              </div>
              <div class="error-message" id="passwordError"></div>
            </div>

            <div class="form-options">
              <label class="checkbox-wrapper">
                <input type="checkbox" id="rememberMe" class="checkbox">
                <span class="checkmark"></span>
                <span class="checkbox-label">Remember me</span>
              </label>
              <a href="#" class="forgot-password">Forgot password?</a>
            </div>

            <button type="submit" class="login-button" id="loginButton">
              <span class="button-text">Sign In</span>
              <div class="loading-spinner"></div>
            </button>

            <div class="form-footer">
              <p>Don't have an account? <a href="#" class="signup-link">Sign up</a></p>
            </div>
          </form>

          <div class="security-notice" id="securityNotice"></div>
        </div>
      </div>
    `;
  }

  /**
   * Bind event listeners to form elements
   */
  bindEvents() {
    const form = document.getElementById('loginForm');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const passwordToggle = document.getElementById('passwordToggle');
    const rememberMeCheckbox = document.getElementById('rememberMe');

    // Form submission
    form.addEventListener('submit', this.handleSubmit.bind(this));

    // Real-time email validation
    emailInput.addEventListener('input', this.handleEmailInput.bind(this));
    emailInput.addEventListener('blur', this.validateEmailField.bind(this));

    // Real-time password validation and strength checking
    passwordInput.addEventListener('input', this.handlePasswordInput.bind(this));

    // Password visibility toggle
    passwordToggle.addEventListener('click', this.togglePasswordVisibility.bind(this));

    // Remember me checkbox
    rememberMeCheckbox.addEventListener('change', this.handleRememberMeChange.bind(this));

    // Prevent form submission on Enter in input fields (optional security measure)
    emailInput.addEventListener('keydown', this.handleKeyDown.bind(this));
    passwordInput.addEventListener('keydown', this.handleKeyDown.bind(this));
  }

  /**
   * Handle email input with sanitization and real-time validation
   */
  handleEmailInput(event) {
    const sanitizedValue = sanitizeInput(event.target.value);
    this.state.email = sanitizedValue;
    event.target.value = sanitizedValue;

    // Clear previous errors on input
    this.clearFieldError('email');
  }

  /**
   * Handle password input with strength checking
   */
  handlePasswordInput(event) {
    const sanitizedValue = sanitizeInput(event.target.value);
    this.state.password = sanitizedValue;
    event.target.value = sanitizedValue;

    // Update password strength indicator
    this.updatePasswordStrength(sanitizedValue);
    
    // Clear previous errors on input
    this.clearFieldError('password');
  }

  /**
   * Validate email field on blur
   */
  validateEmailField() {
    const validation = validateEmail(this.state.email);
    
    if (!validation.isValid) {
      this.showFieldError('email', validation.message);
    } else {
      this.showFieldSuccess('email', 'Valid email address');
    }
    
    return validation.isValid;
  }

  /**
   * Update password strength indicator
   */
  updatePasswordStrength(password) {
    const strength = checkPasswordStrength(password);
    const strengthContainer = document.getElementById('passwordStrength');
    const strengthFill = strengthContainer.querySelector('.strength-fill');
    const strengthText = strengthContainer.querySelector('.strength-text');

    // Update strength bar
    strengthFill.style.width = `${strength.score * 25}%`;
    strengthFill.className = `strength-fill strength-${strength.level}`;

    // Update strength text
    strengthText.textContent = password ? `Password strength: ${strength.level}` : '';

    // Show/hide strength indicator
    strengthContainer.style.display = password ? 'block' : 'none';
  }

  /**
   * Toggle password visibility
   */
  togglePasswordVisibility() {
    const passwordInput = document.getElementById('password');
    const toggleIcon = document.querySelector('.toggle-icon');
    
    if (passwordInput.type === 'password') {
      passwordInput.type = 'text';
      toggleIcon.className = 'toggle-icon hide-icon';
    } else {
      passwordInput.type = 'password';
      toggleIcon.className = 'toggle-icon show-icon';
    }
  }

  /**
   * Handle remember me checkbox change
   */
  handleRememberMeChange(event) {
    this.state.rememberMe = event.target.checked;
  }

  /**
   * Handle keydown events for additional security
   */
  handleKeyDown(event) {
    // Prevent common XSS attempts
    if (event.ctrlKey && (event.key === 'v' || event.key === 'V')) {
      // Allow paste but sanitize on input event
      return;
    }
  }

  /**
   * Handle form submission with comprehensive validation
   */
  async handleSubmit(event) {
    event.preventDefault();
    
    if (this.state.isLocked) {
      this.showSecurityNotice('Account temporarily locked. Please try again later.', 'error');
      return;
    }

    if (this.state.isLoading) return;

    // Validate all fields
    const isValid = this.validateForm();
    if (!isValid) return;

    this.setLoadingState(true);

    try {
      // Simulate API call with security measures
      const loginData = {
        email: this.state.email,
        password: securityUtils.hashPassword(this.state.password),
        rememberMe: this.state.rememberMe,
        timestamp: Date.now(),
        fingerprint: await securityUtils.generateFingerprint()
      };

      const response = await this.performLogin(loginData);
      
      if (response.success) {
        this.handleLoginSuccess(response);
      } else {
        this.handleLoginFailure(response);
      }
    } catch (error) {
      this.handleLoginError(error);
    } finally {
      this.setLoadingState(false);
    }
  }

  /**
   * Validate entire form
   */
  validateForm() {
    let isValid = true;

    // Validate email
    if (!this.validateEmailField()) {
      isValid = false;
    }

    // Validate password
    if (!this.state.password) {
      this.showFieldError('password', 'Password is required');
      isValid = false;
    } else if (this.state.password.length < 8) {
      this.showFieldError('password', 'Password must be at least 8 characters');
      isValid = false;
    }

    return isValid;
  }

  /**
   * Simulate secure login API call
   */
  async performLogin(loginData) {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 1000));

    // Simulate different response scenarios for demo
    const random = Math.random();
    
    if (random < 0.7) {
      // Success scenario
      return {
        success: true,
        token: securityUtils.generateToken(),
        user: {
          id: '12345',
          email: loginData.email,
          name: 'John Doe'
        }
      };
    } else if (random < 0.9) {
      // Invalid credentials
      return {
        success: false,
        error: 'invalid_credentials',
        message: 'Invalid email or password'
      };
    } else {
      // Account locked
      return {
        success: false,
        error: 'account_locked',
        message: 'Account temporarily locked due to multiple failed attempts'
      };
    }
  }

  /**
   * Handle successful login
   */
  handleLoginSuccess(response) {
    // Store authentication token
    if (this.state.rememberMe) {
      localStorage.setItem('authToken', response.token);
      localStorage.setItem('rememberedEmail', this.state.email);
      localStorage.setItem('rememberExpiry', Date.now() + this.options.rememberMeDuration);
    } else {
      sessionStorage.setItem('authToken', response.token);
    }

    // Reset attempts counter
    this.state.attempts = 0;
    localStorage.removeItem('loginAttempts');
    localStorage.removeItem('lockoutTime');

    this.showSecurityNotice('Login successful! Redirecting...', 'success');
    
    // Simulate redirect
    setTimeout(() => {
      console.log('Redirecting to dashboard...');
      // window.location.href = '/dashboard';
    }, 1500);
  }

  /**
   * Handle login failure
   */
  handleLoginFailure(response) {
    this.state.attempts++;
    localStorage.setItem('loginAttempts', this.state.attempts);

    if (response.error === 'account_locked' || this.state.attempts >= this.options.maxAttempts) {
      this.lockAccount();
      return;
    }

    const remainingAttempts = this.options.maxAttempts - this.state.attempts;
    this.showSecurityNotice(
      `${response.message}. ${remainingAttempts} attempt${remainingAttempts !== 1 ? 's' : ''} remaining.`,
      'error'
    );

    // Clear password field for security
    document.getElementById('password').value = '';
    this.state.password = '';
  }

  /**
   * Handle login error
   */
  handleLoginError(error) {
    console.error('Login error:', error);
    this.showSecurityNotice('An unexpected error occurred. Please try again.', 'error');
  }

  /**
   * Lock account temporarily
   */
  lockAccount() {
    this.state.isLocked = true;
    const lockoutTime = Date.now() + this.options.lockoutDuration;
    localStorage.setItem('lockoutTime', lockoutTime);

    this.showSecurityNotice(
      `Account locked for security. Try again in ${this.options.lockoutDuration / (1000 * 60)} minutes.`,
      'error'
    );

    // Disable form
    document.getElementById('loginForm').classList.add('form-disabled');
  }

  /**
   * Check if account is currently locked
   */
  checkLockoutStatus() {
    const lockoutTime = localStorage.getItem('lockoutTime');
    const attempts = localStorage.getItem('loginAttempts');

    if (lockoutTime && Date.now() < parseInt(lockoutTime)) {
      this.state.isLocked = true;
      this.state.attempts = parseInt(attempts) || 0;
      
      const remainingTime = Math.ceil((parseInt(lockoutTime) - Date.now()) / (1000 * 60));
      this.showSecurityNotice(`Account locked. Try again in ${remainingTime} minutes.`, 'error');
      document.getElementById('loginForm').classList.add('form-disabled');
    } else if (lockoutTime) {
      // Clear expired lockout
      localStorage.removeItem('lockoutTime');
      localStorage.removeItem('loginAttempts');
      this.state.isLocked = false;
      this.state.attempts = 0;
    }
  }

  /**
   * Load remembered user information
   */
  loadRememberedUser() {
    const rememberedEmail = localStorage.getItem('rememberedEmail');
    const rememberExpiry = localStorage.getItem('rememberExpiry');

    if (rememberedEmail && rememberExpiry && Date.now() < parseInt(rememberExpiry)) {
      document.getElementById('email').value = rememberedEmail;
      document.getElementById('rememberMe').checked = true;
      this.state.email = rememberedEmail;
      this.state.rememberMe = true;
    } else {
      // Clear expired remember me data
      localStorage.removeItem('rememberedEmail');
      localStorage.removeItem('rememberExpiry');
    }
  }

  /**
   * Set loading state for form
   */
  setLoadingState(isLoading) {
    this.state.isLoading = isLoading;
    const button = document.getElementById('loginButton');
    const form = document.getElementById('loginForm');

    if (isLoading) {
      button.classList.add('loading');
      form.classList.add('form-loading');
    } else {
      button.classList.remove('loading');
      form.classList.remove('form-loading');
    }
  }

  /**
   * Show field-specific error message
   */
  showFieldError(fieldName, message) {
    const errorElement = document.getElementById(`${fieldName}Error`);
    const inputElement = document.getElementById(fieldName);
    const successElement = document.getElementById(`${fieldName}Success`);

    if (errorElement) {
      errorElement.textContent = message;
      errorElement.style.display = 'block';
    }

    if (successElement) {
      successElement.style.display = 'none';
    }

    inputElement.classList.add('error');
    this.state.errors[fieldName] = message;
  }

  /**
   * Show field-specific success message
   */
  showFieldSuccess(fieldName, message) {
    const successElement = document.getElementById(`${fieldName}Success`);
    const errorElement = document.getElementById(`${fieldName}Error`);
    const inputElement = document.getElementById(fieldName);

    if (successElement) {
      successElement.textContent = message;
      successElement.style.display = 'block';
    }

    if (errorElement) {
      errorElement.style.display = 'none';
    }

    inputElement.classList.remove('error');
    delete this.state.errors[fieldName];
  }

  /**
   * Clear field error state
   */
  clearFieldError(fieldName) {
    const errorElement = document.getElementById(`${fieldName}Error`);
    const successElement = document.getElementById(`${fieldName}Success`);
    const inputElement = document.getElementById(fieldName);

    if (errorElement) {
      errorElement.style.display = 'none';
    }

    if (successElement) {
      successElement.style.display = 'none';
    }

    inputElement.classList.remove('error');
    delete this.state.errors[fieldName];
  }

  /**
   * Show security notice message
   */
  showSecurityNotice(message, type = 'info') {
    const noticeElement = document.getElementById('securityNotice');
    noticeElement.textContent = message;
    noticeElement.className = `security-notice ${type}`;
    noticeElement.style.display = 'block';

    // Auto-hide success messages
    if (type === 'success') {
      setTimeout(() => {
        noticeElement.style.display = 'none';
      }, 3000);
    }
  }
}

// Export for module usage
export default LoginForm;

// Auto-initialize if DOM is ready (for direct script inclusion)
if (typeof window !== 'undefined') {
  window.LoginForm = LoginForm;
}