import React, { useEffect, useState } from 'react';
import { SearchBar } from './components/SearchBar';
import { WeatherCard } from './components/WeatherCard';
import { ForecastCard } from './components/ForecastCard';
import { ErrorMessage } from './components/ErrorMessage';
import { LoadingSpinner } from './components/LoadingSpinner';
import { useWeather } from './hooks/useWeather';
import { LocationCoords } from './types/weather';
import './App.css';

const App: React.FC = () => {
  const {
    currentWeather,
    forecast,
    loading,
    error,
    fetchWeatherByCity,
    fetchWeatherByCoords,
    clearError
  } = useWeather();

  const [temperatureUnit, setTemperatureUnit] = useState<'C' | 'F'>('C');

  // Load default city weather on component mount
  useEffect(() => {
    fetchWeatherByCity('New York');
  }, [fetchWeatherByCity]);

  /**
   * Handles city search
   */
  const handleCitySearch = async (city: string): Promise<void> => {
    await fetchWeatherByCity(city);
  };

  /**
   * Handles geolocation-based weather search
   */
  const handleLocationSearch = (): void => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by this browser.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const coords: LocationCoords = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        };
        await fetchWeatherByCoords(coords);
      },
      (error) => {
        console.error('Geolocation error:', error);
        alert('Unable to retrieve your location. Please search for a city instead.');
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000 // 5 minutes
      }
    );
  };

  /**
   * Toggles temperature unit between Celsius and Fahrenheit
   */
  const toggleTemperatureUnit = (): void => {
    setTemperatureUnit(prev => prev === 'C' ? 'F' : 'C');
  };

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-content">
          <h1 className="app-title">
            <span className="weather-icon">🌤️</span>
            WeatherApp
          </h1>
          <button 
            onClick={toggleTemperatureUnit}
            className="unit-toggle"
            title={`Switch to ${temperatureUnit === 'C' ? 'Fahrenheit' : 'Celsius'}`}
          >
            °{temperatureUnit === 'C' ? 'F' : 'C'}
          </button>
        </div>
      </header>

      <main className="app-main">
        <div className="container">
          <SearchBar 
            onSearch={handleCitySearch}
            onLocationSearch={handleLocationSearch}
            loading={loading}
          />

          {error && (
            <ErrorMessage 
              message={error} 
              onDismiss={clearError} 
            />
          )}

          {loading && <LoadingSpinner />}

          {!loading && !error && currentWeather && (
            <div className="weather-content">
              <WeatherCard 
                weather={currentWeather} 
                temperatureUnit={temperatureUnit}
              />
              
              {forecast && (
                <ForecastCard 
                  forecast={forecast} 
                  temperatureUnit={temperatureUnit}
                />
              )}
            </div>
          )}

          {!loading && !error && !currentWeather && (
            <div className="empty-state">
              <h2>Welcome to WeatherApp</h2>
              <p>Search for a city or use your current location to get started!</p>
            </div>
          )}
        </div>
      </main>

      <footer className="app-footer">
        <p>&copy; 2024 WeatherApp. Weather data provided by OpenWeatherMap.</p>
      </footer>
    </div>
  );
};

export default App;