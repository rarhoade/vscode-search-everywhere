import * as vscode from 'vscode';

export type SearchCategory = 'file' | 'symbol' | 'command' | 'text';

export interface SearchEverywhereItem extends vscode.QuickPickItem {
  category: SearchCategory;
  data: FileItemData | SymbolItemData | CommandItemData | TextItemData;
}

export interface FileItemData {
  type: 'file';
  uri: vscode.Uri;
}

export interface SymbolItemData {
  type: 'symbol';
  location: vscode.Location;
  kind: vscode.SymbolKind;
}

export interface CommandItemData {
  type: 'command';
  commandId: string;
}

export interface TextItemData {
  type: 'text';
  uri: vscode.Uri;
  range: vscode.Range;
  lineText: string;
}

export function createFileItem(uri: vscode.Uri, workspaceRoot: string): SearchEverywhereItem {
  const relativePath = uri.fsPath.replace(workspaceRoot, '').replace(/^[/\\]/, '');
  const fileName = relativePath.split(/[/\\]/).pop() || relativePath;
  const dirPath = relativePath.substring(0, relativePath.length - fileName.length - 1);

  return {
    label: `$(file) ${fileName}`,
    description: dirPath || undefined,
    category: 'file',
    data: { type: 'file', uri },
    alwaysShow: true,
  };
}

export function createSymbolItem(symbol: vscode.SymbolInformation): SearchEverywhereItem {
  const icon = getSymbolIcon(symbol.kind);
  const fileName = symbol.location.uri.fsPath.split(/[/\\]/).pop() || '';
  const line = symbol.location.range.start.line + 1;

  return {
    label: `${icon} ${symbol.name}`,
    description: `${fileName}:${line}`,
    detail: symbol.containerName || undefined,
    category: 'symbol',
    data: {
      type: 'symbol',
      location: symbol.location,
      kind: symbol.kind,
    },
    alwaysShow: true,
  };
}

export function createCommandItem(commandId: string, title?: string): SearchEverywhereItem {
  return {
    label: `$(terminal) ${title || commandId}`,
    description: title ? commandId : undefined,
    category: 'command',
    data: { type: 'command', commandId },
    alwaysShow: true,
  };
}

export function createTextItem(
  uri: vscode.Uri,
  range: vscode.Range,
  lineText: string,
  workspaceRoot: string
): SearchEverywhereItem {
  const relativePath = uri.fsPath.replace(workspaceRoot, '').replace(/^[/\\]/, '');
  const line = range.start.line + 1;

  return {
    label: `$(search) ${lineText.trim()}`,
    description: `${relativePath}:${line}`,
    category: 'text',
    data: { type: 'text', uri, range, lineText },
    alwaysShow: true,
  };
}

function getSymbolIcon(kind: vscode.SymbolKind): string {
  switch (kind) {
    case vscode.SymbolKind.Class:
      return '$(symbol-class)';
    case vscode.SymbolKind.Interface:
      return '$(symbol-interface)';
    case vscode.SymbolKind.Function:
    case vscode.SymbolKind.Method:
      return '$(symbol-method)';
    case vscode.SymbolKind.Variable:
    case vscode.SymbolKind.Constant:
      return '$(symbol-variable)';
    case vscode.SymbolKind.Property:
    case vscode.SymbolKind.Field:
      return '$(symbol-field)';
    case vscode.SymbolKind.Enum:
      return '$(symbol-enum)';
    case vscode.SymbolKind.Module:
    case vscode.SymbolKind.Namespace:
      return '$(symbol-namespace)';
    case vscode.SymbolKind.Constructor:
      return '$(symbol-constructor)';
    default:
      return '$(symbol-misc)';
  }
}
