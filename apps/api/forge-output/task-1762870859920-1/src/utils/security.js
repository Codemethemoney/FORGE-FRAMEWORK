/**
 * Security utilities for login form
 */
export const securityUtils = {
  /**
   * Generate a simple hash for password (in production, use proper backend hashing)
   */
  hashPassword: (password) => {
    // This is a simple hash for demo purposes
    // In production, use proper server-side hashing with salt
    let hash = 0;
    for (let i = 0; i < password.length; i++) {
      const char = password.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString(36);
  },

  /**
   * Generate a secure random token
   */
  generateToken: () => {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
  },

  /**
   * Generate device fingerprint for additional security
   */
  generateFingerprint: async () => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx.textBaseline = 'top';
    ctx.font = '14px Arial';
    ctx.fillText('Device fingerprint', 2, 2);

    const fingerprint = {
      userAgent: navigator.userAgent,
      language: navigator.language,
      platform: navigator.platform,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      screen: `${screen.width}x${screen.height}`,
      canvas: canvas.toDataURL(),
      timestamp: Date.now()
    };

    return btoa(JSON.stringify(fingerprint));
  },

  /**
   * Rate limiting utility
   */
  rateLimiter: (() => {
    const attempts = new Map();

    return {
      isAllowed: (identifier, maxAttempts = 5, windowMs = 15 * 60 * 1000) => {
        const now = Date.now();
        const userAttempts = attempts.get(identifier) || [];
        
        // Remove old attempts outside the window
        const recentAttempts = userAttempts.filter(timestamp => now - timestamp < windowMs);
        
        if (recentAttempts.length >= maxAttempts) {
          return false;
        }

        recentAttempts.push(now);
        attempts.set(identifier, recentAttempts);
        return true;
      }
    };
  })(),

  /**
   * Secure storage wrapper
   */
  secureStorage: {
    set: (key, value, remember = false) => {
      const storage = remember ? localStorage : sessionStorage;
      const encrypted = btoa(JSON.stringify(value));
      storage.setItem(key, encrypted);
    },

    get: (key) => {
      let value = localStorage.getItem(key) || sessionStorage.getItem(key);
      if (!value) return null;
      
      try {
        return JSON.parse(atob(value));
      } catch (error) {
        console.warn('Failed to decode stored value:', error);
        return null;
      }
    },

    remove: (key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    }
  }
};