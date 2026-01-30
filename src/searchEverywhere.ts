import * as vscode from 'vscode';
import { SearchEverywhereQuickPick } from './ui/quickPick';
import { SearchEverywhereItem } from './ui/quickPickItem';
import { FileSearchProvider } from './search/fileSearch';
import { SymbolSearchProvider } from './search/symbolSearch';
import { CommandSearchProvider } from './search/commandSearch';
import { TextSearchProvider } from './search/textSearch';
import { debounce } from './utils/debounce';

type SearchMode = 'all' | 'files' | 'symbols' | 'commands' | 'text';

interface ParsedQuery {
  mode: SearchMode;
  query: string;
}

export class SearchEverywhere {
  private quickPick: SearchEverywhereQuickPick | null = null;
  private fileProvider: FileSearchProvider;
  private symbolProvider: SymbolSearchProvider;
  private commandProvider: CommandSearchProvider;
  private textProvider: TextSearchProvider;
  private cancellationTokenSource: vscode.CancellationTokenSource | null = null;
  private debounceMs: number;
  private maxResults: number;

  constructor() {
    this.fileProvider = new FileSearchProvider();
    this.symbolProvider = new SymbolSearchProvider();
    this.commandProvider = new CommandSearchProvider();
    this.textProvider = new TextSearchProvider();

    const config = vscode.workspace.getConfiguration('searchEverywhere');
    this.debounceMs = config.get<number>('debounceMs') || 150;
    this.maxResults = config.get<number>('maxResults') || 50;
  }

  open(): void {
    if (this.quickPick) {
      this.quickPick.dispose();
    }

    const debouncedSearch = debounce((value: string) => this.performSearch(value), this.debounceMs);

    this.quickPick = new SearchEverywhereQuickPick({
      placeholder: 'Search files, symbols, commands, text... (/ files, @ symbols, > commands, # text)',
      onDidChangeValue: (value: string) => {
        this.quickPick?.setBusy(true);
        debouncedSearch(value);
      },
      onDidAccept: (item: SearchEverywhereItem | undefined) => {
        if (item) {
          this.handleSelection(item);
        }
        this.quickPick?.hide();
      },
      onDidHide: () => {
        this.cancelSearch();
        this.quickPick?.dispose();
        this.quickPick = null;
      },
    });

    this.quickPick.show();

    // Perform initial search with empty query to show some results
    this.performSearch('');
  }

  private parseQuery(input: string): ParsedQuery {
    const trimmed = input.trim();

    if (trimmed.startsWith('/')) {
      return { mode: 'files', query: trimmed.slice(1).trim() };
    }
    if (trimmed.startsWith('@')) {
      return { mode: 'symbols', query: trimmed.slice(1).trim() };
    }
    if (trimmed.startsWith('>')) {
      return { mode: 'commands', query: trimmed.slice(1).trim() };
    }
    if (trimmed.startsWith('#')) {
      return { mode: 'text', query: trimmed.slice(1).trim() };
    }

    return { mode: 'all', query: trimmed };
  }

  private async performSearch(input: string): Promise<void> {
    // Cancel previous search
    this.cancelSearch();

    this.cancellationTokenSource = new vscode.CancellationTokenSource();
    const token = this.cancellationTokenSource.token;

    const { mode, query } = this.parseQuery(input);

    try {
      const results = await this.executeSearch(mode, query, token);

      if (token.isCancellationRequested) {
        return;
      }

      // Show separators only in 'all' mode
      this.quickPick?.setItems(results, mode === 'all');
    } catch {
      // Search failed or was cancelled
    } finally {
      this.quickPick?.setBusy(false);
    }
  }

  private async executeSearch(
    mode: SearchMode,
    query: string,
    token: vscode.CancellationToken
  ): Promise<SearchEverywhereItem[]> {
    const maxPerCategory = mode === 'all' ? Math.floor(this.maxResults / 4) : this.maxResults;

    switch (mode) {
      case 'files':
        return this.fileProvider.search(query, token, this.maxResults);

      case 'symbols':
        return this.symbolProvider.search(query, token, this.maxResults);

      case 'commands':
        return this.commandProvider.search(query, token, this.maxResults);

      case 'text':
        return this.textProvider.search(query, token, this.maxResults);

      case 'all': {
        // Search all providers in parallel
        const [files, symbols, commands, text] = await Promise.all([
          this.fileProvider.search(query, token, maxPerCategory),
          this.symbolProvider.search(query, token, maxPerCategory),
          this.commandProvider.search(query, token, maxPerCategory),
          this.textProvider.search(query, token, maxPerCategory),
        ]);

        return [...files, ...symbols, ...commands, ...text];
      }
    }
  }

  private async handleSelection(item: SearchEverywhereItem): Promise<void> {
    switch (item.data.type) {
      case 'file': {
        const doc = await vscode.workspace.openTextDocument(item.data.uri);
        await vscode.window.showTextDocument(doc);
        break;
      }

      case 'symbol': {
        const doc = await vscode.workspace.openTextDocument(item.data.location.uri);
        const editor = await vscode.window.showTextDocument(doc);
        editor.selection = new vscode.Selection(
          item.data.location.range.start,
          item.data.location.range.start
        );
        editor.revealRange(item.data.location.range, vscode.TextEditorRevealType.InCenter);
        break;
      }

      case 'command': {
        await vscode.commands.executeCommand(item.data.commandId);
        break;
      }

      case 'text': {
        const doc = await vscode.workspace.openTextDocument(item.data.uri);
        const editor = await vscode.window.showTextDocument(doc);
        editor.selection = new vscode.Selection(item.data.range.start, item.data.range.end);
        editor.revealRange(item.data.range, vscode.TextEditorRevealType.InCenter);
        break;
      }
    }
  }

  private cancelSearch(): void {
    if (this.cancellationTokenSource) {
      this.cancellationTokenSource.cancel();
      this.cancellationTokenSource.dispose();
      this.cancellationTokenSource = null;
    }
  }

  dispose(): void {
    this.cancelSearch();
    this.quickPick?.dispose();
    this.fileProvider.dispose();
    this.symbolProvider.dispose();
    this.commandProvider.dispose();
    this.textProvider.dispose();
  }
}
