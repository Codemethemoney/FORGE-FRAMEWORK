/**
 * City search component
 */

import React, { useState, useEffect, useRef } from 'react';
import { CitySearchResult } from '../types/weather';
import { searchCities } from '../services/weatherService';

interface SearchBarProps {
  /** Callback when city is selected */
  onCitySelect: (city: string) => void;
  /** Current loading state */
  isLoading: boolean;
  /** Initial city value */
  initialValue?: string;
}

/**
 * SearchBar Component
 * Provides city search functionality with autocomplete
 */
const SearchBar: React.FC<SearchBarProps> = ({
  onCitySelect,
  isLoading,
  initialValue = ''
}) => {
  const [query, setQuery] = useState(initialValue);
  const [suggestions, setSuggestions] = useState<CitySearchResult[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionRefs = useRef<(HTMLLIElement | null)[]>([]);

  /**
   * Debounced search effect
   */
  useEffect(() => {
    const timeoutId = setTimeout(async () => {
      if (query.length >= 2) {
        try {
          setIsSearching(true);
          const results = await searchCities(query);
          setSuggestions(results);
          setShowSuggestions(true);
          setSelectedIndex(-1);
        } catch (error) {
          console.error('Search failed:', error);
          setSuggestions([]);
        } finally {
          setIsSearching(false);
        }
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
      }
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [query]);

  /**
   * Handle input change
   */
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
  };

  /**
   * Handle city selection
   */
  const handleCitySelect = (city: CitySearchResult) => {
    const cityName = city.state 
      ? `${city.name}, ${city.state}, ${city.country}`
      : `${city.name}, ${city.country}`;
    
    setQuery(cityName);
    setShowSuggestions(false);
    onCitySelect(city.name);
  };

  /**
   * Handle form submission
   */
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      // If there's a selected suggestion, use it
      if (selectedIndex >= 0 && suggestions[selectedIndex]) {
        handleCitySelect(suggestions[selectedIndex]);
      } else {
        // Otherwise, search with the current query
        const cityName = query.split(',')[0].trim();
        setShowSuggestions(false);
        onCitySelect(cityName);
      }
    }
  };

  /**
   * Handle keyboard navigation
   */
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showSuggestions || suggestions.length === 0) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex(prev => 
          prev < suggestions.length - 1 ? prev + 1 : 0
        );
        break;
      
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex(prev => 
          prev > 0 ? prev - 1 : suggestions.length - 1
        );
        break;
      
      case 'Enter':
        if (selectedIndex >= 0) {
          e.preventDefault();
          handleCitySelect(suggestions[selectedIndex]);
        }
        break;
      
      case 'Escape':
        setShowSuggestions(false);
        setSelectedIndex(-1);
        break;
    }
  };

  /**
   * Handle input blur
   */
  const handleBlur = () => {
    // Delay hiding suggestions to allow for click events
    setTimeout(() => {
      setShowSuggestions(false);
      setSelectedIndex(-1);
    }, 200);
  };

  return (
    <div className="search-bar">
      <form onSubmit={handleSubmit} className="search-bar__form">
        <div className="search-bar__input-container">
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
            onFocus={() => query.length >= 2 && setShowSuggestions(true)}
            placeholder="Search for a city..."
            className="search-bar__input"
            disabled={isLoading}
            aria-label="Search for a city"
            aria-autocomplete="list"
            aria-expanded={showSuggestions}
            aria-haspopup="listbox"
          />
          
          <button
            type="submit"
            className="search-bar__button"
            disabled={isLoading || !query.trim()}
            aria-label="Search"
          >
            {isLoading ? (
              <div className="search-bar__spinner" />
            ) : (
              <span className="search-bar__icon">🔍</span>
            )}
          </button>
        </div>

        {showSuggestions && (
          <ul 
            className="search-bar__suggestions"
            role="listbox"
            aria-label="City suggestions"
          >
            {isSearching && (
              <li className="search-bar__suggestion search-bar__suggestion--loading">
                <div className="search-bar__spinner" />
                <span>Searching...</span>
              </li>
            )}
            
            {!isSearching && suggestions.length === 0 && query.length >= 2 && (
              <li className="search-bar__suggestion search-bar__suggestion--no-results">
                No cities found
              </li>
            )}
            
            {!isSearching && suggestions.map((city, index) => (
              <li
                key={`${city.name}-${city.country}-${city.lat}`}
                ref={el => suggestionRefs.current[index] = el}
                className={`search-bar__suggestion ${
                  selectedIndex === index ? 'search-bar__suggestion--selected' : ''
                }`}
                onClick={() => handleCitySelect(city)}
                role="option"
                aria-selected={selectedIndex === index}
              >
                <span className="search-bar__suggestion-name">
                  {city.name}
                </span>
                <span className="search-bar__suggestion-location">
                  {city.state ? `${city.state}, ${city.country}` : city.country}
                </span>
              </li>
            ))}
          </ul>
        )}
      </form>
    </div>
  );
};

export default SearchBar;