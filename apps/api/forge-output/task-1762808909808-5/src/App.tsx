import React, { useState, useEffect } from 'react';
import './App.css';

// Components
import SearchBar from './components/SearchBar';
import WeatherCard from './components/WeatherCard';
import ForecastCard from './components/ForecastCard';
import ErrorMessage from './components/ErrorMessage';
import LoadingSpinner from './components/LoadingSpinner';

// Hooks and Services
import { useWeather } from './hooks/useWeather';

// Types
import { WeatherData, ForecastData } from './types/weather';

const App: React.FC = () => {
  const [city, setCity] = useState<string>('');
  const [searchTrigger, setSearchTrigger] = useState<number>(0);
  
  const { 
    currentWeather, 
    forecast, 
    isLoading, 
    error, 
    fetchWeatherData 
  } = useWeather();

  // Handle search submission
  const handleSearch = (searchCity: string) => {
    if (searchCity.trim()) {
      setCity(searchCity.trim());
      setSearchTrigger(prev => prev + 1);
    }
  };

  // Fetch weather data when city changes
  useEffect(() => {
    if (city && searchTrigger > 0) {
      fetchWeatherData(city);
    }
  }, [city, searchTrigger, fetchWeatherData]);

  // Get user's current location on app load
  useEffect(() => {
    const getCurrentLocationWeather = () => {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            const { latitude, longitude } = position.coords;
            fetchWeatherData(`${latitude},${longitude}`);
          },
          (error) => {
            console.warn('Geolocation error:', error);
            // Fallback to a default city
            setCity('New York');
            setSearchTrigger(1);
          },
          {
            timeout: 10000,
            enableHighAccuracy: true,
            maximumAge: 300000 // 5 minutes
          }
        );
      } else {
        // Geolocation not supported, use default city
        setCity('New York');
        setSearchTrigger(1);
      }
    };

    getCurrentLocationWeather();
  }, [fetchWeatherData]);

  return (
    <div className="app">
      <div className="app-container">
        {/* Header Section */}
        <header className="app-header">
          <div className="container">
            <h1 className="app-title">Weather App</h1>
            <p className="app-subtitle">
              Get current weather conditions and forecasts for any city
            </p>
          </div>
        </header>

        {/* Search Section */}
        <section className="search-section">
          <div className="container">
            <SearchBar 
              onSearch={handleSearch}
              isLoading={isLoading}
              placeholder="Enter city name (e.g., New York, London, Tokyo)"
            />
          </div>
        </section>

        {/* Main Content */}
        <main className="app-main">
          <div className="container">
            {/* Loading State */}
            {isLoading && (
              <div className="loading-section">
                <LoadingSpinner />
                <p className="loading-text">Fetching weather data...</p>
              </div>
            )}

            {/* Error State */}
            {error && !isLoading && (
              <ErrorMessage 
                message={error}
                onRetry={() => city && fetchWeatherData(city)}
              />
            )}

            {/* Weather Content */}
            {!isLoading && !error && (currentWeather || forecast) && (
              <div className="weather-content">
                {/* Current Weather */}
                {currentWeather && (
                  <section className="current-weather-section">
                    <h2 className="section-title">Current Weather</h2>
                    <WeatherCard weather={currentWeather} />
                  </section>
                )}

                {/* Weather Forecast */}
                {forecast && forecast.length > 0 && (
                  <section className="forecast-section">
                    <h2 className="section-title">5-Day Forecast</h2>
                    <div className="forecast-grid">
                      {forecast.map((item, index) => (
                        <ForecastCard 
                          key={`${item.date}-${index}`}
                          forecast={item}
                        />
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* Empty State */}
            {!isLoading && !error && !currentWeather && !forecast && (
              <div className="empty-state">
                <div className="empty-state-icon">🌤️</div>
                <h3>Welcome to Weather App</h3>
                <p>Search for a city to get started, or we'll show weather for your current location</p>
              </div>
            )}
          </div>
        </main>

        {/* Footer */}
        <footer className="app-footer">
          <div className="container">
            <p>&copy; 2024 Weather App. Built with React & TypeScript.</p>
            <p className="footer-note">
              Weather data provided by OpenWeatherMap API
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default App;