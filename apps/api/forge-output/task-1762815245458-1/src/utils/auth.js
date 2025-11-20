/**
 * Authentication utilities
 * Handles user authentication and related API calls
 */

/**
 * API configuration
 */
const API_CONFIG = {
  baseUrl: process.env.REACT_APP_API_URL || 'https://api.yourapp.com',
  timeout: 10000, // 10 seconds
  retries: 3
};

/**
 * HTTP client utility with error handling and retries
 * @param {string} url - API endpoint URL
 * @param {Object} options - Fetch options
 * @param {number} retryCount - Current retry attempt
 * @returns {Promise<Response>} Fetch response
 */
const httpClient = async (url, options = {}, retryCount = 0) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_CONFIG.timeout);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        ...options.headers
      }
    });

    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    
    // Retry on network errors (not on HTTP errors)
    if (retryCount < API_CONFIG.retries && 
        (error.name === 'AbortError' || error.name === 'TypeError')) {
      console.warn(`Request failed, retrying... (${retryCount + 1}/${API_CONFIG.retries})`);
      await new Promise(resolve => setTimeout(resolve, 1000 * (retryCount + 1))); // Exponential backoff
      return httpClient(url, options, retryCount + 1);
    }
    
    throw error;
  }
};

/**
 * Authenticates user with email and password
 * @param {Object} credentials - User credentials
 * @param {string} credentials.email - User email
 * @param {string} credentials.password - User password
 * @returns {Promise<Object>} Authentication result
 */
export const loginUser = async (credentials) => {
  try {
    // Input validation
    if (!credentials || !credentials.email || !credentials.password) {
      throw new Error('Email and password are required');
    }

    // Prepare request
    const loginUrl = `${API_CONFIG.baseUrl}/auth/login`;
    const requestBody = {
      email: credentials.email.toLowerCase().trim(),
      password: credentials.password
    };

    // Make API request
    const response = await httpClient(loginUrl, {
      method: 'POST',
      body: JSON.stringify(requestBody)
    });

    // Parse response
    const data = await response.json();

    if (!response.ok) {
      // Handle specific HTTP error codes
      switch (response.status) {
        case 401:
          return {
            success: false,
            message: 'Invalid email or password. Please try again.'
          };
        case 429:
          return {
            success: false,
            message: 'Too many login attempts. Please try again later.'
          };
        case 500:
          return {
            success: false,
            message: 'Server error. Please try again later.'
          };
        default:
          return {
            success: false,
            message: data.message || 'Login failed. Please try again.'
          };
      }
    }

    // Validate response data
    if (!data.token || !data.user) {
      throw new Error('Invalid response from server');
    }

    // Store authentication token securely
    await storeAuthToken(data.token);

    // Store user data
    await storeUserData(data.user);

    return {
      success: true,
      message: 'Login successful',
      user: data.user,
      token: data.token
    };

  } catch (error) {
    console.error('Login error:', error);

    // Handle different types of errors
    if (error.name === 'AbortError') {
      return {
        success: false,
        message: 'Request timed out. Please check your connection and try again.'
      };
    }

    if (error.name === 'TypeError') {
      return {
        success: false,
        message: 'Network error. Please check your connection and try again.'
      };
    }

    return {
      success: false,
      message: error.message || 'An unexpected error occurred. Please try again.'
    };
  }
};

/**
 * Stores authentication token securely
 * @param {string} token - JWT token
 * @returns {Promise<void>}
 */
const storeAuthToken = async (token) => {
  try {
    // In a real application, consider using more secure storage
    // For production, you might want to use httpOnly cookies
    localStorage.setItem('authToken', token);
    
    // Set token expiration check
    const payload = parseJWT(token);
    if (payload && payload.exp) {
      const expirationTime = payload.exp * 1000; // Convert to milliseconds
      localStorage.setItem('tokenExpiration', expirationTime.toString());
    }
  } catch (error) {
    console.error('Error storing auth token:', error);
    throw new Error('Failed to store authentication token');
  }
};

/**
 * Stores user data securely
 * @param {Object} userData - User information
 * @returns {Promise<void>}
 */
const storeUserData = async (userData) => {
  try {
    // Remove sensitive information before storing
    const safeUserData = {
      id: userData.id,
      email: userData.email,
      name: userData.name,
      // Don't store sensitive fields like password, etc.
    };

    localStorage.setItem('userData', JSON.stringify(safeUserData));
  } catch (error) {
    console.error('Error storing user data:', error);
    throw new Error('Failed to store user data');
  }
};

/**
 * Parses JWT token to extract payload
 * @param {string} token - JWT token
 * @returns {Object|null} Token payload or null if invalid
 */
const parseJWT = (token) => {
  try {
    const base64Payload = token.split('.')[1];
    const payload = JSON.parse(atob(base64Payload));
    return payload;
  } catch (error) {
    console.error('Error parsing JWT:', error);
    return null;
  }
};

/**
 * Retrieves stored authentication token
 * @returns {string|null} Auth token or null if not found
 */
export const getAuthToken = () => {
  try {
    const token = localStorage.getItem('authToken');
    const expiration = localStorage.getItem('tokenExpiration');

    if (!token) return null;

    // Check if token is expired
    if (expiration && Date.now() > parseInt(expiration)) {
      // Token is expired, remove it
      removeAuthToken();
      return null;
    }

    return token;
  } catch (error) {
    console.error('Error retrieving auth token:', error);
    return null;
  }
};

/**
 * Removes stored authentication data
 * @returns