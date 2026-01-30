import * as vscode from 'vscode';
import { SearchEverywhereItem } from './quickPickItem';

export interface QuickPickOptions {
  placeholder: string;
  onDidChangeValue: (value: string) => void;
  onDidAccept: (item: SearchEverywhereItem | undefined) => void;
  onDidHide: () => void;
}

export class SearchEverywhereQuickPick {
  private quickPick: vscode.QuickPick<SearchEverywhereItem | vscode.QuickPickItem>;

  constructor(options: QuickPickOptions) {
    this.quickPick = vscode.window.createQuickPick<SearchEverywhereItem | vscode.QuickPickItem>();
    this.quickPick.placeholder = options.placeholder;
    this.quickPick.matchOnDescription = true;
    this.quickPick.matchOnDetail = true;

    this.quickPick.onDidChangeValue(options.onDidChangeValue);

    this.quickPick.onDidAccept(() => {
      const selected = this.quickPick.selectedItems[0];
      if (selected && 'category' in selected) {
        options.onDidAccept(selected as SearchEverywhereItem);
      } else {
        options.onDidAccept(undefined);
      }
    });

    this.quickPick.onDidHide(options.onDidHide);
  }

  show(): void {
    this.quickPick.show();
  }

  hide(): void {
    this.quickPick.hide();
  }

  dispose(): void {
    this.quickPick.dispose();
  }

  setItems(items: SearchEverywhereItem[], showSeparators: boolean = true): void {
    if (!showSeparators || items.length === 0) {
      this.quickPick.items = items;
      return;
    }

    // Group items by category and add separators
    const grouped = this.groupByCategory(items);
    const itemsWithSeparators: (SearchEverywhereItem | vscode.QuickPickItem)[] = [];

    const categoryOrder: Array<{ key: string; label: string }> = [
      { key: 'file', label: 'Files' },
      { key: 'symbol', label: 'Symbols' },
      { key: 'command', label: 'Commands' },
      { key: 'text', label: 'Text Matches' },
    ];

    for (const { key, label } of categoryOrder) {
      const categoryItems = grouped.get(key);
      if (categoryItems && categoryItems.length > 0) {
        itemsWithSeparators.push({
          label,
          kind: vscode.QuickPickItemKind.Separator,
        });
        itemsWithSeparators.push(...categoryItems);
      }
    }

    this.quickPick.items = itemsWithSeparators;
  }

  setBusy(busy: boolean): void {
    this.quickPick.busy = busy;
  }

  getValue(): string {
    return this.quickPick.value;
  }

  private groupByCategory(items: SearchEverywhereItem[]): Map<string, SearchEverywhereItem[]> {
    const grouped = new Map<string, SearchEverywhereItem[]>();

    for (const item of items) {
      const existing = grouped.get(item.category) || [];
      existing.push(item);
      grouped.set(item.category, existing);
    }

    return grouped;
  }
}
