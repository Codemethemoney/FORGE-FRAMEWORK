/**
 * Search bar component for city search with autocomplete
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { searchCities } from '../utils/weatherApi';
import { debounce } from '../utils/helpers';
import type { SearchSuggestion } from '../types';
import './SearchBar.css';

interface SearchBarProps {
  onSearch: (city: string) => void;
  onLocationSearch: () => void;
  loading: boolean;
}

export const SearchBar: React.FC<SearchBarProps> = ({ 
  onSearch, 
  onLocationSearch, 
  loading 
}) => {
  const [query, setQuery] = useState<string>('');
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState<boolean>(false);
  const [searchLoading, setSearchLoading] = useState<boolean>(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  /**
   * Debounced function to search for city suggestions
   */
  const debouncedSearch = useCallback(
    debounce(async (searchQuery: string) => {
      if (searchQuery.length < 2) {
        setSuggestions([]);
        return;
      }

      setSearchLoading(true);
      try {
        const results = await searchCities(searchQuery);
        setSuggestions(results);
        setShowSuggestions(true);
      } catch (error) {
        console.error('Failed to search cities:', error);
        setSuggestions([]);
      } finally {
        setSearchLoading(false);
      }
    }, 300),
    []
  );

  /**
   * Handle input change
   */
  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setQuery(value);
    debouncedSearch(value);
  }, [debouncedSearch]);

  /**
   * Handle form submission
   */
  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      onSearch(query.trim());
      setShowSuggestions(false);
    }
  }, [query, onSearch]);

  /**
   * Handle suggestion selection
   */
  const handleSuggestionClick = useCallback((suggestion: SearchSuggestion) => {
    const cityName = `${suggestion.name}, ${suggestion.country}`;
    setQuery(cityName);
    onSearch(cityName);
    setShowSuggestions(false);
    setSuggestions([]);
  }, [onSearch]);

  /**
   * Handle location button click
   */
  const handleLocationClick = useCallback(() => {
    onLocationSearch();
    setShowSuggestions(false);
  }, [onLocationSearch]);

  /**
   * Close suggestions when clicking outside
   */
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(event.target as Node) &&
        !inputRef.current?.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="search-bar">
      <form onSubmit={handleSubmit} className="search-form">
        <div className="search-input-container">
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={handleInputChange}
            placeholder="Search for a city..."
            className="search-input"
            disabled={loading}
          />
          <button
            type="submit"
            className="search-button"
            disabled={loading || !query.trim()}
          >
            <i className="fas fa-search"></i>
          </button>
          <button
            type="button"
            onClick={handleLocationClick}
            className="location-button"
            disabled={loading}
            title="Use current location"
          >
            <i className="fas fa-location-dot"></i>
          </button>
        </div>

        {showSuggestions && suggestions.length > 0 && (
          <div ref={suggestionsRef} className="suggestions-dropdown">
            {suggestions.map((suggestion, index) => (
              <button
                key={`${suggestion.lat}-${suggestion.lon}-${index}`}
                type="button"
                onClick={() => handleSuggestionClick(suggestion)}
                className="suggestion-item"
              >
                <div className="suggestion-main">
                  <span className="suggestion-name">{suggestion.name}</span>
                  <span className="suggestion-country">{suggestion.country}</span>
                </div>
                {suggestion.region && (
                  <span className="suggestion-region">{suggestion.region}</span>
                )}
              </button>
            ))}
          </div>
        )}

        {searchLoading && (
          <div className="suggestions-dropdown">
            <div className="suggestion-item suggestion-loading">
              <i className="fas fa-spinner fa-spin"></i>
              <span>Searching...</span>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};