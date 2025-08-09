# Auto Commit Extension

Automatically commits your code changes after a specified number of modifications with intelligent commit messages.

## Features

- **Automatic Commits**: Commits after 100 changes by default (configurable)
- **Smart Commit Messages**: Generates descriptive commit messages based on file changes
- **File Filtering**: Excludes common files like node_modules, logs, etc.
- **Status Bar Integration**: Shows current change count and status
- **Configurable**: Customize change threshold and exclude patterns

## Installation

1. Copy the extension files to your VS Code extensions folder
2. Install dependencies: `npm install`
3. Reload VS Code

## Commands

- **Enable Auto Commit**: Enable automatic commits
- **Disable Auto Commit**: Disable automatic commits  
- **Reset Change Counter**: Reset the current change count
- **Show Auto Commit Status**: Display current status

## Configuration

```json
{
  "autoCommit.changeThreshold": 100,
  "autoCommit.enabled": true,
  "autoCommit.excludePatterns": [
    "node_modules/**",
    ".git/**", 
    "*.log",
    "*.tmp"
  ]
}
```

## Usage

1. Open a project with Git initialized
2. The extension will automatically start tracking changes
3. After 50 changes (or your configured threshold), it will auto-commit
4. Monitor progress via the status bar item

## Example Commit Messages

- `Add: js files (3 added, 2 modified) - Auto-commit at 2024-01-15 14:30:25`
- `Update: css, html files (5 modified) - Auto-commit at 2024-01-15 15:45:12`
- `Refactor: multiple file types (2 renamed, 3 modified) - Auto-commit at 2024-01-15 16:20:08`