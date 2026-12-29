// One-command acceptance runner.
//
//   node acceptance/runner.mjs                  # verify ../reference (default)
//   node acceptance/runner.mjs --target starter # verify a completed starter instead
//
// Steps: ensure deps → core contract tests → starter contract tests → full-stage smoke
// → production build → headless-browser E2E tests.
//
// First run needs network access for npm ci; later runs are offline. Missing
// dependencies are installed automatically with the committed lockfiles.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
let targetName = 'reference';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--target' && args[i + 1]) targetName = args[++i];
  else if (args[i] === '--help' || args[i] === '-h') {
    console.log('Usage: node acceptance/runner.mjs [--target <dir>]');
    process.exit(0);
  }
}
const targetDir = path.resolve(repoRoot, targetName);
if (!fs.existsSync(path.join(targetDir, 'package.json'))) {
  console.error(`Target not found: ${targetDir}`);
  process.exit(1);
}
const env = { ...process.env, SHUMUP_TARGET: targetDir };
const targetRel = path.relative(repoRoot, targetDir) || '.';

// Resolve npm-cli.js so we can invoke npm through node without a shell (avoids
// Windows .cmd / shell-quoting issues and Node's shell-args deprecation warning).
const npmCliCandidates = [
  process.env.npm_execpath,
  path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js'),
].filter(Boolean);
const npmCli = npmCliCandidates.find((p) => fs.existsSync(p)) || null;

const npmSpawn = (args, options) => {
  if (npmCli) {
    return spawnSync(process.execPath, [npmCli, ...args], { ...options, shell: false });
  }
  return spawnSync('npm', args, {
    ...options,
    shell: process.platform === 'win32',
  });
};

const run = (label, cmd, cmdArgs, extra = {}) => {
  console.log(`\n=== ${label} ===`);
  const result = spawnSync(cmd, cmdArgs, {
    cwd: repoRoot,
    env,
    stdio: 'inherit',
    ...extra,
  });
  if (result.error) {
    console.error(`${label} failed to start: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`\nFAILED: ${label} (exit code ${result.status})`);
    process.exit(result.status ?? 1);
  }
};

const runNpm = (label, npmArgs) => {
  console.log(`\n=== ${label} ===`);
  const result = npmSpawn(npmArgs, {
    cwd: repoRoot,
    env,
    stdio: 'inherit',
  });
  if (result.error) {
    console.error(`${label} failed to start: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`\nFAILED: ${label} (exit code ${result.status})`);
    process.exit(result.status ?? 1);
  }
};

const hasModule = (dir, name) => fs.existsSync(path.join(dir, 'node_modules', name, 'package.json'));

const npmInstall = (label, dir) => {
  console.log(`\n=== ${label} ===`);
  const result = npmSpawn(['ci', '--no-audit', '--no-fund'], {
    cwd: dir,
    env,
    stdio: 'inherit',
  });
  if (result.error || result.status !== 0) {
    console.error(`\nInstall failed in ${dir}. First run needs network access to the npm registry.`);
    process.exit(result.status ?? 1);
  }
};

// 1. Dependencies: root (playwright-core) + target (phaser + vite).
if (!hasModule(repoRoot, 'playwright-core')) npmInstall('Install root dependencies (playwright-core)', repoRoot);
if (!hasModule(targetDir, 'phaser') || !hasModule(targetDir, 'vite')) {
  npmInstall(`Install ${targetRel} dependencies (phaser + vite)`, targetDir);
}

// 2. Headless core contract tests.
run('Core contract tests (Node, no browser)', process.execPath, ['--test', 'acceptance/tests/core.test.mjs']);

// 3. Starter contract checks.
run('Starter contract checks', process.execPath, ['--test', 'starter/tests/contract.test.mjs']);

// 4. Full-stage smoke.
run('Full-stage smoke (invulnerable tracking bot)', process.execPath, ['acceptance/tools/full-run-smoke.mjs']);

// 5. Production build of the target.
runNpm(`Build ${targetRel}`, ['--prefix', targetDir, 'run', 'build']);

// 6. Headless-browser E2E tests.
run('Headless-browser E2E tests', process.execPath, ['--test', 'acceptance/tests/e2e.test.mjs']);

console.log('\nALL ACCEPTANCE CHECKS PASSED');
console.log(`Target: ${targetRel}`);
