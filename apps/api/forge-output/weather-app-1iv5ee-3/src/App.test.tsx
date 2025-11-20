import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';
import { act } from 'react-dom/test-utils';
import App from './App';
import SearchBar from './components/SearchBar';
import WeatherCard from './components/WeatherCard';
import { useWeather } from './hooks/useWeather';
import * as weatherApi from './services/weatherApi';
import { formatDate, getWindDirection, capitalizeWords, debounce } from './utils/weatherUtils';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// Mock the useWeather hook
jest.mock('./hooks/useWeather');
const mockedUseWeather = useWeather as jest.MockedFunction<typeof useWeather>;

// Mock weatherApi functions
jest.mock('./services/weatherApi');
const mockedWeatherApi = weatherApi as jest.Mocked<typeof weatherApi>;

// Mock geolocation
const mockGeolocation = {
  getCurrentPosition: jest.fn(),
};
Object.defineProperty(global.navigator, 'geolocation', {
  value: mockGeolocation,
});

describe('Helper Functions', () => {
  describe('formatDate', () => {
    test('formats date correctly', () => {
      const testDate = new Date('2023-12-25T10:30:00Z');
      const formatted = formatDate(testDate);
      expect(formatted).toMatch(/Monday, December 25, 2023|Mon, Dec 25, 2023/);
    });

    test('handles current date', () => {
      const now = new Date();
      const formatted = formatDate(now);
      expect(formatted).toBeDefined();
      expect(typeof formatted).toBe('string');
    });
  });

  describe('getWindDirection', () => {
    test('returns correct wind directions', () => {
      expect(getWindDirection(0)).toBe('N');
      expect(getWindDirection(45)).toBe('NE');
      expect(getWindDirection(90)).toBe('E');
      expect(getWindDirection(135)).toBe('SE');
      expect(getWindDirection(180)).toBe('S');
      expect(getWindDirection(225)).toBe('SW');
      expect(getWindDirection(270)).toBe('W');
      expect(getWindDirection(315)).toBe('NW');
      expect(getWindDirection(360)).toBe('N');
    });

    test('handles edge cases', () => {
      expect(getWindDirection(22)).toBe('N');
      expect(getWindDirection(67)).toBe('NE');
      expect(getWindDirection(112)).toBe('E');
    });
  });

  describe('capitalizeWords', () => {
    test('capitalizes single word', () => {
      expect(capitalizeWords('hello')).toBe('Hello');
    });

    test('capitalizes multiple words', () => {
      expect(capitalizeWords('hello world')).toBe('Hello World');
      expect(capitalizeWords('scattered clouds')).toBe('Scattered Clouds');
    });

    test('handles empty string', () => {
      expect(capitalizeWords('')).toBe('');
    });

    test('handles already capitalized words', () => {
      expect(capitalizeWords('Hello World')).toBe('Hello World');
    });
  });

  describe('debounce', () => {
    jest.useFakeTimers();

    test('delays function execution', () => {
      const mockFn = jest.fn();
      const debouncedFn = debounce(mockFn, 500);

      debouncedFn('test');
      expect(mockFn).not.toHaveBeenCalled();

      jest.advanceTimersByTime(500);
      expect(mockFn).toHaveBeenCalledWith('test');
    });

    test('cancels previous calls', () => {
      const mockFn = jest.fn();
      const debouncedFn = debounce(mockFn, 500);

      debouncedFn('first');
      debouncedFn('second');
      debouncedFn('third');

      jest.advanceTimersByTime(500);
      expect(mockFn).toHaveBeenCalledTimes(1);
      expect(mockFn).toHaveBeenCalledWith('third');
    });

    afterEach(() => {
      jest.clearAllTimers();
    });
  });
});

describe('Weather API Functions', () => {
  beforeEach(() => {
    mockedAxios.get.mockClear();
  });

  describe('getCurrentWeather', () => {
    test('fetches weather data successfully', async () => {
      const mockWeatherData = {
        name: 'London',
        main: { temp: 20, humidity: 65 },
        weather: [{ description: 'clear sky', icon: '01d' }],
      };

      mockedAxios.get.mockResolvedValueOnce({ data: mockWeatherData });

      const result = await weatherApi.getCurrentWeather('London');
      expect(result).toEqual(mockWeatherData);
      expect(mockedAxios.get).toHaveBeenCalledWith(
        expect.stringContaining('weather'),
        expect.objectContaining({
          params: expect.objectContaining({
            q: 'London',
          }),
        })
      );
    });

    test('handles API errors', async () => {
      mockedAxios.get.mockRejectedValueOnce(new Error('API Error'));

      await expect(weatherApi.getCurrentWeather('Invalid')).rejects.toThrow('API Error');
    });
  });

  describe('getForecast', () => {
    test('fetches forecast data successfully', async () => {
      const mockForecastData = {
        list: [
          {
            dt: 1703520000,
            main: { temp: 18 },
            weather: [{ description: 'cloudy', icon: '03d' }],
          },
        ],
      };

      mockedAxios.get.mockResolvedValueOnce({ data: mockForecastData });

      const result = await weatherApi.getForecast('Paris');
      expect(result).toEqual(mockForecastData);
    });
  });
});

