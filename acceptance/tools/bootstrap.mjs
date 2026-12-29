// Minimal bootstrap for acceptance tools: resolves the target project (default
// ../reference, override with SHUMUP_TARGET). Kept separate from tests/target.mjs so
// tools do not depend on test files.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const targetDir = path.resolve(repoRoot, process.env.SHUMUP_TARGET || 'reference');

export const core = await import(pathToFileURL(path.join(targetDir, 'src/core/game-core.js')).href);
export const { STAGE_TIMELINE, ENEMY_KINDS } = core;
