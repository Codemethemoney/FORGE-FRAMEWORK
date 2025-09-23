/**
 * @fileoverview End-to-End Testing Template for B-Mad Testing
 * @module @forge/bmad-templates/templates/testing
 */

import { TemplateDefinition } from '../../types';

/**
 * End-to-End Testing Template
 */
export const E2ETestTemplate: TemplateDefinition = {
  id: 'e2e-test-template',
  name: 'End-to-End Testing Template',
  category: 'testing',
  version: '1.0.0',
  description: 'Template for generating comprehensive end-to-end tests',
  tags: ['testing', 'e2e', 'browser', 'automation', 'ui'],
  
  parameters: {
    framework: {
      type: 'string',
      required: true,
      enum: ['playwright', 'cypress', 'puppeteer', 'selenium', 'testcafe'],
      default: 'playwright',
      description: 'E2E testing framework'
    },
    browser: {
      type: 'array',
      items: {
        type: 'string',
        enum: ['chrome', 'firefox', 'safari', 'edge', 'webkit']
      },
      default: ['chrome'],
      description: 'Browsers to test'
    },
    viewport: {
      type: 'object',
      properties: {
        desktop: { 
          type: 'object',
          properties: {
            width: { type: 'number', default: 1920 },
            height: { type: 'number', default: 1080 }
          }
        },
        tablet: {
          type: 'object',
          properties: {
            width: { type: 'number', default: 768 },
            height: { type: 'number', default: 1024 }
          }
        },
        mobile: {
          type: 'object',
          properties: {
            width: { type: 'number', default: 375 },
            height: { type: 'number', default: 812 }
          }
        }
      }
    },
    scenarios: {
      type: 'array',
      required: true,
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          steps: { type: 'array', items: { type: 'string' } },
          assertions: { type: 'array', items: { type: 'string' } }
        }
      }
    },
    features: {
      type: 'object',
      properties: {
        screenshots: { type: 'boolean', default: true },
        videos: { type: 'boolean', default: true },
        tracing: { type: 'boolean', default: true },
        accessibility: { type: 'boolean', default: true },
        performance: { type: 'boolean', default: true }
      }
    }
  },

  transform: async (context) => {
    const { parameters } = context;
    
    return {
      e2eTests: {
        framework: parameters.framework,
        browsers: parameters.browser,
        viewport: parameters.viewport,
        features: parameters.features,
        
        setup: {
          config: generateE2EConfig(parameters),
          fixtures: generateE2EFixtures(parameters),
          pages: generatePageObjects(parameters),
          helpers: generateE2EHelpers(parameters)
        },
        
        tests: {
          scenarios: generateScenarioTests(parameters),
          userFlows: generateUserFlowTests(parameters),
          accessibility: parameters.features.accessibility ? 
            generateAccessibilityTests(parameters) : null,
          performance: parameters.features.performance ? 
            generatePerformanceE2ETests(parameters) : null,
          responsive: generateResponsiveTests(parameters)
        },
        
        utilities: {
          selectors: generateSelectorHelpers(parameters),
          actions: generateActionHelpers(parameters),
          assertions: generateE2EAssertions(parameters),
          wait: generateWaitHelpers(parameters)
        },
        
        reporting: {
          screenshots: generateScreenshotConfig(parameters),
          videos: generateVideoConfig(parameters),
          traces: generateTraceConfig(parameters),
          reports: generateReportConfig(parameters)
        }
      }
    };
  },
  
  preProcessors: [
    async (context) => {
      // Validate E2E configuration
      validateE2EConfig(context.parameters);
    }
  ],
  
  metadata: {
    author: 'FORGE Framework',
    createdAt: new Date().toISOString(),
    best_practices: ['Page Object Model', 'Data-Driven Testing', 'Cross-Browser'],
    documentation: 'https://forge.docs/templates/e2e-testing'
  }
};

/**
 * Visual Regression Testing Template
 */
export const VisualRegressionTemplate: TemplateDefinition = {
  id: 'visual-regression-template',
  name: 'Visual Regression Testing Template',
  category: 'testing',
  version: '1.0.0',
  description: 'Template for visual regression testing',
  tags: ['testing', 'visual', 'regression', 'screenshot', 'ui'],
  
  parameters: {
    tool: {
      type: 'string',
      required: true,
      enum: ['percy', 'chromatic', 'applitools', 'backstop'],
      description: 'Visual testing tool'
    },
    baseline: {
      type: 'string',
      enum: ['local', 'cloud', 'git'],
      default: 'cloud',
      description: 'Where to store baseline images'
    },
    threshold: {
      type: 'number',
      default: 0.01,
      description: 'Difference threshold (0-1)'
    },
    pages: {
      type: 'array',
      required: true,
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          url: { type: 'string' },
          selectors: { type: 'array', items: { type: 'string' } }
        }
      }
    }
  },

  transform: async (context) => {
    const { parameters } = context;
    
    return {
      visualTests: {
        tool: parameters.tool,
        baseline: parameters.baseline,
        threshold: parameters.threshold,
        
        configuration: generateVisualConfig(parameters),
        tests: generateVisualTests(parameters),
        comparison: generateComparisonLogic(parameters),
        reporting: generateVisualReporting(parameters)
      }
    };
  },
  
  metadata: {
    author: 'FORGE Framework',
    createdAt: new Date().toISOString(),
    documentation: 'https://forge.docs/templates/visual-regression'
  }
};

/**
 * Performance Testing Template
 */
