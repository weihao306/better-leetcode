import * as assert from 'assert';
import * as path from 'path';
import * as os from 'os';

import {
  resolveStoragePath,
  expandStoragePathTokens,
  WORKSPACE_FOLDER_TOKEN,
  WORKSPACE_ROOT_TOKEN,
  USER_HOME_TOKEN,
} from '../../utils/storagePath';

function winOrPosix(expected: string): string {
  return expected.replace(/\//g, path.sep);
}

suite('StoragePath resolution', () => {
  const workspace = winOrPosix('/workspace/my-project');
  const home = winOrPosix('/home/ash');

  test('returns missing for undefined', () => {
    const result = resolveStoragePath({ rawValue: undefined, workspaceFolder: workspace });
    assert.strictEqual(result.kind, 'missing');
  });

  test('returns missing for empty or whitespace-only value', () => {
    assert.strictEqual(
      resolveStoragePath({ rawValue: '', workspaceFolder: workspace }).kind,
      'missing',
    );
    assert.strictEqual(
      resolveStoragePath({ rawValue: '   ', workspaceFolder: workspace }).kind,
      'missing',
    );
  });

  test('resolves a relative path against the workspace folder', () => {
    const result = resolveStoragePath({
      rawValue: '.solutions',
      workspaceFolder: workspace,
    });
    assert.strictEqual(result.kind, 'resolved');
    if (result.kind === 'resolved') {
      assert.strictEqual(result.path, path.resolve(workspace, '.solutions'));
    }
  });

  test('resolves a sibling directory next to .vscode', () => {
    const result = resolveStoragePath({
      rawValue: 'solutions',
      workspaceFolder: workspace,
    });
    assert.strictEqual(result.kind, 'resolved');
    if (result.kind === 'resolved') {
      assert.strictEqual(result.path, path.resolve(workspace, 'solutions'));
    }
  });

  test('resolves nested relative paths', () => {
    const result = resolveStoragePath({
      rawValue: 'code/leetcode/solutions',
      workspaceFolder: workspace,
    });
    assert.strictEqual(result.kind, 'resolved');
    if (result.kind === 'resolved') {
      assert.strictEqual(result.path, path.resolve(workspace, 'code/leetcode/solutions'));
    }
  });

  test('keeps an absolute path unchanged (normalized)', () => {
    const absolute = winOrPosix('/data/leetcode');
    const result = resolveStoragePath({ rawValue: absolute, workspaceFolder: workspace });
    assert.strictEqual(result.kind, 'resolved');
    if (result.kind === 'resolved') {
      assert.strictEqual(result.path, path.resolve(absolute));
    }
  });

  test('returns unresolvable for relative path without a workspace folder', () => {
    const result = resolveStoragePath({
      rawValue: '.solutions',
      workspaceFolder: undefined,
    });
    assert.strictEqual(result.kind, 'unresolvable');
    if (result.kind === 'unresolvable') {
      assert.ok(result.reason.length > 0);
    }
  });

  test('resolves an absolute path without a workspace folder', () => {
    const absolute = winOrPosix('/data/leetcode');
    const result = resolveStoragePath({ rawValue: absolute, workspaceFolder: undefined });
    assert.strictEqual(result.kind, 'resolved');
  });

  suite('token expansion', () => {
    test('expands ${workspaceFolder} and ${workspaceRoot}', () => {
      const expanded = expandStoragePathTokens(`${WORKSPACE_FOLDER_TOKEN}/out`, workspace, home);
      assert.strictEqual(expanded, `${workspace}/out`);

      const expandedRoot = expandStoragePathTokens(`${WORKSPACE_ROOT_TOKEN}/out`, workspace, home);
      assert.strictEqual(expandedRoot, `${workspace}/out`);
    });

    test('expands ${userHome}', () => {
      const expanded = expandStoragePathTokens(`${USER_HOME_TOKEN}/solutions`, workspace, home);
      assert.strictEqual(expanded, `${home}/solutions`);
    });

    test('resolves mixed separators after token expansion', () => {
      const result = resolveStoragePath({
        rawValue: `${WORKSPACE_FOLDER_TOKEN}/out/solutions`,
        workspaceFolder: workspace,
        homeDir: home,
      });
      assert.strictEqual(result.kind, 'resolved');
      if (result.kind === 'resolved') {
        assert.strictEqual(result.path, path.resolve(workspace, 'out', 'solutions'));
      }
    });

    test('expands a leading tilde', () => {
      const expanded = expandStoragePathTokens('~/solutions', workspace, home);
      assert.strictEqual(expanded, path.join(home, 'solutions'));
    });

    test('expands a bare tilde to the home directory', () => {
      assert.strictEqual(expandStoragePathTokens('~', workspace, home), home);
    });

    test('leaves values without tokens untouched', () => {
      assert.strictEqual(expandStoragePathTokens('.solutions', workspace, home), '.solutions');
    });
  });

  test('defaults homeDir to os.homedir()', () => {
    const result = resolveStoragePath({
      rawValue: '~/solutions',
      workspaceFolder: workspace,
    });
    assert.strictEqual(result.kind, 'resolved');
    if (result.kind === 'resolved') {
      assert.strictEqual(result.path, path.join(os.homedir(), 'solutions'));
    }
  });
});
