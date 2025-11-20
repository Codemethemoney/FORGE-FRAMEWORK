import React, { useState, useCallback } from 'react';
import './WelcomeSection.css';

/**
 * WelcomeSection component - displays the main welcome message and call-to-action
 * Includes interactive elements and animations
 */
const WelcomeSection: React.FC = () => {
  const [buttonClicked, setButtonClicked] = useState<boolean>(false);

  const handleGetStartedClick = useCallback(() => {
    setButtonClicked(true);
    
    // Reset the clicked state after animation
    setTimeout(() => {
      setButtonClicked(false);
    }, 2000);

    // Here you could handle navigation or show additional content
    console.log('Get Started button clicked!');
  }, []);

  const handleLearnMoreClick = useCallback(() => {
    // Smooth scroll to features section
    const featuresSection = document.querySelector('.features-section');
    if (featuresSection) {
      featuresSection.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  return (
    <section className="welcome-section">
      <div className="container">
        <div className="welcome-content">
          <div className="welcome-text">
            <h1 className="welcome-title">
              Welcome to the Future of
              <span className="gradient-text"> React Development</span>
            </h1>
            
            <p className="welcome-description">
              Experience the power of TypeScript combined with modern React patterns. 
              This production-ready application demonstrates best practices, clean code architecture, 
              and beautiful user interfaces that scale.
            </p>

            <div className="welcome-stats">
              <div className="stat-item">
                <span className="stat-number">100%</span>
                <span className="stat-label">TypeScript</span>
              </div>
              <div className="stat-item">
                <span className="stat-number">React 18</span>
                <span className="stat-label">Latest Version</span>
              </div>
              <div className="stat-item">
                <span className="stat-number">Production</span>
                <span className="stat-label">Ready</span>
              </div>
            </div>

            <div className="welcome-actions">
              <button 
                className={`btn btn-primary ${buttonClicked ? 'btn-clicked' : ''}`}
                onClick={handleGetStartedClick}
                disabled={buttonClicked}
              >
                {buttonClicked ? (
                  <>
                    <span className="btn-icon">✓</span>
                    Getting Started...
                  </>
                ) : (
                  <>
                    <span className="btn-icon">🚀</span>
                    Get Started
                  </>
                )}
              </button>
              
              <button 
                className="btn btn-secondary"
                onClick={handleLearnMoreClick}
              >
                <span className="btn-icon">📖</span>
                Learn More
              </button>
            </div>
          </div>

          <div className="welcome-visual">
            <div className="visual-container">
              <div className="floating-card card-1">
                <span className="card-icon">💻</span>
                <span className="card-text">Modern Development</span>
              </div>
              <div className="floating-card card-2">
                <span className="card-icon">🎨</span>
                <span className="card-text">Beautiful Design</span>
              </div>
              <div className="floating-card card-3">
                <span className="card-icon">⚡</span>
                <span className="card-text">High Performance</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default WelcomeSection;