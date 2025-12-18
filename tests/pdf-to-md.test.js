const pdfMd = require('../src/js/pdf-to-md');
const pdfParse = require('pdf-parse');
const fileOp = require('../src/js/file-op');

// Mock the dependencies
jest.mock('pdf-parse');
jest.mock('../src/js/file-op');

describe('pdf-to-md.js', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('pdfToMarkdown', () => {
    test('should convert PDF file to markdown successfully', async () => {
      const mockBuffer = Buffer.from('mock pdf content');
      const mockPdfData = {
        text: 'Test Document\n\nThis is a test paragraph with some content.'
      };

      fileOp.getFile.mockReturnValue(mockBuffer);
      pdfParse.mockResolvedValue(mockPdfData);

      const result = await pdfMd.pdfToMarkdown('test.pdf');

      expect(fileOp.getFile).toHaveBeenCalledWith('test.pdf', 'buffer');
      expect(pdfParse).toHaveBeenCalledWith(mockBuffer, expect.any(Object));
      expect(result).toContain('Test Document');
      expect(result).toContain('This is a test paragraph with some content.');
    });

    test('should format headings correctly', async () => {
      const mockBuffer = Buffer.from('mock pdf content');
      const mockPdfData = {
        text: 'INTRODUCTION\n\nThis is the introduction section.\n\nMETHODOLOGY\n\nThis is the methodology section.'
      };

      fileOp.getFile.mockReturnValue(mockBuffer);
      pdfParse.mockResolvedValue(mockPdfData);

      const result = await pdfMd.pdfToMarkdown('test.pdf');

      expect(result).toContain('# INTRODUCTION');
      expect(result).toContain('# METHODOLOGY');
    });

    test('should format numbered headings correctly', async () => {
      const mockBuffer = Buffer.from('mock pdf content');
      const mockPdfData = {
        text: '1. Introduction\n\nThis is the first section.\n\n2. Methodology\n\nThis is the second section.'
      };

      fileOp.getFile.mockReturnValue(mockBuffer);
      pdfParse.mockResolvedValue(mockPdfData);

      const result = await pdfMd.pdfToMarkdown('test.pdf');

      expect(result).toContain('## 1. Introduction');
      expect(result).toContain('## 2. Methodology');
    });

    test('should format bullet points correctly', async () => {
      const mockBuffer = Buffer.from('mock pdf content');
      const mockPdfData = {
        text: 'Features:\n- Feature 1\n- Feature 2\n- Feature 3'
      };

      fileOp.getFile.mockReturnValue(mockBuffer);
      pdfParse.mockResolvedValue(mockPdfData);

      const result = await pdfMd.pdfToMarkdown('test.pdf');

      expect(result).toContain('- Feature 1');
      expect(result).toContain('- Feature 2');
      expect(result).toContain('- Feature 3');
    });

    test('should format numbered lists correctly', async () => {
      const mockBuffer = Buffer.from('mock pdf content');
      const mockPdfData = {
        text: 'Steps:\n1. First step\n2. Second step\n3. Third step'
      };

      fileOp.getFile.mockReturnValue(mockBuffer);
      pdfParse.mockResolvedValue(mockPdfData);

      const result = await pdfMd.pdfToMarkdown('test.pdf');

      expect(result).toContain('1. First step');
      expect(result).toContain('2. Second step');
      expect(result).toContain('3. Third step');
    });

    test('should format URLs correctly', async () => {
      const mockBuffer = Buffer.from('mock pdf content');
      const mockPdfData = {
        text: 'Visit our website at https://example.com for more information.'
      };

      fileOp.getFile.mockReturnValue(mockBuffer);
      pdfParse.mockResolvedValue(mockPdfData);

      const result = await pdfMd.pdfToMarkdown('test.pdf');

      expect(result).toContain('[https://example.com](https://example.com)');
    });

    test('should format email addresses correctly', async () => {
      const mockBuffer = Buffer.from('mock pdf content');
      const mockPdfData = {
        text: 'Contact us at support@example.com for assistance.'
      };

      fileOp.getFile.mockReturnValue(mockBuffer);
      pdfParse.mockResolvedValue(mockPdfData);

      const result = await pdfMd.pdfToMarkdown('test.pdf');

      expect(result).toContain('[support@example.com](mailto:support@example.com)');
    });

    test('should handle code-like content', async () => {
      const mockBuffer = Buffer.from('mock pdf content');
      const mockPdfData = {
        text: 'Code example:\nvar x = 10;\nfunction test() {\n  return x;\n}'
      };

      fileOp.getFile.mockReturnValue(mockBuffer);
      pdfParse.mockResolvedValue(mockPdfData);

      const result = await pdfMd.pdfToMarkdown('test.pdf');

      expect(result).toContain('`var x = 10;`');
      expect(result).toContain('`function test() {`');
    });

    test('should handle file read errors', async () => {
      fileOp.getFile.mockReturnValue(null);

      await expect(pdfMd.pdfToMarkdown('nonexistent.pdf')).rejects.toThrow('PDF file is empty or could not be read');
    });

    test('should handle PDF parsing errors', async () => {
      const mockBuffer = Buffer.from('mock pdf content');
      const parsingError = new Error('Invalid PDF format');

      fileOp.getFile.mockReturnValue(mockBuffer);
      pdfParse.mockRejectedValue(parsingError);

      await expect(pdfMd.pdfToMarkdown('invalid.pdf')).rejects.toThrow('Invalid PDF format');
    });

    test('should handle headersReady error with helpful message', async () => {
      const mockBuffer = Buffer.from('mock pdf content');
      const parsingError = new Error('Cannot read properties of null (reading \'headersReady\')');

      fileOp.getFile.mockReturnValue(mockBuffer);
      pdfParse.mockRejectedValue(parsingError);

      await expect(pdfMd.pdfToMarkdown('corrupted.pdf')).rejects.toThrow(
        'PDF parsing failed: The PDF file may be corrupted, encrypted, or in an unsupported format'
      );
    });

    test('should handle general conversion errors', async () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      const mockBuffer = Buffer.from('mock pdf content');
      const generalError = new Error('General conversion error');

      fileOp.getFile.mockReturnValue(mockBuffer);
      pdfParse.mockRejectedValue(generalError);

      await expect(pdfMd.pdfToMarkdown('test.pdf')).rejects.toThrow('General conversion error');
      expect(consoleSpy).toHaveBeenCalledWith('PDF conversion error:', generalError);
      consoleSpy.mockRestore();
    });

    test('should handle empty PDF', async () => {
      const mockBuffer = Buffer.from('mock pdf content');
      const mockPdfData = {
        text: ''
      };

      fileOp.getFile.mockReturnValue(mockBuffer);
      pdfParse.mockResolvedValue(mockPdfData);

      const result = await pdfMd.pdfToMarkdown('empty.pdf');

      expect(result).toBe('');
    });

    test('should normalize line breaks and whitespace', async () => {
      const mockBuffer = Buffer.from('mock pdf content');
      const mockPdfData = {
        text: 'Line 1\r\nLine 2\rLine 3\n\n\n\nLine 4'
      };

      fileOp.getFile.mockReturnValue(mockBuffer);
      pdfParse.mockResolvedValue(mockPdfData);

      const result = await pdfMd.pdfToMarkdown('test.pdf');

      expect(result).not.toContain('\r\n');
      expect(result).not.toContain('\r');
      expect(result).not.toContain('\n\n\n\n');
    });

    test('should handle mixed content with various formatting', async () => {
      const mockBuffer = Buffer.from('mock pdf content');
      const mockPdfData = {
        text: 'DOCUMENT TITLE\n\n1. Introduction\nThis is the introduction.\n\nFeatures:\n- Feature 1\n- Feature 2\n\nContact: support@example.com\nWebsite: https://example.com'
      };

      fileOp.getFile.mockReturnValue(mockBuffer);
      pdfParse.mockResolvedValue(mockPdfData);

      const result = await pdfMd.pdfToMarkdown('test.pdf');

      expect(result).toContain('# DOCUMENT TITLE');
      expect(result).toContain('## 1. Introduction');
      expect(result).toContain('- Feature 1');
      expect(result).toContain('[support@example.com](mailto:support@example.com)');
      expect(result).toContain('[https://example.com](https://example.com)');
    });

    test('should clean up trailing spaces', async () => {
      const mockBuffer = Buffer.from('mock pdf content');
      const mockPdfData = {
        text: 'Line 1   \nLine 2\t\nLine 3'
      };

      fileOp.getFile.mockReturnValue(mockBuffer);
      pdfParse.mockResolvedValue(mockPdfData);

      const result = await pdfMd.pdfToMarkdown('test.pdf');

      expect(result).not.toContain('   ');
      expect(result).not.toContain('\t');
    });
  });
});
