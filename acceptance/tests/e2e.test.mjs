// Browser acceptance tests: load the production build (`dist/`) in installed Chrome or
// Edge (headless), drive it with real keyboard input and verify the documented hooks.
//
// Test 1 uses normal mode: title → Enter → keyboard move/fire → timeline spawn →
// pause/resume → bomb → natural game over → R restart.
// Test 2 uses ?debug=1: the documented fast-forward hook runs the real simulation with
// an invulnerable tracking bot to reach the boss and the clear screen; R restarts.
//
// Run with: npm run test:e2e  (build the target first: npm --prefix reference run build)
// Browser: Chrome/Edge is auto-detected; override with CHROME_PATH.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startStaticServer } from './helpers/static-server.mjs';
import { targetDir, repoRoot } from './target.mjs';

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  for (const p of candidates) if (fs.existsSync(p)) return p;
  return null;
}

const shot = async (page, name) => {
  // Screenshots are generated only on request so ordinary verification runs do not
  // dirty the working tree. Use: SHUMUP_SHOTS=1 npm run test:e2e
  if (process.env.SHUMUP_SHOTS !== '1') return;
  const dir = path.join(repoRoot, 'docs', 'screenshots');
  await fs.promises.mkdir(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, name) });
};

const snap = (page) =>
  page.evaluate(() => {
    const s = window.__SHMUP__.getState();
    return {
      started: s.started,
      result: s.result,
      time: s.time,
      tick: s.tick,
      x: s.player.x,
      y: s.player.y,
      lives: s.player.lives,
      bombs: s.player.bombs,
      shotsFired: s.stats.shotsFired,
      enemies: s.enemies.length,
      bullets: s.bullets.length,
      pBullets: s.pBullets.length,
      paused: window.__SHMUP__.isPaused(),
      debug: typeof window.__SHMUP_DEBUG__,
      boss: s.boss ? { phase: s.boss.phase, hp: s.boss.hp } : null,
    };
  });

async function openGame(query) {
  assert.ok(
    fs.existsSync(path.join(targetDir, 'dist', 'index.html')),
    `build missing at ${targetDir}/dist; run \`npm --prefix ${path.relative(repoRoot, targetDir)} run build\` first`,
  );
  const executablePath = findBrowser();
  assert.ok(executablePath, 'no Chrome/Edge found; set CHROME_PATH');
  const server = await startStaticServer(path.join(targetDir, 'dist'));
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--disable-gpu', '--enable-unsafe-swiftshader', '--mute-audio'],
  });
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  await page.goto(`http://127.0.0.1:${server.port}/${query}`);
  await page.waitForFunction(() => window.__GAME_READY__ === true, null, { timeout: 30000 });
  await page.waitForTimeout(350);
  return {
    page,
    errors,
    close: async () => {
      await browser.close();
      await server.close();
    },
  };
}

const hold = async (page, key, ms) => {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
};

