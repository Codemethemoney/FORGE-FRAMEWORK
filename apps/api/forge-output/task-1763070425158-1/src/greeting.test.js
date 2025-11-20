/**
 * Unit tests for greeting functions
 * Run with: npm test
 */

const {
  createGreeting,
  createFormalGreeting,
  createTimeBasedGreeting
} = require('./greeting');

// Test suite for createGreeting function
describe('createGreeting', () => {
  test('should return default greeting when no parameters provided', () => {
    expect(createGreeting()).toBe('Hello, World!');
  });

  test('should return personalized greeting with provided name', () => {
    expect(createGreeting('John')).toBe('Hello, John!');
  });

  test('should return greeting in specified language', () => {
    expect(createGreeting('Maria', 'es')).toBe('Hola, Maria!');
    expect(createGreeting('Pierre', 'fr')).toBe('Bonjour, Pierre!');
    expect(createGreeting('Hans', 'de')).toBe('Hallo, Hans!');
  });

  test('should handle invalid language by defaulting to English', () => {
    expect(createGreeting('John', 'invalid')).toBe('Hello, John!');
  });

  test('should handle invalid name input', () => {
    expect(createGreeting('')).toBe('Hello, World!');
    expect(createGreeting(null)).toBe('Hello, World!');
    expect(createGreeting(123)).toBe('Hello, World!');
  });

  test('should trim whitespace from names', () => {
    expect(createGreeting('  John  ')).toBe('Hello, John!');
  });
});

// Test suite for createFormalGreeting function
describe('createFormalGreeting', () => {
  test('should return default formal greeting when no parameters provided', () => {
    expect(createFormalGreeting()).toBe('Good day, Sir/Madam!');
  });

  test('should return formal greeting with title and last name', () => {
    expect(createFormalGreeting('Dr.', 'Smith')).toBe('Good day, Dr. Smith!');
  });

  test('should handle only last name provided', () => {
    expect(createFormalGreeting('', 'Johnson')).toBe('Good day, Johnson!');
  });

  test('should return greeting in specified language', () => {
    expect(createFormalGreeting('Sr.', 'Garcia', 'es')).toBe('Buenos días, Sr. Garcia!');
  });
});

// Test suite for createTimeBasedGreeting function
describe('createTimeBasedGreeting', () => {
  test('should return morning greeting', () => {
    const morningTime = new Date('2023-01-01 09:00:00');
    expect(createTimeBasedGreeting('John', morningTime)).toBe('Good morning, John!');
  });

  test('should return afternoon greeting', () => {
    const afternoonTime = new Date('2023-01-01 14:00:00');
    expect(createTimeBasedGreeting('John', afternoonTime)).toBe('Good afternoon, John!');
  });

  test('should return evening greeting', () => {
    const eveningTime = new Date('2023-01-01 19:00:00');
    expect(createTimeBasedGreeting('John', eveningTime)).toBe('Good evening, John!');
  });

  test('should return night greeting', () => {
    const nightTime = new Date('2023-01-01 23:00:00');
    expect(createTimeBasedGreeting('John', nightTime)).toBe('Good night, John!');
  });
});