export const PerformanceTestTemplate: TemplateDefinition = {
  id: 'performance-test-template',
  name: 'Performance Testing Template',
  category: 'testing',
  version: '1.0.0',
  description: 'Template for performance and load testing',
  tags: ['testing', 'performance', 'load', 'stress', 'benchmark'],
  
  parameters: {
    tool: {
      type: 'string',
      required: true,
      enum: ['k6', 'jmeter', 'gatling', 'locust', 'artillery'],
      description: 'Performance testing tool'
    },
    testType: {
      type: 'array',
      items: {
        type: 'string',
        enum: ['load', 'stress', 'spike', 'soak', 'volume']
      }
    },
    scenarios: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          vus: { type: 'number' },
          duration: { type: 'string' },
          rampUp: { type: 'string' },
          rampDown: { type: 'string' }
        }
      }
    },
    thresholds: {
      type: 'object',
      properties: {
        responseTime: { type: 'number', default: 500 },
        errorRate: { type: 'number', default: 0.01 },
        throughput: { type: 'number', default: 100 }
      }
    }
  },

  transform: async (context) => {
    const { parameters } = context;
    
    return {
      performanceTests: {
        tool: parameters.tool,
        testTypes: parameters.testType,
        scenarios: parameters.scenarios,
        thresholds: parameters.thresholds,
        
        scripts: generatePerformanceScripts(parameters),
        monitoring: generateMonitoringSetup(parameters),
        analysis: generateAnalysisTools(parameters),
        reporting: generatePerformanceReporting(parameters)
      }
    };
  },
  
  metadata: {
    author: 'FORGE Framework',
    createdAt: new Date().toISOString(),
    documentation: 'https://forge.docs/templates/performance-testing'
  }
};

// Helper functions
function validateE2EConfig(parameters: any): void {
  if (parameters.features.videos && !['playwright', 'cypress'].includes(parameters.framework)) {
    console.warn(`Video recording may not be supported with ${parameters.framework}`);
  }
}

function generateE2EConfig(parameters: any): string {
  const framework = parameters.framework;
  
  if (framework === 'playwright') {
    return `
// playwright.config.ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    ['html'],
    ['json', { outputFile: 'test-results.json' }],
    ['junit', { outputFile: 'test-results.xml' }]
  ],
  use: {
    actionTimeout: 0,
    baseURL: process.env.BASE_URL || 'http://localhost:3000',
    trace: '${parameters.features.tracing ? 'on-first-retry' : 'off'}',
    screenshot: '${parameters.features.screenshots ? 'only-on-failure' : 'off'}',
    video: '${parameters.features.videos ? 'on-first-retry' : 'off'}',
  },
  projects: [
    ${parameters.browser.map((browser: string) => `
    {
      name: '${browser}',
      use: { ...devices['${getDeviceName(browser)}'] },
    },`).join('')}
    ${parameters.viewport ? `
    // Mobile viewports
    {
      name: 'Mobile Chrome',
      use: { ...devices['Pixel 5'] },
    },
    {
      name: 'Mobile Safari',
      use: { ...devices['iPhone 12'] },
    },` : ''}
  ],
  webServer: {
    command: 'npm run start',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
});
    `;
  } else if (framework === 'cypress') {
    return `
// cypress.config.ts
import { defineConfig } from 'cypress';

export default defineConfig({
  e2e: {
    baseUrl: process.env.BASE_URL || 'http://localhost:3000',
    viewportWidth: ${parameters.viewport?.desktop?.width || 1920},
    viewportHeight: ${parameters.viewport?.desktop?.height || 1080},
    video: ${parameters.features.videos},
    screenshotOnRunFailure: ${parameters.features.screenshots},
    trashAssetsBeforeRuns: true,
    chromeWebSecurity: false,
    setupNodeEvents(on, config) {
      // Implement node event listeners here
      ${parameters.features.performance ? `
      on('task', {
        log(message) {
          console.log(message);
          return null;
        },
        table(message) {
          console.table(message);
          return null;
        }
      });` : ''}
    },
  },
  component: {
    devServer: {
      framework: 'react',
      bundler: 'webpack',
    },
  },
});
    `;
  }
  
  return '';
}

function getDeviceName(browser: string): string {
  const deviceMap: Record<string, string> = {
    chrome: 'Desktop Chrome',
    firefox: 'Desktop Firefox',
    safari: 'Desktop Safari',
    edge: 'Desktop Edge',
    webkit: 'Desktop Safari'
  };
  return deviceMap[browser] || 'Desktop Chrome';
}

function generateE2EFixtures(parameters: any): string {
  return `
// Test Fixtures
export const e2eFixtures = {
  users: {
    admin: {
      email: 'admin@test.com',
      password: 'AdminPass123!',
      role: 'admin'
    },
    standard: {
      email: 'user@test.com',
      password: 'UserPass123!',
      role: 'user'
    },
    guest: {
      email: 'guest@test.com',
      password: 'GuestPass123!',
      role: 'guest'
    }
  },
  
  products: [
    {
      name: 'Test Product 1',
      price: 99.99,
      category: 'Electronics'
    },
    {
      name: 'Test Product 2',
      price: 49.99,
      category: 'Clothing'
    }
  ],
  
  forms: {
    valid: {
      firstName: 'John',
      lastName: 'Doe',
      email: 'john.doe@example.com',
      phone: '+1234567890'
    },
    invalid: {
      firstName: '',
      lastName: '',
      email: 'invalid-email',
      phone: '123'
    }
  },
  
  // Dynamic data generators
  generateUser(overrides = {}) {
    return {
      email: \`test.\${Date.now()}@example.com\`,
      password: 'TestPass123!',
      ...overrides
    };
  },
  
  generateOrder() {
    return {
      products: this.products,
      quantity: Math.floor(Math.random() * 5) + 1,
      shipping: 'standard',
      payment: 'credit_card'
    };
  }
};
  `;
}

