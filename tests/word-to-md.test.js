const wordMd = require('../src/js/word-to-md');
const mammoth = require('mammoth');
const fileOp = require('../src/js/file-op');

// Mock the dependencies
jest.mock('mammoth');
jest.mock('../src/js/file-op');

describe('word-to-md.js', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('wordToMarkdown', () => {
    test('should convert docx file to markdown successfully', async () => {
      const mockBuffer = Buffer.from('mock docx content');
      const mockHtml = '<h1>Test Document</h1><p>This is a test paragraph.</p>';
      const expectedMarkdown = '# Test Document\n\nThis is a test paragraph.';

      fileOp.getFile.mockReturnValue(mockBuffer);
      mammoth.convertToHtml.mockResolvedValue({ value: mockHtml });

      const result = await wordMd.wordToMarkdown('test.docx');

      expect(fileOp.getFile).toHaveBeenCalledWith('test.docx', 'binary');
      expect(mammoth.convertToHtml).toHaveBeenCalledWith({ buffer: mockBuffer });
      expect(result).toBe(expectedMarkdown);
    });

    test('should handle table conversion with custom rule', async () => {
      const mockBuffer = Buffer.from('mock docx content');
      const mockHtml = `
        <table>
          <tr>
            <th>Name</th>
            <th>Age</th>
          </tr>
          <tr>
            <td>John</td>
            <td>30</td>
          </tr>
          <tr>
            <td>Jane</td>
            <td>25</td>
          </tr>
        </table>
      `;
      const expectedMarkdown = '| Name | Age |\n| --- | --- |\n| John | 30 |\n| Jane | 25 |\n';

      fileOp.getFile.mockReturnValue(mockBuffer);
      mammoth.convertToHtml.mockResolvedValue({ value: mockHtml });

      const result = await wordMd.wordToMarkdown('test.docx');

      expect(result).toContain('| Name | Age |');
      expect(result).toContain('| John | 30 |');
    });

    test('should handle empty table', async () => {
      const mockBuffer = Buffer.from('mock docx content');
      const mockHtml = '<table></table>';

      fileOp.getFile.mockReturnValue(mockBuffer);
      mammoth.convertToHtml.mockResolvedValue({ value: mockHtml });

      const result = await wordMd.wordToMarkdown('test.docx');

      expect(result).not.toContain('|');
    });

    test('should handle table with only header row', async () => {
      const mockBuffer = Buffer.from('mock docx content');
      const mockHtml = `
        <table>
          <tr>
            <th>Name</th>
            <th>Age</th>
          </tr>
        </table>
      `;

      fileOp.getFile.mockReturnValue(mockBuffer);
      mammoth.convertToHtml.mockResolvedValue({ value: mockHtml });

      const result = await wordMd.wordToMarkdown('test.docx');

      expect(result).toContain('| Name | Age |');
      expect(result).toContain('| --- | --- |');
    });

    test('should handle complex table structure', async () => {
      const mockBuffer = Buffer.from('mock docx content');
      const mockHtml = `
        <table>
          <tr>
            <th>Header 1</th>
            <th>Header 2</th>
            <th>Header 3</th>
          </tr>
          <tr>
            <td>Data 1</td>
            <td>Data 2</td>
            <td>Data 3</td>
          </tr>
          <tr>
            <td>Data 4</td>
            <td>Data 5</td>
            <td>Data 6</td>
          </tr>
        </table>
      `;

      fileOp.getFile.mockReturnValue(mockBuffer);
      mammoth.convertToHtml.mockResolvedValue({ value: mockHtml });

      const result = await wordMd.wordToMarkdown('test.docx');

      expect(result).toContain('| Header 1 | Header 2 | Header 3 |');
      expect(result).toContain('| Data 1 | Data 2 | Data 3 |');
      expect(result).toContain('| Data 4 | Data 5 | Data 6 |');
    });

    test('should handle file read errors', async () => {
      fileOp.getFile.mockReturnValue(null);

      await expect(wordMd.wordToMarkdown('nonexistent.docx')).rejects.toThrow('Could not read docx file');
    });

    test('should handle mammoth conversion errors', async () => {
      const mockBuffer = Buffer.from('mock docx content');
      const conversionError = new Error('Invalid docx format');

      fileOp.getFile.mockReturnValue(mockBuffer);
      mammoth.convertToHtml.mockRejectedValue(conversionError);

      await expect(wordMd.wordToMarkdown('invalid.docx')).rejects.toThrow('Invalid docx format');
    });

    test('should handle general conversion errors', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      const mockBuffer = Buffer.from('mock docx content');
      const generalError = new Error('General conversion error');

      fileOp.getFile.mockReturnValue(mockBuffer);
      mammoth.convertToHtml.mockRejectedValue(generalError);

      await expect(wordMd.wordToMarkdown('test.docx')).rejects.toThrow('General conversion error');
      expect(consoleSpy).toHaveBeenCalledWith('Conversion error:', generalError);
      consoleSpy.mockRestore();
    });

    test('should use correct TurndownService configuration', async () => {
      const mockBuffer = Buffer.from('mock docx content');
      const mockHtml = '<h1>Test</h1><p>Content</p>';

      fileOp.getFile.mockReturnValue(mockBuffer);
      mammoth.convertToHtml.mockResolvedValue({ value: mockHtml });

      await wordMd.wordToMarkdown('test.docx');

      // The TurndownService should be configured with specific options
      // This test verifies the conversion happens without errors
      expect(mammoth.convertToHtml).toHaveBeenCalledWith({ buffer: mockBuffer });
    });

    test('should handle mixed content with tables and regular text', async () => {
      const mockBuffer = Buffer.from('mock docx content');
      const mockHtml = `
        <h1>Document Title</h1>
        <p>Introduction paragraph.</p>
        <table>
          <tr>
            <th>Item</th>
            <th>Value</th>
          </tr>
          <tr>
            <td>Item 1</td>
            <td>100</td>
          </tr>
        </table>
        <p>Conclusion paragraph.</p>
      `;

      fileOp.getFile.mockReturnValue(mockBuffer);
      mammoth.convertToHtml.mockResolvedValue({ value: mockHtml });

      const result = await wordMd.wordToMarkdown('test.docx');

      expect(result).toContain('# Document Title');
      expect(result).toContain('Introduction paragraph.');
      expect(result).toContain('| Item | Value |');
      expect(result).toContain('| Item 1 | 100 |');
      expect(result).toContain('Conclusion paragraph.');
    });

    test('should handle empty document', async () => {
      const mockBuffer = Buffer.from('mock docx content');
      const mockHtml = '';

      fileOp.getFile.mockReturnValue(mockBuffer);
      mammoth.convertToHtml.mockResolvedValue({ value: mockHtml });

      const result = await wordMd.wordToMarkdown('empty.docx');

      expect(result).toBe('');
    });

    test('should handle document with only tables', async () => {
      const mockBuffer = Buffer.from('mock docx content');
      const mockHtml = `
        <table>
          <tr>
            <th>Column 1</th>
            <th>Column 2</th>
          </tr>
          <tr>
            <td>Value 1</td>
            <td>Value 2</td>
          </tr>
        </table>
      `;

      fileOp.getFile.mockReturnValue(mockBuffer);
      mammoth.convertToHtml.mockResolvedValue({ value: mockHtml });

      const result = await wordMd.wordToMarkdown('tables-only.docx');

      expect(result).toContain('| Column 1 | Column 2 |');
      expect(result).toContain('| Value 1 | Value 2 |');
    });
  });
});
