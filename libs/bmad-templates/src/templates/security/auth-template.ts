/**
 * @fileoverview Authentication Template for B-Mad Security
 * @module @forge/bmad-templates/templates/security
 */

import { TemplateDefinition } from '../../types';

/**
 * OAuth2 Authentication Template
 */
export const OAuth2AuthTemplate: TemplateDefinition = {
  id: 'oauth2-auth-template',
  name: 'OAuth2 Authentication Template',
  category: 'security',
  version: '1.0.0',
  description: 'Template for implementing OAuth2 authentication flow',
  tags: ['auth', 'oauth2', 'security'],
  
  parameters: {
    provider: {
      type: 'string',
      required: true,
      enum: ['google', 'github', 'microsoft', 'custom'],
      description: 'OAuth provider'
    },
    clientId: {
      type: 'string',
      required: true,
      description: 'OAuth client ID'
    },
    clientSecret: {
      type: 'string',
      required: true,
      sensitive: true,
      description: 'OAuth client secret'
    },
    redirectUri: {
      type: 'string',
      required: true,
      description: 'OAuth redirect URI'
    },
    scopes: {
      type: 'array',
      required: true,
      items: { type: 'string' },
      description: 'OAuth scopes'
    },
    pkce: {
      type: 'boolean',
      default: true,
      description: 'Enable PKCE for enhanced security'
    }
  },

  transform: async (context) => {
    const { parameters } = context;
    
    return {
      authConfig: {
        provider: parameters.provider,
        clientId: parameters.clientId,
        clientSecret: parameters.clientSecret,
        redirectUri: parameters.redirectUri,
        scopes: parameters.scopes,
        pkce: parameters.pkce,
        endpoints: getProviderEndpoints(parameters.provider),
        tokenStorage: 'secure-cookie',
        sessionConfig: {
          duration: 3600000, // 1 hour
          rolling: true,
          secure: true,
          httpOnly: true,
          sameSite: 'lax'
        }
      },
      
      middleware: generateAuthMiddleware(parameters),
      routes: generateAuthRoutes(parameters),
      handlers: generateAuthHandlers(parameters),
      validators: generateAuthValidators(parameters),
      
      implementation: {
        setup: `
import { OAuth2Client } from 'oauth2-client';
import { SessionManager } from 'session-manager';
import { SecurityHeaders } from 'security-headers';

const oauth2Client = new OAuth2Client({
  provider: '${parameters.provider}',
  clientId: process.env.OAUTH_CLIENT_ID,
  clientSecret: process.env.OAUTH_CLIENT_SECRET,
  redirectUri: '${parameters.redirectUri}',
  scopes: ${JSON.stringify(parameters.scopes)},
  pkce: ${parameters.pkce}
});

const sessionManager = new SessionManager({
  secret: process.env.SESSION_SECRET,
  ...sessionConfig
});
        `,
        
        loginFlow: `
// Login endpoint
app.get('/auth/login', async (req, res) => {
  const state = generateState();
  const nonce = generateNonce();
  ${parameters.pkce ? `
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = generateCodeChallenge(codeVerifier);
  req.session.codeVerifier = codeVerifier;
  ` : ''}
  
  req.session.state = state;
  req.session.nonce = nonce;
  
  const authUrl = oauth2Client.getAuthorizationUrl({
    state,
    nonce,
    ${parameters.pkce ? 'codeChallenge,' : ''}
    ${parameters.pkce ? 'codeChallengeMethod: "S256",' : ''}
  });
  
  res.redirect(authUrl);
});
        `,
        
        callbackFlow: `
// Callback endpoint
app.get('/auth/callback', async (req, res) => {
  const { code, state } = req.query;
  
  // Validate state
  if (state !== req.session.state) {
    return res.status(400).json({ error: 'Invalid state' });
  }
  
  try {
    const tokens = await oauth2Client.exchangeCode(code, {
      ${parameters.pkce ? 'codeVerifier: req.session.codeVerifier,' : ''}
    });
    
    // Validate tokens
    const user = await oauth2Client.validateTokens(tokens);
    
    // Create session
    req.session.user = user;
    req.session.tokens = tokens;
    
    res.redirect('/dashboard');
  } catch (error) {
    res.status(401).json({ error: 'Authentication failed' });
  }
});
        `,
        
        refreshFlow: `
// Token refresh
async function refreshAccessToken(refreshToken) {
  try {
    const newTokens = await oauth2Client.refreshToken(refreshToken);
    return newTokens;
  } catch (error) {
    throw new Error('Token refresh failed');
  }
}
        `,
        
        logoutFlow: `
// Logout endpoint
app.post('/auth/logout', async (req, res) => {
  const { tokens } = req.session;
  
  // Revoke tokens if supported
  if (oauth2Client.supportsRevocation()) {
    await oauth2Client.revokeToken(tokens.accessToken);
  }
  
  // Destroy session
  req.session.destroy();
  
  res.redirect('/');
});
        `
      },
      
      security: {
        headers: {
          'X-Frame-Options': 'DENY',
          'X-Content-Type-Options': 'nosniff',
          'X-XSS-Protection': '1; mode=block',
          'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
          'Content-Security-Policy': "default-src 'self'"
        },
        rateLimiting: {
          login: { windowMs: 15 * 60 * 1000, max: 5 },
          callback: { windowMs: 15 * 60 * 1000, max: 10 },
          refresh: { windowMs: 60 * 60 * 1000, max: 100 }
        }
      }
    };
  },
  
  metadata: {
    author: 'FORGE Framework',
    createdAt: new Date().toISOString(),
    compliance: ['OAuth2.0', 'PKCE', 'OWASP'],
    documentation: 'https://forge.docs/templates/oauth2-auth'
  }
};

