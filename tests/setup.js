// Jest setup file for global test configuration
// This file runs before each test file

// Mock console methods to avoid cluttering test output
global.console = {
  ...console,
  log: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
};

// Set up global test timeout
jest.setTimeout(10000);
