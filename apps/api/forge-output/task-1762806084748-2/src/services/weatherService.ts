import { WeatherResponse, ForecastResponse, LocationCoords } from '../types/weather';

const API_KEY = process.env.REACT_APP_OPENWEATHER_API_KEY || 'demo_key';
const BASE_URL = 'https://api.openweathermap.org/data/2.5';

/**
 * Handles API response and throws appropriate errors
 */
const handleResponse = async <T>(response: Response): Promise<T> => {
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `HTTP Error: ${response.status}`);
  }
  return response.json();
};

/**
 * Fetches current weather data for a specific city
 */
export const getCurrentWeatherByCity = async (city: string): Promise<WeatherResponse> => {
  const response = await fetch(
    `${BASE_URL}/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric`
  );
  return handleResponse<WeatherResponse>(response);
};

/**
 * Fetches current weather data for specific coordinates
 */
export const getCurrentWeatherByCoords = async (coords: LocationCoords): Promise<WeatherResponse> => {
  const response = await fetch(
    `${BASE_URL}/weather?lat=${coords.latitude}&lon=${coords.longitude}&appid=${API_KEY}&units=metric`
  );
  return handleResponse<WeatherResponse>(response);
};

/**
 * Fetches 5-day weather forecast for a specific city
 */
export const getForecastByCity = async (city: string): Promise<ForecastResponse> => {
  const response = await fetch(
    `${BASE_URL}/forecast?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric`
  );
  return handleResponse<ForecastResponse>(response);
};

/**
 * Fetches 5-day weather forecast for specific coordinates
 */
export const getForecastByCoords = async (coords: LocationCoords): Promise<ForecastResponse> => {
  const response = await fetch(
    `${BASE_URL}/forecast?lat=${coords.latitude}&lon=${coords.longitude}&appid=${API_KEY}&units=metric`
  );
  return handleResponse<ForecastResponse>(response);
};