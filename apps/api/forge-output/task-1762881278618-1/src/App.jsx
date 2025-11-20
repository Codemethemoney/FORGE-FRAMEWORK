import React from 'react';
import Counter from './Counter.jsx';
import './App.css';

/**
 * Main application component demonstrating the Counter component
 * Shows different configurations and use cases
 */
function App() {
  const [counterValue, setCounterValue] = React.useState(0);
  
  const handleCounterChange = React.useCallback((value) => {
    console.log('Counter value changed:', value);
    setCounterValue(value);
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">Functional Counter Demo</h1>
        <p className="app-description">
          A production-ready counter component built with functional programming principles
        </p>
      </header>

      <main className="app-main">
        <section className="demo-section">
          <h2 className="section-title">Basic Counter</h2>
          <Counter 
            initialValue={0}
            onChange={handleCounterChange}
          />
          <p className="current-value">
            Current value: <strong>{counterValue}</strong>
          </p>
        </section>

        <section className="demo-section">
          <h2 className="section-title">Bounded Counter (0-10)</h2>
          <Counter 
            initialValue={5}
            min={0}
            max={10}
            step={1}
          />
        </section>

        <section className="demo-section">
          <h2 className="section-title">Step Counter (±5)</h2>
          <Counter 
            initialValue={0}
            step={5}
          />
        </section>
      </main>

      <footer className="app-footer">
        <p>Built with React and functional programming principles</p>
      </footer>
    </div>
  );
}

export default App;