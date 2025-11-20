/**
 * CurrentWeather component for displaying current weather conditions
 */

import React from 'react';
import type { CurrentWeatherData, TemperatureUnit } from '../types/weather';
import { convertTemperature, formatTemperature, convertWindSpeed, getWindSpeedUnit } from '../utils/temperatureUtils';
import { formatTime, getCurrentDate } from '../utils/dateUtils';
import WeatherIcon from './WeatherIcon';

interface CurrentWeatherProps {
  /** Current weather data to display */
  weatherData: CurrentWeatherData;
  /** Temperature unit for display */
  temperatureUnit: TemperatureUnit;
  /** Callback to toggle temperature unit */
  onUnitToggle: () => void;
}

/**
 * CurrentWeather component that displays comprehensive current weather information
 * Shows temperature, conditions, humidity, wind, and other meteorological data
 * 
 * @param props - Component props
 * @returns JSX element representing the current weather display
 */
const CurrentWeather: React.FC<CurrentWeatherProps> = ({
  weatherData,
  temperatureUnit,
  onUnitToggle,
}) => {
  const currentTemp = convertTemperature(weatherData.main.temp, temperatureUnit);
  const feelsLike = convertTemperature(weatherData.main.feels_like, temperatureUnit);
  const tempMin = convertTemperature(weatherData.main.temp_min, temperatureUnit);
  const tempMax = convertTemperature(weatherData.main.temp_max, temperatureUnit);
  const windSpeed = convertWindSpeed(weatherData.wind.speed, temperatureUnit);
  const windUnit = getWindSpeedUnit(temperatureUnit);

  const sunrise = formatTime(weatherData.sys.sunrise);
  const sunset = formatTime(weatherData.sys.sunset);
  const currentDate = getCurrentDate();

  /**
   * Determines wind direction from degrees
   */
  const getWindDirection = (degrees: number): string => {
    const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
                       'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    const index = Math.round(degrees / 22.5) % 16;
    return directions[index];
  };

  return (
    <div className="current-weather">
      {/* Header with city name and date */}