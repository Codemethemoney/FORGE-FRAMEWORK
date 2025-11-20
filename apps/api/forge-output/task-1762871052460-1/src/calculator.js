/**
 * Simple Calculator Utility
 * Provides basic arithmetic operations with proper error handling and validation
 * 
 * @module Calculator
 * @version 1.0.0
 */

/**
 * Adds two numbers together with comprehensive validation
 * 
 * This function performs addition of two numeric values with robust error handling.
 * It validates input types, handles edge cases like infinity and NaN, and ensures
 * the result maintains proper numeric precision.
 * 
 * @param {number} a - The first number to add
 * @param {number} b - The second number to add
 * @returns {number} The sum of a and b
 * @throws {TypeError} When either parameter is not a number
 * @throws {RangeError} When the result would be infinity
 * 
 * @example
 * // Basic usage
 * const result = add(5, 3); // returns 8
 * 
 * @example
 * // With decimal numbers
 * const result = add(0.1, 0.2); // returns 0.3
 * 
 * @example
 * // Error handling
 * try {
 *   const result = add("5", 3); // throws TypeError
 * } catch (error) {
 *   console.error(error.message);
 * }
 */
const add = (a, b) => {
  // Validate input types - ensure both parameters are numbers
  if (typeof a !== 'number' || typeof b !== 'number') {
    throw new TypeError(
      `Invalid input types. Expected numbers, got ${typeof a} and ${typeof b}`
    );
  }

  // Check for NaN values which would make the calculation meaningless
  if (isNaN(a) || isNaN(b)) {
    throw new TypeError('Cannot perform addition with NaN values');
  }

  // Perform the addition operation
  const result = a + b;

  // Validate the result to ensure it's within acceptable numeric bounds
  if (!isFinite(result)) {
    throw new RangeError('Addition result is not a finite number');
  }

  // Handle floating-point precision issues by rounding to 10 decimal places
  // This prevents issues like 0.1 + 0.2 = 0.30000000000000004
  return Math.round((result + Number.EPSILON) * 10000000000) / 10000000000;
};

/**
 * Advanced calculator object with multiple operations and method chaining support
 * 
 * This object provides a more comprehensive calculator interface with additional
 * utility methods and a fluent API for chaining operations.
 * 
 * @namespace Calculator
 */
const Calculator = {
  /**
   * Current value stored in the calculator
   * @private
   */
  _value: 0,

  /**
   * Adds two numbers (same as standalone add function)
   * @param {number} a - First number
   * @param {number} b - Second number
   * @returns {number} Sum of the two numbers
   */
  add: (a, b) => add(a, b),

  /**
   * Adds a number to the current calculator value
   * @param {number} value - Number to add
   * @returns {Calculator} Calculator instance for chaining
   */
  addTo: function(value) {
    this._value = add(this._value, value);
    return this;
  },

  /**
   * Gets the current calculator value
   * @returns {number} Current value
   */
  getValue: function() {
    return this._value;
  },

  /**
   * Resets the calculator value to zero
   * @returns {Calculator} Calculator instance for chaining
   */
  reset: function() {
    this._value = 0;
    return this;
  },

  /**
   * Sets the calculator value
   * @param {number} value - Value to set
   * @returns {Calculator} Calculator instance for chaining
   */
  setValue: function(value) {
    if (typeof value !== 'number' || isNaN(value)) {
      throw new TypeError('Value must be a valid number');
    }
    this._value = value;
    return this;
  }
};

/**
 * Utility function to safely parse string numbers before addition
 * 
 * @param {string|number} a - First value (string or number)
 * @param {string|number} b - Second value (string or number)
 * @returns {number} Sum of the parsed numbers
 * @throws {Error} When values cannot be parsed as valid numbers
 */
const safeAdd = (a, b) => {
  // Attempt to parse string inputs to numbers
  const numA = typeof a === 'string' ? parseFloat(a) : a;
  const numB = typeof b === 'string' ? parseFloat(b) : b;

  // Validate that parsing was successful
  if (isNaN(numA) || isNaN(numB)) {
    throw new Error('Unable to parse input values as valid numbers');
  }

  // Use the main add function for the actual calculation
  return add(numA, numB);
};

// Export functions for use in other modules
export { add, Calculator, safeAdd };

// For CommonJS compatibility
export default add;