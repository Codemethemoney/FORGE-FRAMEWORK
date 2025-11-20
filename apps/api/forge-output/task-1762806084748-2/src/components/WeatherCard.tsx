import React from 'react';
import { WeatherResponse } from '../types/weather';
import { 
  formatTemperature, 
  convertWindSpeed, 
  getWindDirection, 
  formatTime, 
  getWeatherIconUrl,
  capitalizeWords 
} from '../utils/weatherUtils';

interface WeatherCardProps {
  weather: WeatherResponse;
  temperatureUnit: 'C' | 'F';
}

export const WeatherCard: React.FC<WeatherCardProps> = ({ 
  weather, 
  temperatureUnit 
}) => {
  const {
    name,
    sys: { country, sunrise, sunset },
    main: { temp, feels_like, temp_min, temp_max, humidity, pressure },
    weather: [condition],
    wind: { speed, deg },
    visibility
  } = weather;

  return (
    <div className="weather-card">
      <div className="weather-header">
        <div className="location">
          <h2 className="city-name">{name}</h2>
          <span className="country">{country}</span>
        </div>
        <div className="weather-icon">
          <img 
            src={getWeatherIconUrl(condition.icon)} 
            alt={condition.description}
            title={capitalizeWords(condition.description)}
          />
        </div>
      </div>

      <div className="temperature-section">
        <div className="current-temp">
          {formatTemperature(temp, temperatureUnit)}
        </div>
        <div className="temp-details">
          <span className="feels-like">
            Feels like {formatTemperature(feels_like, temperatureUnit)}
          </span>
          <span className="temp-range">
            {formatTemperature(temp_min, temperatureUnit)} / {formatTemperature(temp_max, temperatureUnit)}
          </span>
        </div>
        <div className="condition">
          {capitalizeWords(condition.description)}
        </div>
      </div>

      <div className="weather-details">
        <div className="detail-grid">
          <div className="detail-item">
            <span className="detail-label">Humidity</span>
            <span className="detail-value">{humidity}%</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Pressure</span>
            <span className="detail-value">{pressure} hPa</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Wind</span>
            <span className="detail-value">
              {convertWindSpeed(speed)} km/h {getWindDirection(deg)}
            </span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Visibility</span>
            <span className="detail-value">{Math.round(visibility / 1000)} km</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Sunrise</span>
            <span className="detail-value">{formatTime(sunrise)}</span>
          </div>
          <div className="detail-item">
            <span className="detail-label">Sunset</span>
            <span className="detail-value">{formatTime(sunset)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};