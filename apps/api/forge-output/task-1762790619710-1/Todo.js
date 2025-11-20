/**
 * Todo App Background Color Manager
 * Provides functionality to change the background color of a Todo application to blue
 */

/**
 * @typedef {Object} BackgroundConfig
 * @property {string} color - The background color value
 * @property {string} selector - CSS selector for the target element
 * @property {boolean} important - Whether to use !important flag
 */

/**
 * Creates a background configuration object with default values
 * @param {Partial<BackgroundConfig>} config - Configuration overrides
 * @returns {BackgroundConfig} Complete background configuration
 */
const createBackgroundConfig = (config = {}) => ({
  color: '#007bff',
  selector: 'body',
  important: false,
  ...config
});

/**
 * Validates if a color value is a valid CSS color
 * @param {string} color - Color value to validate
 * @returns {boolean} True if valid color, false otherwise
 */
const isValidColor = (color) => {
  if (typeof color !== 'string') return false;
  
  // Create a temporary element to test color validity
  const testElement = document.createElement('div');
  testElement.style.color = color;
  
  return testElement.style.color !== '';
};

/**
 * Safely queries DOM elements with error handling
 * @param {string} selector - CSS selector string
 * @returns {NodeList|null} Found elements or null if error
 */
const safeQuerySelector = (selector) => {
  try {
    return document.querySelectorAll(selector);
  } catch (error) {
    console.warn(`Invalid selector: ${selector}`, error);
    return null;
  }
};

/**
 * Applies background color to DOM elements
 * @param {NodeList} elements - Elements to modify
 * @param {string} color - Background color value
 * @param {boolean} important - Whether to use !important flag
 * @returns {number} Number of elements successfully modified
 */
const applyBackgroundColor = (elements, color, important = false) => {
  if (!elements || elements.length === 0) return 0;
  
  const priority = important ? 'important' : '';
  let modifiedCount = 0;
  
  // Use Array.from to convert NodeList for functional approach
  Array.from(elements).forEach(element => {
    try {
      element.style.setProperty('background-color', color, priority);
      modifiedCount++;
    } catch (error) {
      console.warn('Failed to apply background color to element:', element, error);
    }
  });
  
  return modifiedCount;
};

/**
 * Creates a CSS rule and injects it into the document head
 * @param {string} selector - CSS selector
 * @param {string} color - Background color value
 * @param {boolean} important - Whether to use !important flag
 * @returns {boolean} True if style was successfully injected
 */
const injectBackgroundStyle = (selector, color, important = false) => {
  try {
    const styleId = 'todo-app-background-style';
    
    // Remove existing style if present
    const existingStyle = document.getElementById(styleId);
    if (existingStyle) {
      existingStyle.remove();
    }
    
    // Create new style element
    const styleElement = document.createElement('style');
    styleElement.id = styleId;
    styleElement.type = 'text/css';
    
    const importantFlag = important ? ' !important' : '';
    const cssRule = `${selector} { background-color: ${color}${importantFlag}; }`;
    
    styleElement.textContent = cssRule;
    document.head.appendChild(styleElement);
    
    return true;
  } catch (error) {
    console.error('Failed to inject background style:', error);
    return false;
  }
};

/**
 * Main function to change Todo App background to blue
 * @param {Partial<BackgroundConfig>} userConfig - User configuration overrides
 * @returns {Promise<{success: boolean, message: string, elementsModified: number}>} Operation result
 */
const changeBackgroundToBlue = async (userConfig = {}) => {
  return new Promise((resolve) => {
    // Wait for DOM to be ready
    const executeChange = () => {
      const config = createBackgroundConfig(userConfig);
      
      // Validate color input
      if (!isValidColor(config.color)) {
        resolve({
          success: false,
          message: `Invalid color value: ${config.color}`,
          elementsModified: 0
        });
        return;
      }
      
      // Find target elements
      const elements = safeQuerySelector(config.selector);
      
      if (!elements || elements.length === 0) {
        // Fallback: inject CSS style for future elements
        const injected = injectBackgroundStyle(config.selector, config.color, config.important);
        
        resolve({
          success: injected,
          message: injected 
            ? `CSS style injected for selector: ${config.selector}` 
            : `No elements found and failed to inject CSS for selector: ${config.selector}`,
          elementsModified: 0
        });
        return;
      }
      
      // Apply background color to found elements
      const modifiedCount = applyBackgroundColor(elements, config.color, config.important);
      
      // Also inject CSS for consistency
      injectBackgroundStyle(config.selector, config.color, config.important);
      
      resolve({
        success: modifiedCount > 0,
        message: `Successfully changed background color for ${modifiedCount} element(s)`,
        elementsModified: modifiedCount
      });
    };
    
    // Execute immediately if DOM is ready, otherwise wait
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', executeChange, { once: true });
    } else {
      executeChange();
    }
  });
};

/**
 * Convenience function specifically for Todo App background change
 * @returns {Promise<{success: boolean, message: string, elementsModified: number}>} Operation result
 */
const setTodoAppBlueBackground = () => {
  // Try multiple selectors commonly used in Todo apps
  const todoSelectors = [
    '.todo-app',
    '#todo-app', 
    '.app',
    '#app',
    'body'
  ];
  
  // Find the first existing selector
  const existingSelector = todoSelectors.find(selector => {
    const elements = safeQuerySelector(selector);
    return elements && elements.length > 0;
  });
  
  return changeBackgroundToBlue({
    selector: existingSelector || 'body',
    color: '#4285f4', // Google Blue
    important: true
  });
};

// Auto-execute when script loads if in browser environment
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  setTodoAppBlueBackground().then(result => {
    console.log('Todo App Background Change Result:', result);
  });
}

// Export functions for module usage
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    changeBackgroundToBlue,
    setTodoAppBlueBackground,
    createBackgroundConfig,
    isValidColor
  };
}

// Export for ES6 modules
if (typeof window !== 'undefined') {
  window.TodoBackgroundChanger = {
    changeBackgroundToBlue,
    setTodoAppBlueBackground,
    createBackgroundConfig,
    isValidColor
  };
}