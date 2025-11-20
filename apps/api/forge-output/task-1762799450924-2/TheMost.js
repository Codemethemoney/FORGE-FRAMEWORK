// Production-ready app.js for dashboard management
(function() {
    'use strict';

    // Constants
    const API_BASE_URL = '/api';
    const TOKEN_KEY = 'auth_token';
    const LOW_STOCK_THRESHOLD = 10;

    // DOM element selectors
    const elements = {
        loginForm: '#loginForm',
        loginButton: '#loginButton',
        logoutButton: '#logoutButton',
        dashboardContainer: '#dashboard',
        loginContainer: '#loginContainer',
        totalProductsElement: '#totalProducts',
        totalOrdersElement: '#totalOrders',
        totalSuppliersElement: '#totalSuppliers',
        lowStockCountElement: '#lowStockCount',
        productsTableBody: '#productsTable tbody',
        lowStockAlertsContainer: '#lowStockAlerts',
        recentOrdersContainer: '#recentOrders',
        errorMessage: '#errorMessage',
        loadingSpinner: '#loadingSpinner'
    };

    // Utility functions
    const getElement = (selector) => document.querySelector(selector);
    const getAllElements = (selector) => document.querySelectorAll(selector);

    /**
     * Token management utilities
     */
    const tokenManager = {
        save: (token) => {
            try {
                localStorage.setItem(TOKEN_KEY, token);
                return true;
            } catch (error) {
                console.error('Failed to save token:', error);
                return false;
            }
        },
        
        get: () => {
            try {
                return localStorage.getItem(TOKEN_KEY);
            } catch (error) {
                console.error('Failed to retrieve token:', error);
                return null;
            }
        },
        
        remove: () => {
            try {
                localStorage.removeItem(TOKEN_KEY);
                return true;
            } catch (error) {
                console.error('Failed to remove token:', error);
                return false;
            }
        },
        
        isValid: (token) => {
            if (!token) return false;
            try {
                const payload = JSON.parse(atob(token.split('.')[1]));
                return payload.exp * 1000 > Date.now();
            } catch (error) {
                console.error('Invalid token format:', error);
                return false;
            }
        }
    };

    /**
     * HTTP client with authentication
     */
    const apiClient = {
        /**
         * Generic fetch wrapper with error handling
         * @param {string} endpoint - API endpoint
         * @param {Object} options - Fetch options
         * @returns {Promise<Object>} Response data
         */
        request: async (endpoint, options = {}) => {
            const token = tokenManager.get();
            const url = `${API_BASE_URL}${endpoint}`;
            
            const config = {
                headers: {
                    'Content-Type': 'application/json',
                    ...(token && { 'Authorization': `Bearer ${token}` }),
                    ...options.headers
                },
                ...options
            };

            try {
                const response = await fetch(url, config);
                
                if (!response.ok) {
                    if (response.status === 401) {
                        tokenManager.remove();
                        showLogin();
                        throw new Error('Authentication expired. Please log in again.');
                    }
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }

                const contentType = response.headers.get('content-type');
                if (contentType && contentType.includes('application/json')) {
                    return await response.json();
                }
                
                return await response.text();
            } catch (error) {
                console.error(`API request failed for ${endpoint}:`, error);
                throw error;
            }
        },

        get: (endpoint) => apiClient.request(endpoint),
        
        post: (endpoint, data) => apiClient.request(endpoint, {
            method: 'POST',
            body: JSON.stringify(data)
        })
    };

    /**
     * UI state management
     */
    const uiManager = {
        showError: (message) => {
            const errorElement = getElement(elements.errorMessage);
            if (errorElement) {
                errorElement.textContent = message;
                errorElement.style.display = 'block';
                setTimeout(() => {
                    errorElement.style.display = 'none';
                }, 5000);
            }
        },

        showLoading: (show = true) => {
            const spinner = getElement(elements.loadingSpinner);
            if (spinner) {
                spinner.style.display = show ? 'block' : 'none';
            }
        },

        toggleContainers: (showDashboard) => {
            const dashboard = getElement(elements.dashboardContainer);
            const login = getElement(elements.loginContainer);
            
            if (dashboard && login) {
                dashboard.style.display = showDashboard ? 'block' : 'none';
                login.style.display = showDashboard ? 'none' : 'block';
            }
        },

        updateElement: (selector, content, isHTML = false) => {
            const element = getElement(selector);
            if (element) {
                if (isHTML) {
                    element.innerHTML = content;
                } else {
                    element.textContent = content;
                }
            }
        }
    };

    /**
     * Authentication handlers
     */
    const authHandler = {
        /**
         * Handle login form submission
         * @param {Event} event - Form submission event
         */
        handleLogin: async (event) => {
            event.preventDefault();
            
            const formData = new FormData(event.target);
            const credentials = {
                email: formData.get('email')?.trim(),
                password: formData.get('password')
            };

            if (!credentials.email || !credentials.password) {
                uiManager.showError('Please enter both email and password');
                return;
            }

            const loginButton = getElement(elements.loginButton);
            const originalText = loginButton?.textContent;
            
            try {
                if (loginButton) loginButton.textContent = 'Logging in...';
                uiManager.showLoading(true);

                const response = await apiClient.post('/auth/login', credentials);
                
                if (response.token) {
                    if (tokenManager.save(response.token)) {
                        await showDashboard();
                        event.target.reset();
                    } else {
                        throw new Error('Failed to save authentication token');
                    }
                } else {
                    throw new Error('Invalid login response');
                }
            } catch (error) {
                console.error('Login error:', error);
                uiManager.showError(error.message || 'Login failed. Please try again.');
            } finally {
                uiManager.showLoading(false);
                if (loginButton) loginButton.textContent = originalText;
            }
        },

        /**
         * Handle logout action
         */
        handleLogout: () => {
            if (tokenManager.remove()) {
                showLogin();
            } else {
                uiManager.showError('Logout failed. Please try again.');
            }
        }
    };

    /**
     * Data fetching utilities
     */
    const dataFetcher = {
        /**
         * Fetch all required data concurrently
         * @returns {Promise<Object>} Combined data from all endpoints
         */
        fetchAllData: async () => {
            try {
                const [products, orders, suppliers] = await Promise.all([
                    apiClient.get('/products'),
                    apiClient.get('/orders'),
                    apiClient.get('/suppliers')
                ]);

                return { products, orders, suppliers };
            } catch (error) {
                console.error('Failed to fetch data:', error);
                throw error;
            }
        }
    };

    /**
     * Dashboard rendering functions
     */
    const dashboardRenderer = {
        /**
         * Update dashboard statistics
         * @param {Object} data - Combined data object
         */
        updateStats: (data) => {
            const { products, orders, suppliers } = data;
            const lowStockItems = products.filter(product => product.stock <= LOW_STOCK_THRESHOLD);

            uiManager.updateElement(elements.totalProductsElement, products.length);
            uiManager.updateElement(elements.totalOrdersElement, orders.length);
            uiManager.updateElement(elements.totalSuppliersElement, suppliers.length);
            uiManager.updateElement(elements.lowStockCountElement, lowStockItems.length);
        },

        /**
         * Render products table
         * @param {Array} products - Array of product objects
         */
        renderProductsTable: (products) => {
            const tableBody = getElement(elements.productsTableBody);
            if (!tableBody) return;

            const rows = products.map(product => `
                <tr class="${product.stock <= LOW_STOCK_THRESHOLD ? 'low-stock' : ''}">
                    <td>${this.escapeHtml(product.name || 'N/A')}</td>
                    <td>${this.escapeHtml(product.category || 'N/A')}</td>
                    <td>$${this.formatCurrency(product.price)}</td>
                    <td class="${product.stock <= LOW_STOCK_THRESHOLD ? 'text-danger' : ''}">${product.stock || 0}</td>
                    <td>
                        <span class="badge ${product.status === 'active' ? 'badge-success' : 'badge-warning'}">
                            ${this.escapeHtml(product.status || 'unknown')}
                        </span>
                    </td>
                </tr>
            `).join('');

            uiManager.updateElement(elements.productsTableBody, rows, true);
        },

        /**
         * Render low stock alerts
         * @param {Array} products - Array of product objects
         */
        renderLowStockAlerts: (products) => {
            const lowStockItems = products.filter(product => product.stock <= LOW_STOCK_THRESHOLD);
            const container = getElement(elements.lowStockAlertsContainer);
            if (!container) return;

            if (lowStockItems.length === 0) {
                uiManager.updateElement(elements.lowStockAlertsContainer, 
                    '<div class="alert alert-success">All products are adequately stocked!</div>', true);
                return;
            }

            const alerts = lowStockItems.map(product => `
                <div class="alert alert-warning d-flex justify-content-between align-items-center">
                    <div>
                        <strong>${this.escapeHtml(product.name)}</strong> 
                        - Only ${product.stock} left in stock
                    </div>
                    <span class="badge badge-warning">${product.stock}</span>
                </div>
            `).join('');

            uiManager.updateElement(elements.lowStockAlertsContainer, alerts, true);
        },

        /**
         * Render recent orders
         * @param {Array} orders - Array of order objects
         */
        renderRecentOrders: (orders) => {
            const container = getElement(elements.recentOrdersContainer);
            if (!container) return;

            const recentOrders = orders
                .sort((a, b) => new Date(b.created_at || b.date) - new Date(a.created_at || a.date))
                .slice(0, 5);

            if (recentOrders.length === 0) {
                uiManager.updateElement(elements.recentOrdersContainer, 
                    '<div class="alert alert-info">No recent orders found.</div>', true);
                return;
            }

            const ordersList = recentOrders.map(order => `
                <div class="card mb-2">
                    <div class="card-body p-3">
                        <div class="d-flex justify-content-between align-items-center">
                            <div>
                                <h6 class="card-title mb-1">Order #${this.escapeHtml(order.id || 'N/A')}</h6>
                                <small class="text-muted">${this.formatDate(order.created_at || order.date)}</small>
                            </div>
                            <div class="text-right">
                                <div class="h6 mb-1">$${this.formatCurrency(order.total || 0)}</div>
                                <span class="badge ${this.getOrderStatusClass(order.status)}">
                                    ${this.escapeHtml(order.status || 'pending')}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            `).join('');

            uiManager.updateElement(elements.recentOrdersContainer, ordersList, true);
        },

        /**
         * Utility function to escape HTML
         * @param {string} text - Text to escape
         * @returns {string} Escaped text
         */
        escapeHtml: (text) => {
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
        },

        /**
         * Format currency values
         * @param {number} amount - Amount to format
         * @returns {string} Formatted currency
         */
        formatCurrency: (amount) => {
            return parseFloat(amount || 0).toFixed(2);
        },

        /**
         * Format date strings
         * @param {string} dateString - Date string to format
         * @returns {string} Formatted date
         */
        formatDate: (dateString) => {
            if (!dateString) return 'N/A';
            try {
                return new Date(dateString).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric'
                });
            } catch (error) {
                return 'Invalid Date';
            }
        },

        /**
         * Get CSS class for order status
         * @param {string} status - Order status
         * @returns {string} CSS class name
         */
        getOrderStatusClass: (status) => {
            const statusClasses = {
                completed: 'badge-success',
                pending: 'badge-warning',
                cancelled: 'badge-danger',
                processing: 'badge-info'
            };
            return statusClasses[status?.toLowerCase()] || 'badge-secondary';
        }
    };

    /**
     * Main application functions
     */
    const showLogin = () => {
        uiManager.toggleContainers(false);
    };

    const showDashboard = async () => {
        uiManager.toggleContainers(true);
        uiManager.showLoading(true);
        
        try {
            const data = await dataFetcher.fetchAllData();
            
            dashboardRenderer.updateStats(data);
            dashboardRenderer.renderProductsTable(data.products);
            dashboardRenderer.renderLowStockAlerts(data.products);
            dashboardRenderer.renderRecentOrders(data.orders);
        } catch (error) {
            console.error('Dashboard loading error:', error);
            uiManager.showError('Failed to load dashboard data. Please refresh the page.');
        } finally {
            uiManager.showLoading(false);
        }
    };

    /**
     * Initialize application
     */
    const initializeApp = () => {
        // Set up event listeners
        const loginForm = getElement(elements.loginForm);
        const logoutButton = getElement(elements.logoutButton);

        if (loginForm) {
            loginForm.addEventListener('submit', authHandler.handleLogin);
        }

        if (logoutButton) {
            logoutButton.addEventListener('click', authHandler.handleLogout);
        }

        // Check for existing valid token
        const existingToken = tokenManager.get();
        if (existingToken && tokenManager.isValid(existingToken)) {
            showDashboard();
        } else {
            tokenManager.remove(); // Remove invalid token
            showLogin();
        }

        // Set up periodic token validation
        setInterval(() => {
            const token = tokenManager.get();
            if (token && !tokenManager.isValid(token)) {
                console.log('Token expired, redirecting to login');
                tokenManager.remove();
                showLogin();
            }
        }, 60000); // Check every minute
    };

    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializeApp);
    } else {
        initializeApp();
    }

    // Handle page visibility changes to refresh data
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && getElement(elements.dashboardContainer)?.style.display !== 'none') {
            const token = tokenManager.get();
            if (token && tokenManager.isValid(token)) {
                showDashboard();
            }
        }
    });

})();