/**
 * Calculator UI Component
 * Provides a visual interface for the calculator functionality
 */

/**
 * Creates and manages the calculator user interface
 * @returns {Object} UI management functions
 */
const createCalculatorUI = () => {
  const { add, multiply } = require('./calculator');
  
  // State management for the calculator
  let currentNumbers = [];
  let currentOperation = null;
  let displayValue = '0';
  
  /**
   * Updates the display with current value
   */
  const updateDisplay = () => {
    const displayElement = document.getElementById('calculator-display');
    if (displayElement) {
      displayElement.textContent = displayValue;
    }
  };
  
  /**
   * Adds a number to the current calculation
   * @param {number} number - Number to add to calculation
   */
  const addNumber = (number) => {
    if (isNaN(number)) return;
    
    currentNumbers.push(number);
    displayValue = number.toString();
    updateDisplay();
  };
  
  /**
   * Sets the current operation
   * @param {string} operation - Operation to perform ('add' or 'multiply')
   */
  const setOperation = (operation) => {
    if (['add', 'multiply'].includes(operation)) {
      currentOperation = operation;
      displayValue = `${operation}`;
      updateDisplay();
    }
  };
  
  /**
   * Calculates the result based on current numbers and operation
   */
  const calculate = () => {
    if (currentNumbers.length === 0 || !currentOperation) {
      return;
    }
    
    try {
      let result;
      switch (currentOperation) {
        case 'add':
          result = add(...currentNumbers);
          break;
        case 'multiply':
          result = multiply(...currentNumbers);
          break;
        default:
          throw new Error('Invalid operation');
      }
      
      displayValue = result.toString();
      updateDisplay();
      
      // Reset for next calculation
      currentNumbers = [];
      currentOperation = null;
      
    } catch (error) {
      displayValue = 'Error';
      updateDisplay();
      console.error('Calculator error:', error.message);
    }
  };
  
  /**
   * Clears the calculator state
   */
  const clear = () => {
    currentNumbers = [];
    currentOperation = null;
    displayValue = '0';
    updateDisplay();
  };
  
  /**
   * Renders the calculator HTML structure
   * @returns {string} HTML string for the calculator
   */
  const render = () => {
    return `
      <div class="calculator-container">
        <div class="calculator">
          <div class="calculator-header">
            <h1>Simple Calculator</h1>
          </div>
          
          <div class="calculator-display" id="calculator-display">0</div>
          
          <div class="calculator-controls">
            <div class="number-input-section">
              <h3>Enter Numbers</h3>
              <input type="number" id="number-input" placeholder="Enter a number" class="number-input">
              <button onclick="calculatorUI.addNumberFromInput()" class="btn btn-primary">Add Number</button>
            </div>
            
            <div class="current-numbers" id="current-numbers">
              <h4>Current Numbers: <span id="numbers-list">None</span></h4>
            </div>
            
            <div class="operation-buttons">
              <button onclick="calculatorUI.setOperation('add')" class="btn btn-operation">Add (+)</button>
              <button onclick="calculatorUI.setOperation('multiply')" class="btn btn-operation">Multiply (×)</button>
            </div>
            
            <div class="action-buttons">
              <button onclick="calculatorUI.calculate()" class="btn btn-success">Calculate (=)</button>
              <button onclick="calculatorUI.clear()" class="btn btn-danger">Clear (C)</button>
            </div>
          </div>
        </div>
      </div>
    `;
  };
  
  /**
   * Adds number from input field
   */
  const addNumberFromInput = () => {
    const input = document.getElementById('number-input');
    const value = parseFloat(input.value);
    
    if (!isNaN(value)) {
      addNumber(value);
      updateNumbersList();
      input.value = '';
      input.focus();
    }
  };
  
  /**
   * Updates the display of current numbers
   */
  const updateNumbersList = () => {
    const numbersListElement = document.getElementById('numbers-list');
    if (numbersListElement) {
      numbersListElement.textContent = currentNumbers.length > 0 
        ? currentNumbers.join(', ') 
        : 'None';
    }
  };
  
  /**
   * Initializes the calculator UI
   */
  const init = () => {
    const container = document.getElementById('calculator-app');
    if (container) {
      container.innerHTML = render();
      updateDisplay();
      
      // Add keyboard support
      document.addEventListener('keydown', (event) => {
        switch (event.key) {
          case 'Enter':
            event.preventDefault();
            const input = document.getElementById('number-input');
            if (document.activeElement === input && input.value) {
              addNumberFromInput();
            } else {
              calculate();
            }
            break;
          case 'Escape':
            clear();
            break;
          case '+':
            setOperation('add');
            break;
          case '*':
            setOperation('multiply');
            break;
        }
      });
    }
  };
  
  // Return public interface
  return {
    init,
    addNumber,
    addNumberFromInput,
    setOperation,
    calculate,
    clear,
    updateDisplay,
    render
  };
};

// Create global calculator UI instance
const calculatorUI = createCalculatorUI();