function generatePageObjects(parameters: any): string {
  const framework = parameters.framework;
  
  if (framework === 'playwright') {
    return `
// Page Object Model
import { Page, Locator } from '@playwright/test';

export class BasePage {
  constructor(protected page: Page) {}
  
  async navigate(path: string) {
    await this.page.goto(path);
  }
  
  async waitForLoad() {
    await this.page.waitForLoadState('networkidle');
  }
  
  async takeScreenshot(name: string) {
    await this.page.screenshot({ path: \`screenshots/\${name}.png\` });
  }
}

export class LoginPage extends BasePage {
  private emailInput: Locator;
  private passwordInput: Locator;
  private submitButton: Locator;
  private errorMessage: Locator;
  
  constructor(page: Page) {
    super(page);
    this.emailInput = page.locator('input[name="email"]');
    this.passwordInput = page.locator('input[name="password"]');
    this.submitButton = page.locator('button[type="submit"]');
    this.errorMessage = page.locator('.error-message');
  }
  
  async login(email: string, password: string) {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }
  
  async getErrorMessage() {
    return await this.errorMessage.textContent();
  }
}

export class DashboardPage extends BasePage {
  private welcomeMessage: Locator;
  private userMenu: Locator;
  private logoutButton: Locator;
  
  constructor(page: Page) {
    super(page);
    this.welcomeMessage = page.locator('.welcome-message');
    this.userMenu = page.locator('.user-menu');
    this.logoutButton = page.locator('button:text("Logout")');
  }
  
  async getWelcomeMessage() {
    return await this.welcomeMessage.textContent();
  }
  
  async logout() {
    await this.userMenu.click();
    await this.logoutButton.click();
  }
}
    `;
  } else if (framework === 'cypress') {
    return `
// Page Object Model for Cypress
export class BasePage {
  navigate(path: string) {
    cy.visit(path);
  }
  
  waitForLoad() {
    cy.get('body').should('be.visible');
  }
  
  takeScreenshot(name: string) {
    cy.screenshot(name);
  }
}

export class LoginPage extends BasePage {
  get emailInput() {
    return cy.get('input[name="email"]');
  }
  
  get passwordInput() {
    return cy.get('input[name="password"]');
  }
  
  get submitButton() {
    return cy.get('button[type="submit"]');
  }
  
  get errorMessage() {
    return cy.get('.error-message');
  }
  
  login(email: string, password: string) {
    this.emailInput.type(email);
    this.passwordInput.type(password);
    this.submitButton.click();
  }
}
    `;
  }
  
  return '';
}

function generateE2EHelpers(parameters: any): string {
  return `
export class E2EHelper {
  static async loginUser(page: any, userType: 'admin' | 'standard' | 'guest') {
    const user = e2eFixtures.users[userType];
    const loginPage = new LoginPage(page);
    
    await loginPage.navigate('/login');
    await loginPage.login(user.email, user.password);
    await page.waitForURL('/dashboard');
  }
  
  static async clearSession(page: any) {
    await page.context().clearCookies();
    await page.context().clearPermissions();
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
  }
  
  static async mockAPIResponse(page: any, url: string, response: any) {
    await page.route(url, async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(response)
      });
    });
  }
  
  static async waitForNetworkIdle(page: any) {
    await page.waitForLoadState('networkidle');
  }
  
  static async interceptRequest(page: any, pattern: string, handler: Function) {
    await page.route(pattern, async route => {
      const request = route.request();
      await handler(request, route);
    });
  }
}
  `;
}

function generateScenarioTests(parameters: any): string {
  return `
describe('E2E Scenarios', () => {
  ${parameters.scenarios?.map((scenario: any) => `
  test('${scenario.name}', async ({ page }) => {
    // Setup
    await E2EHelper.clearSession(page);
    
    // Execute steps
    ${scenario.steps?.map((step: string, index: number) => `
    // Step ${index + 1}: ${step}
    await executeStep(page, '${step}');
    `).join('')}
    
    // Assertions
    ${scenario.assertions?.map((assertion: string) => `
    await expect(page.locator('${assertion}')).toBeVisible();
    `).join('')}
    
    // Cleanup
    await E2EHelper.clearSession(page);
  });
  `).join('\n')}
});
  `;
}

