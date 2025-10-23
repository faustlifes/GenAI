const BOMParser = require('../src/js/BOM-parser');
const fileOp = require('../src/js/file-op');
const utils = require('../src/js/utils');

// Mock the dependencies
jest.mock('../src/js/file-op');
jest.mock('../src/js/utils');

describe('BOM-parser.js', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('licensesList', () => {
    test('should parse BOM JSON and extract license information', () => {
      const mockBomJson = JSON.stringify({
        components: [
          {
            name: 'react',
            version: '18.0.0',
            licenses: [
              { license: { id: 'MIT' } }
            ],
            group: 'org.react'
          },
          {
            name: 'lodash',
            version: '4.17.21',
            licenses: [
              { license: { name: 'MIT License' } }
            ],
            group: 'org.lodash'
          }
        ],
        metadata: {
          component: {
            name: 'test-app'
          }
        }
      });

      const expectedResult = [
        {
          name: 'react',
          version: '18.0.0',
          licenses: 'MIT',
          group: 'org.react',
          app: 'test-app'
        },
        {
          name: 'lodash',
          version: '4.17.21',
          licenses: 'MIT License',
          group: 'org.lodash',
          app: 'test-app'
        }
      ];

      const mockCsvOutput = 'name,version,licenses,group,app\nreact,18.0.0,MIT,org.react,test-app';
      utils.jsonToCsv.mockReturnValue(mockCsvOutput);

      const result = BOMParser.licensesList(mockBomJson);

      expect(result).toEqual(expectedResult);
      expect(utils.jsonToCsv).toHaveBeenCalledWith(expectedResult, false, ',');
      expect(fileOp.writeFile).toHaveBeenCalledWith('res/license/coreapi-withVulnerabilities.cdx.csv', mockCsvOutput);
    });

    test('should handle components with multiple licenses', () => {
      const mockBomJson = JSON.stringify({
        components: [
          {
            name: 'multi-license-component',
            version: '1.0.0',
            licenses: [
              { license: { id: 'MIT' } },
              { license: { id: 'Apache-2.0' } }
            ],
            group: 'org.test'
          }
        ],
        metadata: {
          component: {
            name: 'test-app'
          }
        }
      });

      const result = BOMParser.licensesList(mockBomJson);

      expect(result[0].licenses).toBe('MIT,Apache-2.0');
    });

    test('should handle components with no licenses', () => {
      const mockBomJson = JSON.stringify({
        components: [
          {
            name: 'no-license-component',
            version: '1.0.0',
            group: 'org.test'
          }
        ],
        metadata: {
          component: {
            name: 'test-app'
          }
        }
      });

      const result = BOMParser.licensesList(mockBomJson);

      expect(result[0].licenses).toBeUndefined();
    });

    test('should handle missing metadata', () => {
      const mockBomJson = JSON.stringify({
        components: [
          {
            name: 'test-component',
            version: '1.0.0',
            licenses: [{ license: { id: 'MIT' } }],
            group: 'org.test'
          }
        ]
      });

      const result = BOMParser.licensesList(mockBomJson);

      expect(result[0].app).toBeUndefined();
    });

    test('should handle components with null/undefined license properties', () => {
      const mockBomJson = JSON.stringify({
        components: [
          {
            name: 'null-license-component',
            version: '1.0.0',
            licenses: [
              { license: null },
              { license: { id: null } },
              { license: { name: null } }
            ],
            group: 'org.test'
          }
        ],
        metadata: {
          component: {
            name: 'test-app'
          }
        }
      });

      const result = BOMParser.licensesList(mockBomJson);

      expect(result[0].licenses).toBe(',,');
    });

    test('should handle empty components array', () => {
      const mockBomJson = JSON.stringify({
        components: [],
        metadata: {
          component: {
            name: 'test-app'
          }
        }
      });

      const result = BOMParser.licensesList(mockBomJson);

      expect(result).toEqual([]);
      expect(utils.jsonToCsv).toHaveBeenCalledWith([], false, ',');
    });

    test('should handle malformed JSON', () => {
      expect(() => {
        BOMParser.licensesList('invalid json');
      }).toThrow();
    });

    test('should handle missing components property', () => {
      const mockBomJson = JSON.stringify({
        metadata: {
          component: {
            name: 'test-app'
          }
        }
      });

      expect(() => {
        BOMParser.licensesList(mockBomJson);
      }).toThrow();
    });

    test('should write CSV file with correct path', () => {
      // Mock config to return a specific path
      const originalConfig = require('../res/config.json');
      jest.doMock('../res/config.json', () => ({
        BOMConverter: {
          path: 'test/output'
        }
      }));

      const mockBomJson = JSON.stringify({
        components: [
          {
            name: 'test-component',
            version: '1.0.0',
            licenses: [{ license: { id: 'MIT' } }],
            group: 'org.test'
          }
        ],
        metadata: {
          component: {
            name: 'test-app'
          }
        }
      });

      const mockCsvOutput = 'name,version,licenses,group,app\ntest-component,1.0.0,MIT,org.test,test-app';
      utils.jsonToCsv.mockReturnValue(mockCsvOutput);

      BOMParser.licensesList(mockBomJson);

      expect(fileOp.writeFile).toHaveBeenCalledWith('res/license/coreapi-withVulnerabilities.cdx.csv', mockCsvOutput);
    });
  });
});
