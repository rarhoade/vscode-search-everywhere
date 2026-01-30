import * as vscode from 'vscode';
import { SearchProvider } from './searchProvider';
import { SearchEverywhereItem, createTextItem } from '../ui/quickPickItem';

interface TextSearchResult {
  uri: vscode.Uri;
  lineNumber: number;
  lineText: string;
}

export class TextSearchProvider implements SearchProvider {
  private workspaceRoot: string;
  private excludePatterns: string[];
  private disposables: vscode.Disposable[] = [];

  constructor() {
    this.workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || '';
    this.excludePatterns = this.getExcludePatterns();

    // Watch for configuration changes
    this.disposables.push(
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('searchEverywhere.excludePatterns')) {
          this.excludePatterns = this.getExcludePatterns();
        }
      })
    );
  }

  private getExcludePatterns(): string[] {
    const config = vscode.workspace.getConfiguration('searchEverywhere');
    return config.get<string[]>('excludePatterns') || [
      '**/node_modules/**',
      '**/dist/**',
      '**/.git/**',
    ];
  }

  async search(
    query: string,
    token: vscode.CancellationToken,
    maxResults: number
  ): Promise<SearchEverywhereItem[]> {
    // Require minimum 3 characters for text search
    if (!query || query.length < 3) {
      return [];
    }

    if (token.isCancellationRequested) {
      return [];
    }

    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
    if (!workspaceFolder) {
      return [];
    }

    try {
      // Use the workspace search API through executeCommand
      const searchResults = await this.executeTextSearch(query, workspaceFolder, maxResults, token);
      return searchResults.map((result) =>
        createTextItem(
          result.uri,
          new vscode.Range(result.lineNumber, 0, result.lineNumber, result.lineText.length),
          result.lineText,
          this.workspaceRoot
        )
      );
    } catch {
      // Search cancelled or failed
      return [];
    }
  }

  private async executeTextSearch(
    query: string,
    workspaceFolder: vscode.WorkspaceFolder,
    maxResults: number,
    token: vscode.CancellationToken
  ): Promise<TextSearchResult[]> {
    const results: TextSearchResult[] = [];
    const excludePattern = `{${this.excludePatterns.join(',')}}`;

    // Find all files first
    const files = await vscode.workspace.findFiles(
      '**/*',
      excludePattern,
      1000 // Limit files to search
    );

    if (token.isCancellationRequested) {
      return [];
    }

    // Search through files for the query
    const searchPattern = query.toLowerCase();

    for (const fileUri of files) {
      if (token.isCancellationRequested || results.length >= maxResults) {
        break;
      }

      try {
        const document = await vscode.workspace.openTextDocument(fileUri);
        const text = document.getText();
        const lines = text.split('\n');

        for (let i = 0; i < lines.length; i++) {
          if (results.length >= maxResults) {
            break;
          }

          if (lines[i].toLowerCase().includes(searchPattern)) {
            results.push({
              uri: fileUri,
              lineNumber: i,
              lineText: lines[i],
            });
          }
        }
      } catch {
        // Skip files that can't be opened
        continue;
      }
    }

    return results;
  }

  dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
