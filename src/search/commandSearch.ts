import * as vscode from 'vscode';
import { SearchProvider } from './searchProvider';
import { SearchEverywhereItem, createCommandItem } from '../ui/quickPickItem';
import { sortByFuzzyScore } from '../utils/fuzzyMatch';

export class CommandSearchProvider implements SearchProvider {
  private commandCache: string[] = [];
  private cachePromise: Promise<void> | null = null;

  constructor() {
    this.cachePromise = this.buildCache();
  }

  private async buildCache(): Promise<void> {
    // Get only user-facing commands (filter out internal ones)
    const commands = await vscode.commands.getCommands(true);
    this.commandCache = commands;
  }

  async search(
    query: string,
    token: vscode.CancellationToken,
    maxResults: number
  ): Promise<SearchEverywhereItem[]> {
    // Wait for cache if still building
    if (this.cachePromise) {
      await this.cachePromise;
      this.cachePromise = null;
    }

    if (token.isCancellationRequested) {
      return [];
    }

    if (!query) {
      // Return some common commands when no query
      const commonCommands = [
        'workbench.action.files.save',
        'workbench.action.files.saveAll',
        'editor.action.formatDocument',
        'workbench.action.quickOpen',
        'workbench.action.showCommands',
      ].filter((cmd) => this.commandCache.includes(cmd));

      return commonCommands.map((cmd) => createCommandItem(cmd, this.formatCommandTitle(cmd)));
    }

    // Apply fuzzy matching
    const sorted = sortByFuzzyScore(
      this.commandCache,
      (cmd) => this.formatCommandTitle(cmd),
      query
    );

    return sorted
      .slice(0, maxResults)
      .map((cmd) => createCommandItem(cmd, this.formatCommandTitle(cmd)));
  }

  private formatCommandTitle(commandId: string): string {
    // Convert command ID to readable title
    // e.g., "workbench.action.files.save" -> "Files: Save"
    const parts = commandId.split('.');
    if (parts.length > 2) {
      const action = parts.slice(-2).join(': ');
      return action
        .split(/[.:_-]/)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
    }
    return commandId;
  }

  dispose(): void {
    // No resources to clean up
  }
}
