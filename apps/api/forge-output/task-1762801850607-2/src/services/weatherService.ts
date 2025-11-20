/**
 * Weather service for API integration and data management
 */

import type {
  CurrentWeatherData,
  ForecastData,
  DailyForecast,
  CitySearchResult,
  WeatherError,
  ForecastItem,
} from '../types/weather';

// Mock API base URL - in production, this would be the actual OpenWeatherMap API
const API_BASE_URL = 'https://api.openweathermap.org/data/2.5';
const GEO_API_URL = 'https://api.openweathermap.org/geo/1.0';
const API_KEY = 'your-api-key-here'; // In production, this would come from environment variables

/**
 * Custom error class for weather-related errors
 */
class WeatherServiceError extends Error {
  public code?: string;
  public city?: string;

  constructor(message: string, code?: string, city?: string) {
    super(message);
    this.name = 'WeatherServiceError';
    this.code = code;
    this.city = city;
  }
}

/**
 * Mock current weather data for development
 */
const getMockCurrentWeather = (cityName: string): CurrentWeatherData => ({
  coord: { lon: -0.13, lat: 51.51 },
  weather: [
    {
      id: 800,
      main: 'Clear',
      description: 'clear sky',
      icon: '01d',
    },
  ],
  main: {
    temp: 295.15, // 22°C
    feels_like: 294.15,
    temp_min: 293.15,
    temp_max: 297.15,
    pressure: 1013,
    humidity: 65,
  },
  visibility: 10000,
  wind: {
    speed: 3.5,
    deg: 240,
  },
  clouds: {
    all: 20,
  },
  dt: Math.floor(Date.now() / 1000),
  sys: {
    country: 'GB',
    sunrise: Math.floor(Date.now() / 1000) - 3600,
    sunset: Math.floor(Date.now() / 1000) + 7200,
  },
  timezone: 0,
  id: 2643743,
  name: cityName,
  cod: 200,
});

/**
 * Mock forecast data for development
 */
const getMockForecastData = (cityName: string): ForecastData => {
  const baseTime = Math.floor(Date.now() / 1000);
  const list: ForecastItem[] = [];

  // Generate 5 days of forecast data (8 items per day for 3-hour intervals)
  for (let day = 0; day < 5; day++) {
    for (let hour = 0; hour < 8; hour++) {
      const timestamp = baseTime + day * 86400 + hour * 10800; // 3-hour intervals
      list.push({
        dt: timestamp,
        main: {
          temp: 290 + Math.random() * 15, // Random temp between 17-32°C
          feels_like: 289 + Math.random() * 15,
          temp_min: 288 + Math.random() * 10,
          temp_max: 295 + Math.random() * 15,
          pressure: 1010 + Math.random() * 20,
          humidity: 50 + Math.random() * 40,
        },
        weather: [
          {
            id: 800,
            main: ['Clear', 'Clouds', 'Rain'][Math.floor(Math.random() * 3)],
            description: 'weather description',
            icon: ['01d', '02d', '10d'][Math.floor(Math.random() * 3)],
          },
        ],
        clouds: { all: Math.random() * 100 },
        wind: {
          speed: Math.random() * 10,
          deg: Math.random() * 360,
        },
        visibility: 10000,
        pop: Math.random(),
        dt_txt: new Date(timestamp * 1000).toISOString().replace('T', ' ').slice(0, -5),
      });
    }
  }

  return {
    cod: '200',
    message: 0,
    cnt: list.length,
    list,
    city: {
      id: 2643743,
      name: cityName,
      coord: { lat: 51.51, lon: -0.13 },
      country: 'GB',
      population: 1000000,
      timezone: 0,
      sunrise: baseTime - 3600,
      sunset: baseTime + 7200,
    },
  };
};

/**
 * Fetches current weather data for a city
 * @param city - City name to search for
 * @returns Promise resolving to current weather data
 * @throws WeatherServiceError on API failure
 */
export const getCurrentWeather = async (city: string): Promise<CurrentWeatherData> => {
  try {
    // In development, return mock data
    if (process.env.NODE_ENV === 'development' || !API_KEY || API_KEY === 'your-api-key-here') {
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Simulate occasional errors for testing
      if (city.toLowerCase() === 'error') {
        throw new WeatherServiceError('City not found', '404', city);
      }
      
      return getMockCurrentWeather(city);
    }

    const url = `${API_BASE_URL}/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}`;
    const response = await fetch(url);

    if (!response.ok) {
      if (response.status === 404) {
        throw new WeatherServiceError(`City "${city}" not found`, '404', city);
      }
      throw new WeatherServiceError('Failed to fetch weather data', response.status.toString(), city);
    }

    const data: CurrentWeatherData = await response.json();
    return data;
  } catch (error) {
    if (error instanceof WeatherServiceError) {
      throw error;
    }
    throw new WeatherServiceError(
      'Network error occurred while fetching weather data',
      'NETWORK_ERROR',
      city
    );
  }
};

