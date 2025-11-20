import React from 'react';
import './Header.css';

interface HeaderProps {
  readonly currentTime: Date;
}

/**
 * Header component - displays the main navigation and current time
 * @param currentTime - Current date/time to display in the header
 */
const Header: React.FC<HeaderProps> = ({ currentTime }) => {
  const formatTime = (date: Date): string => {
    return date.toLocaleTimeString('en-US', {
      hour12: true,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const formatDate = (date: Date): string => {
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  return (
    <header className="header">
      <div className="container">
        <div className="header-content">
          <div className="header-brand">
            <h1 className="brand-title">
              <span className="brand-icon">⚡</span>
              React TypeScript App
            </h1>
          </div>
          
          <nav className="header-nav">
            <ul className="nav-list">
              <li><a href="#home" className="nav-link">Home</a></li>
              <li><a href="#features" className="nav-link">Features</a></li>
              <li><a href="#about" className="nav-link">About</a></li>
              <li><a href="#contact" className="nav-link">Contact</a></li>
            </ul>
          </nav>

          <div className="header-time">
            <div className="time-display">
              <span className="current-time">{formatTime(currentTime)}</span>
              <span className="current-date">{formatDate(currentTime)}</span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;