function generateUserFlowTests(parameters: any): string {
  return `
describe('User Flow Tests', () => {
  test('Complete purchase flow', async ({ page }) => {
    // Login
    await E2EHelper.loginUser(page, 'standard');
    
    // Browse products
    await page.goto('/products');
    await page.waitForSelector('.product-card');
    
    // Add to cart
    await page.locator('.product-card').first().click();
    await page.locator('button:text("Add to Cart")').click();
    
    // View cart
    await page.locator('.cart-icon').click();
    await expect(page.locator('.cart-item')).toHaveCount(1);
    
    // Checkout
    await page.locator('button:text("Checkout")').click();
    
    // Fill shipping information
    await page.fill('input[name="address"]', '123 Test St');
    await page.fill('input[name="city"]', 'Test City');
    await page.fill('input[name="zip"]', '12345');
    
    // Fill payment information
    await page.fill('input[name="cardNumber"]', '4111111111111111');
    await page.fill('input[name="cvv"]', '123');
    await page.fill('input[name="expiry"]', '12/25');
    
    // Complete purchase
    await page.locator('button:text("Place Order")').click();
    
    // Verify success
    await expect(page.locator('.order-confirmation')).toBeVisible();
    const orderNumber = await page.locator('.order-number').textContent();
    expect(orderNumber).toMatch(/ORDER-\\d+/);
  });
  
  test('User registration flow', async ({ page }) => {
    const newUser = e2eFixtures.generateUser();
    
    // Navigate to registration
    await page.goto('/register');
    
    // Fill registration form
    await page.fill('input[name="email"]', newUser.email);
    await page.fill('input[name="password"]', newUser.password);
    await page.fill('input[name="confirmPassword"]', newUser.password);
    await page.check('input[name="terms"]');
    
    // Submit
    await page.locator('button:text("Create Account")').click();
    
    // Verify email
    await expect(page.locator('.verification-message')).toBeVisible();
    
    // Simulate email verification
    await page.goto(\`/verify-email?token=test-token\`);
    
    // Verify login
    await expect(page).toHaveURL('/dashboard');
  });
  
  test('Password recovery flow', async ({ page }) => {
    // Request reset
    await page.goto('/forgot-password');
    await page.fill('input[name="email"]', 'user@test.com');
    await page.locator('button:text("Send Reset Link")').click();
    
    // Verify message
    await expect(page.locator('.success-message')).toContainText('Reset link sent');
    
    // Simulate clicking reset link
    await page.goto('/reset-password?token=reset-token');
    
    // Set new password
    await page.fill('input[name="newPassword"]', 'NewPass123!');
    await page.fill('input[name="confirmPassword"]', 'NewPass123!');
    await page.locator('button:text("Reset Password")').click();
    
    // Verify success
    await expect(page).toHaveURL('/login');
    await expect(page.locator('.success-message')).toContainText('Password reset successful');
  });
});
  `;
}

function generateAccessibilityTests(parameters: any): string {
  return `
import { injectAxe, checkA11y } from 'axe-playwright';

describe('Accessibility Tests', () => {
  test('Homepage accessibility', async ({ page }) => {
    await page.goto('/');
    await injectAxe(page);
    await checkA11y(page, null, {
      detailedReport: true,
      detailedReportOptions: {
        html: true
      }
    });
  });
  
  test('Form accessibility', async ({ page }) => {
    await page.goto('/contact');
    await injectAxe(page);
    
    // Check form accessibility
    await checkA11y(page, 'form', {
      rules: {
        'label': { enabled: true },
        'aria-required-attr': { enabled: true },
        'aria-invalid': { enabled: true }
      }
    });
  });
  
  test('Keyboard navigation', async ({ page }) => {
    await page.goto('/');
    
    // Tab through interactive elements
    const focusableElements = await page.locator('a, button, input, select, textarea, [tabindex]:not([tabindex="-1"])').all();
    
    for (const element of focusableElements) {
      await page.keyboard.press('Tab');
      const isFocused = await element.evaluate(el => el === document.activeElement);
      expect(isFocused).toBe(true);
    }
  });
  
  test('Screen reader compatibility', async ({ page }) => {
    await page.goto('/');
    
    // Check ARIA attributes
    const images = await page.locator('img').all();
    for (const img of images) {
      const alt = await img.getAttribute('alt');
      expect(alt).toBeTruthy();
    }
    
    // Check heading hierarchy
    const headings = await page.locator('h1, h2, h3, h4, h5, h6').allTextContents();
    expect(headings.length).toBeGreaterThan(0);
    
    // Check landmarks
    const main = await page.locator('main');
    await expect(main).toHaveCount(1);
    
    const nav = await page.locator('nav');
    await expect(nav).toHaveCount(1);
  });
  
  test('Color contrast', async ({ page }) => {
    await page.goto('/');
    await injectAxe(page);
    
    await checkA11y(page, null, {
      rules: {
        'color-contrast': { enabled: true }
      }
    });
  });
});
  `;
}