describe('SearchBar Component', () => {
  const mockProps = {
    onSearch: jest.fn(),
    onLocationSearch: jest.fn(),
    loading: false,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders search input and buttons', () => {
    render(<SearchBar {...mockProps} />);
    
    expect(screen.getByPlaceholderText(/search for a city/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /search/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /use my location/i })).toBeInTheDocument();
  });

  test('calls onSearch when form is submitted', async () => {
    const user = userEvent.setup();
    render(<SearchBar {...mockProps} />);

    const input = screen.getByPlaceholderText(/search for a city/i);
    const searchButton = screen.getByRole('button', { name: /search/i });

    await user.type(input, 'London');
    await user.click(searchButton);

    expect(mockProps.onSearch).toHaveBeenCalledWith('London');
  });

  test('calls onLocationSearch when location button is clicked', async () => {
    const user = userEvent.setup();
    render(<SearchBar {...mockProps} />);

    const locationButton = screen.getByRole('button', { name: /use my location/i });
    await user.click(locationButton);

    expect(mockProps.onLocationSearch).toHaveBeenCalled();
  });

  test('disables buttons when loading', () => {
    render(<SearchBar {...mockProps} loading={true} />);

    expect(screen.getByRole('button', { name: /search/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /use my location/i })).toBeDisabled();
  });
});

describe('WeatherCard Component', () => {
  const mockWeatherData = {
    name: 'London',
    sys: { country: 'GB', sunrise: 1703664000, sunset: 1703692800 },
    main: {
      temp: 15,
      feels_like: 13,
      humidity: 72,
      pressure: 1013,
      temp_min: 12,
      temp_max: 18,
    },
    weather: [{ description: 'scattered clouds', icon: '03d' }],
    wind: { speed: 3.5, deg: 230 },
    visibility: 10000,
    uvi: 2.5,
  };

  test('renders weather information correctly', () => {
    render(<WeatherCard weather={mockWeatherData} />);

    expect(screen.getByText('London')).toBeInTheDocument();
    expect(screen.getByText('GB')).toBeInTheDocument();
    expect(screen.getByText('15°C')).toBeInTheDocument();
    expect(screen.getByText('Scattered Clouds')).toBeInTheDocument();
    expect(screen.getByText('Feels like 13°C')).toBeInTheDocument();
    expect(screen.getByText('72%')).toBeInTheDocument();
    expect(screen.getByText('3.5 m/s SW')).toBeInTheDocument();
  });

  test('displays weather icon with correct alt text', () => {
    render(<WeatherCard weather={mockWeatherData} />);

    const weatherIcon = screen.getByAltText('Scattered Clouds');
    expect(weatherIcon).toBeInTheDocument();
    expect(weatherIcon).toHaveAttribute('src', expect.stringContaining('03d@4x.png'));
  });

  test('formats sunrise and sunset times', () => {
    render(<WeatherCard weather={mockWeatherData} />);

    // Check that sunrise and sunset times are displayed (format may vary by locale)
    expect(screen.getByText(/sunrise/i)).toBeInTheDocument();
    expect(screen.getByText(/sunset/i)).toBeInTheDocument();
  });

  test('displays UV index when available', () => {
    render(<WeatherCard weather={mockWeatherData} />);

    expect(screen.getByText(/2\.5.*low/i)).toBeInTheDocument();
  });
});

describe('useWeather Hook Integration', () => {
  beforeEach(() => {
    mockedUseWeather.mockClear();
  });

  test('App uses useWeather hook correctly', () => {
    const mockWeatherHook = {
      currentWeather: null,
      forecast: null,
      loading: false,
      error: null,
      searchWeather: jest.fn(),
      searchWeatherByLocation: jest.fn(),
      getCurrentLocationWeather: jest.fn(),
    };

    mockedUseWeather.mockReturnValue(mockWeatherHook);

    render(<App />);

    expect(mockedUseWeather).toHaveBeenCalled();
    expect(screen.getByText(/weather app/i)).toBeInTheDocument();
  });

  test('displays loading state', () => {
    const mockWeatherHook = {
      currentWeather: null,
      forecast: null,
      loading: true,
      error: null,
      searchWeather: jest.fn(),
      searchWeatherByLocation: jest.fn(),
      getCurrentLocationWeather: jest.fn(),
    };

    mockedUseWeather.mockReturnValue(mockWeatherHook);

    render(<App />);

    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  test('displays error message', () => {
    const mockWeatherHook = {
      currentWeather: null,
      forecast: null,
      loading: false,
      error: 'City not found',
      searchWeather: jest.fn(),
      searchWeatherByLocation: jest.fn(),
      getCurrentLocationWeather: jest.fn(),
    };

    mockedUseWeather.mockReturnValue(mockWeatherHook);

    render(<App />);

    expect(screen.getByText(/city not found/i)).toBeInTheDocument();
  });

  test('displays weather card when data is available', () => {
    const mockWeatherData = {
      name: 'New York',
      sys: { country: 'US', sunrise: 1703664000, sunset: 1703692800 },
      main: { temp: 10, feels_like: 8, humidity: 60, pressure: 1015 },
      weather: [{ description: 'clear sky', icon: '01d' }],
      wind: { speed: 2.5, deg: 180 },
      visibility: 15000,
    };

    const mockWeatherHook = {
      currentWeather: mockWeatherData,
      forecast: null,
      loading: false,
      error: null,
      searchWeather: jest.fn(),
      searchWeatherByLocation: jest.fn(),
      getCurrentLocationWeather: jest.fn(),
    };

    mockedUseWeather.mockReturnValue(mockWeatherHook);

    render(<App />);

    expect(screen.getByText('New York')).toBeInTheDocument();
    expect(screen.getByText('10°C')).toBeInTheDocument();
  });
});