test('normal mode: title, keyboard play, timeline, pause, bomb, game over and restart', async () => {
  const { page, errors, close } = await openGame('?seed=12648430');
  try {
    const boot = await snap(page);
    assert.equal(boot.started, false);
    assert.equal(boot.tick, 0);
    assert.equal(boot.x, 480);
    assert.equal(boot.lives, 3);
    assert.equal(boot.bombs, 3);
    assert.equal(boot.debug, 'undefined', 'debug hook must stay off without ?debug=1');
    await shot(page, '01-title.png');

    await hold(page, 'Enter', 120);
    await page.waitForFunction(() => window.__SHMUP__.getState().started === true);

    await page.keyboard.down('KeyZ');
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(1100);
    await page.keyboard.up('ArrowRight');
    const moved = await snap(page);
    assert.ok(moved.time > 0.8, `sim time ${moved.time}`);
    assert.ok(moved.x > 650, `player should have moved right, x=${moved.x}`);
    assert.ok(moved.shotsFired >= 16, `shotsFired=${moved.shotsFired}`);
    assert.ok(moved.pBullets > 0, 'player bullets should be on screen');

    await page.waitForTimeout(1500);
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(700);
    await page.keyboard.up('ArrowLeft');
    const wave = await snap(page);
    assert.ok(wave.time > 2.0, `sim time ${wave.time}`);
    assert.ok(wave.enemies >= 3, `dart wave should have spawned, enemies=${wave.enemies}`);
    await page.keyboard.up('KeyZ');
    await shot(page, '02-gameplay.png');

    await hold(page, 'KeyP', 120);
    await page.waitForTimeout(150);
    const pausedA = await snap(page);
    await page.waitForTimeout(300);
    const pausedB = await snap(page);
    assert.equal(pausedA.paused, true, 'P should pause');
    assert.equal(pausedB.tick, pausedA.tick, 'paused sim tick must not advance');
    await hold(page, 'KeyP', 120);
    await page.waitForTimeout(250);
    const resumed = await snap(page);
    assert.equal(resumed.paused, false);
    assert.ok(resumed.tick > pausedB.tick, 'sim must advance after resume');

    await hold(page, 'KeyX', 120);
    await page.waitForTimeout(120);
    const bombed = await snap(page);
    assert.equal(bombed.bombs, 2, 'one bomb should be spent');
    if (resumed.bullets > 0) assert.ok(bombed.bullets < resumed.bullets, 'bomb should clear enemy bullets');

    // Stop playing: the stage's aimed shots must eventually end the run.
    await page.waitForFunction(() => window.__SHMUP__.getState().result === 'gameover', null, { timeout: 45000 });
    await page.waitForTimeout(200);
    const over = await snap(page);
    assert.equal(over.lives, 0);
    assert.equal(over.result, 'gameover');
    await shot(page, '03-gameover.png');

    await hold(page, 'KeyR', 150);
    await page.waitForFunction(() => window.__SHMUP__.getState().started === false && window.__SHMUP__.getState().tick === 0, null, {
      timeout: 5000,
    });
    const restarted = await snap(page);
    assert.equal(restarted.started, false);
    assert.equal(restarted.result, null);
    assert.equal(restarted.lives, 3);
    assert.equal(restarted.bombs, 3);
    assert.equal(restarted.time, 0);

    assert.deepEqual(errors, [], `browser errors: ${errors.join('\n')}`);
  } finally {
    await close();
  }
});

test('debug mode: fast-forward reaches the boss and clear; overlay text and restart verified', async () => {
  const { page, errors, close } = await openGame('?debug=1&seed=12648430');
  try {
    assert.equal((await snap(page)).debug, 'object');
    await hold(page, 'Enter', 120);
    await page.waitForFunction(() => window.__SHMUP__.getState().started === true);

    const bossRun = await page.evaluate(() => window.__SHMUP_DEBUG__.runFor(116));
    assert.equal(bossRun.result, null);
    assert.equal(bossRun.boss, true);
    assert.equal(bossRun.phase, 1);
    assert.ok(bossRun.time > 112, `time ${bossRun.time}`);
    await page.waitForTimeout(350);
    const atBoss = await snap(page);
    assert.equal(atBoss.boss.phase, 1);
    assert.ok(atBoss.boss.hp > 0);
    await shot(page, '04-boss.png');

    const clearRun = await page.evaluate(() => window.__SHMUP_DEBUG__.runFor(80));
    assert.equal(clearRun.result, 'clear');
    await page.waitForTimeout(350);
    const atClear = await snap(page);
    assert.equal(atClear.result, 'clear');
    const overlay = await page.evaluate(() => window.__SHMUP__.getOverlay());
    assert.equal(overlay.visible, true);
    assert.equal(overlay.title, 'STAGE CLEAR');
    await shot(page, '05-clear.png');

    await hold(page, 'KeyR', 150);
    await page.waitForFunction(() => window.__SHMUP__.getState().started === false && window.__SHMUP__.getState().tick === 0, null, {
      timeout: 5000,
    });
    const restarted = await snap(page);
    assert.equal(restarted.result, null);
    assert.equal(restarted.time, 0);

    assert.deepEqual(errors, [], `browser errors: ${errors.join('\n')}`);
  } finally {
    await close();
  }
});
