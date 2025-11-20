import React, { useState, useEffect } from 'react';
import './App.css';

/**
 * Weather data interface
 */
interface WeatherData {
  city: string;
  temperature: number;
  description: string;
  humidity: number;
  windSpeed: number;
  icon: string;
}

/**
 * Forecast data interface
 */
interface ForecastData {
  date: string;
  high: number;
  low: number;
  description: string;
  icon: string;
}

/**
 * Temperature unit type
 */
type TemperatureUnit = 'celsius' | 'fahrenheit';

/**
 * Main Weather Application Component
 */
const App: React.FC = () => {
  const [currentWeather, setCurrentWeather] = useState<WeatherData | null>(null);
  const [forecast, setForecast] = useState<ForecastData[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [unit, setUnit] = useState<TemperatureUnit>('celsius');

  /**
   * Convert temperature between Celsius and Fahrenheit
   */
  const convertTemperature = (temp: number, targetUnit: TemperatureUnit): number => {
    if (targetUnit === 'fahrenheit') {
      return Math.round((temp * 9/5) + 32);
    }
    return Math.round((temp - 32) * 5/9);
  };

  /**
   * Mock weather service - simulates API call
   */
  const fetchWeatherData = async (city: string): Promise<{ current: WeatherData; forecast: ForecastData[] }> => {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Mock data
    const mockCurrent: WeatherData = {
      city: city,
      temperature: unit === 'celsius' ? 22 : 72,
      description: 'Partly Cloudy',
      humidity: 65,
      windSpeed: 12,
      icon: '⛅'
    };

    const mockForecast: ForecastData[] = [
      { date: '2024-01-15', high: 25, low: 15, description: 'Sunny', icon: '☀️' },
      { date: '2024-01-16', high: 23, low: 12, description: 'Cloudy', icon: '☁️' },
      { date: '2024-01-17', high: 20, low: 10, description: 'Rainy', icon: '🌧️' },
      { date: '2024-01-18', high: 18, low: 8, description: 'Stormy', icon: '⛈️' },
      { date: '2024-01-19', high: 24, low: 14, description: 'Clear', icon: '🌤️' }
    ];

    return { current: mockCurrent, forecast: mockForecast };
  };

  /**
   * Handle weather search
   */
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setLoading(true);
    setError('');

    try {
      const { current, forecast } = await fetchWeatherData(searchQuery);
      setCurrentWeather(current);
      setForecast(forecast);
      
      // Save to localStorage
      localStorage.setItem('lastSearchedCity', searchQuery);
      localStorage.setItem('temperatureUnit', unit);
    } catch (err) {
      setError('Failed to fetch weather data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Toggle temperature unit
   */
  const toggleUnit = () => {
    const newUnit = unit === 'celsius' ? 'fahrenheit' : 'celsius';
    setUnit(newUnit);
    localStorage.setItem('temperatureUnit', newUnit);
  };

  /**
   * Format date for display
   */
  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  };

  /**
   * Load saved preferences on mount
   */
  useEffect(() => {
    const savedCity = localStorage.getItem('lastSearchedCity');
    const savedUnit = localStorage.getItem('temperatureUnit') as TemperatureUnit;
    
    if (savedUnit) {
      setUnit(savedUnit);
    }
    
    if (savedCity) {
      setSearchQuery(savedCity);
    }
  }, []);

  return (
    <div className="app">
      <div className="container">
        <header className="header">
          <h1 className="title">🌤️ Weather App</h1>
          <p className="subtitle">Get real-time weather information for any city</p>
        </header>

        {/* Search Form */}
        <form onSubmit={handleSearch} className="search-form">
          <div className="search-input-container">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Enter city name..."
              className="search-input"
              aria-label="City search input"
            />
            <button 
              type="submit" 
              className="search-button"
              disabled={loading}
              aria-label="Search weather"
            >
              {loading ? '⏳' : '🔍'}
            </button>
          </div>
        </form>

        {/* Temperature Unit Toggle */}
        <div className="unit-toggle">
          <button 
            onClick={toggleUnit}
            className={`unit-button ${unit === 'celsius' ? 'active' : ''}`}
            aria-label="Switch to Celsius"
          >
            °C
          </button>
          <button 
            onClick={toggleUnit}
            className={`unit-button ${unit === 'fahrenheit' ? 'active' : ''}`}
            aria-label="Switch to Fahrenheit"
          >
            °F
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="error-message" role="alert">
            ❌ {error}
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="loading-container">
            <div className="loading-spinner"></div>
            <p>Loading weather data...</p>
          </div>
        )}

        {/* Current Weather */}
        {currentWeather && !loading && (
          <div className="current-weather">
            <h2 className="weather-city">{currentWeather.city}</h2>
            <div className="weather-main">
              <span className="weather-icon">{currentWeather.icon}</span>
              <div className="weather-temp">
                {unit === 'celsius' ? currentWeather.temperature : convertTemperature(currentWeather.temperature, 'fahrenheit)}°
                <span className="temp-unit">{unit === 'celsius' ? 'C' : 'F'}</span>
              </div>
            </div>
            <p className="weather-description">{currentWeather.description}</p>
            <div className="weather-details">
              <div className="detail-item">
                <span className="detail-label">Humidity</span>
                <span className="detail-value">{currentWeather.humidity}%</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Wind Speed</span>
                <span className="detail-value">{currentWeather.windSpeed} km/h</span>
              </div>
            </div>
          </div>
        )}

        {/* 5-Day Forecast */}
        {forecast.length > 0 && !loading && (
          <div className="forecast-container">
            <h3 className="forecast-title">5-Day Forecast</h3>
            <div className="forecast-list">
              {forecast.map((day, index) => (
                <div key={index} className="forecast-card">
                  <div className="forecast-date">{formatDate(day.date)}</div>
                  <div className="forecast-icon">{day.icon}</div>
                  <div className="forecast-temps">
                    <span className="forecast-high">
                      {unit === 'celsius' ? day.high : convertTemperature(day.high, 'fahrenheit')}°
                    </span>
                    <span className="forecast-low">
                      {unit === 'celsius' ? day.low : convertTemperature(day.low, 'fahrenheit')}°
                    </span>
                  </div>
                  <div className="forecast-desc">{day.description}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Welcome Message */}
        {!currentWeather && !loading && !error && (
          <div className="welcome-message">
            <h2>Welcome to Weather App! 🌈</h2>
            <p>Search for a city above to get started with real-time weather information and 5-day forecasts.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;