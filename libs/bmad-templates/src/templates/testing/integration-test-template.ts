/**
 * @fileoverview Integration Testing Template for B-Mad Testing
 * @module @forge/bmad-templates/templates/testing
 */

import { TemplateDefinition } from '../../types';

/**
 * Integration Testing Template
 */
export const IntegrationTestTemplate: TemplateDefinition = {
  id: 'integration-test-template',
  name: 'Integration Testing Template',
  category: 'testing',
  version: '1.0.0',
  description: 'Template for generating comprehensive integration tests',
  tags: ['testing', 'integration', 'api', 'database', 'services'],
  
  parameters: {
    framework: {
      type: 'string',
      required: true,
      enum: ['jest', 'vitest', 'mocha', 'supertest'],
      default: 'vitest',
      description: 'Testing framework'
    },
    testTargets: {
      type: 'array',
      required: true,
      items: {
        type: 'string',
        enum: ['api', 'database', 'messaging', 'cache', 'external-services']
      },
      description: 'Integration points to test'
    },
    environment: {
      type: 'object',
      properties: {
        setup: { type: 'string', enum: ['docker', 'testcontainers', 'in-memory', 'mock'] },
        teardown: { type: 'boolean', default: true },
        parallel: { type: 'boolean', default: false }
      }
    },
    database: {
      type: 'object',
      properties: {
        type: { type: 'string', enum: ['postgres', 'mysql', 'mongodb', 'redis'] },
        migrations: { type: 'boolean', default: true },
        seeds: { type: 'boolean', default: true },
        transactions: { type: 'boolean', default: true }
      }
    },
    api: {
      type: 'object',
      properties: {
        baseUrl: { type: 'string' },
        authentication: { type: 'string', enum: ['jwt', 'oauth', 'apikey', 'none'] },
        timeout: { type: 'number', default: 30000 }
      }
    }
  },

  transform: async (context) => {
    const { parameters } = context;
    
    return {
      integrationTests: {
        framework: parameters.framework,
        targets: parameters.testTargets,
        environment: parameters.environment,
        
        setup: {
          environment: generateEnvironmentSetup(parameters),
          database: parameters.testTargets.includes('database') ? 
            generateDatabaseSetup(parameters) : null,
          services: generateServicesSetup(parameters),
          fixtures: generateIntegrationFixtures(parameters)
        },
        
        tests: {
          api: parameters.testTargets.includes('api') ? 
            generateAPITests(parameters) : null,
          database: parameters.testTargets.includes('database') ? 
            generateDatabaseTests(parameters) : null,
          messaging: parameters.testTargets.includes('messaging') ? 
            generateMessagingTests(parameters) : null,
          cache: parameters.testTargets.includes('cache') ? 
            generateCacheTests(parameters) : null,
          externalServices: parameters.testTargets.includes('external-services') ? 
            generateExternalServiceTests(parameters) : null
        },
        
        utilities: {
          helpers: generateIntegrationHelpers(parameters),
          assertions: generateIntegrationAssertions(parameters),
          cleanup: generateCleanupUtilities(parameters)
        },
        
        configuration: {
          timeout: parameters.api?.timeout || 30000,
          retries: 3,
          hooks: generateIntegrationHooks(parameters)
        }
      }
    };
  },
  
  preProcessors: [
    async (context) => {
      // Validate integration test configuration
      validateIntegrationConfig(context.parameters);
    }
  ],
  
  metadata: {
    author: 'FORGE Framework',
    createdAt: new Date().toISOString(),
    best_practices: ['Test Isolation', 'Idempotency', 'Cleanup'],
    documentation: 'https://forge.docs/templates/integration-testing'
  }
};

/**
 * API Integration Testing Template
 */
export const APIIntegrationTemplate: TemplateDefinition = {
  id: 'api-integration-template',
  name: 'API Integration Testing Template',
  category: 'testing',
  version: '1.0.0',
  description: 'Specialized template for API integration testing',
  tags: ['testing', 'api', 'rest', 'graphql', 'integration'],
  
  parameters: {
    apiType: {
      type: 'string',
      required: true,
      enum: ['REST', 'GraphQL', 'gRPC', 'WebSocket'],
      description: 'Type of API'
    },
    endpoints: {
      type: 'array',
      required: true,
      items: {
        type: 'object',
        properties: {
          method: { type: 'string' },
          path: { type: 'string' },
          description: { type: 'string' }
        }
      }
    },
    authentication: {
      type: 'object',
      properties: {
        type: { type: 'string', enum: ['Bearer', 'Basic', 'ApiKey', 'OAuth2'] },
        credentials: { type: 'object' }
      }
    },
    scenarios: {
      type: 'array',
      items: {
        type: 'string',
        enum: ['happy-path', 'error-handling', 'edge-cases', 'performance', 'security']
      }
    }
  },

  transform: async (context) => {
    const { parameters } = context;
    
    return {
      apiTests: {
        type: parameters.apiType,
        endpoints: parameters.endpoints,
        
        client: generateAPIClient(parameters),
        authentication: generateAuthenticationSetup(parameters),
        
        testSuites: {
          functional: generateFunctionalTests(parameters),
          errorHandling: generateErrorHandlingTests(parameters),
          performance: generatePerformanceTests(parameters),
          security: generateSecurityTests(parameters)
        },
        
        utilities: {
          requestBuilder: generateRequestBuilder(parameters),
          responseValidator: generateResponseValidator(parameters),
          dataGenerator: generateTestDataGenerator(parameters)
        }
      }
    };
  },
  
  metadata: {
    author: 'FORGE Framework',
    createdAt: new Date().toISOString(),
    documentation: 'https://forge.docs/templates/api-integration'
  }
};

