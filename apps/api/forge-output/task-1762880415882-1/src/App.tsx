/**
 * Main application component
 */

import React from 'react';
import Calculator from './components/Calculator';
import './App.css';

const App: React.FC = () => {
  return (
    <div className="app">
      <Calculator showHistory={true} precision={2} />
    </div>
  );
};

export default App;