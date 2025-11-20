import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { reportWebVitals } from './utils/reportWebVitals';

// Get the root element and ensure it exists
const container = document.getElementById('root');
if (!container) {
  throw new Error('Failed to find the root element');
}

// Create React root and render the app
const root = createRoot(container);

root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Performance monitoring
reportWebVitals((metric) => {
  // Log performance metrics to console in development
  if (process.env.NODE_ENV === 'development') {
    console.log('Performance metric:', metric);
  }
  
  // In production, you might want to send metrics to an analytics service
  // Example: sendToAnalytics(metric);
});

// Error handling for uncaught errors
window.addEventListener('error', (event) => {
  console.error('Global error:', event.error);
  // In production, you might want to send errors to an error reporting service
});

window.addEventListener('unhandledrejection', (event) => {
  console.error('Unhandled promise rejection:', event.reason);
  // In production, you might want to send errors to an error reporting service
});