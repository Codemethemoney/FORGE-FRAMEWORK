import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { reportWebVitals } from './reportWebVitals';
import './styles/index.css';

/**
 * Main entry point for the React application
 * Sets up the root element and renders the App component
 */
const container = document.getElementById('root');

if (!container) {
  throw new Error('Failed to find the root element. Please ensure there is a div with id="root" in your HTML.');
}

const root = createRoot(container);

root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Performance monitoring - measure and report web vitals
reportWebVitals(console.log);