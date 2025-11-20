/**
 * Individual forecast day card component
 */

import React from 'react';
import { ForecastItem, TemperatureUnit } from '../types/weather';
import { formatTemperature } from '../utils/temperatureUtils';
import { getDayName } from '../utils/dateUtils';
import WeatherIcon from './WeatherIcon';

interface ForecastCardProps {
  /** Forecast data for single day */
  forecast: ForecastItem;
  /** Temperature unit preference */
  temperatureUnit: TemperatureUnit;
  /** Whether this is the first card (today) */
  isToday?: boolean;
}

/**
 * ForecastCard Component
 * Displays weather forecast for a single day
 */
const ForecastCard: React.FC<ForecastCardProps> = ({
  forecast,
  temperatureUnit,
  isToday = false
}) => {
  const { dt, main, weather, pop, wind } = forecast;
  const condition = weather[0];

  /**
   * Format precipitation probability
   */
  const formatPrecipitation = (probability: number): string => {
    return `${Math.round(probability * 100)}%`;
  };

  return (
    <div className={`forecast-card ${isToday ? 'forecast-card--today' : ''}`}>
      <div className="forecast-card__header">
        <h3 className="forecast-card__day">
          {getDayName(dt)}
        </h3>
        {isToday && (
          <span className="forecast-card__today-badge">Today</span>
        )}
      </div>

      <div className="forecast-card__weather">
        <WeatherIcon
          iconCode={condition.icon}
          description={condition.description}
          size="medium"
          className="forecast-card__icon"
        />
        
        <div className="forecast-card__condition">
          <span className="forecast-card__condition-main">
            {condition.main}
          </span>
          <span className="forecast-card__condition-description">
            {condition.description}
          </span>
        </div>
      </div>

      <div className="forecast-card__temperature">
        <div className="forecast-card__temp-range">
          <span className="forecast-card__temp-high">
            {formatTemperature(main.temp_max, temperatureUnit)}
          </span>
          <span className="forecast-card__temp-low">
            {formatTemperature(main.temp_min, temperatureUnit)}
          </span>
        </div>
      </div>

      <div className="forecast-card__details">
        <div className="forecast-card__detail">
          <span className="forecast-card__detail-icon">💧</span>
          <span className="forecast-card__detail-value">
            {formatPrecipitation(pop)}
          </span>
        </div>

        <div className="forecast-card__detail">
          <span className="forecast-card__detail-icon">💨</span>
          <span className="forecast-card__detail-value">
            {wind.speed.toFixed(1)} m/s
          </span>
        </div>

        <div className="forecast-card__detail">
          <span className="forecast-card__detail-icon">💧</span>
          <span className="forecast-card__detail-value">
            {main.humidity}%
          </span>
        </div>
      </div>
    </div>
  );
};

export default ForecastCard;