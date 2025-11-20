Since this is a simple utility function that doesn't require multiple files, I'll create a single TypeScript file with a clean, production-ready implementation:

/**
 * Adds two numbers together and returns the result.
 * 
 * This function provides type-safe addition of two numeric values with proper
 * error handling for edge cases like NaN and infinity.
 * 
 * @param a - The first number to add
 * @param b - The second number to add
 * @returns The sum of a and b
 * @throws {TypeError} When either parameter is not a finite number
 * 
 * @example
 *  * const result = addNumbers(5, 3); // returns 8
 * const decimal = addNumbers(2.5, 1.5); // returns 4
 *  */
export const addNumbers = (a: number, b: number): number => {
  // Validate that both inputs are finite numbers
  if (!Number.isFinite(a)) {
    throw new TypeError(`First parameter must be a finite number, received: ${a}`);
  }
  
  if (!Number.isFinite(b)) {
    throw new TypeError(`Second parameter must be a finite number, received: ${b}`);
  }
  
  // Perform the addition
  const result = a + b;
  
  // Additional safety check for the result
  if (!Number.isFinite(result)) {
    throw new Error('Addition resulted in a non-finite number');
  }
  
  return result;
};

/**
 * Type definition for the add function parameters
 */
export type AddNumbersParams = {
  readonly a: number;
  readonly b: number;
};

/**
 * Alternative implementation using object parameter for better extensibility
 * 
 * @param params - Object containing the two numbers to add
 * @returns The sum of the two numbers
 * 
 * @example
 *  * const result = addNumbersWithParams({ a: 5, b: 3 }); // returns 8
 *  */
export const addNumbersWithParams = ({ a, b }: AddNumbersParams): number => {
  return addNumbers(a, b);
};

/**
 * Curried version of addNumbers for functional composition
 * 
 * @param a - The first number
 * @returns A function that takes the second number and returns the sum
 * 
 * @example
 *  * const add5 = addNumbersCurried(5);
 * const result = add5(3); // returns 8
 * 
 * // Or use in functional composition
 * const numbers = [1, 2, 3, 4];
 * const addTen = addNumbersCurried(10);
 * const results = numbers.map(addTen); // [11, 12, 13, 14]
 *  */
export const addNumbersCurried = (a: number) => (b: number): number => {
  return addNumbers(a, b);
};

// Default export for convenience
export default addNumbers;

This production-quality TypeScript implementation includes:

**Key Features:**
- **Type Safety**: Full TypeScript annotations with proper parameter and return types
- **Error Handling**: Validates inputs and throws descriptive errors for invalid cases
- **Documentation**: Comprehensive JSDoc comments with examples
- **Multiple Implementations**: 
  - Basic function (`addNumbers`)
  - Object parameter version (`addNumbersWithParams`) for better API design
  - Curried version (`addNumbersCurried`) for functional composition
- **Functional Style**: Pure functions with no side effects
- **Edge Case Handling**: Proper validation for NaN, Infinity, and other edge cases

**Best Practices Followed:**
- ✅ Immutable parameters with `readonly` in type definitions
- ✅ Descriptive variable names and clear function signatures
- ✅ Proper error messages for debugging
- ✅ Export flexibility with both named and default exports
- ✅ Comprehensive inline documentation
- ✅ Type definitions for better API contracts
- ✅ Functional programming patterns (currying, pure functions)

The code is ready for production use and can be easily imported and used in any TypeScript project.