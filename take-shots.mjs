// The sandboxed Chromium has no network (not even loopback), so the game is
// loaded from file:// with --allow-file-access-from-files; the served site
// is the same files, and main.ts verifies the served copy separately.
import { readFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const shots = JSON.parse(readFileSync('./shots.json', 'utf8'));
const base = 'file:///home/hatch/workspace/makefun/best-space-exploration-game-20261204-1200/game/index.html';

const browser = await puppeteer.launch({
  executablePath: '/opt/hatch/bin/hatch-chromium-sandbox',
  pipe: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--allow-file-access-from-files'],
});
const errors = [];
try {
  for (const s of shots) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 720 });
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`${s.name} console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`${s.name} pageerror: ${e.message}`));
    await page.goto(base + s.query, { waitUntil: 'networkidle0', timeout: 60000 });
    await new Promise((r) => setTimeout(r, 2500));
    const state = await page.evaluate(() => {
      const w = window.__voidchart?.world;
      if (!w) return 'no world hook';
      return JSON.stringify({
        screen: w.screen,
        surveyed: w.sites.filter((x) => x.surveyed).map((x) => x.id),
        score: w.score,
        fuel: Math.round(w.fuel ?? w.ship.fuel),
        hull: Math.round(w.ship.hull),
        log: w.log.slice(0, 3),
      });
    });
    console.log(s.name, '->', state);
    await page.screenshot({ path: `screenshots/${s.name}`, type: 'jpeg', quality: 85 });
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'NO JS ERRORS');
