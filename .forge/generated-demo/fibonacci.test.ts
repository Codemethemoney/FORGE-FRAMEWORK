import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  calculateFibonacci,
  fibonacci,
  fibonacciIterative,
  FibonacciError,
  FibonacciResult
} from './fibonacci';

describe('Fibonacci Functions', () => {
  beforeEach(() => {
    vi.spyOn(performance, 'now').mockImplementation(() => 0);
  });

  describe('fibonacci (recursive)', () => {
    it('should calculate fibonacci(0) correctly', () => {
      expect(fibonacci(0)).toBe(0n);
    });

    it('should calculate fibonacci(1) correctly', () => {
      expect(fibonacci(1)).toBe(1n);
    });

    it('should calculate fibonacci(10) correctly', () => {
      expect(fibonacci(10)).toBe(55n);
    });

    it('should throw FibonacciError for negative numbers', () => {
      expect(() => fibonacci(-1)).toThrow(FibonacciError);
      expect(() => fibonacci(-10)).toThrow('Input must be a non-negative integer');
    });

    it('should throw FibonacciError for non-integer numbers', () => {
      expect(() => fibonacci(1.5)).toThrow(FibonacciError);
      expect(() => fibonacci(2.7)).toThrow('Input must be a non-negative integer');
    });

    it('should throw RangeError for large numbers', () => {
      expect(() => fibonacci(10001)).toThrow(RangeError);
      expect(() => fibonacci(10001)).toThrow('Input is too large');
    });

    it('should memoize results for better performance', () => {
      const firstCall = fibonacci(10);
      const secondCall = fibonacci(10);
      expect(firstCall).toBe(secondCall);
    });
  });

  describe('fibonacciIterative', () => {
    it('should calculate fibonacciIterative(0) correctly', () => {
      expect(fibonacciIterative(0)).toBe(0n);
    });

    it('should calculate fibonacciIterative(1) correctly', () => {
      expect(fibonacciIterative(1)).toBe(1n);
    });

    it('should calculate fibonacciIterative(10) correctly', () => {
      expect(fibonacciIterative(10)).toBe(55n);
    });

    it('should throw FibonacciError for negative numbers', () => {
      expect(() => fibonacciIterative(-1)).toThrow(FibonacciError);
      expect(() => fibonacciIterative(-10)).toThrow('Input must be a non-negative integer');
    });

    it('should throw FibonacciError for non-integer numbers', () => {
      expect(() => fibonacciIterative(1.5)).toThrow(FibonacciError);
      expect(() => fibonacciIterative(2.7)).toThrow('Input must be a non-negative integer');
    });

    it('should throw RangeError for large numbers', () => {
      expect(() => fibonacciIterative(10001)).toThrow(RangeError);
      expect(() => fibonacciIterative(10001)).toThrow('Input is too large');
    });
  });

  describe('calculateFibonacci', () => {
    it('should return correct result and computation time using iterative method', () => {
      const result = calculateFibonacci(10, true);
      expect(result).toEqual({
        result: 55n,
        computationTime: 0
      });
    });

    it('should return correct result and computation time using recursive method', () => {
      const result = calculateFibonacci(10, false);
      expect(result).toEqual({
        result: 55n,
        computationTime: 0
      });
    });

    it('should use iterative method by default', () => {
      const result = calculateFibonacci(10);
      expect(result).toEqual({
        result: 55n,
        computationTime: 0
      });
    });

    it('should propagate FibonacciError', () => {
      expect(() => calculateFibonacci(-1)).toThrow(FibonacciError);
    });

    it('should propagate RangeError', () => {
      expect(() => calculateFibonacci(10001)).toThrow(RangeError);
    });

    it('should handle unexpected errors', () => {
      vi.spyOn(performance, 'now').mockImplementation(() => {
        throw new Error('Random error');
      });
      
      expect(() => calculateFibonacci(10)).toThrow('Unexpected error during Fibonacci calculation');
    });
  });

  describe('FibonacciError', () => {
    it('should create error with correct name and message', () => {
      const error = new FibonacciError('test message');
      expect(error.name).toBe('FibonacciError');
      expect(error.message).toBe('test message');
      expect(error instanceof Error).toBe(true);
      expect(error instanceof FibonacciError).toBe(true);
    });
  });
});