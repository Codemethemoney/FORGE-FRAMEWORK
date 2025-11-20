/**
 * Weather icon component
 */

import React from 'react';

interface WeatherIconProps {
  /** Weather icon code from API */
  iconCode: string;
  /** Weather description for alt text */
  description: string;
  /** Icon size */
  size?: 'small' | 'medium' | 'large';
  /** Additional CSS classes */
  className?: string;
}

/**
 * Map weather icons to emoji or use icon codes
 */
const iconMap: Record<string, string> = {
  '01d': '☀️',
  '01n': '🌙',
  '02d': '⛅',
  '02n': '☁️',
  '03d': '☁️',
  '03n': '☁️',
  '04d': '☁️',
  '04n': '☁️',
  '09d': '🌧️',
  '09n': '🌧️',
  '10d': '🌦️',
  '10n': '🌧️',
  '11d': '⛈️',
  '11n': '⛈️',
  '13d': '❄️',
  '13n': '❄️',
  '50d': '🌫️',
  '50n': '🌫️'
};

/**
 * WeatherIcon Component
 * Displays weather condition icons
 */
const WeatherIcon: React.FC<WeatherIconProps> = ({
  iconCode,
  description,
  size = 'medium',
  className = ''
}) => {
  const icon = iconMap[iconCode] || '🌤️';
  
  const sizeClasses = {
    small: 'weather-icon--small',
    medium: 'weather-icon--medium',
    large: 'weather-icon--large'
  };

  return (
    <div 
      className={`weather-icon ${sizeClasses[size]} ${className}`}
      role="img"
      aria-label={description}
      title={description}
    >
      {icon}
    </div>
  );
};

export default WeatherIcon;