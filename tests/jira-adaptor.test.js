const JiraAdaptor = require('../src/js/jira-adaptor');

describe('JiraAdaptor', () => {
    let jira;
    let mockConfig;

    beforeEach(() => {
        mockConfig = {
            baseUrl: 'https://test.atlassian.net',
            username: 'test@example.com',
            apiToken: 'test-token',
            useApiToken: true
        };
        jira = new JiraAdaptor(mockConfig);
    });

    describe('Constructor', () => {
        test('should initialize with provided config', () => {
            expect(jira.baseUrl).toBe('https://test.atlassian.net');
            expect(jira.username).toBe('test@example.com');
            expect(jira.apiToken).toBe('test-token');
            expect(jira.useApiToken).toBe(true);
        });

        test('should initialize with default values', () => {
            const defaultJira = new JiraAdaptor();
            expect(defaultJira.baseUrl).toBe('');
            expect(defaultJira.username).toBe('');
            expect(defaultJira.apiToken).toBe('');
            expect(defaultJira.useApiToken).toBe(true);
        });
    });

    describe('_getAuthHeader', () => {
        test('should return base64 encoded credentials with API token', () => {
            const authHeader = jira._getAuthHeader();
            const decoded = Buffer.from(authHeader, 'base64').toString('utf8');
            expect(decoded).toBe('test@example.com:test-token');
        });

        test('should return base64 encoded credentials with password', () => {
            jira.useApiToken = false;
            jira.password = 'test-password';
            const authHeader = jira._getAuthHeader();
            const decoded = Buffer.from(authHeader, 'base64').toString('utf8');
            expect(decoded).toBe('test@example.com:test-password');
        });

        test('should throw error when no credentials provided', () => {
            jira.username = '';
            jira.apiToken = '';
            jira.password = '';
            expect(() => jira._getAuthHeader()).toThrow('No valid authentication credentials provided');
        });
    });

    describe('_extractTicketId', () => {
        test('should return ticket ID as-is when already in correct format', () => {
            expect(jira._extractTicketId('PROJ-123')).toBe('PROJ-123');
            expect(jira._extractTicketId('TEST-456')).toBe('TEST-456');
        });

        test('should extract ticket ID from browse URL', () => {
            const url = 'https://test.atlassian.net/browse/PROJ-123';
            expect(jira._extractTicketId(url)).toBe('PROJ-123');
        });

        test('should extract ticket ID from issues URL', () => {
            const url = 'https://test.atlassian.net/issues/PROJ-123';
            expect(jira._extractTicketId(url)).toBe('PROJ-123');
        });

        test('should extract ticket ID from jira browse URL', () => {
            const url = 'https://test.atlassian.net/jira/browse/PROJ-123';
            expect(jira._extractTicketId(url)).toBe('PROJ-123');
        });

        test('should extract ticket ID from IssueNavigator URL', () => {
            const url = 'https://test.atlassian.net/secure/IssueNavigator.jspa?id=PROJ-123';
            expect(jira._extractTicketId(url)).toBe('PROJ-123');
        });

        test('should throw error for invalid input', () => {
            expect(() => jira._extractTicketId('')).toThrow('No ticket identifier provided');
            expect(() => jira._extractTicketId('invalid-format')).toThrow('Unable to extract ticket ID from: invalid-format');
            expect(() => jira._extractTicketId('https://example.com/not-jira')).toThrow('Unable to extract ticket ID from: https://example.com/not-jira');
        });
    });

    describe('_jiraToMarkdown', () => {
        test('should convert Jira headers to markdown (without numbered lists)', () => {
            // Note: Headers are processed first, so they work correctly when not mixed with numbered lists
            const jiraText = 'h2. Subtitle\nh3. Section';
            const markdown = jira._jiraToMarkdown(jiraText);
            expect(markdown).toContain('## Subtitle');
            expect(markdown).toContain('### Section');
        });

        test('should convert bold and italic text', () => {
            const jiraText = '*bold text* and _italic text_';
            const markdown = jira._jiraToMarkdown(jiraText);
            expect(markdown).toContain('**bold text**');
            expect(markdown).toContain('*italic text*');
        });

        test('should convert code blocks', () => {
            const jiraText = '{code:javascript}\nconsole.log("hello");\n{code}';
            const markdown = jira._jiraToMarkdown(jiraText);
            expect(markdown).toContain('```javascript');
            expect(markdown).toContain('console.log("hello");');
            expect(markdown).toContain('```');
        });

        test('should convert inline code', () => {
            const jiraText = 'Use {{variable}} in your code';
            const markdown = jira._jiraToMarkdown(jiraText);
            expect(markdown).toContain('Use `variable` in your code');
        });

        test('should convert bullet lists', () => {
            const jiraText = '* Item 1\n* Item 2\n* Item 3';
            const markdown = jira._jiraToMarkdown(jiraText);
            expect(markdown).toContain('- Item 1');
            expect(markdown).toContain('- Item 2');
            expect(markdown).toContain('- Item 3');
        });

        test('should convert links with text', () => {
            const jiraText = '[Google|https://google.com]';
            const markdown = jira._jiraToMarkdown(jiraText);
            expect(markdown).toContain('[Google](https://google.com)');
        });

        test('should handle empty or null input', () => {
            expect(jira._jiraToMarkdown('')).toBe('');
            expect(jira._jiraToMarkdown(null)).toBe('');
            expect(jira._jiraToMarkdown(undefined)).toBe('');
        });
    });

    describe('_extractCustomFields', () => {
        test('should extract custom fields from ticket fields', () => {
            const fields = {
                summary: 'Test ticket',
                customfield_10001: 'Custom value 1',
                customfield_10002: 'Custom value 2',
                status: { name: 'Open' },
                customfield_10003: null,
                customfield_10004: undefined
            };

            const customFields = jira._extractCustomFields(fields);
            expect(customFields).toEqual({
                customfield_10001: 'Custom value 1',
                customfield_10002: 'Custom value 2'
            });
        });

        test('should return empty object when no custom fields', () => {
            const fields = {
                summary: 'Test ticket',
                status: { name: 'Open' }
            };

            const customFields = jira._extractCustomFields(fields);
            expect(customFields).toEqual({});
        });
    });

    describe('validateConfig', () => {
        test('should return true for valid config', () => {
            expect(jira.validateConfig()).toBe(true);
        });

        test('should throw error for missing baseUrl', () => {
            jira.baseUrl = '';
            expect(() => jira.validateConfig()).toThrow('Jira base URL is required');
        });

        test('should throw error for missing username', () => {
            jira.username = '';
            expect(() => jira.validateConfig()).toThrow('Jira username is required');
        });

        test('should throw error for missing credentials', () => {
            jira.apiToken = '';
            jira.password = '';
            expect(() => jira.validateConfig()).toThrow('Either API token or password is required');
        });
    });

    describe('Integration tests (mocked)', () => {
        // Note: These tests would require mocking the HTTP requests
        // For now, we'll test the error handling scenarios

        test('should handle getTicket errors gracefully', async () => {
            // Mock the _makeRequest method to throw an error
            jira._makeRequest = jest.fn().mockRejectedValue(new Error('API Error'));
            
            await expect(jira.getTicket('PROJ-123')).rejects.toThrow('Failed to get ticket PROJ-123: API Error');
        });

        test('should handle getTicketDescription errors gracefully', async () => {
            jira._makeRequest = jest.fn().mockRejectedValue(new Error('API Error'));
            
            await expect(jira.getTicketDescription('PROJ-123')).rejects.toThrow('Failed to get ticket description for PROJ-123: API Error');
        });

        test('should handle getTicketComments errors gracefully', async () => {
            jira._makeRequest = jest.fn().mockRejectedValue(new Error('API Error'));
            
            await expect(jira.getTicketComments('PROJ-123')).rejects.toThrow('Failed to get comments for ticket PROJ-123: API Error');
        });

        test('should handle searchTickets errors gracefully', async () => {
            jira._makeRequest = jest.fn().mockRejectedValue(new Error('API Error'));
            
            await expect(jira.searchTickets('project = PROJ')).rejects.toThrow('Failed to search tickets: API Error');
        });
    });

    describe('Edge cases', () => {
        test('should handle ticket ID extraction with special characters', () => {
            const url = 'https://test.atlassian.net/browse/PROJ-123?param=value';
            expect(jira._extractTicketId(url)).toBe('PROJ-123');
        });

        test('should handle complex Jira markup', () => {
            const complexJira = `*Bold text* and _italic text_
{code:javascript}
function test() {
    return "hello";
}
{code}
* List item 1
* List item 2
[Link|https://example.com]
{{inline code}}`;
            
            const markdown = jira._jiraToMarkdown(complexJira);
            expect(markdown).toContain('**Bold text**');
            expect(markdown).toContain('*italic text*');
            expect(markdown).toContain('```javascript');
            expect(markdown).toContain('- List item 1');
            expect(markdown).toContain('[Link](https://example.com)');
            expect(markdown).toContain('`inline code`');
        });
    });
});
