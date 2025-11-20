/**
 * SearchBar component for city search with autocomplete functionality
 */

import React, { useState, useEffect, useRef } from 'react';
import type { CitySearchResult } from '../types/weather';
import { searchCities } from '../services/weatherService';

interface SearchBarProps {
  /** Callback function called when a city is selected */
  onCitySelect: (city: string) => void;
  /** Current loading state */
  isLoading?: boolean;
  /** Initial search value */
  initialValue?: string;
  /** Placeholder text for the search input */
  placeholder?: string;
}

/**
 * SearchBar component with autocomplete functionality
 * Provides city search with dropdown suggestions and keyboard navigation
 * 
 * @param props - Component props
 * @returns JSX element representing the search bar
 */
const SearchBar: React.FC<SearchBarProps> = ({
  onCitySelect,
  isLoading = false,
  initialValue = '',
  placeholder = 'Search for a city...',
}) => {
  const [query, setQuery] = useState(initialValue);
  const [suggestions, setSuggestions] = useState<CitySearchResult[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [isSearching, setIsSearching] = useState(false);
  
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionRefs = useRef<(HTMLLIElement | null)[]>([]);
  const debounceRef = useRef<NodeJS.Timeout>();

  /**
   * Debounced search function to avoid excessive API calls
   */
  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    if (query.length >= 2) {
      debounceRef.current = setTimeout(async () => {
        try {
          setIsSearching(true);
          const results = await searchCities(query);
          setSuggestions(results);
          setShowSuggestions(true);
          setSelectedIndex(-1);
        } catch (error) {
          console.error('City search failed:', error);
          setSuggestions([]);
        } finally {
          setIsSearching(false);
        }
      }, 300);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [query]);

  /**
   * Handles input change events
   */
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
  };

  /**
   * Handles form submission
   */
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      handleCitySelect(query.trim());
    }
  };

  /**
   * Handles city selection from suggestions or direct input
   */
  const handleCitySelect = (cityName: string) => {
    setQuery(cityName);
    setShowSuggestions(false);
    setSuggestions([]);
    setSelectedIndex(-1);
    onCitySelect(cityName);
    inputRef.current?.blur();
  };

  /**
   * Handles keyboard navigation in the search input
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
        e.preventDefault();
        if (selectedIndex >= 0 && selectedIndex < suggestions.length) {
          const selectedCity = suggestions[selectedIndex];
          const cityName = selectedCity.state 
            ? `${selectedCity.name}, ${selectedCity.state}, ${selectedCity.country}`
            : `${selectedCity.name}, ${selectedCity.country}`;
          handleCitySelect(cityName);
        } else if (query.trim()) {
          handleCitySelect(query.trim());
        }
        break;
      
      case 'Escape':
        setShowSuggestions(false);
        setSelectedIndex(-1);
        inputRef.current?.blur();
        break;
    }
  };

  /**
   * Updates scroll position to keep selected item visible
   */
  useEffect(() => {
    if (selectedIndex >= 0 && suggestionRefs.current[selectedIndex]) {
      suggestionRefs.current[selectedIndex]?.scrollIntoView({
        block: 'nearest',
        behavior: 'smooth',
      });
    }
  }, [selectedIndex]);

  /**
   * Formats city name for display in suggestions
   */
  const formatCityName = (city: CitySearchResult): string => {
    return city.state 
      ? `${city.name}, ${city.state}, ${city.country}`
      : `${city.name}, ${city.country}`;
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
            placeholder={placeholder}
            disabled={isLoading}
            className="search-bar__input"
            aria-label="City search"
            aria-expanded={showSuggestions}
            aria-autocomplete="list"
            aria-activedescendant={
              selectedIndex >= 0 ? `suggestion-${selectedIndex}` : undefined
            }
            autoComplete="off"
          />
          
          <button
            type="submit"
            disabled={isLoading || !query.trim()}
            className="search-bar__submit"
            aria-label="Search for city weather"
          >
            {isLoading || isSearching ? (
              <span className="search-bar__spinner" />
            ) : (
              <span className="search-bar__icon">🔍</span>
            )}
          </button>
        </div>

        {showSuggestions && suggestions.length > 0 && (
          <ul
            className="search-bar__suggestions"
            role="listbox"
            aria-label="City suggestions"
          >
            {suggestions.map((city, index) => (
              <li
                key={`${city.lat}-${city.lon}`}
                ref={el => { suggestionRefs.current[index] = el; }}
                className={`search-bar__suggestion ${
                  index === selectedIndex ? 'search-bar__suggestion--selected' : ''
                }`}
                role="option"
                id={`suggestion-${index}`}
                aria-selected={index === selectedIndex}
                onClick={() => handleCitySelect(formatCityName(city))}
                onMouseEnter={() => setSelectedIndex(index)}
              >
                <span className="search-bar__suggestion-name">
                  {city.name}
                </span>
                <span className="search-bar__suggestion-location">
                  {city.state ? `${city.state}, ` : ''}{city.country}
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