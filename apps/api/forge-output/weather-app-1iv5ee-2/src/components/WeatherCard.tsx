import React from 'react';
import './WeatherCard.css';
import { WeatherData, WeatherForecast } from '../types';
import { formatDate, getWindDirection, capitalizeWords } from '../utils/helpers';

interface WeatherCardProps {
  weather: WeatherData;
  forecast?: WeatherForecast | null;
}

const WeatherCard: React.FC<WeatherCardProps> = ({ weather, forecast }) => {
  const {
    location,
    country,
    temperature,
    condition,
    description,
    humidity,
    windSpeed,
    windDirection,
    pressure,
    visibility,
    uvIndex,
    icon,
    timestamp
  } = weather;

  // Get UV Index category and color
  const getUVCategory = (uv: number): { category: string; color: string } => {
    if (uv <= 2) return { category: 'Low', color: '#4caf50' };
    if (uv <= 5) return { category: 'Moderate', color: '#ffa726' };
    if (uv <= 7) return { category: 'High', color: '#ff7043' };
    if (uv <= 10) return { category: 'Very High', color: '#e53935' };
    return { category: 'Extreme', color: '#8e24aa' };
  };

  const uvInfo = getUVCategory(uvIndex);

  return (
    <div className="weather-card">
      <div className="weather-header">
        <div className="location-info">
          <h2 className="location-name">{location}</h2>
          <p className="country-name">{country}</p>
          <p className="update-time">Updated {formatDate(timestamp, 'time')}</p>
        </div>
        <div className="weather-icon-container">
          <img 
            src={`https://openweathermap.org/img/wn/${icon}@4x.png`} 
            alt={description}
            className="weather-icon"
          />
        </div>
      </div>

      <div className="current-weather">
        <div className="temperature-display">
          <span className="temperature">{Math.round(temperature)}</span>
          <span className="temperature-unit">°C</span>
        </div>
        <div className="condition-info">
          <p className="condition">{condition}</p>
          <p className="description">{capitalizeWords(description)}</p>
        </div>
      </div>

      <div className="weather-details">
        <div className="detail-item">
          <span className="detail-icon">💧</span>
          <div className="detail-content">
            <span className="detail-label">Humidity</span>
            <span className="detail-value">{humidity}%</span>
          </div>
        </div>

        <div className="detail-item">
          <span className="detail-icon">💨</span>
          <div className="detail-content">
            <span className="detail-label">Wind</span>
            <span className="detail-value">
              {windSpeed} km/h {getWindDirection(windDirection)}
            </span>
          </div>
        </div>

        <div className="detail-item">
          <span className="detail-icon">🌡️</span>
          <div className="detail-content">
            <span className="detail-label">Pressure</span>
            <span className="detail-value">{pressure} hPa</span>
          </div>
        </div>

        <div className="detail-item">
          <span className="detail-icon">👁️</span>
          <div className="detail-content">
            <span className="detail-label">Visibility</span>
            <span className="detail-value">{visibility} km</span>
          </div>
        </div>

        <div className="detail-item">
          <span className="detail-icon">☀️</span>
          <div className="detail-content">
            <span className="detail-label">UV Index</span>
            <span className="detail-value">
              <span 
                className="uv-indicator" 
                style={{ backgroundColor: uvInfo.color }}
              >
                {uvIndex}
              </span>
              <span className="uv-category">{uvInfo.category}</span>
            </span>
          </div>
        </div>
      </div>

      {forecast && forecast.days && forecast.days.length > 0 && (
        <div className="forecast-section">
          <h3 className="forecast-title">5-Day Forecast</h3>
          <div className="forecast-list">
            {forecast.days.map((day, index) => (
              <div key={index} className="forecast-item">
                <div className="forecast-date">
                  {index === 0 ? 'Today' : formatDate(day.date, 'day')}
                </div>
                <img 
                  src={`https://openweathermap.org/img/wn/${day.icon}@2x.png`}
                  alt={day.description}
                  className="forecast-icon"
                />
                <div className="forecast-temps">
                  <span className="forecast-max">{Math.round(day.maxTemp)}°</span>
                  <span className="forecast-min">{Math.round(day.minTemp)}°</span>
                </div>
                <div className="forecast-condition">{day.condition}</div>
                <div className="forecast-details">
                  <span>💧 {day.humidity}%</span>
                  <span>💨 {day.windSpeed} km/h</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default WeatherCard;