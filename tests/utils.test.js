const utils = require('../src/js/utils');

describe('utils.js', () => {
  describe('jsonToCsv', () => {
    test('should convert valid JSON array to CSV with header', () => {
      const jsonArray = [
        { name: 'John', age: 30, city: 'New York' },
        { name: 'Jane', age: 25, city: 'Boston' }
      ];
      const result = utils.jsonToCsv(jsonArray);
      const expected = 'name,age,city\nJohn,30,New York\nJane,25,Boston';
      expect(result).toBe(expected);
    });

    test('should convert JSON array to CSV without header when header=false', () => {
      const jsonArray = [
        { name: 'John', age: 30 },
        { name: 'Jane', age: 25 }
      ];
      const result = utils.jsonToCsv(jsonArray, false);
      const expected = 'John,30\nJane,25';
      expect(result).toBe(expected);
    });

    test('should handle custom separator', () => {
      const jsonArray = [{ name: 'John', age: 30 }];
      const result = utils.jsonToCsv(jsonArray, true, ';');
      const expected = 'name;age\nJohn;30';
      expect(result).toBe(expected);
    });

    test('should handle objects with special characters and quotes', () => {
      const jsonArray = [
        { name: 'John "The Great"', description: 'A person, with commas' }
      ];
      const result = utils.jsonToCsv(jsonArray);
      expect(result).toContain('"John ""The Great"""');
      expect(result).toContain('"A person, with commas"');
    });

    test('should handle nested objects by stringifying them', () => {
      const jsonArray = [
        { name: 'John', metadata: { role: 'admin', active: true } }
      ];
      const result = utils.jsonToCsv(jsonArray);
      expect(result).toContain('"{""role"":""admin"",""active"":true}"');
    });

    test('should handle null and undefined values', () => {
      const jsonArray = [
        { name: 'John', age: null, city: undefined }
      ];
      const result = utils.jsonToCsv(jsonArray);
      expect(result).toContain('John,,');
    });

    test('should return empty string for empty array', () => {
      const result = utils.jsonToCsv([]);
      expect(result).toBe('');
    });

    test('should return empty string for non-array input', () => {
      expect(utils.jsonToCsv(null)).toBe('');
      expect(utils.jsonToCsv(undefined)).toBe('');
      expect(utils.jsonToCsv('not an array')).toBe('');
    });
  });

  describe('csvToJson', () => {
    test('should convert valid CSV to JSON array', () => {
      const csvString = 'name,age,city\nJohn,30,New York\nJane,25,Boston';
      const result = utils.csvToJson(csvString);
      const expected = [
        { name: 'John', age: '30', city: 'New York' },
        { name: 'Jane', age: '25', city: 'Boston' }
      ];
      expect(result).toEqual(expected);
    });

    test('should handle custom separator', () => {
      const csvString = 'name;age;city\nJohn;30;New York';
      const result = utils.csvToJson(csvString, ';');
      const expected = [{ name: 'John', age: '30', city: 'New York' }];
      expect(result).toEqual(expected);
    });

    test('should handle quoted values', () => {
      const csvString = 'name,description\n"John Doe","A person, with commas"';
      const result = utils.csvToJson(csvString);
      const expected = [{ name: 'John Doe', description: 'A person' }];
      expect(result).toEqual(expected);
    });

    test('should return empty array for empty string', () => {
      const result = utils.csvToJson('');
      expect(result).toEqual([]);
    });

    test('should return empty array for single line (no data)', () => {
      const result = utils.csvToJson('name,age');
      expect(result).toEqual([]);
    });

    test('should return empty array for invalid input', () => {
      expect(utils.csvToJson(null)).toEqual([]);
      expect(utils.csvToJson(undefined)).toEqual([]);
      expect(utils.csvToJson(123)).toEqual([]);
    });

    test('should handle CSV with extra whitespace', () => {
      const csvString = ' name , age \n John , 30 ';
      const result = utils.csvToJson(csvString);
      const expected = [{ name: 'John', age: '30' }];
      expect(result).toEqual(expected);
    });
  });

  describe('limiter', () => {
    test('should split input into chunks of specified limit', () => {
      const input = 'line1\nline2\nline3\nline4\nline5';
      const result = utils.limiter(input, 2);
      const expected = [
        ['line1', 'line2'],
        ['line3', 'line4'],
        ['line5']
      ];
      expect(result).toEqual(expected);
    });

    test('should use default limit of 4', () => {
      const input = 'line1\nline2\nline3\nline4\nline5';
      const result = utils.limiter(input);
      const expected = [
        ['line1', 'line2', 'line3', 'line4'],
        ['line5']
      ];
      expect(result).toEqual(expected);
    });

    test('should handle empty input', () => {
      const result = utils.limiter('');
      expect(result).toEqual([[]]);
    });

    test('should handle single line', () => {
      const result = utils.limiter('single line', 2);
      expect(result).toEqual([['single line']]);
    });

    test('should handle invalid input', () => {
      expect(utils.limiter(null)).toEqual([[]]);
      expect(utils.limiter(undefined)).toEqual([[]]);
      expect(utils.limiter(123)).toEqual([[]]);
    });
  });

  describe('getData', () => {
    const mockHttps = require('https');
    
    beforeEach(() => {
      jest.clearAllMocks();
    });

    test('should resolve with null for empty URL', async () => {
      const result = await utils.getData({}, '');
      expect(result).toBeNull();
    });

    test('should make HTTPS request with basic auth', async () => {
      const mockRequest = {
        on: jest.fn(),
        end: jest.fn()
      };
      const mockResponse = {
        on: jest.fn((event, callback) => {
          if (event === 'data') {
            callback('test data');
          } else if (event === 'end') {
            callback();
          }
        })
      };

      jest.spyOn(mockHttps, 'request').mockImplementation((url, options, callback) => {
        callback(mockResponse);
        return mockRequest;
      });

      const auth = { login: 'user', pass: 'pass' };
      const url = 'https://example.com/api';
      
      const result = await utils.getData(auth, url);
      
      expect(mockHttps.request).toHaveBeenCalledWith(url, expect.objectContaining({
        headers: expect.objectContaining({
          'Authorization': expect.stringContaining('Basic')
        })
      }), expect.any(Function));
      expect(result).toBe('test data');
    });

    test('should handle request errors', async () => {
      const mockRequest = {
        on: jest.fn((event, callback) => {
          if (event === 'error') {
            callback(new Error('Network error'));
          }
        }),
        end: jest.fn()
      };

      jest.spyOn(mockHttps, 'request').mockReturnValue(mockRequest);

      await expect(utils.getData({}, 'https://example.com')).rejects.toThrow('Network error');
    });

    test('should set NODE_TLS_REJECT_UNAUTHORIZED to 0', async () => {
      const originalValue = process.env.NODE_TLS_REJECT_UNAUTHORIZED;
      
      const mockRequest = {
        on: jest.fn(),
        end: jest.fn()
      };
      const mockResponse = {
        on: jest.fn((event, callback) => {
          if (event === 'end') callback();
        })
      };

      jest.spyOn(mockHttps, 'request').mockImplementation((url, options, callback) => {
        callback(mockResponse);
        return mockRequest;
      });

      await utils.getData({}, 'https://example.com');
      
      expect(process.env.NODE_TLS_REJECT_UNAUTHORIZED).toBe('0');
      
      // Restore original value
      process.env.NODE_TLS_REJECT_UNAUTHORIZED = originalValue;
    });
  });
});