function generatePerformanceE2ETests(parameters: any): string {
  return `
describe('Performance E2E Tests', () => {
  test('Page load performance', async ({ page }) => {
    const metrics = await page.evaluate(() => {
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      
      return {
        domContentLoaded: navigation.domContentLoadedEventEnd - navigation.domContentLoadedEventStart,
        loadComplete: navigation.loadEventEnd - navigation.loadEventStart,
        firstPaint: performance.getEntriesByName('first-paint')[0]?.startTime,
        firstContentfulPaint: performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
        largestContentfulPaint: new PerformanceObserver((list) => {
          const entries = list.getEntries();
          return entries[entries.length - 1]?.startTime;
        })
      };
    });
    
    expect(metrics.domContentLoaded).toBeLessThan(1000);
    expect(metrics.firstContentfulPaint).toBeLessThan(1500);
  });
  
  test('JavaScript execution time', async ({ page }) => {
    await page.goto('/');
    
    const jsMetrics = await page.evaluate(() => {
      return performance.getEntriesByType('measure').map(entry => ({
        name: entry.name,
        duration: entry.duration
      }));
    });
    
    for (const metric of jsMetrics) {
      expect(metric.duration).toBeLessThan(100);
    }
  });
  
  test('Memory usage', async ({ page }) => {
    await page.goto('/');
    
    const initialMemory = await page.evaluate(() => 
      (performance as any).memory?.usedJSHeapSize
    );
    
    // Perform actions
    for (let i = 0; i < 10; i++) {
      await page.click('button.action');
      await page.waitForTimeout(100);
    }
    
    const finalMemory = await page.evaluate(() => 
      (performance as any).memory?.usedJSHeapSize
    );
    
    const memoryIncrease = finalMemory - initialMemory;
    expect(memoryIncrease).toBeLessThan(10 * 1024 * 1024); // Less than 10MB
  });
  
  test('Network performance', async ({ page }) => {
    const requests: any[] = [];
    
    page.on('request', request => {
      requests.push({
        url: request.url(),
        method: request.method(),
        startTime: Date.now()
      });
    });
    
    page.on('response', response => {
      const request = requests.find(r => r.url === response.url());
      if (request) {
        request.responseTime = Date.now() - request.startTime;
        request.status = response.status();
        request.size = response.headers()['content-length'];
      }
    });
    
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Analyze network performance
    const slowRequests = requests.filter(r => r.responseTime > 1000);
    expect(slowRequests).toHaveLength(0);
    
    const largeRequests = requests.filter(r => r.size > 1024 * 1024); // > 1MB
    expect(largeRequests).toHaveLength(0);
  });
});
  `;
}

function generateResponsiveTests(parameters: any): string {
  return `
describe('Responsive Design Tests', () => {
  const viewports = [
    { name: 'Desktop', width: 1920, height: 1080 },
    { name: 'Tablet', width: 768, height: 1024 },
    { name: 'Mobile', width: 375, height: 812 }
  ];
  
  for (const viewport of viewports) {
    describe(\`\${viewport.name} (\${viewport.width}x\${viewport.height})\`, () => {
      test('Layout responsiveness', async ({ page }) => {
        await page.setViewportSize({ 
          width: viewport.width, 
          height: viewport.height 
        });
        
        await page.goto('/');
        
        // Check navigation
        if (viewport.width < 768) {
          // Mobile: hamburger menu should be visible
          await expect(page.locator('.hamburger-menu')).toBeVisible();
          await expect(page.locator('.desktop-nav')).toBeHidden();
        } else {
          // Desktop/Tablet: regular nav should be visible
          await expect(page.locator('.desktop-nav')).toBeVisible();
          await expect(page.locator('.hamburger-menu')).toBeHidden();
        }
        
        // Check content width
        const contentWidth = await page.locator('.main-content').evaluate(el => el.clientWidth);
        expect(contentWidth).toBeLessThanOrEqual(viewport.width);
        
        // Check images are responsive
        const images = await page.locator('img').all();
        for (const img of images) {
          const width = await img.evaluate(el => el.clientWidth);
          expect(width).toBeLessThanOrEqual(viewport.width);
        }
      });
      
      test('Touch interactions (mobile)', async ({ page }) => {
        if (viewport.width > 768) return; // Skip for desktop
        
        await page.setViewportSize({ 
          width: viewport.width, 
          height: viewport.height 
        });
        
        await page.goto('/');
        
        // Test swipe gestures
        const slider = page.locator('.carousel');
        await slider.dispatchEvent('touchstart', { touches: [{ clientX: 300, clientY: 100 }] });
        await slider.dispatchEvent('touchmove', { touches: [{ clientX: 100, clientY: 100 }] });
        await slider.dispatchEvent('touchend');
        
        // Verify swipe worked
        const activeSlide = await page.locator('.carousel .active').getAttribute('data-slide');
        expect(activeSlide).toBe('2');
      });
      
      test('Text readability', async ({ page }) => {
        await page.setViewportSize({ 
          width: viewport.width, 
          height: viewport.height 
        });
        
        await page.goto('/');
        
        // Check font sizes
        const bodyFontSize = await page.locator('body').evaluate(el => 
          window.getComputedStyle(el).fontSize
        );
        
        const minFontSize = viewport.width < 768 ? 14 : 16;
        expect(parseInt(bodyFontSize)).toBeGreaterThanOrEqual(minFontSize);
        
        // Check line length
        const paragraphs = await page.locator('p').all();
        for (const p of paragraphs) {
          const width = await p.evaluate(el => el.clientWidth);
          const fontSize = await p.evaluate(el => 
            parseInt(window.getComputedStyle(el).fontSize)
          );
          const charactersPerLine = width / (fontSize * 0.6);
          
          // Optimal reading length is 45-75 characters
          if (viewport.width > 768) {
            expect(charactersPerLine).toBeLessThan(100);
          }
        }
      });
    });
  }
});
  `;
}

function generateSelectorHelpers(parameters: any): string {
  return `
export class SelectorHelper {
  static byTestId(testId: string): string {
    return \`[data-testid="\${testId}"]\`;
  }
  
  static byAriaLabel(label: string): string {
    return \`[aria-label="\${label}"]\`;
  }
  
  static byRole(role: string, name?: string): string {
    return name ? \`[role="\${role}"][name="\${name}"]\` : \`[role="\${role}"]\`;
  }
  
  static withText(selector: string, text: string): string {
    return \`\${selector}:has-text("\${text}")\`;
  }
  
  static nth(selector: string, index: number): string {
    return \`\${selector}:nth-of-type(\${index})\`;
  }
}
  `;
}

