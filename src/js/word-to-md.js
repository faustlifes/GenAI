const mammoth = require('mammoth');
const TurndownService = require('turndown');
const fileOp = require('./file-op');

/**
 * Converts a .docx file to Markdown.
 * @param {string} docxPath - Path to the docx file
 * @returns {Promise<string>} - Markdown result
 */
async function wordToMarkdown(docxPath) {
    try {
        const buffer = fileOp.getFile(docxPath, 'binary');
        if (!buffer) throw new Error('Could not read docx file');
        const { value: html } = await mammoth.convertToHtml({ buffer });
        const turndownService = new TurndownService({
            headingStyle: 'atx',
            codeBlockStyle: 'fenced',
            bulletListMarker: '-',
        });
        turndownService.addRule('tableSupport', {
            filter: 'table',
            replacement: function(content, node) {
                let md = '';
                // Header
                const rows = Array.from(node.querySelectorAll('tr'));
                if (rows.length === 0) return '';
                const headerCells = rows[0].querySelectorAll('th, td');
                md += '| ' + Array.from(headerCells).map(cell => cell.textContent.trim()).join(' | ') + ' |\n';
                md += '| ' + Array.from(headerCells).map(_ => '---').join(' | ') + ' |\n';
                // Data rows
                for (let i = 1; i < rows.length; i++) {
                    const cells = rows[i].querySelectorAll('td');
                    md += '| ' + Array.from(cells).map(cell => cell.textContent.trim()).join(' | ') + ' |\n';
                }
                return md;
            }
        });
        return turndownService.turndown(html);
    } catch (err) {
        console.error("Conversion error:", err);
        throw err;
    }
}

module.exports = {
    wordToMarkdown,
};