/**
 * JWT Authentication Template
 */
export const JWTAuthTemplate: TemplateDefinition = {
  id: 'jwt-auth-template',
  name: 'JWT Authentication Template',
  category: 'security',
  version: '1.0.0',
  description: 'Template for implementing JWT-based authentication',
  tags: ['auth', 'jwt', 'security'],
  
  parameters: {
    algorithm: {
      type: 'string',
      required: true,
      enum: ['RS256', 'ES256', 'HS256'],
      default: 'RS256',
      description: 'JWT signing algorithm'
    },
    issuer: {
      type: 'string',
      required: true,
      description: 'JWT issuer'
    },
    audience: {
      type: 'string',
      required: true,
      description: 'JWT audience'
    },
    expiresIn: {
      type: 'string',
      default: '1h',
      description: 'Token expiration time'
    },
    refreshEnabled: {
      type: 'boolean',
      default: true,
      description: 'Enable refresh tokens'
    }
  },

  transform: async (context) => {
    const { parameters } = context;
    
    return {
      jwtConfig: {
        algorithm: parameters.algorithm,
        issuer: parameters.issuer,
        audience: parameters.audience,
        expiresIn: parameters.expiresIn,
        refreshEnabled: parameters.refreshEnabled,
        keyManagement: generateKeyManagement(parameters.algorithm)
      },
      
      implementation: {
        setup: generateJWTSetup(parameters),
        signToken: generateTokenSigning(parameters),
        verifyToken: generateTokenVerification(parameters),
        refreshToken: parameters.refreshEnabled ? generateRefreshLogic(parameters) : null,
        middleware: generateJWTMiddleware(parameters)
      },
      
      security: {
        keyRotation: parameters.algorithm !== 'HS256',
        tokenBlacklist: true,
        bruteForceProtection: true
      }
    };
  },
  
  metadata: {
    author: 'FORGE Framework',
    createdAt: new Date().toISOString(),
    compliance: ['JWT', 'RFC7519'],
    documentation: 'https://forge.docs/templates/jwt-auth'
  }
};

/**
 * Multi-Factor Authentication Template
 */
export const MFATemplate: TemplateDefinition = {
  id: 'mfa-template',
  name: 'Multi-Factor Authentication Template',
  category: 'security',
  version: '1.0.0',
  description: 'Template for implementing multi-factor authentication',
  tags: ['auth', 'mfa', '2fa', 'security'],
  
  parameters: {
    methods: {
      type: 'array',
      required: true,
      items: {
        type: 'string',
        enum: ['totp', 'sms', 'email', 'webauthn', 'backup-codes']
      },
      description: 'MFA methods to enable'
    },
    required: {
      type: 'boolean',
      default: false,
      description: 'Make MFA required for all users'
    },
    backupCodes: {
      type: 'object',
      properties: {
        count: { type: 'number', default: 10 },
        length: { type: 'number', default: 8 }
      }
    }
  },

  transform: async (context) => {
    const { parameters } = context;
    
    return {
      mfaConfig: {
        methods: parameters.methods,
        required: parameters.required,
        backupCodes: parameters.backupCodes,
        gracePeriod: 30 * 24 * 60 * 60 * 1000 // 30 days
      },
      
      implementations: {
        totp: parameters.methods.includes('totp') ? generateTOTPImplementation() : null,
        sms: parameters.methods.includes('sms') ? generateSMSImplementation() : null,
        email: parameters.methods.includes('email') ? generateEmailImplementation() : null,
        webauthn: parameters.methods.includes('webauthn') ? generateWebAuthnImplementation() : null,
        backupCodes: parameters.methods.includes('backup-codes') ? generateBackupCodesImplementation(parameters.backupCodes) : null
      },
      
      flows: {
        enrollment: generateMFAEnrollmentFlow(parameters),
        verification: generateMFAVerificationFlow(parameters),
        recovery: generateMFARecoveryFlow(parameters)
      }
    };
  },
  
  metadata: {
    author: 'FORGE Framework',
    createdAt: new Date().toISOString(),
    compliance: ['NIST-800-63B', 'FIDO2'],
    documentation: 'https://forge.docs/templates/mfa'
  }
};

