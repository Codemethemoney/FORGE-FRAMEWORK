/**
 * Weather API utilities and data fetching functions
 */

import axios from 'axios';
import { API_CONFIG } from '../config/constants';
import type { WeatherData, WeatherForecast, GeoLocation, SearchSuggestion, ApiError } from '../types';

// Create axios instance with default config
const weatherApi = axios.create({
  baseURL: API_CONFIG.BASE_URL,
  timeout: 10000,
});

const geoApi = axios.create({
  baseURL: API_CONFIG.GEO_URL,
  timeout: 10000,
});

/**
 * Transform API response to WeatherData interface
 */
const transformWeatherData = (data: any): WeatherData => ({
  location: data.name,
  country: data.sys.country,
  temperature: Math.round(data.main.temp),
  condition: data.weather[0].main,
  description: data.weather[0].description,
  humidity: data.main.humidity,
  windSpeed: data.wind.speed,
  windDirection: data.wind.deg || 0,
  pressure: data.main.pressure,
  visibility: data.visibility ? Math.round(data.visibility / 1000) : 0,
  uvIndex: 0, // Note: UV index requires separate API call
  icon: data.weather[0].icon,
  timestamp: Date.now(),
});

/**
 * Transform forecast API response to WeatherForecast interface
 */
const transformForecastData = (data: any): WeatherForecast => ({
  location: data.city.name,
  country: data.city.country,
  days: data.list
    .filter((_: any, index: number) => index % 8 === 0) // Get one forecast per day
    .slice(0, 5)
    .map((item: any) => ({
      date: new Date(item.dt * 1000).toISOString().split('T')[0],
      maxTemp: Math.round(item.main.temp_max),
      minTemp: Math.round(item.main.temp_min),
      condition: item.weather[0].main,
      description: item.weather[0].description,
      icon: item.weather[0].icon,
      humidity: item.main.humidity,
      windSpeed: item.wind.speed,
      precipitation: item.pop * 100,
    })),
});

/**
 * Fetch current weather data by city name
 */
export const fetchWeatherByCity = async (cityName: string): Promise<WeatherData> => {
  try {
    const response = await weatherApi.get('/weather', {
      params: {
        q: cityName,
        appid: API_CONFIG.API_KEY,
        units: API_CONFIG.DEFAULT_UNITS,
      },
    });
    
    return transformWeatherData(response.data);
  } catch (error: any) {
    throw new Error(error.response?.data?.message || 'Failed to fetch weather data');
  }
};

/**
 * Fetch current weather data by coordinates
 */
export const fetchWeatherByCoords = async (lat: number, lon: number): Promise<WeatherData> => {
  try {
    const response = await weatherApi.get('/weather', {
      params: {
        lat,
        lon,
        appid: API_CONFIG.API_KEY,
        units: API_CONFIG.DEFAULT_UNITS,
      },
    });
    
    return transformWeatherData(response.data);
  } catch (error: any) {
    throw new Error(error.response?.data?.message || 'Failed to fetch weather data');
  }
};

/**
 * Fetch weather forecast by city name
 */
export const fetchForecastByCity = async (cityName: string): Promise<WeatherForecast> => {
  try {
    const response = await weatherApi.get('/forecast', {
      params: {
        q: cityName,
        appid: API_CONFIG.API_KEY,
        units: API_CONFIG.DEFAULT_UNITS,
      },
    });
    
    return transformForecastData(response.data);
  } catch (error: any) {
    throw new Error(error.response?.data?.message || 'Failed to fetch forecast data');
  }
};

/**
 * Search for city suggestions
 */
export const searchCities = async (query: string): Promise<SearchSuggestion[]> => {
  try {
    const response = await geoApi.get('/direct', {
      params: {
        q: query,
        limit: 5,
        appid: API_CONFIG.API_KEY,
      },
    });
    
    return response.data.map((item: any) => ({
      name: item.name,
      country: item.country,
      region: item.state || '',
      lat: item.lat,
      lon: item.lon,
    }));
  } catch (error: any) {
    throw new Error('Failed to search cities');
  }
};

/**
 * Get user's geolocation
 */
export const getUserLocation = (): Promise<GeoLocation> => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by this browser'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error) => {
        reject(new Error(error.message));
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000, // 5 minutes
      }
    );
  });
};