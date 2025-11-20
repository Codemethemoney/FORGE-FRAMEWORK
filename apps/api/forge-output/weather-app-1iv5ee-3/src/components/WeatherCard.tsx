import React from 'react';
import './WeatherCard.css';
import { WeatherData } from '../types/weather';
import { formatDate, getWindDirection, capitalizeWords } from '../utils/weatherUtils';

interface WeatherCardProps {
  weather: WeatherData;
}

const WeatherCard: React.FC<WeatherCardProps> = ({ weather }) => {
  const temperature = Math.round(weather.main.temp);
  const feelsLike = Math.round(weather.main.feels_like);
  const windDirection = getWindDirection(weather.wind.deg);
  const description = capitalizeWords(weather.weather[0].description);
  const iconUrl = `https://openweathermap.org/img/wn/${weather.weather[0].icon}@4x.png`;

  return (
    <div className="weather-card">
      <div className="weather-header">
        <div className="location">
          <h2 className="city-name">{weather.name}</h2>
          <p className="country">{weather.sys.country}</p>
          <p className="date">{formatDate(new Date())}</p>
        </div>
        <div className="weather-icon-container">
          <img 
            src={iconUrl} 
            alt={description}
            className="weather-icon"
          />
        </div>
      </div>

      <div className="temperature-section">
        <div className="main-temp">{temperature}°C</div>
        <div className="weather-description">{description}</div>
        <div className="feels-like">Feels like {feelsLike}°C</div>
      </div>

      <div className="weather-details">
        <div className="detail-item">
          <span className="detail-icon">💧</span>
          <div className="detail-info">
            <span className="detail-label">Humidity</span>
            <span className="detail-value">{weather.main.humidity}%</span>
          </div>
        </div>

        <div className="detail-item">
          <span className="detail-icon">🌬️</span>
          <div className="detail-info">
            <span className="detail-label">Wind</span>
            <span className="detail-value">
              {weather.wind.speed} m/s {windDirection}
            </span>
          </div>
        </div>

        <div className="detail-item">
          <span className="detail-icon">👁️</span>
          <div className="detail-info">
            <span className="detail-label">Visibility</span>
            <span className="detail-value">
              {weather.visibility ? `${(weather.visibility / 1000).toFixed(1)} km` : 'N/A'}
            </span>
          </div>
        </div>

        <div className="detail-item">
          <span className="detail-icon">🌡️</span>
          <div className="detail-info">
            <span className="detail-label">Pressure</span>
            <span className="detail-value">{weather.main.pressure} hPa</span>
          </div>
        </div>

        <div className="detail-item">
          <span className="detail-icon">🌅</span>
          <div className="detail-info">
            <span className="detail-label">Sunrise</span>
            <span className="detail-value">
              {new Date(weather.sys.sunrise * 1000).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit'
              })}
            </span>
          </div>
        </div>

        <div className="detail-item">
          <span className="detail-icon">🌇</span>
          <div className="detail-info">
            <span className="detail-label">Sunset</span>
            <span className="detail-value">
              {new Date(weather.sys.sunset * 1000).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit'
              })}
            </span>
          </div>
        </div>

        {weather.main.temp_min && weather.main.temp_max && (
          <div className="detail-item">
            <span className="detail-icon">📊</span>
            <div className="detail-info">
              <span className="detail-label">Min/Max</span>
              <span className="detail-value">
                {Math.round(weather.main.temp_min)}° / {Math.round(weather.main.temp_max)}°
              </span>
            </div>
          </div>
        )}

        {weather.uvi !== undefined && (
          <div className="detail-item">
            <span className="detail-icon">☀️</span>
            <div className="detail-info">
              <span className="detail-label">UV Index</span>
              <span className="detail-value">
                {weather.uvi.toFixed(1)} {getUVLevel(weather.uvi)}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// Helper function to determine UV level
const getUVLevel = (uvi: number): string => {
  if (uvi <= 2) return '(Low)';
  if (uvi <= 5) return '(Moderate)';
  if (uvi <= 7) return '(High)';
  if (uvi <= 10) return '(Very High)';
  return '(Extreme)';
};

export default WeatherCard;