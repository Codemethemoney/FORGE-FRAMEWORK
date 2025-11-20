/**
 * A simple hello world function that returns a personalized greeting
 * 
 * @param {string} [name='World'] - The name to include in the greeting
 * @param {string} [language='en'] - The language for the greeting (en, es, fr, de)
 * @returns {string} A formatted greeting message
 * 
 * @example
 * // Returns "Hello, World!"
 * createGreeting()
 * 
 * @example
 * // Returns "Hello, John!"
 * createGreeting('John')
 * 
 * @example
 * // Returns "Hola, Maria!"
 * createGreeting('Maria', 'es')
 */
const createGreeting = (name = 'World', language = 'en') => {
  // Input validation - ensure name is a string and not empty
  if (typeof name !== 'string' || name.trim().length === 0) {
    name = 'World';
  }

  // Sanitize the name input by trimming whitespace
  const sanitizedName = name.trim();

  // Language-specific greeting mappings
  const greetings = {
    en: 'Hello',
    es: 'Hola',
    fr: 'Bonjour',
    de: 'Hallo'
  };

  // Get the appropriate greeting or default to English
  const greeting = greetings[language] || greetings.en;

  // Return the formatted greeting message
  return `${greeting}, ${sanitizedName}!`;
};

/**
 * Creates a formal greeting message
 * 
 * @param {string} [title=''] - Title (Mr., Ms., Dr., etc.)
 * @param {string} [lastName=''] - Last name for formal address
 * @param {string} [language='en'] - The language for the greeting
 * @returns {string} A formal greeting message
 * 
 * @example
 * // Returns "Good day, Dr. Smith!"
 * createFormalGreeting('Dr.', 'Smith')
 */
const createFormalGreeting = (title = '', lastName = '', language = 'en') => {
  // Validate inputs
  if (typeof title !== 'string') title = '';
  if (typeof lastName !== 'string') lastName = '';

  const sanitizedTitle = title.trim();
  const sanitizedLastName = lastName.trim();

  // Formal greeting mappings
  const formalGreetings = {
    en: 'Good day',
    es: 'Buenos días',
    fr: 'Bonjour',
    de: 'Guten Tag'
  };

  const greeting = formalGreetings[language] || formalGreetings.en;

  // Build the addressee part
  let addressee = 'Sir/Madam'; // Default formal address

  if (sanitizedTitle && sanitizedLastName) {
    addressee = `${sanitizedTitle} ${sanitizedLastName}`;
  } else if (sanitizedLastName) {
    addressee = sanitizedLastName;
  }

  return `${greeting}, ${addressee}!`;
};

/**
 * Creates a time-aware greeting based on current hour
 * 
 * @param {string} [name='World'] - The name to include in the greeting
 * @param {Date} [currentTime=new Date()] - The current time (mainly for testing)
 * @returns {string} A time-appropriate greeting message
 * 
 * @example
 * // Returns "Good morning, Alice!" (if called in the morning)
 * createTimeBasedGreeting('Alice')
 */
const createTimeBasedGreeting = (name = 'World', currentTime = new Date()) => {
  // Input validation
  if (typeof name !== 'string' || name.trim().length === 0) {
    name = 'World';
  }

  const sanitizedName = name.trim();
  const hour = currentTime.getHours();

  // Determine appropriate greeting based on time of day
  let timeGreeting;
  if (hour >= 5 && hour < 12) {
    timeGreeting = 'Good morning';
  } else if (hour >= 12 && hour < 17) {
    timeGreeting = 'Good afternoon';
  } else if (hour >= 17 && hour < 22) {
    timeGreeting = 'Good evening';
  } else {
    timeGreeting = 'Good night';
  }

  return `${timeGreeting}, ${sanitizedName}!`;
};

// Export functions for use in other modules
module.exports = {
  createGreeting,
  createFormalGreeting,
  createTimeBasedGreeting
};