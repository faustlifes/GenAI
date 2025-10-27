# Jira API Adaptor

A Node.js adaptor for connecting to corporate Jira instances and retrieving ticket information, descriptions, and comments.

## Features

- ✅ Authenticate with Jira using API tokens or passwords
- ✅ Get ticket information by URL or ticket ID
- ✅ Retrieve ticket descriptions
- ✅ Fetch ticket comments with pagination
- ✅ Search tickets using JQL (Jira Query Language)
- ✅ Convert Jira markup to Markdown format
- ✅ Extract custom fields from tickets

## Installation

The adaptor is already included in this project. No additional installation required.

## Configuration

### 1. Update `res/config.json`

Add your Jira credentials to the configuration file:

```json
{
  "jira": {
    "baseUrl": "https://your-company.atlassian.net",
    "username": "your-email@company.com",
    "apiToken": "your-api-token-here",
    "useApiToken": true
  }
}
```

### 2. Get Your Jira API Token

1. Go to: https://id.atlassian.com/manage-profile/security/api-tokens
2. Click "Create API token"
3. Give it a name (e.g., "Node.js Adaptor")
4. Copy the token and add it to your config.json

### 3. Alternative: Use Password Authentication

If you prefer to use a password instead of an API token:

```json
{
  "jira": {
    "baseUrl": "https://your-company.atlassian.net",
    "username": "your-email@company.com",
    "password": "your-password",
    "useApiToken": false
  }
}
```

**Note:** API tokens are recommended over passwords for security reasons.

## Usage

### Basic Example

```javascript
const JiraAdaptor = require('./src/js/jira-adaptor');
const fs = require('fs');

// Load configuration
const config = JSON.parse(fs.readFileSync('res/config.json', 'utf8'));

// Initialize adaptor
const jira = new JiraAdaptor(config.jira);

// Validate configuration
jira.validateConfig();
```

### Get Ticket Information

```javascript
// Get ticket by ID
const ticket = await jira.getTicket('PROJ-123');
console.log(ticket.summary);
console.log(ticket.status);
console.log(ticket.assignee);

// Get ticket by URL
const ticket2 = await jira.getTicket('https://company.atlassian.net/browse/PROJ-123');
```

### Get Ticket Description

```javascript
// Get description in Markdown format
const description = await jira.getTicketDescription('PROJ-123');
console.log(description);
```

### Get Ticket Comments

```javascript
// Get all comments
const comments = await jira.getTicketComments('PROJ-123');

comments.forEach(comment => {
  console.log(`${comment.author}: ${comment.body}`);
  console.log(`Created: ${comment.created}`);
});

// Get comments with pagination
const recentComments = await jira.getTicketComments('PROJ-123', {
  maxResults: 10,
  startAt: 0
});
```

### Get Complete Ticket Information

```javascript
// Get ticket with description and comments
const fullTicket = await jira.getTicketWithComments('PROJ-123');

console.log(`Ticket: ${fullTicket.key}`);
console.log(`Summary: ${fullTicket.summary}`);
console.log(`Status: ${fullTicket.status}`);
console.log(`Description: ${fullTicket.descriptionMarkdown}`);
console.log(`Comments: ${fullTicket.comments.length}`);
```

### Search Tickets with JQL

```javascript
// Search for tickets
const results = await jira.searchTickets('project = PROJ AND status = "In Progress"', {
  maxResults: 50,
  startAt: 0
});

console.log(`Found ${results.total} tickets`);
results.issues.forEach(issue => {
  console.log(`${issue.key}: ${issue.summary}`);
});
```

## API Reference

### Constructor

```javascript
new JiraAdaptor(config)
```

**Parameters:**
- `config.baseUrl` (string) - Jira instance URL
- `config.username` (string) - Your Jira username/email
- `config.apiToken` (string) - API token (if using token auth)
- `config.password` (string) - Password (if using password auth)
- `config.useApiToken` (boolean) - Whether to use API token (default: true)

### Methods

#### `getTicket(ticketIdentifier)`

Get complete ticket information.

**Parameters:**
- `ticketIdentifier` (string) - Ticket ID (e.g., 'PROJ-123') or URL

**Returns:** Promise<object> - Ticket information including:
- `id`, `key`, `summary`, `description`
- `status`, `priority`, `assignee`, `reporter`
- `created`, `updated`, `issueType`, `project`
- `labels`, `components`, `fixVersions`
- `customFields`

#### `getTicketDescription(ticketIdentifier)`

Get ticket description in Markdown format.

**Parameters:**
- `ticketIdentifier` (string) - Ticket ID or URL

**Returns:** Promise<string> - Description in Markdown

#### `getTicketComments(ticketIdentifier, options)`

Get all comments for a ticket.

**Parameters:**
- `ticketIdentifier` (string) - Ticket ID or URL
- `options.maxResults` (number) - Maximum results (default: 100)
- `options.startAt` (number) - Starting index (default: 0)

**Returns:** Promise<Array> - Array of comment objects

#### `getTicketWithComments(ticketIdentifier, options)`

Get ticket with description and comments combined.

**Parameters:**
- `ticketIdentifier` (string) - Ticket ID or URL
- `options` (object) - Options for comment pagination

**Returns:** Promise<object> - Complete ticket information with comments

#### `searchTickets(jql, options)`

Search for tickets using JQL.

**Parameters:**
- `jql` (string) - JQL query string
- `options.maxResults` (number) - Maximum results (default: 50)
- `options.startAt` (number) - Starting index (default: 0)
- `options.fields` (Array<string>) - Fields to retrieve

**Returns:** Promise<object> - Search results with `total`, `issues` array

#### `validateConfig()`

Validates the adaptor configuration.

**Returns:** boolean - True if valid, throws error otherwise

## Supported URL Formats

The adaptor can extract ticket IDs from various URL formats:

- `https://company.atlassian.net/browse/PROJ-123`
- `https://company.atlassian.net/issues/PROJ-123`
- `https://company.atlassian.net/jira/browse/PROJ-123`
- `https://company.atlassian.net/secure/IssueNavigator.jspa?id=PROJ-123`
- Or just the ticket ID: `PROJ-123`

## Jira to Markdown Conversion

The adaptor automatically converts Jira markup to Markdown:

| Jira Markup | Markdown |
|-------------|----------|
| `h1. Title` | `# Title` |
| `h2. Title` | `## Title` |
| `*bold*` | `**bold**` |
| `_italic_` | `*italic*` |
| `{{code}}` | `` `code` `` |
| `{code}...{code}` | ` ```...``` ` |
| `* item` | `- item` |
| `[text\|url]` | `[text](url)` |

## Error Handling

All methods throw descriptive errors if something goes wrong:

```javascript
try {
  const ticket = await jira.getTicket('INVALID');
} catch (error) {
  console.error('Error:', error.message);
}
```

## Example Script

See `src/js/jira-example.js` for a complete working example.

To run the example:

```bash
node src/js/jira-example.js
```

## Testing

Run the tests:

```bash
npm test -- tests/jira-adaptor.test.js
```

## Troubleshooting

### Authentication Errors

- Make sure your API token is valid
- Check that your username is correct
- Verify your Jira base URL is correct

### Connection Errors

- Check your network connection
- Verify you can access your Jira instance from your network
- Check if there are any firewall restrictions

### Ticket Not Found

- Verify the ticket ID exists
- Check that you have permission to view the ticket
- Make sure the project key is correct

## License

MIT
