module.exports = {
  preset: '../../jest.preset.js',
  displayName: 'bmad-decomposer',
  testEnvironment: 'node',
  transform: {
    '^.+\\.[tj]s$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.json' }],
  },
  moduleFileExtensions: ['ts', 'js', 'html'],
  coverageDirectory: '../../coverage/libs/bmad-decomposer',
  coverageThresholds: {
    global: {
      branches: 90,
      functions: 95,
      lines: 95,
      statements: 95,
    },
  },
  testMatch: ['<rootDir>/tests/**/*.test.ts'],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/**/index.ts',
    '!src/**/*.types.ts',
  ],
  moduleNameMapper: {
    '^@forge/bmad-core$': '<rootDir>/../bmad-core/src',
    '^@forge/usa-contracts$': '<rootDir>/../usa-contracts/src',
    '^@forge/agent-core$': '<rootDir>/../agent-core/src',
  },
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
};
