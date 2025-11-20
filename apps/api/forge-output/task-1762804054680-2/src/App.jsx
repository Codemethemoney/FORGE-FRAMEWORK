import React, { useState } from 'react';
import Button from './Button';
import './App.css';

/**
 * Demo application showcasing the Button component
 */
function App() {
  const [loading, setLoading] = useState(false);
  const [count, setCount] = useState(0);

  /**
   * Simulates an async operation with loading state
   */
  const handleAsyncAction = async () => {
    setLoading(true);
    
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    setLoading(false);
    setCount(prev => prev + 1);
  };

  return (
    <div className="app">
      <div className="app__container">
        <header className="app__header">
          <h1 className="app__title">React Button Component Demo</h1>
          <p className="app__description">
            A production-ready button component with hover effects, loading states, and multiple variants.
          </p>
        </header>

        <main className="app__main">
          <section className="demo-section">
            <h2 className="demo-section__title">Button Variants</h2>
            <div className="button-grid">
              <Button variant="primary" onClick={() => alert('Primary clicked!')}>
                Primary Button
              </Button>
              <Button variant="secondary" onClick={() => alert('Secondary clicked!')}>
                Secondary Button
              </Button>
              <Button variant="outline" onClick={() => alert('Outline clicked!')}>
                Outline Button
              </Button>
              <Button variant="danger" onClick={() => alert('Danger clicked!')}>
                Danger Button
              </Button>
            </div>
          </section>

          <section className="demo-section">
            <h2 className="demo-section__title">Button Sizes</h2>
            <div className="button-grid button-grid--vertical">
              <Button size="small" variant="primary">Small Button</Button>
              <Button size="medium" variant="primary">Medium Button</Button>
              <Button size="large" variant="primary">Large Button</Button>
            </div>
          </section>

          <section className="demo-section">
            <h2 className="demo-section__title">Button States</h2>
            <div className="button-grid">
              <Button disabled variant="primary">Disabled Button</Button>
              <Button loading={loading} variant="secondary" onClick={handleAsyncAction}>
                {loading ? 'Processing...' : `Click me! (${count})`}
              </Button>
            </div>
          </section>

          <section className="demo-section">
            <h2 className="demo-section__title">Interactive Example</h2>
            <div className="counter-demo">
              <p className="counter-demo__text">Counter: {count}</p>
              <div className="button-grid">
                <Button 
                  variant="primary" 
                  onClick={() => setCount(prev => prev + 1)}
                  size="large"
                >
                  Increment
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => setCount(prev => Math.max(0, prev - 1))}
                  size="large"
                >
                  Decrement
                </Button>
                <Button 
                  variant="danger" 
                  onClick={() => setCount(0)}
                  size="large"
                >
                  Reset
                </Button>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}

export default App;