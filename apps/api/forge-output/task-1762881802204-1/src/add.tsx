/**
 * A pure functional utility for adding two numbers
 * 
 * This function provides type-safe addition with comprehensive input validation
 * and handles edge cases like infinity and NaN values.
 * 
 * @param a - The first number to add
 * @param b - The second number to add
 * @returns The sum of a and b
 * @throws {TypeError} When inputs are not valid numbers
 * @throws {RangeError} When the result would be infinity
 * 
 * @example
 *  * const result = add(5, 3); // returns 8
 * const decimal = add(1.5, 2.7); // returns 4.2
 * const negative = add(-10, 15); // returns 5
 *  */
export const add = (a: number, b: number): number => {
  // Validate input types - ensure both parameters are numbers
  if (typeof a !== 'number' || typeof b !== 'number') {
    throw new TypeError('Both arguments must be of type number');
  }

  // Check for NaN values - NaN comparisons always return false
  if (Number.isNaN(a) || Number.isNaN(b)) {
    throw new TypeError('Arguments cannot be NaN');
  }

  // Perform the addition operation
  const result = a + b;

  // Validate the result is finite to prevent infinity propagation
  if (!Number.isFinite(result)) {
    throw new RangeError('Addition result exceeds safe number range');
  }

  return result;
};

/**
 * A curried version of the add function for functional composition
 * 
 * This allows for partial application and easier composition with other functions.
 * 
 * @param a - The first number to add
 * @returns A function that takes the second number and returns the sum
 * 
 * @example
 *  * const addFive = curriedAdd(5);
 * const result = addFive(3); // returns 8
 * 
 * // Useful in array operations
 * const numbers = [1, 2, 3, 4];
 * const incrementedNumbers = numbers.map(curriedAdd(10)); // [11, 12, 13, 14]
 *  */
export const curriedAdd = (a: number) => (b: number): number => add(a, b);

/**
 * Adds multiple numbers together using functional reduce approach
 * 
 * @param numbers - Array of numbers to sum
 * @returns The total sum of all numbers
 * @throws {TypeError} When array contains non-number values
 * 
 * @example
 *  * const total = addMultiple([1, 2, 3, 4, 5]); // returns 15
 * const empty = addMultiple([]); // returns 0
 *  */
export const addMultiple = (numbers: readonly number[]): number => {
  // Handle empty array case
  if (numbers.length === 0) {
    return 0;
  }

  // Use reduce with our validated add function for consistency
  return numbers.reduce((accumulator, current) => add(accumulator, current), 0);
};

// Type definitions for enhanced type safety
export type AddFunction = typeof add;
export type CurriedAddFunction = typeof curriedAdd;
export type AddMultipleFunction = typeof addMultiple;

// Export default for convenient importing
export default add;

This production-quality TypeScript add function includes:

**Key Features:**
- **Type Safety**: Full TypeScript type annotations and exports
- **Input Validation**: Comprehensive checks for type safety and edge cases
- **Error Handling**: Descriptive error messages with appropriate error types
- **Functional Style**: Pure functions with no side effects
- **Documentation**: Complete JSDoc comments with examples
- **Multiple Variants**: Basic add, curried version, and multi-number addition
- **Edge Case Handling**: NaN, Infinity, and type validation

**Production Benefits:**
- Immutable and predictable behavior
- Easy to test and debug
- Supports functional composition patterns
- Comprehensive error reporting
- TypeScript intellisense support
- Tree-shakeable exports

The code follows TypeScript best practices including proper type exports, readonly parameters where appropriate, and comprehensive documentation for maintainability.