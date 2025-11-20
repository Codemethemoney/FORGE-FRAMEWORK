import React, { useState, FormEvent, ChangeEvent } from 'react';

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
  const [city, setCity] = useState<string>('');

  const handleSubmit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    if (city.trim()) {
      onSearch(city.trim());
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>): void => {
    setCity(e.target.value);
  };

  const handleLocationClick = (): void => {
    onLocationSearch();
  };

  return (
    <div className="search-bar">
      <form onSubmit={handleSubmit} className="search-form">
        <div className="input-group">
          <input
            type="text"
            value={city}
            onChange={handleInputChange}
            placeholder="Enter city name..."
            disabled={loading}
            className="search-input"
          />
          <button 
            type="submit" 
            disabled={loading || !city.trim()}
            className="search-button"
          >
            {loading ? 'Searching...' : 'Search'}
          </button>
        </div>
      </form>
      
      <button 
        onClick={handleLocationClick}
        disabled={loading}
        className="location-button"
        title="Use current location"
      >
        <span className="location-icon">📍</span>
        Current Location
      </button>
    </div>
  );
};