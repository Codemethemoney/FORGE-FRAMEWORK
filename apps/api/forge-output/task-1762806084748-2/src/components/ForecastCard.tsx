import React from 'react';
import { ForecastResponse } from '../types/weather';
import { 
  formatTemperature, 
  formatDate, 
  getWeatherIconUrl,
  capitalizeWords 
} from '../utils/weatherUtils';

interface ForecastCardProps {
  forecast: ForecastResponse;
  temperatureUnit: 'C' | 'F';
}

export const ForecastCard: React.FC<ForecastCardProps> = ({ 
  forecast, 
  temperatureUnit 
}) => {
  // Group forecast items by date and take the first item of each day
  const dailyForecasts = forecast.list.reduce((acc, item) => {
    const date = new Date(item.dt * 1000).toDateString();
    if (!acc[date]) {
      acc[date] = item;
    }
    return acc;
  }, {} as Record<string, typeof forecast.list[0]>);

  const forecastItems = Object.values(dailyForecasts).slice(0, 5);

  return (
    <div className="forecast-card">
      <h3 className="forecast-title">5-Day Forecast</h3>
      <div className="forecast-list">
        {forecastItems.map((item) => (
          <div key={item.dt} className="forecast-item">
            <div className="forecast-date">
              {formatDate(item.dt)}
            </div>
            <div className="forecast-icon">
              <img 
                src={getWeatherIconUrl(item.weather[0].icon)} 
                alt={item.weather[0].description}
                title={capitalizeWords(item.weather[0].description)}
              />
            </div>
            <div className="forecast-condition">
              {capitalizeWords(item.weather[0].description)}
            </div>
            <div className="forecast-temps">
              <span className="forecast-high">
                {formatTemperature(item.main.temp_max, temperatureUnit)}
              </span>
              <span className="forecast-low">
                {formatTemperature(item.main.temp_min, temperatureUnit)}
              </span>
            </div>
            <div className="forecast-details">
              <span className="forecast-humidity">💧 {item.main.humidity}%</span>
              <span className="forecast-pop">🌧️ {Math.round(item.pop * 100)}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};