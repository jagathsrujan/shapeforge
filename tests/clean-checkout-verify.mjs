#!/usr/bin/env node
/**
 * Clean-checkout release verification script.
 * Clones the Git repository into an isolated temporary directory, confirms zero
 * external dependencies, runs `npm test`, runs `benchmark`, and tests `install-harness all`.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'shapeforge-clean-verify-'));
const cloneDir = path.join(tmpBase, 'checkout');
const harnessTarget = path.join(tmpBase, 'harness-test');

try {
  console.log(`[1/4] Cloning clean checkout from ${REPO_ROOT} -> ${cloneDir}`);
  execFileSync('git', ['clone', '--quiet', REPO_ROOT, cloneDir], { stdio: 'inherit' });

  const pkg = JSON.parse(fs.readFileSync(path.join(cloneDir, 'package.json'), 'utf8'));
  const depCount = Object.keys(pkg.dependencies || {}).length + Object.keys(pkg.devDependencies || {}).length;
  if (depCount !== 0) {
    throw new Error(`Expected 0 external dependencies, found ${depCount}`);
  }
  console.log('[2/4] Verified 0 external npm dependencies');

  console.log('[3/4] Running full test suite inside clean checkout...');
  execFileSync(process.execPath, ['tests/run-tests.mjs'], { cwd: cloneDir, stdio: 'inherit' });

  console.log('[4/4] Running benchmark, discover, and dynamic installer inside clean checkout...');
  execFileSync(process.execPath, ['src/cli.mjs', 'benchmark'], { cwd: cloneDir, stdio: 'inherit' });
  execFileSync(process.execPath, ['src/cli.mjs', 'discover'], { cwd: cloneDir, stdio: 'inherit' });
  fs.mkdirSync(harnessTarget, { recursive: true });
  execFileSync(
    process.execPath,
    [
      'scripts/install.mjs',
      '--non-interactive',
      '--harness',
      'all',
      '--mode',
      'supervised_browser_operator',
      '--lab',
      'google',
      '--candidates',
      'examples/operator-candidates.sample.json',
      '--target',
      harnessTarget,
      '--skip-tests'
    ],
    { cwd: cloneDir, stdio: 'inherit' }
  );

  console.log('\nCLEAN CHECKOUT VERIFICATION: PASS');
} finally {
  fs.rmSync(tmpBase, { recursive: true, force: true });
}
