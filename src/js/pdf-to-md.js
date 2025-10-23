const pdfParse = require('pdf-parse');
const fileOp = require('./file-op');

/**
 * Converts a PDF file to Markdown.
 * @param {string} pdfPath - Path to the PDF file
 * @returns {Promise<string>} - Markdown result
 */
async function pdfToMarkdown(pdfPath) {
    try {
        const buffer = fileOp.getFile(pdfPath, 'binary');
        if (!buffer) throw new Error('Could not read PDF file');
        
        const data = await pdfParse(buffer);
        
        // Convert the extracted text to markdown
        let markdown = data.text;
        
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
