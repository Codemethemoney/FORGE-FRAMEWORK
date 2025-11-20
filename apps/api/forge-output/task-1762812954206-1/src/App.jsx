import React from 'react';
import Counter from './Counter';
import './App.css';

/**
 * Main App Component
 * 
 * Root component that renders the Counter component
 * 
 * @returns {JSX.Element} The App component
 */
function App() {
  return (
    <div className="App">
      <Counter />
    </div>
  );
}

export default App;