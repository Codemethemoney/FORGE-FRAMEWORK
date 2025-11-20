/**
 * FORGE Framework API Client
 *
 * Replaces @base44/sdk with direct calls to FORGE backend API.
 * Connects to real FORGE services using @forge/tcode-core, @forge/usa-contracts, etc.
 */

// Get API URL from environment or use default
const FORGE_API_URL = import.meta.env.VITE_FORGE_API_URL || 'http://localhost:3000';

/**
 * FORGE API Client
 * Makes HTTP requests to FORGE backend services
 */
export const forgeClient = {
  /**
   * Make an API call to FORGE backend
   * @param {string} endpoint - API endpoint path (e.g., '/api/v1/tcode/store')
   * @param {string} method - HTTP method (GET, POST, PUT, DELETE)
   * @param {object} body - Request body (for POST, PUT)
   * @param {object} options - Additional fetch options
   * @returns {Promise<any>} API response data
   */
  async call(endpoint, method = 'GET', body = null, options = {}) {
    const fetchOptions = {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    };

    // Add body for non-GET requests
    if (body && method !== 'GET') {
      fetchOptions.body = JSON.stringify(body);
    }

    try {
      const response = await fetch(`${FORGE_API_URL}${endpoint}`, fetchOptions);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error(`FORGE API Error [${method} ${endpoint}]:`, error);
      throw error;
    }
  },

  /**
   * GET request helper
   */
  async get(endpoint, options = {}) {
    return this.call(endpoint, 'GET', null, options);
  },

  /**
   * POST request helper
   */
  async post(endpoint, body, options = {}) {
    return this.call(endpoint, 'POST', body, options);
  },

  /**
   * PUT request helper
   */
  async put(endpoint, body, options = {}) {
    return this.call(endpoint, 'PUT', body, options);
  },

  /**
   * DELETE request helper
   */
  async delete(endpoint, options = {}) {
    return this.call(endpoint, 'DELETE', null, options);
  },

  /**
   * Health check - verify backend is running
   */
  async healthCheck() {
    try {
      const response = await this.get('/api/v1/health');
      return response.success === true;
    } catch (error) {
      console.error('FORGE backend is not reachable:', error);
      return false;
    }
  },
};

/**
 * Initialize FORGE client on module load
 * Performs health check and logs connection status
 */
if (typeof window !== 'undefined') {
  forgeClient.healthCheck()
    .then(healthy => {
      if (healthy) {
        console.log('✅ Connected to FORGE backend at', FORGE_API_URL);
      } else {
        console.warn('⚠️ FORGE backend not responding at', FORGE_API_URL);
        console.warn('   Make sure backend is running: cd apps/api && npm start');
      }
    })
    .catch(err => {
      console.error('❌ Failed to connect to FORGE backend:', err);
    });
}

export default forgeClient;
