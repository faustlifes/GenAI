const https = require('https');
const { getData } = require('./utils');

// Suppress TLS warning for self-signed certificates
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

/**
 * Jira API Adaptor for retrieving ticket information, descriptions, and comments
 */
class JiraAdaptor {
    constructor(config = {}) {
        this.baseUrl = config.baseUrl || '';
        this.username = config.username || '';
        this.apiToken = config.apiToken || '';
        this.password = config.password || '';
        this.useApiToken = config.useApiToken !== undefined ? config.useApiToken : true;
    }

    /**
     * Creates authentication header for Jira API requests
     * @returns {string} Base64 encoded credentials
     */
    _getAuthHeader() {
        if (this.useApiToken && this.apiToken) {
            return Buffer.from(`${this.username}:${this.apiToken}`).toString('base64');
        } else if (this.password) {
            return Buffer.from(`${this.username}:${this.password}`).toString('base64');
        }
        throw new Error('No valid authentication credentials provided');
    }

    /**
     * Makes authenticated request to Jira API
     * @param {string} endpoint - API endpoint path
     * @param {object} options - Additional request options
     * @returns {Promise<object>} API response
     */
    async _makeRequest(endpoint, options = {}) {
        const url = `${this.baseUrl}/rest/api/3${endpoint}`;
        const auth = this._getAuthHeader();
        
        const requestOptions = {
            port: 443,
            method: options.method || 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'User-Agent': 'Jira-Adaptor/1.0',
                'Authorization': `Basic ${auth}`,
                ...options.headers
            }
        };