function generateActionHelpers(parameters: any): string {
  return `
export class ActionHelper {
  static async fillForm(page: any, formData: Record<string, any>) {
    for (const [field, value] of Object.entries(formData)) {
      const input = page.locator(\`input[name="\${field}"], textarea[name="\${field}"], select[name="\${field}"]\`);
      
      if (await input.getAttribute('type') === 'checkbox') {
        if (value) await input.check();
        else await input.uncheck();
      } else if (await input.evaluate(el => el.tagName) === 'SELECT') {
        await input.selectOption(value);
      } else {
        await input.fill(value);
      }
    }
  }
  
  static async uploadFile(page: any, selector: string, filePath: string) {
    const fileInput = page.locator(selector);
    await fileInput.setInputFiles(filePath);
  }
  
  static async dragAndDrop(page: any, source: string, target: string) {
    const sourceElement = page.locator(source);
    const targetElement = page.locator(target);
    
    await sourceElement.dragTo(targetElement);
  }
  
  static async scrollTo(page: any, selector: string) {
    await page.locator(selector).scrollIntoViewIfNeeded();
  }
  
  static async hover(page: any, selector: string) {
    await page.locator(selector).hover();
  }
}
  `;
}

function generateE2EAssertions(parameters: any): string {
  return `
export class E2EAssertion {
  static async assertUrl(page: any, expectedUrl: string | RegExp) {
    await expect(page).toHaveURL(expectedUrl);
  }
  
  static async assertTitle(page: any, expectedTitle: string | RegExp) {
    await expect(page).toHaveTitle(expectedTitle);
  }
  
  static async assertElementVisible(page: any, selector: string) {
    await expect(page.locator(selector)).toBeVisible();
  }
  
  static async assertElementHidden(page: any, selector: string) {
    await expect(page.locator(selector)).toBeHidden();
  }
  
  static async assertElementEnabled(page: any, selector: string) {
    await expect(page.locator(selector)).toBeEnabled();
  }
  
  static async assertElementDisabled(page: any, selector: string) {
    await expect(page.locator(selector)).toBeDisabled();
  }
  
  static async assertText(page: any, selector: string, expectedText: string | RegExp) {
    await expect(page.locator(selector)).toHaveText(expectedText);
  }
  
  static async assertValue(page: any, selector: string, expectedValue: string) {
    await expect(page.locator(selector)).toHaveValue(expectedValue);
  }
  
  static async assertCount(page: any, selector: string, expectedCount: number) {
    await expect(page.locator(selector)).toHaveCount(expectedCount);
  }
  
  static async assertAttribute(page: any, selector: string, attribute: string, expectedValue: string) {
    await expect(page.locator(selector)).toHaveAttribute(attribute, expectedValue);
  }
  
  static async assertClass(page: any, selector: string, className: string) {
    await expect(page.locator(selector)).toHaveClass(new RegExp(className));
  }
}
  `;
}

function generateWaitHelpers(parameters: any): string {
  return `
export class WaitHelper {
  static async waitForElement(page: any, selector: string, timeout = 30000) {
    await page.locator(selector).waitFor({ timeout });
  }
  
  static async waitForText(page: any, text: string, timeout = 30000) {
    await page.locator(\`text=\${text}\`).waitFor({ timeout });
  }
  
  static async waitForUrl(page: any, url: string | RegExp, timeout = 30000) {
    await page.waitForURL(url, { timeout });
  }
  
  static async waitForNetworkIdle(page: any) {
    await page.waitForLoadState('networkidle');
  }
  
  static async waitForAnimation(page: any, selector: string) {
    await page.locator(selector).waitFor({ state: 'stable' });
  }
  
  static async waitForFunction(page: any, fn: Function, timeout = 30000) {
    await page.waitForFunction(fn, { timeout });
  }
  
  static async waitForResponse(page: any, urlPattern: string | RegExp) {
    await page.waitForResponse(urlPattern);
  }
  
  static async waitForRequest(page: any, urlPattern: string | RegExp) {
    await page.waitForRequest(urlPattern);
  }
}
  `;
}

function generateScreenshotConfig(parameters: any): any {
  return {
    enabled: parameters.features.screenshots,
    path: 'screenshots',
    fullPage: false,
    onFailure: true,
    format: 'png',
    quality: 90
  };
}

function generateVideoConfig(parameters: any): any {
  return {
    enabled: parameters.features.videos,
    path: 'videos',
    size: { width: 1920, height: 1080 },
    onFailure: true,
    retain: 'on-failure'
  };
}

function generateTraceConfig(parameters: any): any {
  return {
    enabled: parameters.features.tracing,
    path: 'traces',
    screenshots: true,
    snapshots: true,
    sources: true,
    retain: 'on-failure'
  };
}

function generateReportConfig(parameters: any): any {
  return {
    reporters: [
      { type: 'html', outputPath: 'reports/e2e-report.html' },
      { type: 'json', outputPath: 'reports/e2e-report.json' },
      { type: 'junit', outputPath: 'reports/e2e-report.xml' }
    ],
    includeScreenshots: true,
    includeVideos: true,
    includeTraces: true
  };
}

