import type { Config } from 'jest';

const config: Config = {
  preset: '../../jest.preset.js',
  displayName: 'bmad-core',
  testMatch: ['**/tests/**/*.test.ts'],
  coverageDirectory: '../../coverage/libs/bmad-core',
  coverageThreshold: {
    global: {
      branches: 95,
      functions: 95,
      lines: 95,
      statements: 95
    }
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/**/index.ts'
  ]
};

export default config;