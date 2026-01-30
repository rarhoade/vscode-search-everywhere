# Search Everywhere

A VS Code extension that replicates IntelliJ's "Search Everywhere" feature - a unified search interface that searches across files, symbols, commands, and text.

## Features

- **Unified Search**: Search across multiple categories from a single interface
- **Category Prefixes**: Filter by category using IntelliJ-style prefixes
  - `/` - Files only
  - `@` - Symbols only
  - `>` - Commands only
  - `#` - Text search (full-text search across files)
- **Fuzzy Matching**: Smart fuzzy matching with scoring for relevant results
- **Live Results**: Debounced search with parallel provider execution

## Usage

1. Press `Ctrl+Shift+E` (or `Cmd+Shift+E` on Mac) to open Search Everywhere
2. Start typing to search across all categories
3. Use prefixes to filter results:
   - Type `/main` to search for files containing "main"
   - Type `@getData` to search for symbols named "getData"
   - Type `>format` to search for commands containing "format"
   - Type `#TODO` to search for text containing "TODO"

## Double-Shift Keybinding (IntelliJ-style)

VS Code doesn't natively support double-tap keybindings. To get the IntelliJ-style double-shift behavior, add this to your `keybindings.json`:

```json
{
  "key": "shift shift",
  "command": "searchEverywhere.open"
}
```

Note: This requires a VS Code extension that supports double-tap keybindings, or you can use a keyboard macro tool.

Alternatively, you can rebind to any key combination you prefer:

```json
{
  "key": "ctrl+shift+p",
  "command": "searchEverywhere.open"
}
```

## Configuration

Configure the extension through VS Code settings:

```json
{
  "searchEverywhere.excludePatterns": [
    "**/node_modules/**",
    "**/dist/**",
    "**/.git/**"
  ],
  "searchEverywhere.maxResults": 50,
  "searchEverywhere.debounceMs": 150
}
```

### Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `searchEverywhere.excludePatterns` | `["**/node_modules/**", "**/dist/**", "**/.git/**"]` | Glob patterns to exclude from search |
| `searchEverywhere.maxResults` | `50` | Maximum number of results per category |
| `searchEverywhere.debounceMs` | `150` | Debounce delay in milliseconds |

## Development

### Building

```bash
npm install
npm run compile
```

### Debugging

1. Open this folder in VS Code
2. Press F5 to launch the Extension Development Host
3. Test the extension in the new VS Code window

## License

MIT