// Visual Regression specific helpers
function generateVisualConfig(parameters: any): any {
  const tool = parameters.tool;
  
  if (tool === 'percy') {
    return {
      token: process.env.PERCY_TOKEN,
      branch: process.env.GIT_BRANCH,
      targetBranch: 'main',
      widths: [375, 768, 1920],
      minHeight: 1024
    };
  } else if (tool === 'backstop') {
    return {
      viewports: [
        { label: 'mobile', width: 375, height: 812 },
        { label: 'tablet', width: 768, height: 1024 },
        { label: 'desktop', width: 1920, height: 1080 }
      ],
      scenarios: parameters.pages,
      paths: {
        bitmaps_reference: 'backstop_data/bitmaps_reference',
        bitmaps_test: 'backstop_data/bitmaps_test'
      },
      engine: 'playwright',
      engineOptions: {
        browser: 'chromium'
      }
    };
  }
  
  return {};
}

function generateVisualTests(parameters: any): string {
  return `
describe('Visual Regression Tests', () => {
  ${parameters.pages?.map((page: any) => `
  test('${page.name} visual test', async ({ page }) => {
    await page.goto('${page.url}');
    await page.waitForLoadState('networkidle');
    
    // Hide dynamic content
    await page.evaluate(() => {
      // Hide timestamps, random IDs, etc
      document.querySelectorAll('.timestamp').forEach(el => el.remove());
      document.querySelectorAll('[data-random]').forEach(el => el.remove());
    });
    
    ${page.selectors?.map((selector: string) => `
    // Capture ${selector}
    await expect(page.locator('${selector}')).toHaveScreenshot('${page.name}-${selector}.png', {
      threshold: ${parameters.threshold},
      maxDiffPixels: 100
    });
    `).join('')}
    
    // Full page screenshot
    await expect(page).toHaveScreenshot('${page.name}-full.png', {
      fullPage: true,
      threshold: ${parameters.threshold}
    });
  });
  `).join('\n')}
});
  `;
}

function generateComparisonLogic(parameters: any): string {
  return `
export class VisualComparison {
  static async compare(baseline: string, current: string): Promise<ComparisonResult> {
    // Load images
    const baselineImage = await loadImage(baseline);
    const currentImage = await loadImage(current);
    
    // Compare dimensions
    if (baselineImage.width !== currentImage.width || 
        baselineImage.height !== currentImage.height) {
      return {
        match: false,
        reason: 'Dimension mismatch',
        difference: 1.0
      };
    }
    
    // Pixel comparison
    let diffPixels = 0;
    const totalPixels = baselineImage.width * baselineImage.height;
    
    for (let i = 0; i < baselineImage.data.length; i += 4) {
      const rDiff = Math.abs(baselineImage.data[i] - currentImage.data[i]);
      const gDiff = Math.abs(baselineImage.data[i + 1] - currentImage.data[i + 1]);
      const bDiff = Math.abs(baselineImage.data[i + 2] - currentImage.data[i + 2]);
      
      if (rDiff > 5 || gDiff > 5 || bDiff > 5) {
        diffPixels++;
      }
    }
    
    const difference = diffPixels / totalPixels;
    
    return {
      match: difference <= ${parameters.threshold},
      difference,
      diffPixels
    };
  }
}
  `;
}

function generateVisualReporting(parameters: any): string {
  return `
export class VisualReport {
  static async generate(results: ComparisonResult[]): Promise<void> {
    const report = {
      timestamp: new Date().toISOString(),
      totalTests: results.length,
      passed: results.filter(r => r.match).length,
      failed: results.filter(r => !r.match).length,
      results: results.map(r => ({
        ...r,
        diffImage: r.match ? null : generateDiffImage(r)
      }))
    };
    
    // Generate HTML report
    const html = generateHTMLReport(report);
    await fs.writeFile('visual-report.html', html);
    
    // Generate JSON report
    await fs.writeFile('visual-report.json', JSON.stringify(report, null, 2));
  }
}
  `;
}

// Performance Testing specific helpers
function generatePerformanceScripts(parameters: any): string {
  const tool = parameters.tool;
  
  if (tool === 'k6') {
    return `
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const errorRate = new Rate('errors');
const responseTime = new Trend('response_time');

export const options = {
  scenarios: {
    ${parameters.scenarios?.map((scenario: any) => `
    ${scenario.name}: {
      executor: 'ramping-vus',
      stages: [
        { duration: '${scenario.rampUp}', target: ${scenario.vus} },
        { duration: '${scenario.duration}', target: ${scenario.vus} },
        { duration: '${scenario.rampDown}', target: 0 },
      ],
    },`).join('')}
  },
  thresholds: {
    'http_req_duration': ['p(95)<${parameters.thresholds.responseTime}'],
    'errors': ['rate<${parameters.thresholds.errorRate}'],
    'http_reqs': ['rate>${parameters.thresholds.throughput}']
  }
};

export default function() {
  const response = http.get(process.env.BASE_URL || 'http://localhost:3000');
  
  check(response, {
    'status is 200': (r) => r.status === 200,
    'response time < 500ms': (r) => r.timings.duration < 500,
  });
  
  errorRate.add(response.status !== 200);
  responseTime.add(response.timings.duration);
  
  sleep(1);
}
    `;
  } else if (tool === 'artillery') {
    return `
config:
  target: \${BASE_URL:-http://localhost:3000}
  phases:
    ${parameters.scenarios?.map((scenario: any) => `
    - name: ${scenario.name}
      duration: ${scenario.duration}
      arrivalRate: ${scenario.vus}
      rampTo: ${scenario.vus * 2}`).join('\n    ')}
  
scenarios:
  - name: "API Load Test"
    flow:
      - get:
          url: "/"
      - think: 1
      - post:
          url: "/api/data"
          json:
            key: "value"
      - think: 2
    `;
  }
  
  return '';
}

