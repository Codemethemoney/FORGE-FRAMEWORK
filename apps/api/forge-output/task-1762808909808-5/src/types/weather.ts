/**
 * Type definitions for weather-related data structures
 */

// Main weather data interface for current conditions
export interface WeatherData {
  id: number;
  city: string;
  country: string;
  temperature: number;
  feelsLike: number;
  description: string;
  icon: string;
  humidity: number;
  pressure: number;
  windSpeed: number;
  windDirection: number;
  visibility: number;
  uvIndex?: number;
  cloudiness: number;
  sunrise: number; // Unix timestamp
  sunset: number;  // Unix timestamp
  timezone: number;
  lastUpdated: number; // Unix timestamp
}

// Forecast data interface for daily/hourly predictions
export interface Fore