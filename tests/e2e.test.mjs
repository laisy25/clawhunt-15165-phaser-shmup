// Browser acceptance test: loads the production build in installed Chrome (headless),
// checks the Phaser scene boots, Enter starts the stage, keyboard input moves the ship
// and fires, enemies spawn on the seeded timeline, pause freezes the sim, and a bomb
// clears bullets. Screenshots are written to docs/screenshots for review.
//
// Run with: npm run test:e2e   (requires `npm run build` first and Chrome or Edge installed)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { startStaticServer } from './helpers/static-server.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, '..');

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
  await fs.promises.mkdir(path.join(projectRoot, 'docs', 'screenshots'), { recursive: true });
  await page.screenshot({ path: path.join(projectRoot, 'docs', 'screenshots', name) });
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
    };
  });

test('production build boots, is playable via keyboard and deterministic hooks work', async () => {
  const dist = path.join(projectRoot, 'dist');
  assert.ok(fs.existsSync(path.join(dist, 'index.html')), 'run `npm run build` before test:e2e');
  const executablePath = findBrowser();
  assert.ok(executablePath, 'no Chrome/Edge found; set CHROME_PATH');

  const server = await startStaticServer(dist);
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--disable-gpu', '--enable-unsafe-swiftshader', '--mute-audio'],
  });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`console: ${m.text()}`);
    });

    await page.goto(`http://127.0.0.1:${server.port}/?seed=12648430`);
    await page.waitForFunction(() => window.__GAME_READY__ === true, null, { timeout: 30000 });
    await page.waitForTimeout(400);

    const boot = await snap(page);
    assert.equal(boot.started, false);
    assert.equal(boot.tick, 0);
    assert.equal(boot.x, 480);
    assert.equal(boot.lives, 3);
    assert.equal(boot.bombs, 3);
    await shot(page, '01-title.png');

    // Enter starts the stage (held long enough for at least one frame).
    await page.keyboard.down('Enter');
    await page.waitForTimeout(120);
    await page.keyboard.up('Enter');
    await page.waitForFunction(() => window.__SHMUP__.getState().started === true);

    // Hold fire and strafe right for 1.1s, then check that input reached the sim.
    await page.keyboard.down('KeyZ');
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(1100);
    await page.keyboard.up('ArrowRight');
    const moved = await snap(page);
    assert.ok(moved.time > 0.8, `sim time ${moved.time}`);
    assert.ok(moved.x > 650, `player should have moved right, x=${moved.x}`);
    assert.ok(moved.shotsFired >= 16, `shotsFired=${moved.shotsFired}`);
    assert.ok(moved.pBullets > 0, 'player bullets should be on screen');

    // Let the seeded timeline reach the first dart wave and keep firing for a screenshot.
    await page.waitForTimeout(1500);
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(700);
    await page.keyboard.up('ArrowLeft');
    const wave = await snap(page);
    assert.ok(wave.time > 2.0, `sim time ${wave.time}`);
    assert.ok(wave.enemies >= 3, `dart wave should have spawned, enemies=${wave.enemies}`);
    await page.keyboard.up('KeyZ');
    await shot(page, '02-gameplay.png');

    // Pause must freeze sim time; resume must continue it.
    await page.keyboard.down('KeyP');
    await page.waitForTimeout(120);
    await page.keyboard.up('KeyP');
    await page.waitForTimeout(150);
    const pausedA = await snap(page);
    await page.waitForTimeout(300);
    const pausedB = await snap(page);
    assert.equal(pausedA.paused, true, 'P should pause');
    assert.equal(pausedB.tick, pausedA.tick, 'paused sim tick must not advance');
    await page.keyboard.down('KeyP');
    await page.waitForTimeout(120);
    await page.keyboard.up('KeyP');
    await page.waitForTimeout(250);
    const resumed = await snap(page);
    assert.equal(resumed.paused, false);
    assert.ok(resumed.tick > pausedB.tick, 'sim must advance after resume');

    // Bomb: only meaningful if bullets exist; otherwise just check the bomb counter drops.
    await page.keyboard.down('KeyX');
    await page.waitForTimeout(120);
    await page.keyboard.up('KeyX');
    await page.waitForTimeout(120);
    const bombed = await snap(page);
    if (resumed.bullets > 0) {
      assert.ok(bombed.bullets < resumed.bullets, 'bomb should clear enemy bullets');
    }
    assert.equal(bombed.bombs, 2, 'one bomb should be spent');

    assert.deepEqual(errors, [], `browser errors: ${errors.join('\n')}`);
  } finally {
    await browser.close();
    await server.close();
  }
});
