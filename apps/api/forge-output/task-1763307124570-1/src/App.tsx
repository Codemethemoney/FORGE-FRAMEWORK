import React from 'react';
import { TodoProvider } from './context/TodoContext';
import { TodoApp } from './components/TodoApp';
import './App.css';

/**
 * Main application component that provides the Todo context
 * and renders the TodoApp component
 */
const App: React.FC = () => {
  return (
    <div className="app">
      <TodoProvider>
        <TodoApp />
      </TodoProvider>
    </div>
  );
};

export default App;