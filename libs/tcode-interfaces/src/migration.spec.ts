/**
 * @module @forge/tcode-interfaces/migration.spec
 * @fileoverview Migration utilities tests
 * @author FORGE Framework Team
 * @version 1.0.0
 * @license MIT
 */

import {
  MigrationUtils,
  MigrationStatus,
  implementsInterface,
  DEFAULT_MIGRATION_FLAGS
} from './migration';

describe('MigrationUtils', () => {
  beforeEach(() => {
    MigrationUtils.reset();
    MigrationStatus.reset();
  });

  describe('setFlags', () => {
    it('should update migration flags', () => {
      MigrationUtils.setFlags({ useInterfaces: true });
      const flags = MigrationUtils.getFlags();
      expect(flags.useInterfaces).toBe(true);
      expect(flags.validateTypes).toBe(DEFAULT_MIGRATION_FLAGS.validateTypes);
    });

    it('should preserve unmodified flags', () => {
      const originalFlags = MigrationUtils.getFlags();
      MigrationUtils.setFlags({ strictMode: true });
      const newFlags = MigrationUtils.getFlags();
      expect(newFlags.strictMode).toBe(true);
      expect(newFlags.useInterfaces).toBe(originalFlags.useInterfaces);
    });
  });

  describe('useInterfaces', () => {
    it('should return false by default', () => {
      expect(MigrationUtils.useInterfaces()).toBe(false);
    });

    it('should return true when interfaces are enabled', () => {
      MigrationUtils.setFlags({ useInterfaces: true });
      expect(MigrationUtils.useInterfaces()).toBe(true);
    });
  });

  describe('validateType', () => {
    it('should validate ITCodeCore interface', () => {
      const mockTCode = {
        store: jest.fn(),
        retrieve: jest.fn(),
        exists: jest.fn(),
        delete: jest.fn(),
        verify: jest.fn()
      };

      expect(MigrationUtils.validateType(mockTCode, 'ITCodeCore')).toBe(true);
    });

    it('should fail validation for missing methods', () => {
      const incompleteTCode = {
        store: jest.fn(),
        retrieve: jest.fn()
      };

      expect(MigrationUtils.validateType(incompleteTCode, 'ITCodeCore')).toBe(false);
    });

    it('should throw in strict mode for missing methods', () => {
      MigrationUtils.setFlags({ strictMode: true });
      const incompleteTCode = { store: jest.fn() };

      expect(() => {
        MigrationUtils.validateType(incompleteTCode, 'ITCodeCore');
      }).toThrow('Missing required method: retrieve for ITCodeCore');
    });

    it('should skip validation when disabled', () => {
      MigrationUtils.setFlags({ validateTypes: false });
      const emptyObject = {};

      expect(MigrationUtils.validateType(emptyObject, 'ITCodeCore')).toBe(true);
    });
  });

  describe('createShim', () => {
    it('should create a shim with stub methods', () => {
      const incompleteObject = { store: jest.fn() };
      const shimmed = MigrationUtils.createShim<any>(incompleteObject, 'ITCodeCore');

      expect(shimmed.store).toBeDefined();
      expect(shimmed.retrieve).toBeDefined();
    });

    it('should throw error when calling missing method', async () => {
      const incompleteObject = { store: jest.fn() };
      const shimmed = MigrationUtils.createShim<any>(incompleteObject, 'ITCodeCore');

      await expect(shimmed.retrieve()).rejects.toThrow(
        'Method retrieve not implemented in ITCodeCore'
      );
    });

    it('should return original object when shims are disabled', () => {
      MigrationUtils.setFlags({ useCompatibilityShims: false });
      const object = { store: jest.fn() };
      const shimmed = MigrationUtils.createShim<any>(object, 'ITCodeCore');

      expect(shimmed).toBe(object);
      expect(shimmed.retrieve).toBeUndefined();
    });
  });

  describe('enableProgressiveMigration', () => {
    it('should accept valid percentage', () => {
      expect(() => {
        MigrationUtils.enableProgressiveMigration(50);
      }).not.toThrow();
    });

    it('should reject invalid percentage', () => {
      expect(() => {
        MigrationUtils.enableProgressiveMigration(101);
      }).toThrow('Percentage must be between 0 and 100');

      expect(() => {
        MigrationUtils.enableProgressiveMigration(-1);
      }).toThrow('Percentage must be between 0 and 100');
    });
  });

  describe('checkReadiness', () => {
    it('should report readiness issues', () => {
      MigrationUtils.setFlags({ validateTypes: false });
      const report = MigrationUtils.checkReadiness();

      expect(report.ready).toBe(false);
      expect(report.issues).toContain('Type validation is disabled');
      expect(report.recommendations).toContain('Enable type validation during migration');
    });

    it('should report ready when no issues', () => {
      MigrationUtils.setFlags({ validateTypes: true, strictMode: false });
      const report = MigrationUtils.checkReadiness();

      expect(report.ready).toBe(true);
      expect(report.issues).toHaveLength(0);
    });

    it('should detect strict mode without interfaces', () => {
      MigrationUtils.setFlags({ strictMode: true, useInterfaces: false });
      const report = MigrationUtils.checkReadiness();

      expect(report.ready).toBe(false);
      expect(report.issues).toContain('Strict mode enabled but interfaces not in use');
    });
  });
});

describe('MigrationStatus', () => {
  beforeEach(() => {
    MigrationStatus.reset();
  });

  describe('recordAttempt', () => {
    it('should track successful migrations', () => {
      MigrationStatus.recordAttempt(true);
      MigrationStatus.recordAttempt(true);

      const stats = MigrationStatus.getStats();
      expect(stats.totalAttempts).toBe(2);
      expect(stats.successfulMigrations).toBe(2);
      expect(stats.successRate).toBe(100);
    });

    it('should track failed migrations', () => {
      MigrationStatus.recordAttempt(false, new Error('Test error'));
      MigrationStatus.recordAttempt(true);

      const stats = MigrationStatus.getStats();
      expect(stats.totalAttempts).toBe(2);
      expect(stats.successfulMigrations).toBe(1);
      expect(stats.successRate).toBe(50);
      expect(stats.errors).toBe(1);
    });
  });

  describe('getStats', () => {
    it('should return zero stats when no attempts', () => {
      const stats = MigrationStatus.getStats();

      expect(stats.totalAttempts).toBe(0);
      expect(stats.successfulMigrations).toBe(0);
      expect(stats.successRate).toBe(0);
      expect(stats.errors).toBe(0);
    });

    it('should calculate duration', async () => {
      MigrationStatus.recordAttempt(true);
      await new Promise(resolve => setTimeout(resolve, 10));

      const stats = MigrationStatus.getStats();
      expect(stats.duration).toBeGreaterThan(0);
    });
  });
});

describe('implementsInterface', () => {
  it('should return true for complete implementation', () => {
    const obj = {
      store: jest.fn(),
      retrieve: jest.fn(),
      exists: jest.fn()
    };

    expect(implementsInterface(obj, ['store', 'retrieve', 'exists'])).toBe(true);
  });

  it('should return false for incomplete implementation', () => {
    const obj = {
      store: jest.fn(),
      retrieve: 'not a function'
    };

    expect(implementsInterface(obj, ['store', 'retrieve'])).toBe(false);
  });

  it('should return false for missing methods', () => {
    const obj = {
      store: jest.fn()
    };

    expect(implementsInterface(obj, ['store', 'retrieve'])).toBe(false);
  });
});