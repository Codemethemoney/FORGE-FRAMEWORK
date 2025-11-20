/**
 * Temperature conversion utilities
 */

import { TemperatureUnit } from '../types/weather';

/**
 * Convert temperature from Celsius to Fahrenheit
 */
export const celsiusToFahrenheit = (celsius: number): number => {
  return (celsius * 9) / 5 + 32;
};

/**
 * Convert temperature from Fahrenheit to Celsius
 */
export const fahrenheitToCelsius = (fahrenheit: number): number => {
  return ((fahrenheit - 32) * 5) / 9;
};

/**
 * Format temperature with appropriate unit symbol
 */
export const formatTemperature = (
  temp: number,
  unit: TemperatureUnit,
  decimals: number = 0
): string => {
  const convertedTemp = unit === 'fahrenheit' ? celsiusToFahrenheit(temp) : temp;
  const symbol = unit === 'fahrenheit' ? '°F' : '°C';
  return `${convertedTemp.toFixed(decimals)}${symbol}`;
};

/**
 * Convert temperature based on target unit
 */
export const convertTemperature = (
  temp: number,
  fromUnit: TemperatureUnit,
  toUnit: TemperatureUnit
): number => {
  if (fromUnit === toUnit) return temp;
  
  if (fromUnit === 'celsius' && toUnit === 'fahrenheit') {
    return celsiusToFahrenheit(temp);
  } else if (fromUnit === 'fahrenheit' && toUnit === 'celsius') {
    return fahrenheitToCelsius(temp);
  }
  
  return temp;
};