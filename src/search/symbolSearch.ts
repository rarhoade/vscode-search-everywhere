import * as vscode from 'vscode';
import { SearchProvider } from './searchProvider';
import { SearchEverywhereItem, createSymbolItem } from '../ui/quickPickItem';
import { fuzzyMatch } from '../utils/fuzzyMatch';

interface CachedSymbol {
  name: string;
  containerName: string;
  kind: vscode.SymbolKind;
  location: vscode.Location;
}

export class SymbolSearchProvider implements SearchProvider {
  private symbolCache: CachedSymbol[] = [];
  private cachePromise: Promise<void> | null = null;
  private disposables: vscode.Disposable[] = [];

  constructor() {
    this.buildCache();

    // Watch for file changes to invalidate cache
    const watcher = vscode.workspace.createFileSystemWatcher('**/*');
    this.disposables.push(
      watcher.onDidCreate(() => this.invalidateCache()),
      watcher.onDidDelete(() => this.invalidateCache()),
      watcher.onDidChange(() => this.invalidateCache()),
      watcher
    );
  }

  private invalidateCache(): void {
    this.symbolCache = [];
    this.cachePromise = null;
  }

  private async buildCache(): Promise<void> {
    if (this.cachePromise) {
      return this.cachePromise;
    }

    this.cachePromise = this.doBuildCache();
    return this.cachePromise;
  }

  private async doBuildCache(): Promise<void> {
    const files = await vscode.workspace.findFiles(
      '**/*.{ts,tsx,js,jsx,go,py,java,rb,rs,cs,cpp,c,h}',
      '**/node_modules/**',
      5000
    );

    const symbols: CachedSymbol[] = [];

    for (const file of files) {
      try {
        const docSymbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
          'vscode.executeDocumentSymbolProvider',
          file
        );

        if (docSymbols) {
          this.flattenSymbols(docSymbols, file, '', symbols);
        }
      } catch {
        // Skip files that can't be parsed
      }
    }

    this.symbolCache = symbols;
  }

  private flattenSymbols(
    docSymbols: vscode.DocumentSymbol[],
    file: vscode.Uri,
    containerName: string,
    result: CachedSymbol[]
  ): void {
    for (const sym of docSymbols) {
      result.push({
        name: sym.name,
        containerName: containerName,
        kind: sym.kind,
        location: new vscode.Location(file, sym.selectionRange),
      });

      // Recurse into children with updated container
      if (sym.children && sym.children.length > 0) {
        const newContainer = containerName ? `${containerName}.${sym.name}` : sym.name;
        this.flattenSymbols(sym.children, file, newContainer, result);
      }
    }
  }

  async search(
    query: string,
    token: vscode.CancellationToken,
    maxResults: number
  ): Promise<SearchEverywhereItem[]> {
    if (!query || query.length < 2) {
      return [];
    }

    await this.buildCache();

    if (token.isCancellationRequested) {
      return [];
    }

    const scored = this.symbolCache
      .map((sym) => {
        const qualifiedName = sym.containerName ? `${sym.containerName}.${sym.name}` : sym.name;
        const nameResult = fuzzyMatch(query, sym.name);
        const qualifiedResult = fuzzyMatch(query, qualifiedName);

        let bestScore = -Infinity;
        if (nameResult && nameResult.score > bestScore) {
          bestScore = nameResult.score;
        }
        if (qualifiedResult && qualifiedResult.score > bestScore) {
          bestScore = qualifiedResult.score;
        }

        return { sym, score: bestScore };
      })
      .filter((x) => x.score > -Infinity)
      .sort((a, b) => b.score - a.score);

    return scored.slice(0, maxResults).map(({ sym }) => {
      const symbolInfo = new vscode.SymbolInformation(
        sym.name,
        sym.kind,
        sym.containerName,
        sym.location
      );
      return createSymbolItem(symbolInfo);
    });
  }

  dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
