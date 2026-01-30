import * as vscode from 'vscode';
import { SearchEverywhereItem } from '../ui/quickPickItem';

export interface SearchProvider {
  search(
    query: string,
    token: vscode.CancellationToken,
    maxResults: number
  ): Promise<SearchEverywhereItem[]>;

  dispose(): void;
}
