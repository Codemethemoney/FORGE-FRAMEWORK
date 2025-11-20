import React, { useState, useCallback } from 'react';
import { Feature } from '../types';
import './FeatureCard.css';

interface FeatureCardProps {
  readonly feature: Feature;
  readonly onClick: (feature: Feature) => void;
}

/**
 * FeatureCard component - displays individual feature information
 * Includes hover effects and click interactions
 */
const FeatureCard: React.FC<FeatureCardProps> = ({ feature, onClick }) => {
  const [isHovered, setIsHovered] = useState<boolean>(false);

  const handleMouseEnter = useCallback(() => {
    setIsHovered(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
  }, []);

  const handleClick = useCallback(() => {
    onClick(feature);
  }, [feature, onClick]);

  const getCategoryColor = (category: string): string => {
    const categoryColors: Record<string, string> = {
      development: '#3b82f6',
      framework: '#10b981',
      performance: '#f59e0b',
      design: '#ef4444'
    };
    
    return categoryColors[category] || '#6b7280';
  };

  return (
    <article 
      className={`feature-card ${isHovered ? 'feature-card-hovered' : ''}`}
      onClick={handleClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      role="button"
      tabIndex={0}
      aria-label={`Learn more about ${feature.title}`}
    >
      <div className="feature-card-header">
        <div className="feature-icon">{feature.icon}</div>
        <div 
          className="feature-category"
          style={{ backgroundColor: getCategoryColor(feature.category) }}
        >
          {feature.category}
        </div>
      </div>

      <div className="feature-card-content">
        <h3 className="feature-title">{feature.title}</h3>
        <p className="feature-description">{feature.description}</p>
      </div>

      <div className="feature-card-footer">
        <button className="feature-learn-more">
          <span>Learn More</span>
          <span className="learn-more-arrow">→</span>
        </button>
      </div>

      <div className="feature-card-overlay"></div>
    </article>
  );
};

export default FeatureCard;