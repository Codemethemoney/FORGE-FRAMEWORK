/**
 * Current weather display component
 */

import React from 'react';
import { WeatherData, TemperatureUnit } from '../types/weather';
import { formatTemperature } from '../utils/temperatureUtils';
import { formatTime } from '../utils/dateUtils';
import WeatherIcon from './WeatherIcon';

interface CurrentWeatherProps {
  /** Current weather data */
  weatherData: WeatherData;
  /** Temperature unit preference */
  temperatureUnit: TemperatureUnit;
  /** Callback to toggle temperature unit */
  onUnitToggle: () => void;
}

/**
 * CurrentWeather Component
 * Displays current weather conditions
 */
const CurrentWeather: React.FC<CurrentWeatherProps> = ({
  weatherData,
  temperatureUnit,
  onUnitToggle
}) => {
  const { weather, main, wind, sys, name, visibility } = weatherData;
  const currentCondition = weather[0];

  /**
   * Format wind direction
   */
  const getWindDirection = (degrees: number): string => {
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const index = Math.round(degrees / 45) % 8;
    return directions[index];
  };

  /**
   * Format visibility
   */
  const formatVisibility = (visibilityMeters: number): string => {
    const km = visibilityMeters / 1000;
    return `${km.toFixed(1)} km`;
  };

  return (
    <div className="current-weather">
      <div className="current-weather__header">
        <div className="current-weather__location">
          <h2 className="current-weather__city">{name}</h2>
          <p className="current-weather__country">{sys.country}</p>
        </div>
        
        <button
          className="current-weather__unit-toggle"
          onClick={onUnitToggle}
          aria-label={`Switch to ${temperatureUnit === 'celsius' ? 'Fahrenheit' : 'Celsius'}`}
          title={`Switch to ${temperatureUnit === 'celsius' ? 'Fahrenheit' : 'Celsius'}`}
        >
          °{temperatureUnit === 'celsius' ? 'C' : 'F'}
        </button>
      </div>

      <div className="current-weather__main">
        <div className="current-weather__temperature-section">
          <WeatherIcon
            iconCode={currentCondition.icon}
            description={currentCondition.description}
            size="large"
            className="current-weather__icon"
          />
          
          <div className="current-weather__temperature">
            <span className="current-weather__temp">
              {formatTemperature(main.temp, temperatureUnit)}
            </span>
            <span className="current-weather__feels-like">
              Feels like {formatTemperature(main.feels_like, temperatureUnit)}
            </span>
          </div>
        </div>

        <div className="current-weather__condition">
          <h3 className="current-weather__condition-main">
            {currentCondition.main}
          </h3>
          <p className="current-weather__condition-description">
            {currentCondition.description}
          </p>
        </div>
      </div>

      <div className="current-weather__details">
        <div className="current-weather__detail-grid">
          <div className="current-weather__detail">
            <span className="current-weather__detail-label">High / Low</span>
            <span className="current-weather__detail-value">
              {formatTemperature(main.temp_max, temperatureUnit)} / {formatTemperature(main.temp_min, temperatureUnit)}
            </span>
          </div>

          <div className="current-weather__detail">
            <span className="current-weather__detail-label">Humidity</span>
            <span className="current-weather__detail-value">{main.humidity}%</span>
          </div>

          <div className="current-weather__detail">
            <span className="current-weather__detail-label">Wind</span>
            <span className="current-weather__detail-value">
              {wind.speed} m/s {getWindDirection(wind.deg)}
            </span>
          </div>

          <div className="current-weather__detail">
            <span className="current-weather__detail-label">Pressure</span>
            <span className="current-weather__detail-value">{main.pressure} hPa</span>
          </div>

          <div className="current-weather__detail">
            <span className="current-weather__detail-label">Visibility</span>
            <span className="current-weather__detail-value">
              {formatVisibility(visibility)}
            </span>
          </div>

          <div className="current-weather__detail">
            <span className="current-weather__detail-label">Sunrise / Sunset</span>
            <span className="current-weather__detail-value">
              {formatTime(sys.sunrise)} / {formatTime(sys.sunset)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CurrentWeather;