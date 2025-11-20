import React from 'react';
import { TodoApp } from './components/TodoApp';
import './App.css';

/**
 * Root application component
 */
const App: React.FC = () => {
  return (
    <div className="app">
      <TodoApp />
    </div>
  );
};

export default App;