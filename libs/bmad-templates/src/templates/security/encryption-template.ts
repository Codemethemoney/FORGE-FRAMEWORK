/**
 * @fileoverview Encryption Template for B-Mad Security
 * @module @forge/bmad-templates/templates/security
 */

import { TemplateDefinition } from '../../types';

/**
 * Data Encryption Template
 */
export const DataEncryptionTemplate: TemplateDefinition = {
  id: 'data-encryption-template',
  name: 'Data Encryption Template',
  category: 'security',
  version: '1.0.0',
  description: 'Template for implementing data encryption at rest and in transit',
  tags: ['encryption', 'security', 'crypto'],
  
  parameters: {
    encryptionType: {
      type: 'string',
      required: true,
      enum: ['symmetric', 'asymmetric', 'hybrid'],
      description: 'Type of encryption to use'
    },
    algorithm: {
      type: 'string',
      required: true,
      enum: ['AES-256-GCM', 'AES-256-CBC', 'RSA-OAEP', 'ChaCha20-Poly1305'],
      description: 'Encryption algorithm'
    },
    keyDerivation: {
      type: 'string',
      enum: ['PBKDF2', 'Argon2', 'Scrypt'],
      default: 'Argon2',
      description: 'Key derivation function'
    },
    keyRotation: {
      type: 'object',
      properties: {
        enabled: { type: 'boolean', default: true },
        intervalDays: { type: 'number', default: 90 }
      }
    },
    dataClassification: {
      type: 'array',
      items: {
        type: 'string',
        enum: ['public', 'internal', 'confidential', 'restricted']
      },
      description: 'Data classification levels to encrypt'
    }
  },

  transform: async (context) => {
    const { parameters } = context;
    
    return {
      encryptionConfig: {
        type: parameters.encryptionType,
        algorithm: parameters.algorithm,
        keyDerivation: parameters.keyDerivation,
        keyRotation: parameters.keyRotation,
        dataClassification: parameters.dataClassification,
        
        implementation: generateEncryptionImplementation(parameters),
        keyManagement: generateKeyManagement(parameters),
        operations: {
          encrypt: generateEncryptFunction(parameters),
          decrypt: generateDecryptFunction(parameters),
          reEncrypt: generateReEncryptFunction(parameters)
        },
        
        atRest: {
          database: generateDatabaseEncryption(parameters),
          fileSystem: generateFileSystemEncryption(parameters),
          objectStorage: generateObjectStorageEncryption(parameters)
        },
        
        inTransit: {
          tls: generateTLSConfig(),
          messageQueue: generateMessageQueueEncryption(parameters),
          apiCommunication: generateAPIEncryption(parameters)
        },
        
        compliance: {
          standards: ['FIPS-140-2', 'PCI-DSS', 'GDPR'],
          auditLogging: true,
          cryptoShredding: true
        }
      }
    };
  },
  
  preProcessors: [
    async (context) => {
      // Validate encryption parameters
      validateEncryptionParams(context.parameters);
    }
  ],
  
  postProcessors: [
    async (result, context) => {
      // Add security headers and configurations
      return {
        ...result,
        securityHeaders: generateSecurityHeaders(),
        monitoring: generateEncryptionMonitoring()
      };
    }
  ],
  
  metadata: {
    author: 'FORGE Framework',
    createdAt: new Date().toISOString(),
    compliance: ['NIST-800-57', 'FIPS-140-2'],
    documentation: 'https://forge.docs/templates/data-encryption'
  }
};

/**
 * Field-Level Encryption Template
 */
