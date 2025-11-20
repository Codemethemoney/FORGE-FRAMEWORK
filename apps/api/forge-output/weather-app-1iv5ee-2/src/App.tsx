import React from 'react';
import './App.css';
import { useWeather } from './hooks/useWeather';
import SearchBar from './components/SearchBar';
import WeatherCard from './components/WeatherCard';

const App: React.FC = () => {
  const {
    currentWeather,
    forecast,
    loading,
    error,
    searchWeather,
    searchWeatherByLocation,
    getCurrentLocationWeather
  } = useWeather();

  const handleSearch = async (city: string) => {
    await searchWeather(city);
  };

  const handleLocationSearch = async () => {
    await getCurrentLocationWeather();
  };

  return (
    <div className="app">
      <div className="app-container">
        <header className="app-header">
          <h1 className="app-title">
            <span className="weather-icon">🌤️</span>
            Weather App
          </h1>
          <p className="app-subtitle">Get accurate weather forecasts for any location</p>
        </header>

        <main className="app-main">
          <div className="search-section">
            <SearchBar 
              onSearch={handleSearch}
              onLocationSearch={handleLocationSearch}
              loading={loading}
            />
          </div>

          {error && (
            <div className="error-container">
              <div className="error-message">
                <span className="error-icon">⚠️</span>
                <span className="error-text">{error}</span>
              </div>
            </div>
          )}

          {loading && (
            <div className="loading-container">
              <div className="loading-spinner"></div>
              <p className="loading-text">Loading weather data...</p>
            </div>
          )}

          {currentWeather && !loading && (
            <div className="weather-section">
              <WeatherCard 
                weather={currentWeather}
                forecast={forecast}
              />
            </div>
          )}

          {!currentWeather && !loading && !error && (
            <div className="welcome-message">
              <div className="welcome-content">
                <h2>Welcome to Weather App</h2>
                <p>Search for a city or use your current location to get started</p>
                <div className="welcome-features">
                  <div className="feature">
                    <span className="feature-icon">🔍</span>
                    <span>Search any city worldwide</span>
                  </div>
                  <div className="feature">
                    <span className="feature-icon">📍</span>
                    <span>Use your current location</span>
                  </div>
                  <div className="feature">
                    <span className="feature-icon">📊</span>
                    <span>5-day weather forecast</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default App;