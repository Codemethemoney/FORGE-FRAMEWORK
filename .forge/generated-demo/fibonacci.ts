/**
 * Custom error class for invalid Fibonacci sequence inputs
 */
class FibonacciError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FibonacciError';
    Object.setPrototypeOf(this, FibonacciError.prototype);
  }
}

/**
 * Calculates the nth number in the Fibonacci sequence using recursion with memoization
 * @param n - The position in the Fibonacci sequence (0-based)
 * @returns The Fibonacci number at position n
 * @throws {FibonacciError} If n is negative or not an integer
 * @throws {RangeError} If n is too large and would cause stack overflow
 */
const fibonacci = (() => {
  const memo = new Map<number, bigint>();

  const calculateFib = (n: number): bigint => {
    if (n < 0 || !Number.isInteger(n)) {
      throw new FibonacciError('Input must be a non-negative integer');
    }

    if (n > 10000) {
      throw new RangeError('Input is too large');
    }

    if (n <= 1) {
      return BigInt(n);
    }

    if (memo.has(n)) {
      return memo.get(n)!;
    }

    const result = calculateFib(n - 1) + calculateFib(n - 2);
    memo.set(n, result);
    return result;
  };

  return calculateFib;
})();

/**
 * Calculates the nth number in the Fibonacci sequence iteratively
 * @param n - The position in the Fibonacci sequence (0-based)
 * @returns The Fibonacci number at position n
 * @throws {FibonacciError} If n is negative or not an integer
 * @throws {RangeError} If n is too large
 */
const fibonacciIterative = (n: number): bigint => {
  if (n < 0 || !Number.isInteger(n)) {
    throw new FibonacciError('Input must be a non-negative integer');
  }

  if (n > 10000) {
    throw new RangeError('Input is too large');
  }

  if (n <= 1) {
    return BigInt(n);
  }

  let prev = BigInt(0);
  let current = BigInt(1);

  for (let i = 2; i <= n; i++) {
    const next = prev + current;
    prev = current;
    current = next;
  }

  return current;
};

type FibonacciResult = {
  result: bigint;
  computationTime: number;
};

/**
 * Safe wrapper for Fibonacci calculation that includes performance metrics
 * @param n - The position in the Fibonacci sequence (0-based)
 * @param useIterative - Whether to use iterative approach instead of recursive
 * @returns Object containing result and computation time
 */
const calculateFibonacci = (n: number, useIterative = true): FibonacciResult => {
  try {
    const startTime = performance.now();
    const result = useIterative ? fibonacciIterative(n) : fibonacci(n);
    const computationTime = performance.now() - startTime;

    return {
      result,
      computationTime
    };
  } catch (error) {
    if (error instanceof FibonacciError || error instanceof RangeError) {
      throw error;
    }
    throw new Error('Unexpected error during Fibonacci calculation');
  }
};

export {
  calculateFibonacci,
  fibonacci,
  fibonacciIterative,
  FibonacciError,
  type FibonacciResult
};