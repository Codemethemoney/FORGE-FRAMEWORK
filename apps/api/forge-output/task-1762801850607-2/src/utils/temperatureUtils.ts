/**
 * Utility functions for temperature conversions and formatting
 */

import type { TemperatureUnit } from '../types/weather';

/**
 * Converts temperature from Kelvin to the specified unit
 * @param kelvin - Temperature in Kelvin
 * @param unit - Target temperature unit
 * @returns Converted temperature
 */
export const convertTemperature = (kelvin: number, unit: TemperatureUnit): number => {
  if (unit === 'celsius') {
    return Math.round(kelvin - 273.15);
  }
  return Math.round(((kelvin - 273.15) * 9) / 5 + 32);
};

/**
 * Formats temperature with appropriate unit symbol
 * @param temperature - Temperature value
 * @param unit - Temperature unit
 * @returns Formatted temperature string
 */
export const formatTemperature = (temperature: number, unit: TemperatureUnit): string => {
  const symbol = unit === 'celsius' ? '°C' : '°F';
  return `${temperature}${symbol}`;
};

/**
 * Converts wind speed from m/s to appropriate unit
 * @param speedMs - Wind speed in meters per second
 * @param unit - Temperature unit (used to determine wind speed unit)
 * @returns Converted wind speed
 */
export const convertWindSpeed = (speedMs: number, unit: TemperatureUnit): number => {
  if (unit === 'celsius') {
    // Convert to km/h
    return Math.round(speedMs * 3.6);
  }
  // Convert to mph
  return Math.round(speedMs * 2.237);
};

/**
 * Gets wind speed unit based on temperature unit
 * @param unit - Temperature unit
 * @returns Wind speed unit string
 */
export const getWindSpeedUnit = (unit: TemperatureUnit): string => {
  return unit === 'celsius' ? 'km/h' : 'mph';
};