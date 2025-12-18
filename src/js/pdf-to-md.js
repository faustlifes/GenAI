const pdfParse = require('pdf-parse');
const fileOp = require('./file-op');

/**
 * Converts a PDF file to Markdown.
 * @param {string} pdfPath - Path to the PDF file
 * @returns {Promise<string>} - Markdown result
 */
async function pdfToMarkdown(pdfPath) {
    try {
        // Read PDF file as Buffer (pdf-parse requires a Buffer, not a string)
        // Use 'buffer' encoding to get a Buffer from fileOp abstraction layer
        const buffer = fileOp.getFile(pdfPath, 'buffer');
        
        if (!buffer || (Buffer.isBuffer(buffer) && buffer.length === 0)) {
            throw new Error('PDF file is empty or could not be read');
        }
        
        // Parse PDF with options to handle various PDF formats
        const options = {
            // max: 0 means no limit on pages
            max: 0,
            // version: 'v1.10.100' - use specific version if needed
        };
        
        let data;
        try {
            data = await pdfParse(buffer, options);
        } catch (parseErr) {
            // Provide more helpful error messages
            if (parseErr.message && parseErr.message.includes('headersReady')) {
                throw new Error(
                    `PDF parsing failed: The PDF file may be corrupted, encrypted, or in an unsupported format. ` +
                    `Original error: ${parseErr.message}`
                );
            }
            throw new Error(`PDF parsing failed: ${parseErr.message}`);
        }
        
        // Convert the extracted text to markdown
        let markdown = data.text || '';
        
        if (!markdown.trim()) {
            console.warn('Warning: PDF was parsed but no text content was extracted. The PDF may contain only images or be encrypted.');
        }
        
        // Basic text formatting improvements
        markdown = formatTextToMarkdown(markdown);
        
        return markdown;
    } catch (err) {
        console.error("PDF conversion error:", err);
        throw err;
    }
}

/**
 * Formats plain text to markdown with basic structure detection
 * @param {string} text - Raw text from PDF
 * @returns {string} - Formatted markdown
 */
function formatTextToMarkdown(text) {
    let markdown = text;
    
    // Remove excessive whitespace and normalize line breaks
    markdown = markdown.replace(/\r\n/g, '\n');
    markdown = markdown.replace(/\r/g, '\n');
    markdown = markdown.replace(/\n{3,}/g, '\n\n');
    
    // Detect and format headings (lines that are all caps or start with numbers)
    markdown = markdown.replace(/^([A-Z][A-Z\s]+)$/gm, '# $1');
    markdown = markdown.replace(/^(\d+\.?\s+[A-Z][A-Za-z\s]+)$/gm, '## $1');
    
    // Detect and format bullet points
    markdown = markdown.replace(/^[\s]*[-•*]\s+(.+)$/gm, '- $1');
    markdown = markdown.replace(/^[\s]*\d+\.\s+(.+)$/gm, '1. $1');
    
    // Detect and format code blocks (lines that look like code)
    markdown = markdown.replace(/^([\s]*[a-zA-Z_][a-zA-Z0-9_]*\s*[=\(].*)$/gm, '`$1`');
    
    // Format URLs
    markdown = markdown.replace(/(https?:\/\/[^\s]+)/g, '[$1]($1)');
    
    // Format email addresses
    markdown = markdown.replace(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g, '[$1](mailto:$1)');
    
    // Clean up extra spaces
    markdown = markdown.replace(/[ \t]+$/gm, '');
    
    return markdown.trim();
}

module.exports = {
    pdfToMarkdown,
};
