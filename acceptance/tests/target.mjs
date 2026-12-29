// Loads the project under test. Defaults to ../reference; override with the environment
// variable SHUMUP_TARGET (absolute path, or relative to this repository root) or the
// runner's --target flag. Both the reference solution and a completed starter expose
// the same module/export contract, so the same acceptance suite validates either.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const targetDir = path.resolve(repoRoot, process.env.SHUMUP_TARGET || 'reference');

const load = (rel) => import(pathToFileURL(path.join(targetDir, rel)).href);

export const constants = await load('src/core/constants.js');
export const rng = await load('src/core/rng.js');
export const patterns = await load('src/core/patterns.js');
export const core = await load('src/core/game-core.js');
