/**
 * 5-day forecast container component
 */

import React from 'react';
import { ForecastData, TemperatureUnit } from '../types/weather';
import ForecastCard from './ForecastCard';

interface ForecastListProps {
  /** 5-day forecast data */
  forecastData: ForecastData;
  /** Temperature unit preference */
  temperatureUnit: TemperatureUnit;
}

/**
 * ForecastList Component
 * Container for displaying 5-day weather forecast
 */
const ForecastList: React.FC<ForecastListProps> = ({
  forecastData,
  temperatureUnit
}) => {
  /**
   * Process forecast data to get daily forecasts
   * API returns 3-hourly data, we need daily summaries
   */
  const getDailyForecasts = () => {
    const dailyData = new Map();
    
    forecastData.list.forEach(item => {
      const date = new Date(item.dt * 1000);
      const dateKey = date.toDateString();
      
      if (!dailyData.has(dateKey)) {
        dailyData.set(dateKey, {