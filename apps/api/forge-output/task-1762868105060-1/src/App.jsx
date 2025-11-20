import React from 'react';
import Button from './Button';
import './App.css';

/**
 * Example App component demonstrating the Button component usage
 */
function App() {
  // Example click handlers
  const handlePrimaryClick = () => {
    alert('Primary button clicked!');
  };

  const handleSecondaryClick = () => {
    console.log('Secondary button clicked!');
  };

  const handleOutlineClick = () => {
    alert('Outline button clicked!');
  };

  const handleDangerClick = () => {
    if (window.confirm('Are you sure you want to perform this action?')) {
      alert('Danger action confirmed!');
    }
  };

  return (
    <div className="app">
      <div className="container">
        <header className="header">
          <h1>React Button Component Demo</h1>
          <p>A production-ready button component with hover effects and multiple variants</p>
        </header>

        <main className="main-content">
          {/* Button Variants Section */}
          <section className="demo-section">
            <h2>Button Variants</h2>
            <div className="button-group">
              <Button 
                variant="primary" 
                onClick={handlePrimaryClick}
                ariaLabel="Primary action button"
              >
                Primary Button
              </Button>
              
              <Button 
                variant="secondary" 
                onClick={handleSecondaryClick}
                ariaLabel="Secondary action button"
              >
                Secondary Button
              </Button>
              
              <Button 
                variant="outline" 
                onClick={handleOutlineClick}
                ariaLabel="Outline style button"
              >
                Outline Button
              </Button>
              
              <Button 
                variant="danger" 
                onClick={handleDangerClick}
                ariaLabel="Danger action button"
              >
                Danger Button
              </Button>
            </div>
          </section>

          {/* Button Sizes Section */}
          <section className="demo-section">
            <h2>Button Sizes</h2>
            <div className="button-group">
              <Button size="small" onClick={() => alert('Small button!')}>
                Small
              </Button>
              
              <Button size="medium" onClick={() => alert('Medium button!')}>
                Medium
              </Button>
              
              <Button size="large" onClick={() => alert('Large button!')}>
                Large
              </Button>
            </div>
          </section>

          {/* Disabled States Section */}
          <section className="demo-section">
            <h2>Disabled States</h2>
            <div className="button-group">
              <Button variant="primary" disabled>
                Disabled Primary
              </Button>
              
              <Button variant="secondary" disabled>
                Disabled Secondary
              </Button>
              
              <Button variant="outline" disabled>
                Disabled Outline
              </Button>
              
              <Button variant="danger" disabled>
                Disabled Danger
              </Button>
            </div>
          </section>

          {/* Form Example Section */}
          <section className="demo-section">
            <h2>Form Example</h2>
            <form className="form-example" onSubmit={(e) => e.preventDefault()}>
              <div className="form-group">
                <label htmlFor="email">Email Address</label>
                <input 
                  type="email" 
                  id="email" 
                  name="email" 
                  placeholder="Enter your email"
                />
              </div>
              
              <div className="button-group">
                <Button 
                  type="submit" 
                  variant="primary"
                  onClick={() => alert('Form submitted!')}
                >
                  Submit
                </Button>
                
                <Button 
                  type="reset" 
                  variant="outline"
                  onClick={() => alert('Form reset!')}
                >
                  Reset
                </Button>
              </div>
            </form>
          </section>
        </main>
      </div>
    </div>
  );
}

export default App;