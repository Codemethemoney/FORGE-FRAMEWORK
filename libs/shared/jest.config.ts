import type { Config } from 'jest';

const config: Config = {
  preset: '../../jest.preset.js',
  displayName: 'shared',
  testMatch: ['**/tests/**/*.test.ts'],
  coverageDirectory: '../../coverage/libs/shared'
};

export default config;