export const FieldLevelEncryptionTemplate: TemplateDefinition = {
  id: 'field-encryption-template',
  name: 'Field-Level Encryption Template',
  category: 'security',
  version: '1.0.0',
  description: 'Template for implementing field-level encryption in applications',
  tags: ['encryption', 'field-level', 'security'],
  
  parameters: {
    fields: {
      type: 'array',
      required: true,
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          type: { type: 'string', enum: ['string', 'number', 'object', 'array'] },
          sensitivity: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
          algorithm: { type: 'string' },
          searchable: { type: 'boolean' }
        }
      }
    },
    preserveFormat: {
      type: 'boolean',
      default: false,
      description: 'Use format-preserving encryption'
    },
    deterministicEncryption: {
      type: 'boolean',
      default: false,
      description: 'Use deterministic encryption for searchability'
    }
  },

  transform: async (context) => {
    const { parameters } = context;
    
    return {
      fieldEncryption: {
        fields: parameters.fields.map(field => ({
          ...field,
          encryptor: generateFieldEncryptor(field, parameters),
          decryptor: generateFieldDecryptor(field, parameters),
          searchIndex: field.searchable ? generateSearchIndex(field) : null
        })),
        
        middleware: generateFieldEncryptionMiddleware(parameters),
        validators: generateFieldValidators(parameters),
        
        implementation: {
          setup: generateFieldEncryptionSetup(parameters),
          encrypt: generateFieldEncryptionLogic(parameters),
          decrypt: generateFieldDecryptionLogic(parameters),
          search: parameters.deterministicEncryption ? generateSearchLogic(parameters) : null
        }
      }
    };
  },
  
  metadata: {
    author: 'FORGE Framework',
    createdAt: new Date().toISOString(),
    documentation: 'https://forge.docs/templates/field-encryption'
  }
};

/**
 * End-to-End Encryption Template
 */
export const E2EEncryptionTemplate: TemplateDefinition = {
  id: 'e2e-encryption-template',
  name: 'End-to-End Encryption Template',
  category: 'security',
  version: '1.0.0',
  description: 'Template for implementing end-to-end encryption',
  tags: ['encryption', 'e2e', 'security'],
  
  parameters: {
    protocol: {
      type: 'string',
      required: true,
      enum: ['Signal', 'OTR', 'Custom'],
      description: 'E2E encryption protocol'
    },
    keyExchange: {
      type: 'string',
      enum: ['X3DH', 'ECDH', 'RSA'],
      default: 'X3DH',
      description: 'Key exchange mechanism'
    },
    ratcheting: {
      type: 'boolean',
      default: true,
      description: 'Enable Double Ratchet algorithm'
    },
    perfectForwardSecrecy: {
      type: 'boolean',
      default: true,
      description: 'Enable perfect forward secrecy'
    }
  },

  transform: async (context) => {
    const { parameters } = context;
    
    return {
      e2eConfig: {
        protocol: parameters.protocol,
        keyExchange: parameters.keyExchange,
        ratcheting: parameters.ratcheting,
        perfectForwardSecrecy: parameters.perfectForwardSecrecy,
        
        implementation: {
          client: generateE2EClientImplementation(parameters),
          server: generateE2EServerImplementation(parameters),
          keyManagement: generateE2EKeyManagement(parameters),
          messageProtocol: generateMessageProtocol(parameters)
        }
      }
    };
  },
  
  metadata: {
    author: 'FORGE Framework',
    createdAt: new Date().toISOString(),
    compliance: ['Signal Protocol'],
    documentation: 'https://forge.docs/templates/e2e-encryption'
  }
};

// Helper functions
function validateEncryptionParams(parameters: any): void {
  if (parameters.encryptionType === 'symmetric' && 
      parameters.algorithm.startsWith('RSA')) {
    throw new Error('RSA algorithms cannot be used with symmetric encryption');
  }
}

function generateEncryptionImplementation(parameters: any): string {
  return `
import crypto from 'crypto';
import { promisify } from 'util';

const algorithm = '${parameters.algorithm}';
const keyDerivation = '${parameters.keyDerivation}';

class EncryptionService {
  private key: Buffer;
  private salt: Buffer;
  
  constructor() {
    this.initialize();
  }
  
  private async initialize() {
    this.salt = crypto.randomBytes(32);
    this.key = await this.deriveKey(process.env.MASTER_KEY, this.salt);
  }
  
  private async deriveKey(password: string, salt: Buffer): Promise<Buffer> {
    ${generateKeyDerivationLogic(parameters.keyDerivation)}
  }
  
  async encrypt(data: string | Buffer): Promise<EncryptedData> {
    ${generateEncryptionLogic(parameters.algorithm)}
  }
  
  async decrypt(encryptedData: EncryptedData): Promise<Buffer> {
    ${generateDecryptionLogic(parameters.algorithm)}
  }
}
  `;
}