function generateMonitoringSetup(parameters: any): string {
  return `
export class PerformanceMonitoring {
  static setupMetrics() {
    return {
      responseTime: new Histogram({
        name: 'http_request_duration_ms',
        help: 'Duration of HTTP requests in ms',
        labelNames: ['method', 'route', 'status']
      }),
      
      requestRate: new Counter({
        name: 'http_requests_total',
        help: 'Total number of HTTP requests',
        labelNames: ['method', 'route', 'status']
      }),
      
      errorRate: new Counter({
        name: 'http_errors_total',
        help: 'Total number of HTTP errors',
        labelNames: ['method', 'route', 'status']
      }),
      
      concurrentUsers: new Gauge({
        name: 'concurrent_users',
        help: 'Number of concurrent users'
      }),
      
      memoryUsage: new Gauge({
        name: 'memory_usage_bytes',
        help: 'Memory usage in bytes'
      }),
      
      cpuUsage: new Gauge({
        name: 'cpu_usage_percent',
        help: 'CPU usage percentage'
      })
    };
  }
  
  static collectMetrics(metrics: any) {
    setInterval(() => {
      const memUsage = process.memoryUsage();
      metrics.memoryUsage.set(memUsage.heapUsed);
      
      const cpuUsage = process.cpuUsage();
      metrics.cpuUsage.set((cpuUsage.user + cpuUsage.system) / 1000000);
    }, 5000);
  }
}
  `;
}

function generateAnalysisTools(parameters: any): string {
  return `
export class PerformanceAnalyzer {
  static analyzeResults(results: any[]): PerformanceReport {
    return {
      summary: {
        totalRequests: results.length,
        successRate: this.calculateSuccessRate(results),
        avgResponseTime: this.calculateAvgResponseTime(results),
        p95ResponseTime: this.calculatePercentile(results, 95),
        p99ResponseTime: this.calculatePercentile(results, 99),
        throughput: this.calculateThroughput(results)
      },
      
      breakdown: {
        byEndpoint: this.groupByEndpoint(results),
        byStatus: this.groupByStatus(results),
        byTimeRange: this.groupByTimeRange(results)
      },
      
      issues: this.identifyIssues(results),
      recommendations: this.generateRecommendations(results)
    };
  }
  
  static identifyIssues(results: any[]): Issue[] {
    const issues: Issue[] = [];
    
    // Slow endpoints
    const slowEndpoints = results.filter(r => r.duration > ${parameters.thresholds.responseTime});
    if (slowEndpoints.length > 0) {
      issues.push({
        type: 'performance',
        severity: 'high',
        description: \`\${slowEndpoints.length} slow endpoints detected\`,
        affected: slowEndpoints.map(e => e.endpoint)
      });
    }
    
    // Error rate
    const errors = results.filter(r => r.status >= 400);
    const errorRate = errors.length / results.length;
    if (errorRate > ${parameters.thresholds.errorRate}) {
      issues.push({
        type: 'reliability',
        severity: 'critical',
        description: \`Error rate \${(errorRate * 100).toFixed(2)}% exceeds threshold\`,
        affected: errors.map(e => e.endpoint)
      });
    }
    
    return issues;
  }
}
  `;
}

function generatePerformanceReporting(parameters: any): string {
  return `
export class PerformanceReporter {
  static async generateReport(analysis: PerformanceReport): Promise<void> {
    // Generate HTML report
    const html = \`
<!DOCTYPE html>
<html>
<head>
  <title>Performance Test Report</title>
  <style>
    /* Styles for charts and tables */
  </style>
</head>
<body>
  <h1>Performance Test Report</h1>
  
  <section>
    <h2>Summary</h2>
    <table>
      <tr><td>Total Requests</td><td>\${analysis.summary.totalRequests}</td></tr>
      <tr><td>Success Rate</td><td>\${analysis.summary.successRate}%</td></tr>
      <tr><td>Avg Response Time</td><td>\${analysis.summary.avgResponseTime}ms</td></tr>
      <tr><td>P95 Response Time</td><td>\${analysis.summary.p95ResponseTime}ms</td></tr>
      <tr><td>Throughput</td><td>\${analysis.summary.throughput} req/s</td></tr>
    </table>
  </section>
  
  <section>
    <h2>Issues</h2>
    <ul>
      \${analysis.issues.map(issue => 
        \`<li class="\${issue.severity}">\${issue.description}</li>\`
      ).join('')}
    </ul>
  </section>
  
  <section>
    <h2>Recommendations</h2>
    <ul>
      \${analysis.recommendations.map(rec => 
        \`<li>\${rec}</li>\`
      ).join('')}
    </ul>
  </section>
</body>
</html>
    \`;
    
    await fs.writeFile('performance-report.html', html);
    
    // Generate JSON report
    await fs.writeFile('performance-report.json', JSON.stringify(analysis, null, 2));
    
    // Generate CSV for further analysis
    const csv = this.generateCSV(analysis);
    await fs.writeFile('performance-report.csv', csv);
  }
  
  static generateCSV(analysis: PerformanceReport): string {
    // Convert analysis to CSV format
    return 'endpoint,method,status,duration,timestamp\\n' +
      analysis.breakdown.byEndpoint.map(e => 
        \`\${e.endpoint},\${e.method},\${e.status},\${e.duration},\${e.timestamp}\`
      ).join('\\n');
  }
}
  `;
}
