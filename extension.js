const vscode = require('vscode');
const simpleGit = require('simple-git');
const path = require('path');
const fs = require('fs');
const { minimatch } = require('minimatch');

let changeCounter = 0;
let isEnabled = true;
let git;
let statusBarItem;
let fileWatcher;

function activate(context) {
    console.log('Auto Commit Extension activated');
    
    // Initialize git
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
    if (!workspaceFolder) {
        vscode.window.showErrorMessage('No workspace folder found. Auto-commit requires a workspace.');
        return;
    }
    
    git = simpleGit(workspaceFolder.uri.fsPath);
    
    // Create status bar item
    statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    statusBarItem.command = 'autoCommit.showStatus';
    context.subscriptions.push(statusBarItem);
    updateStatusBar();
    
    // Load settings
    const config = vscode.workspace.getConfiguration('autoCommit');
    isEnabled = config.get('enabled', true);
    
    // Set up file system watcher
    setupFileWatcher(context);
    
    // Register commands
    registerCommands(context);
    
    vscode.window.showInformationMessage('Auto Commit Extension is now active!');
}

function setupFileWatcher(context) {
    const config = vscode.workspace.getConfiguration('autoCommit');
    const excludePatterns = config.get('excludePatterns', []);
    
    // Watch for file changes
    fileWatcher = vscode.workspace.createFileSystemWatcher('**/*');
    
    const handleFileChange = (uri) => {
        if (!isEnabled) return;
        
        const relativePath = vscode.workspace.asRelativePath(uri);
        
        // Check if file should be excluded
        const shouldExclude = excludePatterns.some(pattern => 
            minimatch(relativePath, pattern)
        );
        
        if (!shouldExclude) {
            incrementChangeCounter();
        }
    };
    
    fileWatcher.onDidChange(handleFileChange);
    fileWatcher.onDidCreate(handleFileChange);
    fileWatcher.onDidDelete(handleFileChange);
    
    context.subscriptions.push(fileWatcher);
}

function registerCommands(context) {
    // Enable command
    const enableCmd = vscode.commands.registerCommand('autoCommit.enable', () => {
        isEnabled = true;
        vscode.workspace.getConfiguration('autoCommit').update('enabled', true, true);
        updateStatusBar();
        vscode.window.showInformationMessage('Auto Commit enabled');
    });
    
    // Disable command
    const disableCmd = vscode.commands.registerCommand('autoCommit.disable', () => {
        isEnabled = false;
        vscode.workspace.getConfiguration('autoCommit').update('enabled', false, true);
        updateStatusBar();
        vscode.window.showInformationMessage('Auto Commit disabled');
    });
    
    // Reset counter command
    const resetCmd = vscode.commands.registerCommand('autoCommit.resetCounter', () => {
        changeCounter = 0;
        updateStatusBar();
        vscode.window.showInformationMessage('Change counter reset');
    });
    
    // Show status command
    const statusCmd = vscode.commands.registerCommand('autoCommit.showStatus', () => {
        const config = vscode.workspace.getConfiguration('autoCommit');
        const threshold = config.get('changeThreshold', 100);
        const status = isEnabled ? 'Enabled' : 'Disabled';
        
        vscode.window.showInformationMessage(
            `Auto Commit: ${status} | Changes: ${changeCounter}/${threshold}`
        );
    });
    
    context.subscriptions.push(enableCmd, disableCmd, resetCmd, statusCmd);
}

function incrementChangeCounter() {
    changeCounter++;
    updateStatusBar();
    
    const config = vscode.workspace.getConfiguration('autoCommit');
    const threshold = config.get('changeThreshold', 100);
    
    if (changeCounter >= threshold) {
        performAutoCommit();
    }
}

function updateStatusBar() {
    const config = vscode.workspace.getConfiguration('autoCommit');
    const threshold = config.get('changeThreshold', 100);
    const status = isEnabled ? '✓' : '✗';
    
    statusBarItem.text = `$(git-commit) ${status} ${changeCounter}/${threshold}`;
    statusBarItem.tooltip = `Auto Commit: ${isEnabled ? 'Enabled' : 'Disabled'} | Changes: ${changeCounter}/${threshold}`;
    statusBarItem.show();
}

async function performAutoCommit() {
    try {
        vscode.window.showInformationMessage('Auto-committing changes...');
        
        // Check if there are any changes to commit
        const status = await git.status();
        if (status.files.length === 0) {
            vscode.window.showInformationMessage('No changes to commit');
            changeCounter = 0;
            updateStatusBar();
            return;
        }
        
        // Stage all changes
        await git.add('.');
        
        // Generate commit message
        const commitMessage = await generateCommitMessage(status);
        
        // Commit changes
        await git.commit(commitMessage);
        
        // Reset counter
        changeCounter = 0;
        updateStatusBar();
        
        vscode.window.showInformationMessage(
            `Auto-commit successful: "${commitMessage}"`
        );
        
    } catch (error) {
        vscode.window.showErrorMessage(
            `Auto-commit failed: ${error.message}`
        );
    }
}

async function generateCommitMessage(status) {
    const files = status.files;
    const timestamp = new Date().toISOString().slice(0, 19).replace('T', ' ');
    
    // Categorize changes
    const added = files.filter(f => f.index === 'A' || f.working_dir === 'A').length;
    const modified = files.filter(f => f.index === 'M' || f.working_dir === 'M').length;
    const deleted = files.filter(f => f.index === 'D' || f.working_dir === 'D').length;
    const renamed = files.filter(f => f.index === 'R' || f.working_dir === 'R').length;
    
    // Analyze file types
    const fileTypes = new Set();
    files.forEach(file => {
        const ext = path.extname(file.path).slice(1).toLowerCase();
        if (ext) fileTypes.add(ext);
    });
    
    // Determine primary action
    let primaryAction = 'Update';
    if (added > modified && added > deleted) {
        primaryAction = 'Add';
    } else if (deleted > modified && deleted > added) {
        primaryAction = 'Remove';
    } else if (renamed > 0) {
        primaryAction = 'Refactor';
    }
    
    // Build commit message
    let message = `${primaryAction}: `;
    
    // Add file type context
    if (fileTypes.size > 0) {
        const typeArray = Array.from(fileTypes);
        if (typeArray.length === 1) {
            message += `${typeArray[0]} files`;
        } else if (typeArray.length <= 3) {
            message += `${typeArray.join(', ')} files`;
        } else {
            message += 'multiple file types';
        }
    } else {
        message += 'project files';
    }
    
    // Add change summary
    const changes = [];
    if (added > 0) changes.push(`${added} added`);
    if (modified > 0) changes.push(`${modified} modified`);
    if (deleted > 0) changes.push(`${deleted} deleted`);
    if (renamed > 0) changes.push(`${renamed} renamed`);
    
    if (changes.length > 0) {
        message += ` (${changes.join(', ')})`;
    }
    
    // Add auto-commit indicator
    message += ` - Auto-commit at ${timestamp}`;
    
    return message;
}

function deactivate() {
    if (statusBarItem) {
        statusBarItem.dispose();
    }
    if (fileWatcher) {
        fileWatcher.dispose();
    }
}

module.exports = {
    activate,
    deactivate
};