function generateKeyManagement(parameters: any): any {
  return {
    storage: 'HSM', // Hardware Security Module
    rotation: parameters.keyRotation,
    backup: {
      enabled: true,
      encryption: 'AES-256-GCM',
      location: 'secure-backup'
    },
    recovery: {
      enabled: true,
      shares: 5,
      threshold: 3,
      algorithm: 'Shamir'
    }
  };
}

function generateEncryptFunction(parameters: any): string {
  const algorithm = parameters.algorithm;
  
  if (algorithm.includes('GCM')) {
    return `
async function encrypt(plaintext: Buffer, key: Buffer): Promise<EncryptedData> {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('${algorithm}', key, iv);
  
  const encrypted = Buffer.concat([
    cipher.update(plaintext),
    cipher.final()
  ]);
  
  const authTag = cipher.getAuthTag();
  
  return {
    encrypted,
    iv,
    authTag,
    algorithm: '${algorithm}'
  };
}
    `;
  } else {
    return `
async function encrypt(plaintext: Buffer, key: Buffer): Promise<EncryptedData> {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('${algorithm}', key, iv);
  
  const encrypted = Buffer.concat([
    cipher.update(plaintext),
    cipher.final()
  ]);
  
  return {
    encrypted,
    iv,
    algorithm: '${algorithm}'
  };
}
    `;
  }
}

function generateDecryptFunction(parameters: any): string {
  const algorithm = parameters.algorithm;
  
  if (algorithm.includes('GCM')) {
    return `
async function decrypt(encryptedData: EncryptedData, key: Buffer): Promise<Buffer> {
  const decipher = crypto.createDecipheriv(
    encryptedData.algorithm,
    key,
    encryptedData.iv
  );
  
  decipher.setAuthTag(encryptedData.authTag);
  
  const decrypted = Buffer.concat([
    decipher.update(encryptedData.encrypted),
    decipher.final()
  ]);
  
  return decrypted;
}
    `;
  } else {
    return `
async function decrypt(encryptedData: EncryptedData, key: Buffer): Promise<Buffer> {
  const decipher = crypto.createDecipheriv(
    encryptedData.algorithm,
    key,
    encryptedData.iv
  );
  
  const decrypted = Buffer.concat([
    decipher.update(encryptedData.encrypted),
    decipher.final()
  ]);
  
  return decrypted;
}
    `;
  }
}

function generateReEncryptFunction(parameters: any): string {
  return `
async function reEncrypt(
  encryptedData: EncryptedData,
  oldKey: Buffer,
  newKey: Buffer
): Promise<EncryptedData> {
  // Decrypt with old key
  const plaintext = await decrypt(encryptedData, oldKey);
  
  // Encrypt with new key
  return await encrypt(plaintext, newKey);
}
  `;
}

function generateDatabaseEncryption(parameters: any): any {
  return {
    type: 'Transparent Data Encryption (TDE)',
    implementation: `
// Database encryption configuration
{
  encryption: {
    enabled: true,
    algorithm: '${parameters.algorithm}',
    keyRotation: ${parameters.keyRotation.enabled},
    keyRotationInterval: ${parameters.keyRotation.intervalDays}
  }
}
    `
  };
}

function generateFileSystemEncryption(parameters: any): any {
  return {
    type: 'File-level encryption',
    implementation: `
class FileEncryption {
  async encryptFile(filePath: string): Promise<void> {
    const data = await fs.readFile(filePath);
    const encrypted = await encrypt(data, this.key);
    await fs.writeFile(filePath + '.enc', encrypted);
    await fs.unlink(filePath); // Secure delete
  }
  
  async decryptFile(encryptedPath: string): Promise<Buffer> {
    const encrypted = await fs.readFile(encryptedPath);
    return await decrypt(encrypted, this.key);
  }
}
    `
  };
}

function generateObjectStorageEncryption(parameters: any): any {
  return {
    type: 'Client-side encryption',
    implementation: `
class S3Encryption {
  async uploadEncrypted(bucket: string, key: string, data: Buffer): Promise<void> {
    const encrypted = await encrypt(data, this.encryptionKey);
    
    await s3.putObject({
      Bucket: bucket,
      Key: key,
      Body: encrypted.encrypted,
      Metadata: {
        'x-amz-iv': encrypted.iv.toString('base64'),
        'x-amz-algorithm': encrypted.algorithm
      }
    }).promise();
  }
}
    `
  };
}

