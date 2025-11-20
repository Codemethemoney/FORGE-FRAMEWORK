/**
 * Custom hook for weather data management
 */

import { useState, useEffect, useCallback } from 'react';
import { 
  fetchWeatherByCity, 
  fetchWeatherByCoords, 
  fetchForecastByCity, 
  getUserLocation 
} from '../utils/weatherApi';
import { isDataStale } from '../utils/helpers';
import { API_CONFIG } from '../config/constants';
import type { WeatherData, WeatherForecast } from '../types';

interface UseWeatherReturn {
  currentWeather: WeatherData | null;
  forecast: WeatherForecast | null;
  loading: boolean;
  error: string | null;
  fetchWeatherByCity: (city: string) => Promise<void>;
  fetchWeatherByLocation: () => Promise<void>;
  clearError: () => void;
  lastUpdated: number | null;
}

export const useWeather = (): UseWeatherReturn => {
  const [currentWeather, setCurrentWeather] = useState<WeatherData | null>(null);
  const [forecast, setForecast] = useState<WeatherForecast | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);

  /**
   * Clear error state
   */
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  /**
   * Fetch weather data by city name
   */
  const handleFetchWeatherByCity = useCallback(async (city: string) => {
    if (!city.trim()) {
      setError('Please enter a city name');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [weatherData, forecastData] = await Promise.all([
        fetchWeatherByCity(city),
        fetchForecastByCity(city),
      ]);

      setCurrentWeather(weatherData);
      setForecast(forecastData);
      setLastUpdated(Date.now());
    } catch (err: any) {
      setError(err.message || 'Failed to fetch weather data');
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Fetch weather data by user's location
   */
  const fetchWeatherByLocation = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const location = await getUserLocation();
      const [weatherData] = await Promise.all([
        fetchWeatherByCoords(location.latitude, location.longitude),
      ]);

      setCurrentWeather(weatherData);
      setLastUpdated(Date.now());

      // Fetch forecast using the city name from weather data
      if (weatherData.location) {
        try {
          const forecastData = await fetchForecastByCity(weatherData.location);
          setForecast(forecastData);
        } catch (forecastError) {
          // Forecast is optional, don't break the flow
          console.warn('Failed to fetch forecast:', forecastError);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to get your location');
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Auto-refresh data if it becomes stale
   */
  useEffect(() => {
    if (currentWeather && lastUpdated && isDataStale(lastUpdated, API_CONFIG.CACHE_DURATION)) {
      // Refresh data if it's stale
      handleFetchWeatherByCity(currentWeather.location);
    }
  }, [currentWeather, lastUpdated, handleFetchWeatherByCity]);

  return {
    currentWeather,
    forecast,
    loading,
    error,
    fetchWeatherByCity: handleFetchWeatherByCity,
    fetchWeatherByLocation,
    clearError,
    lastUpdated,
  };
};