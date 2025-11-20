/**
 * Application constants and configuration
 */

export const API_CONFIG = {
  BASE_URL: 'https://api.openweathermap.org/data/2.5',
  GEO_URL: 'https://api.openweathermap.org/geo/1.0',
  // Note: In production, use environment variables
  API_KEY: process.env.REACT_APP_WEATHER_API_KEY || 'demo_key',
  DEFAULT_UNITS: 'metric',
  CACHE_DURATION: 10 * 60 * 1000, // 10 minutes
} as const;

export const WEATHER_ICONS = {
  '01d': '☀️',
  '01n': '🌙',
  '02d': '⛅',
  '02n': '☁️',
  '03d': '☁️',
  '03n': '☁️',
  '04d': '☁️',
  '04n': '☁️',
  '09d': '🌧️',
  '09n': '🌧️',
  '10d': '🌦️',
  '10n': '🌧️',
  '11d': '⛈️',
  '11n': '⛈️',
  '13d': '❄️',
  '13n': '❄️',
  '50d': '🌫️',
  '50n': '🌫️',
} as const;

export const UNITS = {
  temperature: '°C',
  windSpeed: 'm/s',
  pressure: 'hPa',
  visibility: 'km',
} as const;