/**
 * Fetches 5-day weather forecast for a city
 * @param city - City name to search for
 * @returns Promise resolving to forecast data
 * @throws WeatherServiceError on API failure
 */
export const getForecast = async (city: string): Promise<ForecastData> => {
  try {
    // In development, return mock data
    if (process.env.NODE_ENV === 'development' || !API_KEY || API_KEY === 'your-api-key-here') {
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 300));
      
      if (city.toLowerCase() === 'error') {
        throw new WeatherServiceError('City not found', '404', city);
      }
      
      return getMockForecastData(city);
    }

    const url = `${API_BASE_URL}/forecast?q=${encodeURIComponent(city)}&appid=${API_KEY}`;
    const response = await fetch(url);

    if (!response.ok) {
      if (response.status === 404) {
        throw new WeatherServiceError(`City "${city}" not found`, '404', city);
      }
      throw new WeatherServiceError('Failed to fetch forecast data', response.status.toString(), city);
    }

    const data: ForecastData = await response.json();
    return data;
  } catch (error) {
    if (error instanceof WeatherServiceError) {
      throw error;
    }
    throw new WeatherServiceError(
      'Network error occurred while fetching forecast data',
      'NETWORK_ERROR',
      city
    );
  }
};

/**
 * Searches for cities by name for autocomplete functionality
 * @param query - Search query
 * @returns Promise resolving to array of city search results
 */
export const searchCities = async (query: string): Promise<CitySearchResult[]> => {
  try {
    // In development, return mock data
    if (process.env.NODE_ENV === 'development' || !API_KEY || API_KEY === 'your-api-key-here') {
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 200));
      
      // Mock city data
      const mockCities: CitySearchResult[] = [
        { name: 'London', country: 'GB', lat: 51.51, lon: -0.13 },
        { name: 'London', country: 'CA', state: 'ON', lat: 42.98, lon: -81.23 },
        { name: 'New York', country: 'US', state: 'NY', lat: 40.71, lon: -74.01 },
        { name: 'Paris', country: 'FR', lat: 48.85, lon: 2.35 },
        { name: 'Tokyo', country: 'JP', lat: 35.68, lon: 139.69 },
        { name: 'Sydney', country: 'AU', lat: -33.87, lon: 151.21 },
        { name: 'Berlin', country: 'DE', lat: 52.52, lon: 13.41 },
        { name: 'Moscow', country: 'RU', lat: 55.76, lon: 37.62 },
      ];
      
      return mockCities.filter(city =>
        city.name.toLowerCase().includes(query.toLowerCase())
      ).slice(0, 5);
    }

    const url = `${GEO_API_URL}/direct?q=${encodeURIComponent(query)}&limit=5&appid=${API_KEY}`;
    const response = await fetch(url);

    if (!response.ok) {
      throw new WeatherServiceError('Failed to search cities', response.status.toString());
    }

    const data: CitySearchResult[] = await response.json();
    return data;
  } catch (error) {
    if (error instanceof WeatherServiceError) {
      throw error;
    }
    throw new WeatherServiceError('Network error occurred while searching cities', 'NETWORK_ERROR');
  }
};

/**
 * Processes forecast data to get daily summaries
 * @param forecastData - Raw forecast data from API
 * @returns Array of daily forecast summaries
 */
export const processDailyForecast = (forecastData: ForecastData): DailyForecast[] => {
  const dailyData: { [key: string]: ForecastItem[] } = {};

  // Group forecast items by date
  forecastData.list.forEach(item => {
    const date = item.dt_txt.split(' ')[0];
    if (!dailyData[date]) {
      dailyData[date] = [];
    }
    dailyData[date].push(item);
  });

  // Process each day to get min/max temps and representative weather
  return Object.entries(dailyData)
    .slice(0, 5) // Only get 5 days
    .map(([date, items]) => {
      const temps = items.map(item => item.main.temp);
      const temp_min = Math.min(...temps);
      const temp_max = Math.max(...temps);

      // Get weather condition from midday item (most representative)
      const middayItem = items.find(item => {
        const hour = parseInt(item.dt_txt.split(' ')[1].split(':')[0]);
        return hour >= 12 && hour <= 15;
      }) || items[Math.floor(items.length / 2)];

      return {
        date,
        temp_min,
        temp_max,
        weather: middayItem.weather[0],
        humidity: middayItem.main.humidity,
        wind: middayItem.wind,
      };
    });
};