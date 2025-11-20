/**
 * Weather API service layer
 */

import {
  WeatherData,
  ForecastData,
  CitySearchResult,
  WeatherError
} from '../types/weather';

const API_KEY = 'demo_key'; // In production, use environment variables
const BASE_URL = 'https://api.openweathermap.org/data/2.5';
const GEO_URL = 'https://api.openweathermap.org/geo/1.0';

/**
 * Mock weather data for demonstration
 */
const mockWeatherData: WeatherData = {
  coord: { lon: -0.1257, lat: 51.5085 },
  weather: [
    {
      id: 801,
      main: 'Clouds',
      description: 'few clouds',
      icon: '02d'
    }
  ],
  main: {
    temp: 20,
    feels_like: 18,
    temp_min: 18,
    temp_max: 22,
    pressure: 1013,
    humidity: 65
  },
  visibility: 10000,
  wind: {
    speed: 3.5,
    deg: 220
  },
  clouds: { all: 20 },
  dt: Date.now() / 1000,
  sys: {
    type: 2,
    id: 2075535,
    country: 'GB',
    sunrise: Date.now() / 1000 - 3600,
    sunset: Date.now() / 1000 + 3600
  },
  timezone: 0,
  id: 2643743,
  name: 'London',
  cod: 200
};

/**
 * Mock forecast data for demonstration
 */
const mockForecastData: ForecastData = {
  cod: '200',
  message: 0,
  cnt: 40,
  list: Array.from({ length: 5 }, (_, index) => ({
    dt: (Date.now() / 1000) + (index * 24 * 60 * 60),
    main: {
      temp: 20 + Math.random() * 10,
      feels_like: 18 + Math.random() * 10,
      temp_min: 15 + Math.random() * 5,
      temp_max: 25 + Math.random() * 5,
      pressure: 1013,
      humidity: 60 + Math.random() * 20
    },
    weather: [
      {
        id: 800 + index,
        main: ['Clear', 'Clouds', 'Rain', 'Sun', 'Clouds'][index],
        description: ['clear sky', 'few clouds', 'light rain', 'sunny', 'scattered clouds'][index],
        icon: ['01d', '02d', '10d', '01d', '03d'][index]
      }
    ],
    clouds: { all: Math.random() * 100 },
    wind: {
      speed: 2 + Math.random() * 5,
      deg: Math.random() * 360
    },
    visibility: 10000,
    pop: Math.random() * 0.5,
    dt_txt: new Date((Date.now() / 1000 + index * 24 * 60 * 60) * 1000).toISOString()
  })),
  city: {
    id: 2643743,
    name: 'London',
    coord: { lat: 51.5085, lon: -0.1257 },
    country: 'GB',
    population: 1000000,
    timezone: 0,
    sunrise: Date.now() / 1000 - 3600,
    sunset: Date.now() / 1000 + 3600
  }
};

/**
 * Mock city search results
 */
const mockCities: CitySearchResult[] = [
  { name: 'London', country: 'GB', lat: 51.5085, lon: -0.1257 },
  { name: 'New York', country: 'US', state: 'NY', lat: 40.7128, lon: -74.0060 },
  { name: 'Tokyo', country: 'JP', lat: 35.6762, lon: 139.6503 },
  { name: 'Paris', country: 'FR', lat: 48.8566, lon: 2.3522 },
  { name: 'Sydney', country: 'AU', lat: -33.8688, lon: 151.2093 }
];

/**
 * Simulate API delay
 */
const delay = (ms: number): Promise<void> =>
  new Promise(resolve => setTimeout(resolve, ms));

/**
 * Get current weather for a city
 */
export const getCurrentWeather = async (city: string): Promise<WeatherData> => {
  try {
    await delay(800); // Simulate API delay
    
    // In production, make actual API call:
    // const response = await fetch(`${BASE_URL}/weather?q=${city}&appid=${API_KEY}&units=metric`);
    
    // Mock response based on city
    const mockResponse = {
      ...mockWeatherData,
      name: city,
      main: {
        ...mockWeatherData.main,
        temp: Math.round(15 + Math.random() * 15) // Random temp between 15-30°C
      }
    };
    
    return mockResponse;
  } catch (error) {
    const weatherError: WeatherError = {
      message: `Failed to fetch weather data for ${city}`,
      code: 'FETCH_ERROR'
    };
    throw weatherError;
  }
};

/**
 * Get 5-day forecast for a city
 */
export const getForecast = async (city: string): Promise<ForecastData> => {
  try {
    await delay(600); // Simulate API delay
    
    // In production, make actual API call:
    // const response = await fetch(`${BASE_URL}/forecast?q=${city}&appid=${API_KEY}&units=metric`);
    
    const mockResponse = {
      ...mockForecastData,
      city: {
        ...mockForecastData.city,
        name: city
      }
    };
    
    return mockResponse;
  } catch (error) {
    const weatherError: WeatherError = {
      message: `Failed to fetch forecast data for ${city}`,
      code: 'FETCH_ERROR'
    };
    throw weatherError;
  }
};

/**
 * Search for cities by name
 */
export const searchCities = async (query: string): Promise<CitySearchResult[]> => {
  try {
    await delay(300); // Simulate API delay
    
    if (query.length < 2) return [];
    
    // In production, make actual API call:
    // const response = await fetch(`${GEO_URL}/direct?q=${query}&limit=5&appid=${API_KEY}`);
    
    // Filter mock cities
    const filteredCities = mockCities.filter(city =>
      city.name.toLowerCase().includes(query.toLowerCase())
    );
    
    return filteredCities;
  } catch (error) {
    const weatherError: WeatherError = {
      message: 'Failed to search cities',
      code: 'SEARCH_ERROR'
    };
    throw weatherError;
  }
};