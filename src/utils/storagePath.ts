import * as path from 'path';
import * as os from 'os';

/**
 * Tokens that may appear inside the `better-leetcode.storagePath` setting and are
 * expanded before the path is resolved.
 */
export const WORKSPACE_FOLDER_TOKEN = '${workspaceFolder}';
export const WORKSPACE_ROOT_TOKEN = '${workspaceRoot}';
export const USER_HOME_TOKEN = '${userHome}';

export interface StoragePathContext {
  /** Raw value read from the `better-leetcode.storagePath` setting. */
  rawValue: string | undefined;
  /** Absolute path of the first workspace folder, if a workspace is open. */
  workspaceFolder: string | undefined;
  /** Home directory used to expand `~` and `${userHome}`. Defaults to `os.homedir()`. */
  homeDir?: string;
}

export type StoragePathResolution =
  | { kind: 'resolved'; path: string }
  | { kind: 'missing' }
  | { kind: 'unresolvable'; reason: string };

/**
 * Expands `${workspaceFolder}`, `${workspaceRoot}` and `${userHome}` tokens,
 * plus a leading `~`.
 *
 * @param value The raw setting value.
 * @param workspaceFolder Absolute workspace folder path, if any.
 * @param homeDir Absolute home directory path.
 * @returns The expanded value, still possibly relative.
 */
export function expandStoragePathTokens(
  value: string,
  workspaceFolder: string | undefined,
  homeDir: string,
): string {
  let expanded = value;

  if (workspaceFolder !== undefined && workspaceFolder !== '') {
    expanded = expanded.split(WORKSPACE_FOLDER_TOKEN).join(workspaceFolder);
    expanded = expanded.split(WORKSPACE_ROOT_TOKEN).join(workspaceFolder);
  }

  expanded = expanded.split(USER_HOME_TOKEN).join(homeDir);

  if (expanded === '~') {
    expanded = homeDir;
  } else if (expanded.startsWith('~/') || expanded.startsWith('~\\')) {
    expanded = path.join(homeDir, expanded.slice(2));
  }

  return expanded;
}

/**
 * Resolves the `better-leetcode.storagePath` setting into an absolute directory path.
 *
 * Relative values are resolved against the first workspace folder, so a workspace
 * setting such as `"better-leetcode.storagePath": ".solutions"` lands next to
 * `.vscode/` instead of depending on the process working directory.
 *
 * @param context The raw setting value plus the workspace/home context needed to resolve it.
 * @returns A discriminated result describing the resolved path, an unset setting, or why it could not resolve.
 */
export function resolveStoragePath(context: StoragePathContext): StoragePathResolution {
  const rawValue = context.rawValue;

  if (rawValue === undefined) {
    return { kind: 'missing' };
  }

  const trimmed = rawValue.trim();
  if (trimmed === '') {
    return { kind: 'missing' };
  }

  const homeDir = context.homeDir ?? os.homedir();
  const expanded = expandStoragePathTokens(trimmed, context.workspaceFolder, homeDir);

  if (path.isAbsolute(expanded)) {
    return { kind: 'resolved', path: path.resolve(expanded) };
  }

  const workspaceFolder = context.workspaceFolder;
  if (workspaceFolder === undefined || workspaceFolder === '') {
    return {
      kind: 'unresolvable',
      reason:
        'Storage path is relative but no workspace folder is open. Use an absolute path or open a folder.',
    };
  }

  return { kind: 'resolved', path: path.resolve(workspaceFolder, expanded) };
}