/**
 * Database Integration Testing Template
 */
export const DatabaseIntegrationTemplate: TemplateDefinition = {
  id: 'database-integration-template',
  name: 'Database Integration Testing Template',
  category: 'testing',
  version: '1.0.0',
  description: 'Template for database integration testing',
  tags: ['testing', 'database', 'sql', 'nosql', 'integration'],
  
  parameters: {
    databaseType: {
      type: 'string',
      required: true,
      enum: ['PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'DynamoDB'],
      description: 'Database type'
    },
    operations: {
      type: 'array',
      items: {
        type: 'string',
        enum: ['create', 'read', 'update', 'delete', 'transaction', 'bulk']
      }
    },
    features: {
      type: 'object',
      properties: {
        migrations: { type: 'boolean', default: true },
        seeds: { type: 'boolean', default: true },
        transactions: { type: 'boolean', default: true },
        constraints: { type: 'boolean', default: true }
      }
    }
  },

  transform: async (context) => {
    const { parameters } = context;
    
    return {
      databaseTests: {
        type: parameters.databaseType,
        operations: parameters.operations,
        
        setup: generateDatabaseTestSetup(parameters),
        teardown: generateDatabaseTestTeardown(parameters),
        
        tests: {
          crud: generateCRUDTests(parameters),
          transactions: parameters.features.transactions ? 
            generateTransactionTests(parameters) : null,
          constraints: parameters.features.constraints ? 
            generateConstraintTests(parameters) : null,
          performance: generateDatabasePerformanceTests(parameters)
        },
        
        utilities: {
          connection: generateConnectionHelper(parameters),
          migration: generateMigrationHelper(parameters),
          seeder: generateSeederHelper(parameters)
        }
      }
    };
  },
  
  metadata: {
    author: 'FORGE Framework',
    createdAt: new Date().toISOString(),
    documentation: 'https://forge.docs/templates/database-integration'
  }
};

// Helper functions
function validateIntegrationConfig(parameters: any): void {
  if (parameters.environment.parallel && parameters.database?.transactions) {
    console.warn('Parallel tests with database transactions may cause conflicts');
  }
}

function generateEnvironmentSetup(parameters: any): string {
  const setup = parameters.environment.setup;
  
  if (setup === 'docker') {
    return `
import { DockerComposeEnvironment, Wait } from 'testcontainers';

export async function setupEnvironment() {
  const environment = await new DockerComposeEnvironment('.', 'docker-compose.test.yml')
    .withWaitStrategy('postgres', Wait.forHealthCheck())
    .withWaitStrategy('redis', Wait.forHealthCheck())
    .up();
  
  return environment;
}
    `;
  } else if (setup === 'testcontainers') {
    return `
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { RedisContainer } from '@testcontainers/redis';

export async function setupEnvironment() {
  const postgres = await new PostgreSqlContainer()
    .withDatabase('test_db')
    .withUsername('test_user')
    .withPassword('test_pass')
    .start();
  
  const redis = await new RedisContainer().start();
  
  return { postgres, redis };
}
    `;
  } else if (setup === 'in-memory') {
    return `
import { createInMemoryDatabase } from './in-memory-db';
import { createInMemoryCache } from './in-memory-cache';

export async function setupEnvironment() {
  const database = createInMemoryDatabase();
  const cache = createInMemoryCache();
  
  return { database, cache };
}
    `;
  }
  
  return '';
}

function generateDatabaseSetup(parameters: any): string {
  const dbType = parameters.database?.type;
  
  return `
import { ${dbType}Client } from '${dbType.toLowerCase()}-client';

export class DatabaseSetup {
  private client: ${dbType}Client;
  
  async initialize() {
    this.client = new ${dbType}Client({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || ${getDefaultPort(dbType)},
      database: process.env.DB_NAME || 'test_db',
      user: process.env.DB_USER || 'test_user',
      password: process.env.DB_PASSWORD || 'test_pass'
    });
    
    await this.client.connect();
    
    ${parameters.database?.migrations ? 'await this.runMigrations();' : ''}
    ${parameters.database?.seeds ? 'await this.seedDatabase();' : ''}
  }
  
  async cleanup() {
    ${parameters.database?.transactions ? 'await this.rollbackTransaction();' : ''}
    await this.client.disconnect();
  }
  
  ${parameters.database?.migrations ? `
  async runMigrations() {
    // Run database migrations
    await this.client.migrate.latest();
  }
  ` : ''}
  
  ${parameters.database?.seeds ? `
  async seedDatabase() {
    // Seed test data
    await this.client.seed.run();
  }
  ` : ''}
}
  `;
}

function getDefaultPort(dbType: string): number {
  const ports: Record<string, number> = {
    postgres: 5432,
    mysql: 3306,
    mongodb: 27017,
    redis: 6379
  };
  return ports[dbType.toLowerCase()] || 5432;
}

function generateServicesSetup(parameters: any): string {
  return `
export class ServicesSetup {
  private services: Map<string, any> = new Map();
  
  async initialize() {
    // Setup external service connections
    ${parameters.testTargets?.includes('messaging') ? `
    this.services.set('messageQueue', await this.setupMessageQueue());
    ` : ''}
    
    ${parameters.testTargets?.includes('cache') ? `
    this.services.set('cache', await this.setupCache());
    ` : ''}
    
    ${parameters.testTargets?.includes('external-services') ? `
    this.services.set('externalAPI', await this.setupExternalAPI());
    ` : ''}
  }
  
  async cleanup() {
    for (const service of this.services.values()) {
      if (service.cleanup) {
        await service.cleanup();
      }
    }
  }
  
  getService(name: string) {
    return this.services.get(name);
  }
}
  `;
}

function generateIntegrationFixtures(parameters: any): string {
  return `
export const integrationFixtures = {
  // User fixtures
  users: [
    { id: 1, email: 'user1@test.com', role: 'admin' },
    { id: 2, email: 'user2@test.com', role: 'user' }
  ],
  
  // API fixtures
  apiResponses: {
    success: { status: 200, data: { message: 'Success' } },
    error: { status: 400, error: { message: 'Bad Request' } }
  },
  
  // Database fixtures
  databaseRecords: {
    products: [
      { id: 1, name: 'Product 1', price: 100 },
      { id: 2, name: 'Product 2', price: 200 }
    ]
  },
  
  // Generate dynamic fixtures
  generateFixture(type: string, count: number) {
    return Array.from({ length: count }, (_, i) => ({
      id: i + 1,
      name: \`\${type} \${i + 1}\`,
      createdAt: new Date()
    }));
  }
};
  `;
}

function generateAPITests(parameters: any): string {
  return `
describe('API Integration Tests', () => {
  let app: Application;
  let request: SuperTest<Test>;
  
  beforeAll(async () => {
    app = await createApp();
    request = supertest(app);
  });
  
  describe('REST API Endpoints', () => {
    ${parameters.api?.authentication !== 'none' ? `
    let authToken: string;
    
    beforeAll(async () => {
      authToken = await authenticate();
    });
    ` : ''}
    
    test('GET /api/resources', async () => {
      const response = await request
        .get('/api/resources')
        ${parameters.api?.authentication !== 'none' ? '.set("Authorization", `Bearer ${authToken}`)' : ''}
        .expect(200);
      
      expect(response.body).toHaveProperty('data');
      expect(Array.isArray(response.body.data)).toBe(true);
    });
    
    test('POST /api/resources', async () => {
      const newResource = { name: 'Test Resource' };
      
      const response = await request
        .post('/api/resources')
        ${parameters.api?.authentication !== 'none' ? '.set("Authorization", `Bearer ${authToken}`)' : ''}
        .send(newResource)
        .expect(201);
      
      expect(response.body).toHaveProperty('id');
      expect(response.body.name).toBe(newResource.name);
    });
    
    test('PUT /api/resources/:id', async () => {
      const updatedResource = { name: 'Updated Resource' };
      
      const response = await request
        .put('/api/resources/1')
        ${parameters.api?.authentication !== 'none' ? '.set("Authorization", `Bearer ${authToken}`)' : ''}
        .send(updatedResource)
        .expect(200);
      
      expect(response.body.name).toBe(updatedResource.name);
    });
    
    test('DELETE /api/resources/:id', async () => {
      await request
        .delete('/api/resources/1')
        ${parameters.api?.authentication !== 'none' ? '.set("Authorization", `Bearer ${authToken}`)' : ''}
        .expect(204);
    });
    
    test('Error handling for non-existent resource', async () => {
      const response = await request
        .get('/api/resources/999999')
        ${parameters.api?.authentication !== 'none' ? '.set("Authorization", `Bearer ${authToken}`)' : ''}
        .expect(404);
      
      expect(response.body).toHaveProperty('error');
    });
  });
});
  `;
}

function generateDatabaseTests(parameters: any): string {
  return `
describe('Database Integration Tests', () => {
  let db: DatabaseConnection;
  
  beforeAll(async () => {
    db = await createDatabaseConnection();
    await db.migrate.latest();
  });
  
  afterAll(async () => {
    await db.destroy();
  });
  
  ${parameters.database?.transactions ? `
  beforeEach(async () => {
    await db.transaction.begin();
  });
  
  afterEach(async () => {
    await db.transaction.rollback();
  });
  ` : ''}
  
  describe('CRUD Operations', () => {
    test('Create record', async () => {
      const record = await db.insert('users', {
        email: 'test@example.com',
        name: 'Test User'
      });
      
      expect(record.id).toBeDefined();
      expect(record.email).toBe('test@example.com');
    });
    
    test('Read record', async () => {
      const user = await db.findOne('users', { email: 'test@example.com' });
      
      expect(user).toBeDefined();
      expect(user.email).toBe('test@example.com');
    });
    
    test('Update record', async () => {
      const updated = await db.update('users', 
        { id: 1 }, 
        { name: 'Updated Name' }
      );
      
      expect(updated.name).toBe('Updated Name');
    });
    
    test('Delete record', async () => {
      await db.delete('users', { id: 1 });
      
      const user = await db.findOne('users', { id: 1 });
      expect(user).toBeNull();
    });
  });
  
  ${parameters.database?.transactions ? `
  describe('Transaction Tests', () => {
    test('Commit transaction', async () => {
      await db.transaction(async (trx) => {
        await trx.insert('users', { email: 'tx@example.com' });
        await trx.insert('profiles', { userId: 1, bio: 'Test bio' });
      });
      
      const user = await db.findOne('users', { email: 'tx@example.com' });
      expect(user).toBeDefined();
    });
    
    test('Rollback transaction on error', async () => {
      await expect(async () => {
        await db.transaction(async (trx) => {
          await trx.insert('users', { email: 'fail@example.com' });
          throw new Error('Rollback test');
        });
      }).rejects.toThrow('Rollback test');
      
      const user = await db.findOne('users', { email: 'fail@example.com' });
      expect(user).toBeNull();
    });
  });
  ` : ''}
});
  `;
}

function generateMessagingTests(parameters: any): string {
  return `
describe('Message Queue Integration Tests', () => {
  let messageQueue: MessageQueue;
  let consumer: Consumer;
  
  beforeAll(async () => {
    messageQueue = await createMessageQueue();
    consumer = await messageQueue.createConsumer('test-queue');
  });
  
  afterAll(async () => {
    await consumer.close();
    await messageQueue.close();
  });
  
  test('Publish and consume message', async () => {
    const message = { type: 'test', data: 'Hello World' };
    
    await messageQueue.publish('test-queue', message);
    
    const received = await new Promise((resolve) => {
      consumer.on('message', resolve);
    });
    
    expect(received).toEqual(message);
  });
  
  test('Message acknowledgment', async () => {
    const message = { type: 'ack-test', data: 'Acknowledge me' };
    
    await messageQueue.publish('test-queue', message);
    
    const received = await consumer.receive();
    await received.ack();
    
    // Message should not be redelivered
    const timeout = new Promise((resolve) => 
      setTimeout(() => resolve(null), 1000)
    );
    const redelivered = await Promise.race([
      consumer.receive(),
      timeout
    ]);
    
    expect(redelivered).toBeNull();
  });
  
  test('Dead letter queue', async () => {
    const message = { type: 'poison', data: 'Will fail' };
    
    await messageQueue.publish('test-queue', message);
    
    // Simulate processing failure
    for (let i = 0; i < 3; i++) {
      const received = await consumer.receive();
      await received.nack();
    }
    
    // Check DLQ
    const dlqMessage = await messageQueue.receiveDLQ('test-queue');
    expect(dlqMessage).toEqual(message);
  });
});
  `;
}

function generateCacheTests(parameters: any): string {
  return `
describe('Cache Integration Tests', () => {
  let cache: CacheClient;
  
  beforeAll(async () => {
    cache = await createCacheClient();
  });
  
  afterAll(async () => {
    await cache.flush();
    await cache.close();
  });
  
  test('Set and get cache value', async () => {
    await cache.set('key1', 'value1');
    const value = await cache.get('key1');
    
    expect(value).toBe('value1');
  });
  
  test('Cache expiration', async () => {
    await cache.set('expiring', 'value', { ttl: 1 }); // 1 second TTL
    
    const immediate = await cache.get('expiring');
    expect(immediate).toBe('value');
    
    await new Promise(resolve => setTimeout(resolve, 1100));
    
    const expired = await cache.get('expiring');
    expect(expired).toBeNull();
  });
  
  test('Cache invalidation', async () => {
    await cache.set('key2', 'value2');
    await cache.del('key2');
    
    const value = await cache.get('key2');
    expect(value).toBeNull();
  });
  
  test('Bulk operations', async () => {
    const data = {
      bulk1: 'value1',
      bulk2: 'value2',
      bulk3: 'value3'
    };
    
    await cache.mset(data);
    const values = await cache.mget(['bulk1', 'bulk2', 'bulk3']);
    
    expect(values).toEqual(['value1', 'value2', 'value3']);
  });
});
  `;
}

function generateExternalServiceTests(parameters: any): string {
  return `
describe('External Service Integration Tests', () => {
  let externalAPI: ExternalAPIClient;
  
  beforeAll(async () => {
    externalAPI = new ExternalAPIClient({
      baseURL: process.env.EXTERNAL_API_URL || 'https://api.example.com',
      timeout: 30000
    });
  });
  
  test('External API health check', async () => {
    const health = await externalAPI.healthCheck();
    
    expect(health.status).toBe('healthy');
    expect(health.services).toBeInstanceOf(Array);
  });
  
  test('External API authentication', async () => {
    const token = await externalAPI.authenticate({
      clientId: process.env.CLIENT_ID,
      clientSecret: process.env.CLIENT_SECRET
    });
    
    expect(token).toBeDefined();
    expect(token.expiresIn).toBeGreaterThan(0);
  });
  
  test('External API data fetch', async () => {
    const data = await externalAPI.getData('/resources');
    
    expect(data).toBeDefined();
    expect(Array.isArray(data)).toBe(true);
  });
  
  test('External API error handling', async () => {
    await expect(
      externalAPI.getData('/non-existent')
    ).rejects.toThrow('404');
  });
  
  test('External API rate limiting', async () => {
    const requests = Array(10).fill(null).map(() => 
      externalAPI.getData('/rate-limited')
    );
    
    const results = await Promise.allSettled(requests);
    const rateLimited = results.filter(r => 
      r.status === 'rejected' && r.reason.message.includes('429')
    );
    
    expect(rateLimited.length).toBeGreaterThan(0);
  });
});
  `;
}

function generateIntegrationHelpers(parameters: any): string {
  return `
export class IntegrationTestHelper {
  static async waitForService(
    checkFn: () => Promise<boolean>,
    timeout = 30000,
    interval = 1000
  ): Promise<void> {
    const start = Date.now();
    
    while (Date.now() - start < timeout) {
      try {
        const isReady = await checkFn();
        if (isReady) return;
      } catch (error) {
        // Service not ready yet
      }
      
      await new Promise(resolve => setTimeout(resolve, interval));
    }
    
    throw new Error('Service failed to become ready within timeout');
  }
  
  static async retryOperation<T>(
    operation: () => Promise<T>,
    retries = 3,
    delay = 1000
  ): Promise<T> {
    for (let i = 0; i < retries; i++) {
      try {
        return await operation();
      } catch (error) {
        if (i === retries - 1) throw error;
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    
    throw new Error('Operation failed after all retries');
  }
  
  static async cleanupTestData(db: DatabaseConnection): Promise<void> {
    const tables = ['users', 'profiles', 'sessions', 'logs'];
    
    for (const table of tables) {
      await db.truncate(table);
    }
  }
  
  static generateTestId(): string {
    return \`test_\${Date.now()}_\${Math.random().toString(36).substr(2, 9)}\`;
  }
}
  `;
}

function generateIntegrationAssertions(parameters: any): string {
  return `
export const integrationAssertions = {
  assertDatabaseRecord(record: any, expected: any): void {
    expect(record).toBeDefined();
    expect(record.id).toBeDefined();
    
    for (const [key, value] of Object.entries(expected)) {
      expect(record[key]).toEqual(value);
    }
    
    expect(record.createdAt).toBeInstanceOf(Date);
    expect(record.updatedAt).toBeInstanceOf(Date);
  },
  
  assertAPIResponse(response: any, statusCode: number, schema?: any): void {
    expect(response.status).toBe(statusCode);
    expect(response.headers['content-type']).toContain('application/json');
    
    if (schema) {
      expect(response.body).toMatchSchema(schema);
    }
  },
  
  assertCacheValue(actual: any, expected: any): void {
    if (typeof expected === 'object') {
      expect(JSON.parse(actual)).toEqual(expected);
    } else {
      expect(actual).toEqual(expected);
    }
  },
  
  assertMessageQueueDelivery(message: any, expected: any): void {
    expect(message.id).toBeDefined();
    expect(message.timestamp).toBeDefined();
    expect(message.payload).toEqual(expected);
  }
};
  `;
}

function generateCleanupUtilities(parameters: any): string {
  return `
export class CleanupUtility {
  private cleanupTasks: Array<() => Promise<void>> = [];
  
  register(task: () => Promise<void>): void {
    this.cleanupTasks.push(task);
  }
  
  async executeAll(): Promise<void> {
    const errors: Error[] = [];
    
    for (const task of this.cleanupTasks) {
      try {
        await task();
      } catch (error) {
        errors.push(error as Error);
      }
    }
    
    if (errors.length > 0) {
      throw new AggregateError(errors, 'Cleanup failed');
    }
    
    this.cleanupTasks = [];
  }
}

export const globalCleanup = new CleanupUtility();

// Register cleanup in tests
afterAll(async () => {
  await globalCleanup.executeAll();
});
  `;
}

function generateIntegrationHooks(parameters: any): string {
  return `
export const integrationHooks = {
  beforeAll: async () => {
    console.log('Setting up integration test environment...');
    
    ${parameters.environment.setup === 'docker' ? `
    await startDockerContainers();
    ` : ''}
    
    ${parameters.testTargets?.includes('database') ? `
    await setupDatabase();
    ` : ''}
    
    ${parameters.testTargets?.includes('cache') ? `
    await setupCache();
    ` : ''}
  },
  
  afterAll: async () => {
    console.log('Tearing down integration test environment...');
    
    ${parameters.environment.teardown ? `
    await cleanupTestData();
    await stopServices();
    ` : ''}
  },
  
  beforeEach: async () => {
    ${parameters.database?.transactions ? `
    await beginTransaction();
    ` : ''}
  },
  
  afterEach: async () => {
    ${parameters.database?.transactions ? `
    await rollbackTransaction();
    ` : ''}
  }
};
  `;
}

// API Integration specific helpers
function generateAPIClient(parameters: any): string {
  const apiType = parameters.apiType;
  
  if (apiType === 'REST') {
    return `
class RESTClient {
  private baseURL: string;
  private headers: Record<string, string>;
  
  constructor(config: ClientConfig) {
    this.baseURL = config.baseURL;
    this.headers = config.headers || {};
  }
  
  async request<T>(options: RequestOptions): Promise<T> {
    const response = await fetch(\`\${this.baseURL}\${options.path}\`, {
      method: options.method,
      headers: { ...this.headers, ...options.headers },
      body: options.body ? JSON.stringify(options.body) : undefined
    });
    
    if (!response.ok) {
      throw new Error(\`HTTP \${response.status}: \${response.statusText}\`);
    }
    
    return response.json();
  }
}
    `;
  } else if (apiType === 'GraphQL') {
    return `
class GraphQLClient {
  private endpoint: string;
  
  constructor(endpoint: string) {
    this.endpoint = endpoint;
  }
  
  async query<T>(query: string, variables?: any): Promise<T> {
    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables })
    });
    
    const data = await response.json();
    
    if (data.errors) {
      throw new Error(data.errors[0].message);
    }
    
    return data.data;
  }
}
    `;
  }
  
  return '';
}

function generateAuthenticationSetup(parameters: any): string {
  const authType = parameters.authentication?.type;
  
  const authSetups: Record<string, string> = {
    Bearer: `
async function setupAuthentication(): Promise<string> {
  const response = await fetch('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: process.env.TEST_USERNAME,
      password: process.env.TEST_PASSWORD
    })
  });
  
  const { token } = await response.json();
  return token;
}
    `,
    Basic: `
function setupAuthentication(): string {
  const credentials = Buffer.from(
    \`\${process.env.TEST_USERNAME}:\${process.env.TEST_PASSWORD}\`
  ).toString('base64');
  
  return \`Basic \${credentials}\`;
}
    `,
    ApiKey: `
function setupAuthentication(): string {
  return process.env.TEST_API_KEY || '';
}
    `,
    OAuth2: `
async function setupAuthentication(): Promise<string> {
  const response = await fetch('/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: process.env.OAUTH_CLIENT_ID || '',
      client_secret: process.env.OAUTH_CLIENT_SECRET || ''
    })
  });
  
  const { access_token } = await response.json();
  return access_token;
}
    `
  };
  
  return authSetups[authType || 'Bearer'] || '';
}

function generateFunctionalTests(parameters: any): string {
  return `
describe('Functional API Tests', () => {
  ${parameters.endpoints?.map((endpoint: any) => `
  test('${endpoint.method} ${endpoint.path}', async () => {
    const response = await apiClient.request({
      method: '${endpoint.method}',
      path: '${endpoint.path}',
      ${endpoint.method !== 'GET' && endpoint.method !== 'DELETE' ? 
        'body: testData,' : ''}
    });
    
    expect(response).toBeDefined();
    validateResponseSchema(response, '${endpoint.path}');
  });
  `).join('\n')}
});
  `;
}

function generateErrorHandlingTests(parameters: any): string {
  return `
describe('Error Handling Tests', () => {
  test('400 Bad Request', async () => {
    await expect(
      apiClient.request({
        method: 'POST',
        path: '/api/resource',
        body: { invalid: 'data' }
      })
    ).rejects.toMatchObject({
      status: 400,
      message: expect.stringContaining('Bad Request')
    });
  });
  
  test('401 Unauthorized', async () => {
    const clientWithoutAuth = createClient({ skipAuth: true });
    
    await expect(
      clientWithoutAuth.request({
        method: 'GET',
        path: '/api/protected'
      })
    ).rejects.toMatchObject({
      status: 401,
      message: expect.stringContaining('Unauthorized')
    });
  });
  
  test('404 Not Found', async () => {
    await expect(
      apiClient.request({
        method: 'GET',
        path: '/api/non-existent'
      })
    ).rejects.toMatchObject({
      status: 404,
      message: expect.stringContaining('Not Found')
    });
  });
  
  test('429 Rate Limit', async () => {
    const requests = Array(100).fill(null).map(() =>
      apiClient.request({ method: 'GET', path: '/api/resource' })
    );
    
    const results = await Promise.allSettled(requests);
    const rateLimited = results.some(r => 
      r.status === 'rejected' && r.reason.status === 429
    );
    
    expect(rateLimited).toBe(true);
  });
  
  test('500 Internal Server Error', async () => {
    await expect(
      apiClient.request({
        method: 'POST',
        path: '/api/trigger-error'
      })
    ).rejects.toMatchObject({
      status: 500,
      message: expect.stringContaining('Internal Server Error')
    });
  });
});
  `;
}

function generatePerformanceTests(parameters: any): string {
  return `
describe('Performance Tests', () => {
  test('Response time under load', async () => {
    const concurrentRequests = 50;
    const startTime = Date.now();
    
    const requests = Array(concurrentRequests).fill(null).map(() =>
      apiClient.request({ method: 'GET', path: '/api/resource' })
    );
    
    await Promise.all(requests);
    const totalTime = Date.now() - startTime;
    const avgTime = totalTime / concurrentRequests;
    
    expect(avgTime).toBeLessThan(100); // Average under 100ms
    expect(totalTime).toBeLessThan(5000); // Total under 5s
  });
  
  test('Large payload handling', async () => {
    const largePayload = {
      data: Array(1000).fill(null).map((_, i) => ({
        id: i,
        value: Math.random().toString(36).repeat(100)
      }))
    };
    
    const startTime = Date.now();
    const response = await apiClient.request({
      method: 'POST',
      path: '/api/bulk',
      body: largePayload
    });
    const processingTime = Date.now() - startTime;
    
    expect(response).toBeDefined();
    expect(processingTime).toBeLessThan(10000); // Under 10s
  });
  
  test('Pagination performance', async () => {
    const pages = 10;
    const pageSize = 100;
    
    for (let page = 1; page <= pages; page++) {
      const startTime = Date.now();
      
      const response = await apiClient.request({
        method: 'GET',
        path: \`/api/resource?page=\${page}&size=\${pageSize}\`
      });
      
      const responseTime = Date.now() - startTime;
      
      expect(response.data).toHaveLength(pageSize);
      expect(responseTime).toBeLessThan(500); // Each page under 500ms
    }
  });
});
  `;
}

function generateSecurityTests(parameters: any): string {
  return `
describe('Security Tests', () => {
  test('SQL Injection prevention', async () => {
    const maliciousInput = "'; DROP TABLE users; --";
    
    const response = await apiClient.request({
      method: 'GET',
      path: \`/api/search?q=\${encodeURIComponent(maliciousInput)}\`
    });
    
    expect(response).toBeDefined();
    // Verify tables still exist
    const tablesExist = await verifyDatabaseIntegrity();
    expect(tablesExist).toBe(true);
  });
  
  test('XSS prevention', async () => {
    const xssPayload = '<script>alert("XSS")</script>';
    
    const response = await apiClient.request({
      method: 'POST',
      path: '/api/comment',
      body: { content: xssPayload }
    });
    
    expect(response.content).not.toContain('<script>');
    expect(response.content).toContain('&lt;script&gt;');
  });
  
  test('CSRF protection', async () => {
    const responseWithoutToken = await apiClient.request({
      method: 'POST',
      path: '/api/sensitive-action',
      headers: { 'X-CSRF-Token': undefined }
    });
    
    expect(responseWithoutToken.status).toBe(403);
  });
  
  test('Rate limiting enforcement', async () => {
    const requests = Array(200).fill(null).map(() =>
      apiClient.request({ method: 'GET', path: '/api/resource' })
    );
    
    const results = await Promise.allSettled(requests);
    const blocked = results.filter(r => 
      r.status === 'rejected' && r.reason.status === 429
    );
    
    expect(blocked.length).toBeGreaterThan(0);
  });
});
  `;
}

function generateRequestBuilder(parameters: any): string {
  return `
export class RequestBuilder {
  private request: any = {
    headers: {},
    query: {},
    body: null
  };
  
  setMethod(method: string): this {
    this.request.method = method;
    return this;
  }
  
  setPath(path: string): this {
    this.request.path = path;
    return this;
  }
  
  addHeader(key: string, value: string): this {
    this.request.headers[key] = value;
    return this;
  }
  
  addQuery(key: string, value: any): this {
    this.request.query[key] = value;
    return this;
  }
  
  setBody(body: any): this {
    this.request.body = body;
    return this;
  }
  
  build(): any {
    return { ...this.request };
  }
}
  `;
}

function generateResponseValidator(parameters: any): string {
  return `
export class ResponseValidator {
  static validateStatus(response: any, expectedStatus: number): void {
    expect(response.status).toBe(expectedStatus);
  }
  
  static validateHeaders(response: any, expectedHeaders: Record<string, string>): void {
    for (const [key, value] of Object.entries(expectedHeaders)) {
      expect(response.headers[key.toLowerCase()]).toBe(value);
    }
  }
  
  static validateSchema(data: any, schema: any): void {
    // Implement schema validation logic
    const ajv = new Ajv();
    const valid = ajv.validate(schema, data);
    
    if (!valid) {
      throw new Error(\`Schema validation failed: \${ajv.errorsText()}\`);
    }
  }
  
  static validateBusinessRules(response: any): void {
    // Custom business rule validations
  }
}
  `;
}

function generateTestDataGenerator(parameters: any): string {
  return `
export class TestDataGenerator {
  static generateUser(): any {
    return {
      email: \`test.\${Date.now()}@example.com\`,
      name: \`Test User \${Math.random().toString(36).substr(2, 5)}\`,
      password: 'SecurePassword123!'
    };
  }
  
  static generateProduct(): any {
    return {
      name: \`Product \${Date.now()}\`,
      price: Math.floor(Math.random() * 1000) + 10,
      category: ['electronics', 'clothing', 'food'][Math.floor(Math.random() * 3)]
    };
  }
  
  static generateBulkData<T>(generator: () => T, count: number): T[] {
    return Array.from({ length: count }, generator);
  }
}
  `;
}

// Database Integration specific helpers
function generateDatabaseTestSetup(parameters: any): string {
  return `
export async function setupDatabase() {
  const config = {
    client: '${parameters.databaseType.toLowerCase()}',
    connection: {
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || ${getDefaultPort(parameters.databaseType)},
      database: process.env.DB_NAME || 'test_db',
      user: process.env.DB_USER || 'test',
      password: process.env.DB_PASSWORD || 'test'
    }
  };
  
  const db = knex(config);
  
  ${parameters.features?.migrations ? `
  // Run migrations
  await db.migrate.latest();
  ` : ''}
  
  ${parameters.features?.seeds ? `
  // Seed data
  await db.seed.run();
  ` : ''}
  
  return db;
}
  `;
}

function generateDatabaseTestTeardown(parameters: any): string {
  return `
export async function teardownDatabase(db: any) {
  ${parameters.features?.migrations ? `
  // Rollback migrations
  await db.migrate.rollback();
  ` : ''}
  
  // Close connections
  await db.destroy();
}
  `;
}

function generateCRUDTests(parameters: any): string {
  return `
describe('CRUD Operations', () => {
  ${parameters.operations?.includes('create') ? `
  describe('Create', () => {
    test('Insert single record', async () => {
      const record = await db('users').insert({
        email: 'new@example.com',
        name: 'New User'
      }).returning('*');
      
      expect(record[0]).toHaveProperty('id');
      expect(record[0].email).toBe('new@example.com');
    });
    
    test('Insert multiple records', async () => {
      const records = await db('users').insert([
        { email: 'user1@example.com', name: 'User 1' },
        { email: 'user2@example.com', name: 'User 2' }
      ]).returning('*');
      
      expect(records).toHaveLength(2);
    });
  });
  ` : ''}
  
  ${parameters.operations?.includes('read') ? `
  describe('Read', () => {
    test('Select all records', async () => {
      const users = await db('users').select('*');
      
      expect(Array.isArray(users)).toBe(true);
    });
    
    test('Select with conditions', async () => {
      const user = await db('users')
        .where('email', 'test@example.com')
        .first();
      
      expect(user).toBeDefined();
    });
    
    test('Select with joins', async () => {
      const results = await db('users')
        .join('profiles', 'users.id', 'profiles.user_id')
        .select('users.*', 'profiles.bio');
      
      expect(results[0]).toHaveProperty('bio');
    });
  });
  ` : ''}
  
  ${parameters.operations?.includes('update') ? `
  describe('Update', () => {
    test('Update single record', async () => {
      const updated = await db('users')
        .where('id', 1)
        .update({ name: 'Updated Name' })
        .returning('*');
      
      expect(updated[0].name).toBe('Updated Name');
    });
    
    test('Update multiple records', async () => {
      const count = await db('users')
        .where('active', false)
        .update({ deleted_at: new Date() });
      
      expect(count).toBeGreaterThanOrEqual(0);
    });
  });
  ` : ''}
  
  ${parameters.operations?.includes('delete') ? `
  describe('Delete', () => {
    test('Delete single record', async () => {
      const deleted = await db('users')
        .where('id', 1)
        .del();
      
      expect(deleted).toBe(1);
    });
    
    test('Soft delete', async () => {
      const softDeleted = await db('users')
        .where('id', 2)
        .update({ deleted_at: new Date() })
        .returning('*');
      
      expect(softDeleted[0].deleted_at).toBeDefined();
    });
  });
  ` : ''}
});
  `;
}

function generateTransactionTests(parameters: any): string {
  return `
describe('Transaction Tests', () => {
  test('Successful transaction commit', async () => {
    await db.transaction(async (trx: any) => {
      const user = await trx('users').insert({
        email: 'transaction@example.com',
        name: 'Transaction User'
      }).returning('*');
      
      await trx('profiles').insert({
        user_id: user[0].id,
        bio: 'Transaction test'
      });
    });
    
    const user = await db('users')
      .where('email', 'transaction@example.com')
      .first();
    
    expect(user).toBeDefined();
  });
  
  test('Transaction rollback on error', async () => {
    await expect(async () => {
      await db.transaction(async (trx: any) => {
        await trx('users').insert({
          email: 'rollback@example.com',
          name: 'Rollback User'
        });
        
        throw new Error('Force rollback');
      });
    }).rejects.toThrow('Force rollback');
    
    const user = await db('users')
      .where('email', 'rollback@example.com')
      .first();
    
    expect(user).toBeUndefined();
  });
  
  test('Nested transactions', async () => {
    await db.transaction(async (trx: any) => {
      await trx('users').insert({
        email: 'parent@example.com',
        name: 'Parent Transaction'
      });
      
      await trx.transaction(async (nested: any) => {
        await nested('users').insert({
          email: 'nested@example.com',
          name: 'Nested Transaction'
        });
      });
    });
    
    const users = await db('users')
      .whereIn('email', ['parent@example.com', 'nested@example.com']);
    
    expect(users).toHaveLength(2);
  });
});
  `;
}

function generateConstraintTests(parameters: any): string {
  return `
describe('Constraint Tests', () => {
  test('Unique constraint', async () => {
    await db('users').insert({
      email: 'unique@example.com',
      name: 'First User'
    });
    
    await expect(async () => {
      await db('users').insert({
        email: 'unique@example.com',
        name: 'Duplicate User'
      });
    }).rejects.toThrow(/unique constraint/i);
  });
  
  test('Foreign key constraint', async () => {
    await expect(async () => {
      await db('profiles').insert({
        user_id: 999999, // Non-existent user
        bio: 'Invalid reference'
      });
    }).rejects.toThrow(/foreign key constraint/i);
  });
  
  test('Check constraint', async () => {
    await expect(async () => {
      await db('products').insert({
        name: 'Invalid Product',
        price: -100 // Negative price
      });
    }).rejects.toThrow(/check constraint/i);
  });
  
  test('Not null constraint', async () => {
    await expect(async () => {
      await db('users').insert({
        email: null,
        name: 'No Email User'
      });
    }).rejects.toThrow(/null constraint/i);
  });
});
  `;
}

function generateDatabasePerformanceTests(parameters: any): string {
  return `
describe('Database Performance Tests', () => {
  test('Bulk insert performance', async () => {
    const records = Array.from({ length: 10000 }, (_, i) => ({
      email: \`bulk\${i}@example.com\`,
      name: \`Bulk User \${i}\`
    }));
    
    const startTime = Date.now();
    await db.batchInsert('users', records, 1000);
    const duration = Date.now() - startTime;
    
    expect(duration).toBeLessThan(5000); // Under 5 seconds
  });
  
  test('Query performance with indexes', async () => {
    const startTime = Date.now();
    
    const results = await db('users')
      .where('email', 'LIKE', '%@example.com')
      .limit(100);
    
    const duration = Date.now() - startTime;
    
    expect(duration).toBeLessThan(100); // Under 100ms
    expect(results).toHaveLength(100);
  });
  
  test('Join performance', async () => {
    const startTime = Date.now();
    
    const results = await db('users')
      .join('profiles', 'users.id', 'profiles.user_id')
      .join('posts', 'users.id', 'posts.author_id')
      .select('users.name', 'profiles.bio', 'posts.title')
      .limit(1000);
    
    const duration = Date.now() - startTime;
    
    expect(duration).toBeLessThan(500); // Under 500ms
  });
  
  test('Aggregation performance', async () => {
    const startTime = Date.now();
    
    const results = await db('orders')
      .select(db.raw('DATE(created_at) as date'))
      .sum('total as daily_total')
      .groupBy('date')
      .having('daily_total', '>', 1000);
    
    const duration = Date.now() - startTime;
    
    expect(duration).toBeLessThan(1000); // Under 1 second
  });
});
  `;
}

function generateConnectionHelper(parameters: any): string {
  return `
export class ConnectionHelper {
  static async createConnection(config?: Partial<DatabaseConfig>): Promise<DatabaseConnection> {
    const defaultConfig = {
      host: 'localhost',
      port: ${getDefaultPort(parameters.databaseType)},
      database: 'test_db',
      user: 'test',
      password: 'test'
    };
    
    const finalConfig = { ...defaultConfig, ...config };
    
    const connection = await createDatabaseConnection(finalConfig);
    
    // Test connection
    await connection.raw('SELECT 1');
    
    return connection;
  }
  
  static async closeConnection(connection: DatabaseConnection): Promise<void> {
    await connection.destroy();
  }
}
  `;
}

function generateMigrationHelper(parameters: any): string {
  return `
export class MigrationHelper {
  static async runMigrations(db: DatabaseConnection): Promise<void> {
    await db.migrate.latest();
  }
  
  static async rollbackMigrations(db: DatabaseConnection): Promise<void> {
    await db.migrate.rollback();
  }
  
  static async resetDatabase(db: DatabaseConnection): Promise<void> {
    await db.migrate.rollback();
    await db.migrate.latest();
  }
}
  `;
}

function generateSeederHelper(parameters: any): string {
  return `
export class SeederHelper {
  static async seedDatabase(db: DatabaseConnection): Promise<void> {
    await db.seed.run();
  }
  
  static async seedTable(
    db: DatabaseConnection,
    table: string,
    data: any[]
  ): Promise<void> {
    await db(table).del();
    await db(table).insert(data);
  }
  
  static generateSeedData(count: number): any[] {
    return Array.from({ length: count }, (_, i) => ({
      id: i + 1,
      email: \`seed\${i}@example.com\`,
      name: \`Seed User \${i}\`,
      created_at: new Date()
    }));
  }
}
  `;
}