function generateTLSConfig(): any {
  return {
    version: 'TLS 1.3',
    cipherSuites: [
      'TLS_AES_256_GCM_SHA384',
      'TLS_CHACHA20_POLY1305_SHA256',
      'TLS_AES_128_GCM_SHA256'
    ],
    certificatePinning: true,
    hsts: {
      enabled: true,
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true
    }
  };
}

function generateMessageQueueEncryption(parameters: any): any {
  return {
    implementation: `
class MessageQueueEncryption {
  async publishEncrypted(topic: string, message: any): Promise<void> {
    const encrypted = await encrypt(
      Buffer.from(JSON.stringify(message)),
      this.key
    );
    
    await messageQueue.publish(topic, {
      payload: encrypted.encrypted.toString('base64'),
      metadata: {
        iv: encrypted.iv.toString('base64'),
        algorithm: encrypted.algorithm
      }
    });
  }
}
    `
  };
}

function generateAPIEncryption(parameters: any): any {
  return {
    implementation: `
class APIEncryption {
  async makeSecureRequest(endpoint: string, data: any): Promise<any> {
    const encrypted = await encrypt(
      Buffer.from(JSON.stringify(data)),
      this.sharedKey
    );
    
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Encryption-Algorithm': encrypted.algorithm,
        'X-Encryption-IV': encrypted.iv.toString('base64')
      },
      body: encrypted.encrypted
    });
    
    return await this.decryptResponse(response);
  }
}
    `
  };
}

function generateSecurityHeaders(): any {
  return {
    'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-XSS-Protection': '1; mode=block',
    'Content-Security-Policy': "default-src 'self'",
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  };
}

function generateEncryptionMonitoring(): any {
  return {
    metrics: [
      'encryption_operations_total',
      'decryption_operations_total',
      'key_rotation_events',
      'encryption_errors',
      'key_access_attempts'
    ],
    alerts: [
      {
        name: 'High encryption error rate',
        condition: 'rate(encryption_errors[5m]) > 0.01',
        severity: 'critical'
      },
      {
        name: 'Key rotation overdue',
        condition: 'time() - last_key_rotation > 90d',
        severity: 'warning'
      }
    ]
  };
}

function generateKeyDerivationLogic(method: string): string {
  switch (method) {
    case 'Argon2':
      return `
const argon2 = require('argon2');
return await argon2.hash(password, {
  type: argon2.argon2id,
  memoryCost: 2 ** 16,
  timeCost: 3,
  parallelism: 1,
  hashLength: 32,
  salt
});
      `;
    case 'PBKDF2':
      return `
const pbkdf2 = promisify(crypto.pbkdf2);
return await pbkdf2(password, salt, 100000, 32, 'sha256');
      `;
    case 'Scrypt':
      return `
const scrypt = promisify(crypto.scrypt);
return await scrypt(password, salt, 32);
      `;
    default:
      return '';
  }
}

function generateEncryptionLogic(algorithm: string): string {
  return `
const iv = crypto.randomBytes(16);
const cipher = crypto.createCipheriv(algorithm, this.key, iv);

let encrypted = cipher.update(data);
encrypted = Buffer.concat([encrypted, cipher.final()]);

return { encrypted, iv, algorithm };
  `;
}

function generateDecryptionLogic(algorithm: string): string {
  return `
const decipher = crypto.createDecipheriv(
  encryptedData.algorithm,
  this.key,
  encryptedData.iv
);

let decrypted = decipher.update(encryptedData.encrypted);
decrypted = Buffer.concat([decrypted, decipher.final()]);

return decrypted;
  `;
}

function generateFieldEncryptor(field: any, parameters: any): string {
  return `
async function encrypt${field.name}(value: ${field.type}): Promise<string> {
  const encrypted = await fieldEncryption.encrypt(
    JSON.stringify(value),
    '${field.name}'
  );
  return encrypted.toString('base64');
}
  `;
}

function generateFieldDecryptor(field: any, parameters: any): string {
  return `
async function decrypt${field.name}(encrypted: string): Promise<${field.type}> {
  const decrypted = await fieldEncryption.decrypt(
    Buffer.from(encrypted, 'base64'),
    '${field.name}'
  );
  return JSON.parse(decrypted.toString());
}
  `;
}

