/**
 * Mathematical Operations Library
 * A collection of pure functional mathematical operations
 */

/**
 * Adds two numbers together
 * @param {number} a - First number
 * @param {number} b - Second number
 * @returns {number} The sum of a and b
 * @throws {TypeError} If arguments are not numbers
 */
const add = (a, b) => {
  if (typeof a !== 'number' || typeof b !== 'number') {
    throw new TypeError('Both arguments must be numbers');
  }
  return a + b;
};

/**
 * Subtracts the second number from the first number
 * @param {number} a - The minuend (number to subtract from)
 * @param {number} b - The subtrahend (number to subtract)
 * @returns {number} The difference of a and b (a - b)
 * @throws {TypeError} If arguments are not numbers
 */
const subtract = (a, b) => {
  if (typeof a !== 'number' || typeof b !== 'number') {
    throw new TypeError('Both arguments must be numbers');
  }
  return a - b;
};

/**
 * Curried version of subtract function for partial application
 * @param {number} a - The minuend (number to subtract from)
 * @returns {function} A function that takes the subtrahend and returns the difference
 */
const curriedSubtract = (a) => (b) => subtract(a, b);

/**
 * Subtracts multiple numbers from the first number in sequence
 * @param {number} initial - The initial number to subtract from
 * @param {...number} numbers - Numbers to subtract from the initial value
 * @returns {number} The result after subtracting all numbers
 * @throws {TypeError} If any argument is not a number
 */
const subtractMultiple = (initial, ...numbers) => {
  if (typeof initial !== 'number') {
    throw new TypeError('Initial value must be a number');
  }
  
  return numbers.reduce((acc, num) => {
    if (typeof num !== 'number') {
      throw new TypeError('All arguments must be numbers');
    }
    return subtract(acc, num);
  }, initial);
};

// Export functions for use in other modules
module.exports = {
  add,
  subtract,
  curriedSubtract,
  subtractMultiple
};

// For ES6 modules compatibility
if (typeof window !== 'undefined') {
  window.MathOperations = {
    add,
    subtract,
    curriedSubtract,
    subtractMultiple
  };
}