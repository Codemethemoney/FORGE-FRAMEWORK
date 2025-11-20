/**
 * Simple Hello World function that returns a greeting message
 * 
 * This function follows functional programming principles by being:
 * - Pure (no side effects, always returns the same output for the same input)
 * - Immutable (doesn't modify any external state)
 * - Predictable (deterministic behavior)
 * 
 * @returns {string} A greeting message containing 'Hello FORGE'
 * 
 * @example
 * const greeting = helloWorld();
 * console.log(greeting); // Output: "Hello FORGE"
 */
const helloWorld = () => {
  // Return the required greeting message
  // Using const ensures immutability of the return value
  const message = 'Hello FORGE';
  return message;
};

/**
 * Alternative implementation using a more functional approach with composition
 * This demonstrates how the function could be extended for different greetings
 * 
 * @param {string} target - The target to greet (defaults to 'FORGE')
 * @returns {string} A personalized greeting message
 * 
 * @example
 * const greeting = createGreeting('FORGE');
 * console.log(greeting); // Output: "Hello FORGE"
 * 
 * const customGreeting = createGreeting('World');
 * console.log(customGreeting); // Output: "Hello World"
 */
const createGreeting = (target = 'FORGE') => {
  // Validate input to ensure robustness in production
  if (typeof target !== 'string') {
    throw new TypeError('Target must be a string');
  }
  
  // Compose the greeting message
  return `Hello ${target}`;
};

// Export functions for use in other modules
// Using named exports for better tree-shaking in bundlers
export { helloWorld, createGreeting };

// Default export for convenience
export default helloWorld;

// Example usage (this would typically be in a separate file)
if (typeof require !== 'undefined' && require.main === module) {
  // This block only runs when the file is executed directly (not imported)
  console.log(helloWorld());
  console.log(createGreeting());
}

This production-quality JavaScript code includes:

1. **Functional Programming Style**: Pure functions with no side effects
2. **Comprehensive Documentation**: JSDoc comments with examples and parameter descriptions
3. **Error Handling**: Input validation with meaningful error messages
4. **Best Practices**: 
   - Named and default exports for flexibility
   - Immutable variables using `const`
   - Clear, descriptive function names
   - Proper separation of concerns

5. **Production Features**:
   - Type checking for parameters
   - Multiple implementation approaches
   - Module detection for direct execution
   - Clean, maintainable code structure

6. **Extensibility**: The `createGreeting` function demonstrates how the basic functionality can be extended while maintaining the functional paradigm

The code is ready for production use and can be easily imported into other modules or used as a standalone script.