        return new Promise((resolve, reject) => {
            const req = https.request(url, requestOptions, (res) => {
                let data = '';
                res.on('data', chunk => {
                    data += chunk;
                });
                res.on('end', () => {
                    try {
                        const jsonData = JSON.parse(data);
                        if (res.statusCode >= 200 && res.statusCode < 300) {
                            resolve(jsonData);
                        } else {
                            reject(new Error(`Jira API Error: ${res.statusCode} - ${jsonData.errorMessages?.join(', ') || data}`));
                        }
                    } catch (error) {
                        reject(new Error(`Failed to parse response: ${data}`));
                    }
                });
            });

            req.on('error', (error) => {
                reject(new Error(`Request failed: ${error.message}`));
            });

            if (options.body) {
                req.write(JSON.stringify(options.body));
            }

            req.end();
        });
    }

    /**
     * Extracts ticket ID from various URL formats
     * @param {string} input - URL or ticket ID
     * @returns {string} Ticket ID
     */
    _extractTicketId(input) {
        if (!input) {
            throw new Error('No ticket identifier provided');
        }

        // If it's already a ticket ID (format: PROJECT-123)
        if (/^[A-Z]+-\d+$/.test(input)) {
            return input;
        }

        // Extract from URL patterns
        const urlPatterns = [
            /\/browse\/([A-Z]+-\d+)/,
            /\/issues\/([A-Z]+-\d+)/,
            /\/jira\/browse\/([A-Z]+-\d+)/,
            /\/secure\/IssueNavigator\.jspa\?id=([A-Z]+-\d+)/
        ];

        for (const pattern of urlPatterns) {
            const match = input.match(pattern);
            if (match) {
                return match[1];
            }
        }

        throw new Error(`Unable to extract ticket ID from: ${input}`);
    }

    /**
     * Gets ticket information by URL or ticket ID
     * @param {string} ticketIdentifier - URL or ticket ID (e.g., 'PROJ-123' or 'https://company.atlassian.net/browse/PROJ-123')
     * @returns {Promise<object>} Ticket information
     */
    async getTicket(ticketIdentifier) {
        try {
            const ticketId = this._extractTicketId(ticketIdentifier);
            const endpoint = `/issue/${ticketId}?expand=renderedFields`;
            
            const ticket = await this._makeRequest(endpoint);
            
            return {
                id: ticket.id,
                key: ticket.key,
                summary: ticket.fields.summary,
                description: ticket.fields.description,
                status: ticket.fields.status.name,
                priority: ticket.fields.priority?.name,
                assignee: ticket.fields.assignee?.displayName,
                reporter: ticket.fields.reporter?.displayName,
                created: ticket.fields.created,
                updated: ticket.fields.updated,
                issueType: ticket.fields.issuetype.name,
                project: ticket.fields.project.name,
                labels: ticket.fields.labels || [],
                components: ticket.fields.components?.map(c => c.name) || [],
                fixVersions: ticket.fields.fixVersions?.map(v => v.name) || [],
                customFields: this._extractCustomFields(ticket.fields)
            };
        } catch (error) {
            throw new Error(`Failed to get ticket ${ticketIdentifier}: ${error.message}`);
        }
    }

    /**
     * Gets ticket description in markdown format
     * @param {string} ticketIdentifier - URL or ticket ID
     * @returns {Promise<string>} Ticket description in markdown
     */
    async getTicketDescription(ticketIdentifier) {
        try {
            const ticketId = this._extractTicketId(ticketIdentifier);
            const endpoint = `/issue/${ticketId}?fields=description`;
            
            const ticket = await this._makeRequest(endpoint);
            
            if (!ticket.fields.description) {
                return 'No description available';
            }

            // Convert Jira markup to markdown
            return this._jiraToMarkdown(ticket.fields.description);
        } catch (error) {
            throw new Error(`Failed to get ticket description for ${ticketIdentifier}: ${error.message}`);
        }
    }

    /**
     * Gets all comments for a ticket
     * @param {string} ticketIdentifier - URL or ticket ID
     * @param {object} options - Additional options
     * @param {number} options.maxResults - Maximum number of comments to retrieve (default: 100)
     * @param {number} options.startAt - Starting index for pagination (default: 0)
     * @returns {Promise<Array>} Array of comments
     */
    async getTicketComments(ticketIdentifier, options = {}) {
        try {
            const ticketId = this._extractTicketId(ticketIdentifier);
            const maxResults = options.maxResults || 100;
            const startAt = options.startAt || 0;
            
            const endpoint = `/issue/${ticketId}/comment?maxResults=${maxResults}&startAt=${startAt}&expand=renderedBody`;
            
            const response = await this._makeRequest(endpoint);
            
            return response.comments.map(comment => ({
                id: comment.id,
                author: comment.author.displayName,
                authorEmail: comment.author.emailAddress,
                body: comment.body,
                bodyMarkdown: this._jiraToMarkdown(comment.body),
                created: comment.created,
                updated: comment.updated,
                updatedBy: comment.updateAuthor?.displayName
            }));
        } catch (error) {
            throw new Error(`Failed to get comments for ticket ${ticketIdentifier}: ${error.message}`);
        }
    }

    /**
     * Gets ticket description and comments in a combined format
     * @param {string} ticketIdentifier - URL or ticket ID
     * @param {object} options - Additional options
     * @returns {Promise<object>} Combined ticket information
     */
    async getTicketWithComments(ticketIdentifier, options = {}) {
        try {
            const [ticket, comments] = await Promise.all([
                this.getTicket(ticketIdentifier),
                this.getTicketComments(ticketIdentifier, options)
            ]);

            return {
                ...ticket,
                descriptionMarkdown: this._jiraToMarkdown(ticket.description),
                comments: comments
            };
        } catch (error) {
            throw new Error(`Failed to get ticket with comments for ${ticketIdentifier}: ${error.message}`);
        }
    }

    /**
     * Searches for tickets using JQL (Jira Query Language)
     * @param {string} jql - JQL query string
     * @param {object} options - Search options
     * @param {number} options.maxResults - Maximum number of results (default: 50)
     * @param {number} options.startAt - Starting index for pagination (default: 0)
     * @param {Array<string>} options.fields - Specific fields to retrieve
     * @returns {Promise<object>} Search results
     */
    async searchTickets(jql, options = {}) {
        try {
            const maxResults = options.maxResults || 50;
            const startAt = options.startAt || 0;
            const fields = options.fields || ['summary', 'status', 'assignee', 'created', 'updated'];
            
            const searchBody = {
                jql: jql,
                maxResults: maxResults,
                startAt: startAt,
                fields: fields
            };

            const response = await this._makeRequest('/search', {
                method: 'POST',
                body: searchBody
            });

            return {
                total: response.total,
                startAt: response.startAt,
                maxResults: response.maxResults,
                issues: response.issues.map(issue => ({
                    id: issue.id,
                    key: issue.key,
                    summary: issue.fields.summary,
                    status: issue.fields.status?.name,
                    assignee: issue.fields.assignee?.displayName,
                    created: issue.fields.created,
                    updated: issue.fields.updated
                }))
            };
        } catch (error) {
            throw new Error(`Failed to search tickets: ${error.message}`);
        }
    }

    /**
     * Extracts custom fields from ticket fields
     * @param {object} fields - Ticket fields object
     * @returns {object} Custom fields
     */
    _extractCustomFields(fields) {
        const customFields = {};
        const customFieldPattern = /^customfield_\d+$/;
        
        for (const [key, value] of Object.entries(fields)) {
            if (customFieldPattern.test(key) && value !== null && value !== undefined) {
                customFields[key] = value;
            }
        }
        
        return customFields;
    }

    /**
     * Converts Jira markup to markdown
     * @param {string} jiraText - Text with Jira markup
     * @returns {string} Markdown formatted text
     */
    _jiraToMarkdown(jiraText) {
        if (!jiraText) return '';
        
        return jiraText
            // Headers (must be at start of line) - process first
            .replace(/^h1\. (.*)$/gm, '# $1')
            .replace(/^h2\. (.*)$/gm, '## $1')
            .replace(/^h3\. (.*)$/gm, '### $1')
            .replace(/^h4\. (.*)$/gm, '#### $1')
            .replace(/^h5\. (.*)$/gm, '##### $1')
            .replace(/^h6\. (.*)$/gm, '###### $1')
            
            // Code blocks (process before other formatting)
            .replace(/\{code:([^}]*)\}([\s\S]*?)\{code\}/g, '```$1\n$2\n```')
            .replace(/\{code\}([\s\S]*?)\{code\}/g, '```\n$1\n```')
            
            // Inline code
            .replace(/\{\{([^}]+)\}\}/g, '`$1`')
            
            // Lists (must be at start of line)
            .replace(/^(\s*)\* (.*)$/gm, '$1- $2')
            .replace(/^(\s*)# (?!.*$)/gm, '$11. ')
            
            // Bold and italic (process after code blocks)
            .replace(/\*([^*\n]+)\*/g, '**$1**')
            .replace(/_([^_\n]+)_/g, '*$1*')
            
            // Links (process links with pipe first, then simple links)
            .replace(/\[([^\|\]]+)\|([^\]]+)\]/g, '[$1]($2)')
            
            // Line breaks
            .replace(/\n\n/g, '\n\n')
            .replace(/\n/g, '\n');
    }

    /**
     * Validates the adaptor configuration
     * @returns {boolean} True if configuration is valid
     */
    validateConfig() {
        if (!this.baseUrl) {
            throw new Error('Jira base URL is required');
        }
        if (!this.username) {
            throw new Error('Jira username is required');
        }
        if (!this.apiToken && !this.password) {
            throw new Error('Either API token or password is required');
        }
        return true;
    }
}

module.exports = JiraAdaptor;
