import React, { useState, useCallback, useEffect } from 'react';
import Header from './components/Header';
import WelcomeSection from './components/WelcomeSection';
import FeatureCard from './components/FeatureCard';
import Footer from './components/Footer';
import { Feature } from './types';
import './styles/App.css';

/**
 * Main App component - serves as the root component for the application
 * Demonstrates React TypeScript best practices with hooks, event handling, and component composition
 */
const App: React.FC = () => {
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Sample features data to demonstrate the application
  const features: Feature[] = [
    {
      id: 1,
      title: 'TypeScript Support',
      description: 'Full TypeScript integration with strict type checking and IntelliSense support.',
      icon: '🔷',
      category: 'development'
    },
    {
      id: 2,
      title: 'Modern React',
      description: 'Built with React 18, functional components, and the latest React patterns.',
      icon: '⚛️',
      category: 'framework'
    },
    {
      id: 3,
      title: 'Production Ready',
      description: 'Optimized build configuration with code splitting and performance monitoring.',
      icon: '🚀',
      category: 'performance'
    },
    {
      id: 4,
      title: 'Responsive Design',
      description: 'Mobile-first responsive design that works seamlessly across all devices.',
      icon: '📱',
      category: 'design'
    }
  ];

  // Update current time every second to demonstrate state updates
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    // Simulate initial loading
    const loadingTimer = setTimeout(() => {
      setIsLoading(false);
    }, 1500);

    return () => {
      clearInterval(timer);
      clearTimeout(loadingTimer);
    };
  }, []);

  // Handle feature card click events
  const handleFeatureClick = useCallback((feature: Feature) => {
    console.log('Feature clicked:', feature.title);
    // Here you could navigate to a detail page or show a modal
  }, []);

  // Show loading spinner while app initializes
  if (isLoading) {
    return (
      <div className="app-loading">
        <div className="loading-spinner">
          <div className="spinner"></div>
          <p>Loading application...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <Header currentTime={currentTime} />
      
      <main className="app-main">
        <WelcomeSection />
        
        <section className="features-section">
          <div className="container">
            <h2 className="section-title">Key Features</h2>
            <p className="section-description">
              Discover what makes this React TypeScript application special
            </p>
            
            <div className="features-grid">
              {features.map((feature) => (
                <FeatureCard
                  key={feature.id}
                  feature={feature}
                  onClick={handleFeatureClick}
                />
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default App;