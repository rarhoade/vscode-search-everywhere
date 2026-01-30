import * as vscode from 'vscode';
import { SearchProvider } from './searchProvider';
import { SearchEverywhereItem, createFileItem } from '../ui/quickPickItem';
import { sortByFuzzyScore } from '../utils/fuzzyMatch';

export class FileSearchProvider implements SearchProvider {
  private fileCache: vscode.Uri[] = [];
  private workspaceRoot: string;
  private excludePatterns: string[];
  private disposables: vscode.Disposable[] = [];
  private cachePromise: Promise<void> | null = null;

  constructor() {
    this.workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || '';
    this.excludePatterns = this.getExcludePatterns();

    // Initial cache build
    this.cachePromise = this.buildCache();

    // Watch for file system changes
    const watcher = vscode.workspace.createFileSystemWatcher('**/*');
    this.disposables.push(
      watcher.onDidCreate(() => this.invalidateCache()),
      watcher.onDidDelete(() => this.invalidateCache()),
      watcher
    );

    // Watch for configuration changes
    this.disposables.push(
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('searchEverywhere.excludePatterns')) {
          this.excludePatterns = this.getExcludePatterns();
          this.invalidateCache();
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

  private async buildCache(): Promise<void> {
    const excludePattern = `{${this.excludePatterns.join(',')}}`;
    const files = await vscode.workspace.findFiles('**/*', excludePattern, 10000);
    this.fileCache = files;
  }

  private invalidateCache(): void {
    this.cachePromise = this.buildCache();
  }

  async search(
    query: string,
    token: vscode.CancellationToken,
    maxResults: number
  ): Promise<SearchEverywhereItem[]> {
    // Wait for cache if still building
    if (this.cachePromise) {
      await this.cachePromise;
    }

    if (token.isCancellationRequested) {
      return [];
    }

    if (!query) {
      // Return some recent files when no query
      return this.fileCache
        .slice(0, maxResults)
        .map((uri) => createFileItem(uri, this.workspaceRoot));
    }

    // Apply fuzzy matching
    const sorted = sortByFuzzyScore(
      this.fileCache,
      (uri) => uri.fsPath.split(/[/\\]/).pop() || uri.fsPath,
      query
    );

    return sorted.slice(0, maxResults).map((uri) => createFileItem(uri, this.workspaceRoot));
  }

  dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
