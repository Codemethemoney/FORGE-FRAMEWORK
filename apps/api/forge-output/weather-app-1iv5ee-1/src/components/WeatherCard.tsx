/**
 * Main weather card component displaying current weather
 */

import React from 'react';
import { getWeatherIcon, getWindDirection, capitalizeWords, formatTime } from '../utils/helpers';
import { UNITS } from '../config/constants';
import type { WeatherData } from '../types';
import './WeatherCard.css';

interface WeatherCardProps {
  weather: WeatherData;
  lastUpdated?: number;
}

export const WeatherCard: React.FC<WeatherCardProps> = ({ weather, lastUpdated }) => {
  const weatherIcon = getWeatherIcon(weather.icon);
  const windDirection = getWindDirection(weather.windDirection);
  const description = capitalizeWords(weather.description);

  return (
    <div className="weather-card">
      <div className="weather-card-header">
        <div className="location-info">
          <h1 className="location-name">
            <i className="fas fa-map-marker-alt"></i>
            {weather.location}
          </h1>
          <p className="country-name">{weather.country}</p>
          {lastUpdated && (
            <p className="last-updated">
              Last updated: {formatTime(lastUpdated)}
            </p>
          )}
        </div>
      </div>

      <div className="weather-main">
        <div className="temperature-section">
          <div className="weather-icon-large">{weatherIcon}</div>
          <div className="temperature-info">
            <span className="temperature">{weather.temperature}</span>
            <span className="temperature-unit">{UNITS.temperature}</span>
          </div>
        </div>
        
        <div className="weather-description">
          <h2 className="condition">{weather.condition}</h2>
          <p className="description">{description}</p>
        </div>
      </div>

      <div className="weather-details">
        <div className="detail-grid">
          <div className="detail-item">
            <div className="detail-icon">
              <i className="fas fa-eye"></i>
            </div>
            <div className="detail-info">
              <span className="detail-label">Visibility</span>
              <span className="detail-value">{weather.visibility} {UNITS.visibility}</span>
            </div>
          </div>

          <div className="detail-item">
            <div className="detail-icon">
              <i className="fas fa-droplet"></i>
            </div>
            <div className="detail-info">
              <span className="detail-label">Humidity</span>
              <span className="detail-value">{weather.humidity}%</span>
            </div>
          </div>

          <div className="detail-item">
            <div className="detail-icon">
              <i className="fas fa-wind"></i>
            </div>
            <div className="detail-info">
              <span className="detail-label">Wind</span>
              <span className="detail-value">
                {weather.windSpeed} {UNITS.windSpeed} {windDirection}
              </span>
            </div>
          </div>

          <div className="detail-item">
            <div className="detail-icon">
              <i className="fas fa-gauge"></i>
            </div>
            <div className="detail-info">
              <span className="detail-label">Pressure</span>
              <span className="detail-value