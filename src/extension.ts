import * as vscode from 'vscode';
import { SearchEverywhere } from './searchEverywhere';

let searchEverywhere: SearchEverywhere | null = null;

export function activate(context: vscode.ExtensionContext): void {
  searchEverywhere = new SearchEverywhere();

  const disposable = vscode.commands.registerCommand('searchEverywhere.open', () => {
    searchEverywhere?.open();
  });

  context.subscriptions.push(disposable);
  context.subscriptions.push({
    dispose: () => {
      searchEverywhere?.dispose();
      searchEverywhere = null;
    },
  });
}

export function deactivate(): void {
  searchEverywhere?.dispose();
  searchEverywhere = null;
}
