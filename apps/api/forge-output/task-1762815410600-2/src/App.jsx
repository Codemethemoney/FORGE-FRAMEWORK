import React, { useState, useCallback } from 'react';
import LoginForm from './components/LoginForm';
import './App.css';

/**
 * Simulates login API call
 * @param {Object} credentials - User credentials
 * @returns {Promise} - Promise that resolves with user data or rejects with error
 */
const mockLoginApi = (credentials) => {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      // Simulate different scenarios for demo purposes
      if (credentials.email === 'error@example.com') {
        reject(new Error('Invalid email or password'));
      } else if (credentials.email === 'demo@example.com' && credentials.password === 'password123') {
        resolve({ id: 1, email: credentials.email, name: 'Demo User' });
      } else {
        reject(new Error('Invalid email or password'));
      }
    }, 1500);
  });
};

/**
 * Simulates forgot password API call
 * @param {string} email - User email
 * @returns {Promise} - Promise that resolves when email is sent
 */
const mockForgotPasswordApi = (email) => {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (!email) {
        reject(new Error('Please enter your email address first'));
      } else {
        resolve({ message: 'Password reset email sent' });
      }
    }, 1000);
  });
};

/**
 * Main App Component
 */
const App = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  /**
   * Handles user login attempt
   */
  const handleLogin = useCallback(async (credentials) => {
    setIsLoading(true);
    setError('');
    setSuccessMessage('');
    
    try {
      const user = await mockLoginApi(credentials);
      console.log('Login successful:', user);
      setSuccessMessage(`Welcome back, ${user.name}!`);
      // Here you would typically redirect the user or update app state
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Handles forgot password request
   */
  const handleForgotPassword = useCallback(async (email) => {
    setIsLoading(true);
    setError('');
    setSuccessMessage('');
    
    try {
      await mockForgotPasswordApi(email);
      setSuccessMessage('Password reset instructions have been sent to your email address.');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return (
    <div className="app">
      {successMessage && (
        <div className="app__success-message" role="alert">
          {successMessage}
        </div>
      )}
      
      <LoginForm
        onLogin={handleLogin}
        onForgotPassword={handleForgotPassword}
        isLoading={isLoading}
        error={error}
      />
      
      {/* Demo credentials info */}
      <div className="app__demo-info">
        <h3>Demo Credentials:</h3>
        <p><strong>Email:</strong> demo@example.com</p>
        <p><strong>Password:</strong> password123</p>
        <p><small>Try "error@example.com" to see error handling</small></p>
      </div>
    </div>
  );
};

export default App;