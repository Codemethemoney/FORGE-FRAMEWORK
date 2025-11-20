/**
 * Core calculator functions implementing arithmetic operations
 * Following functional programming principles with pure functions
 */

import { CalculationResult, CalculatorFunction } from '../types';

/**
 * Creates a calculation result object
 * @param value - The calculated result
 * @param operation - The operation performed
 * @param operands - The input numbers used in calculation
 * @returns Formatted calculation result
 */
const createCalculationResult = (
  value: number,
  operation: string,
  operands: number[]
): CalculationResult => ({
  value,
  operation,
  operands,
  timestamp: new Date()
});

/**
 * Validates numeric inputs to ensure they are valid numbers
 * @param numbers - Array of numbers to validate
 * @throws Error if any input is not a valid number
 */
const validateInputs = (numbers: number[]): void => {
  numbers.forEach((num, index) => {
    if (typeof num !== 'number' || isNaN(num)) {
      throw new Error(`Invalid input at position ${index}: ${num} is not a valid number`);
    }
  });
};

/**
 * Rounds a number to specified precision to avoid floating point errors
 * @param value - Number to round
 * @param precision - Number of decimal places (default: 10)
 * @returns Rounded number
 */
const roundToPrecision = (value: number, precision: number = 10): number => {
  return Math.round(value * Math.pow(10, precision)) / Math.pow(10, precision);
};

/**
 * Adds two numbers and returns a calculation result
 * @param a - First number
 * @param b - Second number
 * @returns CalculationResult with sum
 */
export const add: CalculatorFunction = (a: number, b: number): CalculationResult => {
  validateInputs([a, b]);
  
  const result = roundToPrecision(a + b);
  return createCalculationResult(result, 'addition', [a, b]);
};

/**
 * Subtracts second number from first number and returns a calculation result
 * @param a - Number to subtract from (minuend)
 * @param b - Number to subtract (subtrahend)
 * @returns CalculationResult with difference
 */
export const subtract: CalculatorFunction = (a: number, b: number): CalculationResult => {
  validateInputs([a, b]);
  
  const result = roundToPrecision(a - b);
  return createCalculationResult(result, 'subtraction', [a, b]);
};

/**
 * Calculator operations registry for dynamic operation lookup
 */
export const calculatorOperations = {
  add,
  subtract
} as const;