// Helper functions
function getProviderEndpoints(provider: string): any {
  const endpoints: Record<string, any> = {
    google: {
      authorization: 'https://accounts.google.com/o/oauth2/v2/auth',
      token: 'https://oauth2.googleapis.com/token',
      userinfo: 'https://www.googleapis.com/oauth2/v2/userinfo',
      revocation: 'https://oauth2.googleapis.com/revoke'
    },
    github: {
      authorization: 'https://github.com/login/oauth/authorize',
      token: 'https://github.com/login/oauth/access_token',
      userinfo: 'https://api.github.com/user',
      revocation: null
    },
    microsoft: {
      authorization: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
      token: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
      userinfo: 'https://graph.microsoft.com/v1.0/me',
      revocation: null
    }
  };
  
  return endpoints[provider] || {};
}

function generateAuthMiddleware(parameters: any): string {
  return `
export const requireAuth = (req, res, next) => {
  if (!req.session?.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  next();
};

export const requireScopes = (...scopes) => (req, res, next) => {
  const userScopes = req.session?.user?.scopes || [];
  const hasScopes = scopes.every(scope => userScopes.includes(scope));
  
  if (!hasScopes) {
    return res.status(403).json({ error: 'Insufficient permissions' });
  }
  next();
};
  `;
}

function generateAuthRoutes(parameters: any): string {
  return `
router.get('/login', authController.login);
router.get('/callback', authController.callback);
router.post('/logout', requireAuth, authController.logout);
router.post('/refresh', authController.refresh);
router.get('/profile', requireAuth, authController.profile);
  `;
}

function generateAuthHandlers(parameters: any): string {
  return `
export const authController = {
  login: handleLogin,
  callback: handleCallback,
  logout: handleLogout,
  refresh: handleRefresh,
  profile: handleProfile
};
  `;
}

function generateAuthValidators(parameters: any): string {
  return `
export const validateAuthRequest = (req, res, next) => {
  // Validate request parameters
  next();
};
  `;
}

function generateKeyManagement(algorithm: string): any {
  if (algorithm === 'RS256') {
    return {
      type: 'RSA',
      keySize: 2048,
      format: 'PEM',
      rotation: '30d'
    };
  } else if (algorithm === 'ES256') {
    return {
      type: 'ECDSA',
      curve: 'P-256',
      format: 'PEM',
      rotation: '30d'
    };
  } else {
    return {
      type: 'HMAC',
      keySize: 256,
      format: 'base64',
      rotation: '90d'
    };
  }
}

function generateJWTSetup(parameters: any): string {
  return `
import jwt from 'jsonwebtoken';
import { generateKeyPair } from 'crypto';

const jwtConfig = {
  algorithm: '${parameters.algorithm}',
  issuer: '${parameters.issuer}',
  audience: '${parameters.audience}',
  expiresIn: '${parameters.expiresIn}'
};
  `;
}

function generateTokenSigning(parameters: any): string {
  return `
function signToken(payload) {
  return jwt.sign(payload, privateKey, {
    algorithm: jwtConfig.algorithm,
    issuer: jwtConfig.issuer,
    audience: jwtConfig.audience,
    expiresIn: jwtConfig.expiresIn
  });
}
  `;
}

function generateTokenVerification(parameters: any): string {
  return `
function verifyToken(token) {
  return jwt.verify(token, publicKey, {
    algorithms: [jwtConfig.algorithm],
    issuer: jwtConfig.issuer,
    audience: jwtConfig.audience
  });
}
  `;
}

function generateRefreshLogic(parameters: any): string {
  return `
async function refreshToken(refreshToken) {
  // Verify refresh token
  const decoded = jwt.verify(refreshToken, refreshSecret);
  
  // Generate new access token
  const newToken = signToken({ userId: decoded.userId });
  
  return { accessToken: newToken };
}
  `;
}

function generateJWTMiddleware(parameters: any): string {
  return `
export const authenticateJWT = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ error: 'Token required' });
  }
  
  try {
    const decoded = verifyToken(token);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};
  `;
}

function generateTOTPImplementation(): any {
  return {
    setup: 'import { authenticator } from \'otplib\';',
    generate: 'const secret = authenticator.generateSecret();',
    verify: 'authenticator.verify({ token, secret });'
  };
}

function generateSMSImplementation(): any {
  return {
    provider: 'twilio',
    sendCode: 'await smsProvider.send(phoneNumber, code);',
    verifyCode: 'await smsProvider.verify(phoneNumber, code);'
  };
}

function generateEmailImplementation(): any {
  return {
    provider: 'sendgrid',
    sendCode: 'await emailProvider.send(email, code);',
    verifyCode: 'await emailProvider.verify(email, code);'
  };
}

function generateWebAuthnImplementation(): any {
  return {
    registration: 'await webauthn.register(user);',
    authentication: 'await webauthn.authenticate(credential);'
  };
}

function generateBackupCodesImplementation(config: any): any {
  return {
    generate: `generateBackupCodes(${config.count}, ${config.length});`,
    verify: 'verifyBackupCode(code);'
  };
}

function generateMFAEnrollmentFlow(parameters: any): string {
  return '// MFA enrollment flow implementation';
}

function generateMFAVerificationFlow(parameters: any): string {
  return '// MFA verification flow implementation';
}

function generateMFARecoveryFlow(parameters: any): string {
  return '// MFA recovery flow implementation';
}
