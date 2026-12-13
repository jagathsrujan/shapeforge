#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const testFiles = [
  'geometry-and-templates.test.mjs',
  'telemetry-and-validator.test.mjs',
  'sweeper-and-tokens.test.mjs',
  'workspace-and-protocol.test.mjs',
  'cli-and-harnesses.test.mjs',
  'discovery-and-selector.test.mjs',
  'assembly-and-history.test.mjs'
].map((f) => path.join(__dirname, f));

execFileSync(process.execPath, ['--test', ...testFiles], {
  stdio: 'inherit'
});
