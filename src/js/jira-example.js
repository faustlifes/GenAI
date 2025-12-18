const JiraAdaptor = require('./jira-adaptor');
const fs = require('fs');
const path = require('path');

/**
 * Example usage of JiraAdaptor
 * This file demonstrates how to use the Jira adaptor to retrieve ticket information
 */

async function main() {
    process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
    try {
        // Load configuration
        const configPath = path.join(__dirname, '../../res/config.json');
        const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        
        // Initialize Jira adaptor
        const jira = new JiraAdaptor(config.jira);
        
        // Validate configuration
        jira.validateConfig();
        console.log('✅ Jira configuration is valid');
        
        // Example 1: Get ticket by ID
        console.log('\n📋 Example 1: Get ticket by ID');
        try {
            const ticketId = 'MLN-734'; // Replace with actual ticket ID
            const ticket = await jira.getTicket(ticketId);
            console.log(`Ticket: ${ticket.key}`);
            console.log(`Summary: ${ticket.summary}`);
            console.log(`Status: ${ticket.status}`);
            console.log(`Assignee: ${ticket.assignee || 'Unassigned'}`);
        } catch (error) {
            console.log(`❌ Error getting ticket: ${error.message}`);
        }
     /*   
        // Example 2: Get ticket by URL
        console.log('\n🔗 Example 2: Get ticket by URL');
        try {
            const ticketUrl = `${config.jira.baseUrl}/browse/${config.jira.taskId}`;
            const ticket = await jira.getTicket(ticketUrl);
            console.log(`Ticket: ${ticket.key}`);
            console.log(`Summary: ${ticket.summary}`);
        } catch (error) {
            console.log(`❌ Error getting ticket from URL: ${error.message}`);
        }
        
        // Example 3: Get ticket description
        console.log('\n📝 Example 3: Get ticket description');
        try {
            const ticketId = config.jira.taskId;
            const description = await jira.getTicketDescription(ticketId);
            console.log('Description (Markdown):');
            console.log(description);
        } catch (error) {
            console.log(`❌ Error getting description: ${error.message}`);
        }
        
        // Example 4: Get ticket comments
        console.log('\n💬 Example 4: Get ticket comments');
        try {
            const ticketId = config.jira.taskId;
            const comments = await jira.getTicketComments(ticketId, { maxResults: 5 });
            console.log(`Found ${comments.length} comments:`);
            comments.forEach((comment, index) => {
                console.log(`\nComment ${index + 1}:`);
                console.log(`Author: ${comment.author}`);
                console.log(`Date: ${comment.created}`);
                console.log(`Body: ${comment.bodyMarkdown.substring(0, 100)}...`);
            });
        } catch (error) {
            console.log(`❌ Error getting comments: ${error.message}`);
        }
        
        // Example 5: Get ticket with all information
        console.log('\n📊 Example 5: Get complete ticket information');
        try {
            const ticketId = config.jira.taskId;
            const ticketWithComments = await jira.getTicketWithComments(ticketId);
            console.log(`Ticket: ${ticketWithComments.key}`);
            console.log(`Summary: ${ticketWithComments.summary}`);
            console.log(`Status: ${ticketWithComments.status}`);
            console.log(`Description: ${ticketWithComments.descriptionMarkdown.substring(0, 100)}...`);
            console.log(`Comments: ${ticketWithComments.comments.length}`);
        } catch (error) {
            console.log(`❌ Error getting complete ticket info: ${error.message}`);
        }
        
        // Example 6: Search tickets using JQL
        console.log('\n🔍 Example 6: Search tickets using JQL');
        try {
            const jql = 'project = PROJ AND status = "In Progress"';
            const searchResults = await jira.searchTickets(jql, { maxResults: 10 });
            console.log(`Found ${searchResults.total} tickets matching JQL: ${jql}`);
            searchResults.issues.forEach(issue => {
                console.log(`- ${issue.key}: ${issue.summary} (${issue.status})`);
            });
        } catch (error) {
            console.log(`❌ Error searching tickets: ${error.message}`);
        }
        
    } catch (error) {
        console.error('❌ Configuration error:', error.message);
        console.log('\n📋 Setup Instructions:');
        console.log('1. Update res/config.json with your Jira credentials:');
        console.log('   - baseUrl: Your Jira instance URL (e.g., https://company.atlassian.net)');
        console.log('   - username: Your Jira username/email');
        console.log('   - apiToken: Your Jira API token (recommended) or password');
        console.log('   - useApiToken: true for API token, false for password');
        console.log('\n2. Get your API token from: https://id.atlassian.com/manage-profile/security/api-tokens');
        console.log('\n3. Replace PROJ-123 with actual ticket IDs in your Jira instance');
    }*/
}

// Run the example
if (require.main === module) {
    main();
}

module.exports = { main };
