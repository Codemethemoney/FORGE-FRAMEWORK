/**
 * Type definitions for the weather application
 */

export interface WeatherData {
  location: string;
  country: string;
  temperature: number;
  condition: string;
  description: string;
  humidity: number;
  windSpeed: number;
  windDirection: number;
  pressure: number;
  visibility: number;
  uvIndex: number;
  icon: string;
  timestamp: number;
}

export interface ForecastDay {
  date: string;
  maxTemp: number;
  minTemp: number;
  condition: string;
  description: string;
  icon: string;
  humidity: number;
  windSpeed: number;
  precipitation: number;
}

export interface WeatherForecast {
  location: string;
  country: string;
  days: ForecastDay[];
}

export interface ApiError {
  message: string;
  code: number;
}

export interface GeoLocation {
  latitude: number;
  longitude: number;
}

export interface SearchSuggestion {
  name: string;
  country: string;
  region: string;
  lat: number;
  lon: number;
}