function generateSearchIndex(field: any): string {
  return `
// Blind index for searchable encryption
async function createSearchIndex(value: string): Promise<string> {
  const hmac = crypto.createHmac('sha256', searchKey);
  hmac.update(value);
  return hmac.digest('hex');
}
  `;
}

function generateFieldEncryptionMiddleware(parameters: any): string {
  return `
export const fieldEncryptionMiddleware = (fields: string[]) => {
  return async (req, res, next) => {
    // Encrypt specified fields in request
    for (const field of fields) {
      if (req.body[field]) {
        req.body[field] = await encryptField(req.body[field], field);
      }
    }
    next();
  };
};
  `;
}

function generateFieldValidators(parameters: any): string {
  return `
export const validateEncryptedField = (field: string) => {
  return (value: any) => {
    // Validate encrypted field format
    return /^[A-Za-z0-9+/=]+$/.test(value);
  };
};
  `;
}

function generateFieldEncryptionSetup(parameters: any): string {
  return `
class FieldEncryption {
  private keys: Map<string, Buffer>;
  
  constructor() {
    this.keys = new Map();
    this.initializeKeys();
  }
  
  private initializeKeys() {
    // Initialize field-specific keys
    ${parameters.fields.map((f: any) => 
      `this.keys.set('${f.name}', this.deriveFieldKey('${f.name}'));`
    ).join('\n    ')}
  }
}
  `;
}

function generateFieldEncryptionLogic(parameters: any): string {
  return `
async function encryptFields(data: any, fields: string[]): Promise<any> {
  const encrypted = { ...data };
  
  for (const field of fields) {
    if (encrypted[field] !== undefined) {
      encrypted[field] = await encryptField(encrypted[field], field);
    }
  }
  
  return encrypted;
}
  `;
}

function generateFieldDecryptionLogic(parameters: any): string {
  return `
async function decryptFields(data: any, fields: string[]): Promise<any> {
  const decrypted = { ...data };
  
  for (const field of fields) {
    if (decrypted[field] !== undefined) {
      decrypted[field] = await decryptField(decrypted[field], field);
    }
  }
  
  return decrypted;
}
  `;
}

function generateSearchLogic(parameters: any): string {
  return `
async function searchEncryptedField(fieldName: string, searchValue: string): Promise<any[]> {
  // Generate deterministic encryption of search value
  const searchHash = await generateSearchHash(searchValue, fieldName);
  
  // Query database with encrypted search value
  return await db.query({
    where: {
      [\`\${fieldName}_search_index\`]: searchHash
    }
  });
}
  `;
}

function generateE2EClientImplementation(parameters: any): string {
  return `
class E2EClient {
  private identityKey: CryptoKeyPair;
  private preKeys: CryptoKey[];
  
  async initialize() {
    this.identityKey = await this.generateIdentityKey();
    this.preKeys = await this.generatePreKeys(100);
  }
  
  async establishSession(recipientPublicKey: CryptoKey) {
    // Implement key exchange protocol
    ${parameters.keyExchange === 'X3DH' ? 'await this.performX3DH(recipientPublicKey);' : ''}
  }
}
  `;
}

function generateE2EServerImplementation(parameters: any): string {
  return `
class E2EServer {
  async handleKeyExchange(request: KeyExchangeRequest) {
    // Server facilitates key exchange but cannot decrypt messages
    await this.storePreKeys(request.userId, request.preKeys);
    return { success: true };
  }
}
  `;
}

function generateE2EKeyManagement(parameters: any): string {
  return `
class E2EKeyManager {
  async rotateKeys() {
    // Implement key rotation with perfect forward secrecy
    ${parameters.perfectForwardSecrecy ? 'await this.generateEphemeralKeys();' : ''}
  }
}
  `;
}

function generateMessageProtocol(parameters: any): string {
  return `
class MessageProtocol {
  async encryptMessage(plaintext: string, sessionKey: CryptoKey): Promise<EncryptedMessage> {
    ${parameters.ratcheting ? '// Apply Double Ratchet algorithm' : ''}
    // Encrypt message with session key
    return await this.encrypt(plaintext, sessionKey);
  }
}
  `;
}
