import React from 'react';
import Counter from './Counter';

/**
 * Example usage of the Counter component with different configurations
 */
function App() {
  const handleCounterChange = (value) => {
    console.log('Counter value changed:', value);
  };

  return (
    <div className="App">
      <Counter 
        initialValue={0}
        min={-10}
        max={10}
        onChange={handleCounterChange}
      />
    </div>
  );
}

export default App;