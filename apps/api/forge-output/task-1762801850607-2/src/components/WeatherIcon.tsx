/**
 * WeatherIcon component for displaying weather condition icons
 */

import React from 'react';

interface WeatherIconProps {
  /** Weather icon code from API */
  iconCode: string;
  /** Weather description for accessibility */
  description: string;
  /** Icon size variant */
  size?: 'small' | 'medium' | 'large';
  /** Additional CSS classes */
  className?: string;
}

/**
 * Maps weather icon codes to Unicode symbols for fallback
 */
const iconMap: { [key: string]: string } = {
  '01d': '☀️', // clear sky day
  '01n': '🌙', // clear sky night
  '02d': '⛅', // few clouds day
  '02n': '☁️', // few clouds night
  '03d': '☁️', // scattered clouds
  '03n': '☁️',
  '04d': '☁️', // broken clouds
  '04n': '☁️',
  '09d': '🌧️', // shower rain
  '09n': '🌧️',
  '10d': '🌦️', // rain day
  '10n': '🌧️', // rain night
  '11d': '⛈️', // thunderstorm
  '11n': '⛈️',
  '13d': '🌨️', // snow
  '13n': '🌨️',
  '50d': '🌫️', // mist
  '50n': '🌫️',
};

/**
 * WeatherIcon component that displays weather condition icons
 * Uses OpenWeatherMap icons when available, falls back to Unicode symbols
 * 
 * @param props - Component props
 * @returns JSX element representing the weather icon
 */
const WeatherIcon: React.FC<WeatherIconProps> = ({
  iconCode,
  description,
  size = 'medium',
  className = '',
}) => {
  const sizeClasses = {
    small: 'weather-icon--small',
    medium: 'weather-icon--medium',
    large: 'weather-icon--large',
  };

  const fallbackIcon = iconMap[iconCode] || '🌤️';

  return (
    <div
      className={`weather-icon ${sizeClasses[size]} ${className}`}
      role="img"
      aria-label={description}
      title={description}
    >
      {/* Try to load OpenWeatherMap icon, fallback to Unicode symbol */}
      <img
        src={`https://openweathermap.org/img/wn/${iconCode}@2x.png`}
        alt={description}
        className="weather-icon__image"
        onError={(e) => {
          // Hide the image and show fallback icon on error
          const target = e.target as HTMLImageElement;
          target.style.display = 'none';
          const fallback = target.nextSibling as HTMLSpanElement;
          if (fallback) {
            fallback.style.display = 'inline';
          }
        }}
      />
      <span className="weather-icon__fallback" style={{ display: 'none' }}>
        {fallbackIcon}
      </span>
    </div>
  );
};

export default WeatherIcon;