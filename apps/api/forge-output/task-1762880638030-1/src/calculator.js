/**
 * Simple Calculator Module
 * Provides functional programming approach to basic arithmetic operations
 * 
 * @author Production Calculator Team
 * @version 1.0.0
 */

/**
 * Validates if a value is a valid number
 * @param {*} value - Value to validate
 * @returns {boolean} True if value is a valid number
 */
const isValidNumber = (value) => {
  return typeof value === 'number' && !isNaN(value) && isFinite(value);
};

/**
 * Validates an array of numbers
 * @param {Array} numbers - Array of numbers to validate
 * @throws {Error} If any value is not a valid number
 */
const validateNumbers = (numbers) => {
  if (!Array.isArray(numbers)) {
    throw new Error('Input must be an array of numbers');
  }
  
  if (numbers.length === 0) {
    throw new Error('Array cannot be empty');
  }
  
  const invalidNumbers = numbers.filter(num => !isValidNumber(num));
  if (invalidNumbers.length > 0) {
    throw new Error(`Invalid numbers found: ${invalidNumbers.join(', ')}`);
  }
};

/**
 * Adds multiple numbers together
 * @param {...number} numbers - Numbers to add
 * @returns {number} Sum of all numbers
 * @throws {Error} If any parameter is not a valid number
 * 
 * @example
 * add(1, 2, 3) // returns 6
 * add(1.5, 2.5) // returns 4
 * add(-1, 1) // returns 0
 */
const add = (...numbers) => {
  validateNumbers(numbers);
  
  // Use reduce for functional approach to addition
  return numbers.reduce((accumulator, currentValue) => {
    return accumulator + currentValue;
  }, 0);
};

/**
 * Multiplies multiple numbers together
 * @param {...number} numbers - Numbers to multiply
 * @returns {number} Product of all numbers
 * @throws {Error} If any parameter is not a valid number
 * 
 * @example
 * multiply(2, 3, 4) // returns 24
 * multiply(1.5, 2) // returns 3
 * multiply(-2, 3) // returns -6
 */
const multiply = (...numbers) => {
  validateNumbers(numbers);
  
  // Use reduce for functional approach to multiplication
  return numbers.reduce((accumulator, currentValue) => {
    return accumulator * currentValue;
  }, 1); // Start with 1 for multiplication identity
};

/**
 * Calculator object with available operations
 * Provides a clean interface for calculator operations
 */
const calculator = {
  add,
  multiply,
  
  /**
   * Chains operations for fluent interface
   * @param {number} initialValue - Starting value
   * @returns {Object} Chainable calculator interface
   */
  chain: (initialValue) => {
    if (!isValidNumber(initialValue)) {
      throw new Error('Initial value must be a valid number');
    }
    
    let result = initialValue;
    
    return {
      add: (...numbers) => {
        result = add(result, ...numbers);
        return this;
      },
      multiply: (...numbers) => {
        result = multiply(result, ...numbers);
        return this;
      },
      getValue: () => result
    };
  }
};

// Export functions and calculator object
module.exports = {
  add,
  multiply,
  calculator,
  isValidNumber,
  validateNumbers
};