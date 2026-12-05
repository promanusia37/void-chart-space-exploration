// VOID CHART — the renderer: one canvas, drawn fresh every frame. The nebula,
// the planets, the ship, and the whole interface are code, not pictures.

import { SHIP, VIEW, WORLD } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, dist } from './world.js';

/** The camera: follow the ship, clamped to the sector. */
export function cameraFor(world, width, height) {
  return {
    x: Math.max(0, Math.min(WORLD.width - width, world.ship.x - width / 2)),
    y: Math.max(0, Math.min(WORLD.height - height, world.ship.y - height / 2)),
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStars(ctx, world, cam, width, height) {
  const g = ctx.createLinearGradient(0, 0, width, height);
  g.addColorStop(0, '#05070f');
  g.addColorStop(0.55, '#0a0f22');
  g.addColorStop(1, '#120a24');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  // A faint nebula, fixed to the sector so it parallaxes with the camera.
  const neb = ctx.createRadialGradient(
    WORLD.width * 0.3 - cam.x, WORLD.height * 0.25 - cam.y, 40,
    WORLD.width * 0.3 - cam.x, WORLD.height * 0.25 - cam.y, 700,
  );
  neb.addColorStop(0, 'rgba(120, 70, 200, 0.16)');
  neb.addColorStop(1, 'rgba(120, 70, 200, 0)');
  ctx.fillStyle = neb;
  ctx.fillRect(0, 0, width, height);
  const neb2 = ctx.createRadialGradient(
    WORLD.width * 0.8 - cam.x, WORLD.height * 0.8 - cam.y, 40,
    WORLD.width * 0.8 - cam.x, WORLD.height * 0.8 - cam.y, 600,
  );
  neb2.addColorStop(0, 'rgba(40, 140, 160, 0.12)');
  neb2.addColorStop(1, 'rgba(40, 140, 160, 0)');
  ctx.fillStyle = neb2;
  ctx.fillRect(0, 0, width, height);
  for (const s of world.stars) {
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;
    const twinkle = 0.55 + 0.45 * Math.sin(world.time * 1.7 + s.tw);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = s.warm ? '#ffd9a0' : '#dfe9ff';
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSite(ctx, site, cam, time) {
  const sx = site.x - cam.x;
  const sy = site.y - cam.y;
  const r = site.radius;
  if (sx < -r - 140 || sx > VIEW.width + r + 140 || sy < -r - 140 || sy > VIEW.height + r + 140) return;
  // Scan pulse ring, fading out after a reveal.
  if (site.scanPulse > 0) {
    ctx.globalAlpha = site.scanPulse * 0.7;
    ctx.strokeStyle = '#7fe0ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, r + (1 - site.scanPulse) * 90 + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (site.kind === 'anomaly') {
    // The Whisper Rift: a swirling violet hole, not a rock.
    const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, r);
    g.addColorStop(0, '#f4e8ff');
    g.addColorStop(0.35, site.color);
    g.addColorStop(1, 'rgba(40, 10, 70, 0.9)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 200, 255, 0.8)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(sx, sy, r * (0.35 + i * 0.22), time * 0.7 + i * 2, time * 0.7 + i * 2 + 4.2);
      ctx.stroke();
    }
  } else {
    const g = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.4, r * 0.1, sx, sy, r);
    g.addColorStop(0, site.color);
    g.addColorStop(1, site.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    // Surface marks: a few darker patches so each world reads as a place.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    ctx.arc(sx - r * 0.3, sy + r * 0.2, r * 0.32, 0, Math.PI * 2);
    ctx.arc(sx + r * 0.35, sy - r * 0.25, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    if (site.kind === 'station') {
      ctx.strokeStyle = '#e8f2ff';
      ctx.lineWidth = 3;
      ctx.strokeRect(sx - 18, sy - 8, 36, 16);
      ctx.beginPath();
      ctx.moveTo(sx - 34, sy);
      ctx.lineTo(sx - 18, sy);
      ctx.moveTo(sx + 18, sy);
      ctx.lineTo(sx + 34, sy);
      ctx.stroke();
      ctx.fillStyle = '#ffe27a';
      ctx.fillRect(sx - 3, sy - 3, 6, 6);
    }
    if (site.ring) {
      ctx.strokeStyle = 'rgba(220, 240, 200, 0.55)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(sx, sy, r * 1.5, r * 0.32, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Dock ring: where to sit to survey.
  if (!site.surveyed) {
    ctx.setLineDash([6, 8]);
    ctx.strokeStyle = site.known ? 'rgba(127, 224, 255, 0.75)' : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, r + 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Label.
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = site.surveyed ? '#8fe6a0' : site.known ? '#dfe9ff' : 'rgba(223, 233, 255, 0.45)';
  const label = site.surveyed ? `✓ ${site.name}` : site.name;
  ctx.fillText(label, sx, sy + r + 46);
  if (site.known && !site.surveyed) {
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(127, 224, 255, 0.9)';
    ctx.fillText('E to survey — dock inside the ring', sx, sy + r + 62);
  }
}

function drawAsteroids(ctx, world, cam) {
  for (const a of world.asteroids) {
    const sx = a.x - cam.x;
    const sy = a.y - cam.y;
    if (sx < -40 || sx > VIEW.width + 40 || sy < -40 || sy > VIEW.height + 40) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(a.rot);
    ctx.fillStyle = `rgb(${Math.round(120 * a.shade)}, ${Math.round(110 * a.shade)}, ${Math.round(105 * a.shade)})`;
    ctx.beginPath();
    ctx.moveTo(-a.r, -a.r * 0.4);
    ctx.lineTo(-a.r * 0.3, -a.r);
    ctx.lineTo(a.r * 0.7, -a.r * 0.5);
    ctx.lineTo(a.r, a.r * 0.3);
    ctx.lineTo(a.r * 0.2, a.r);
    ctx.lineTo(-a.r * 0.7, a.r * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

function drawShip(ctx, world, cam) {
  const ship = world.ship;
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 10;
    const g = ctx.createLinearGradient(-SHIP.radius, 0, -SHIP.radius - flick - 12, 0);
    g.addColorStop(0, '#ffd76a');
    g.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-SHIP.radius + 2, -5);
    ctx.lineTo(-SHIP.radius - flick, 0);
    ctx.lineTo(-SHIP.radius + 2, 5);
    ctx.closePath();
    ctx.fill();
  }
  // The Kestrel: a dart hull with survey pods, readable at a glance.
  ctx.fillStyle = '#e8eef7';
  ctx.strokeStyle = '#2c4a6b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHIP.radius + 6, 0);
  ctx.lineTo(-SHIP.radius, -10);
  ctx.lineTo(-SHIP.radius + 5, 0);
  ctx.lineTo(-SHIP.radius, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#57c8ff';
  ctx.beginPath();
  ctx.arc(2, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Survey progress ring while docked.
  if (world.surveyTarget) {
    ctx.strokeStyle = '#8fe6a0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, sy, SHIP.radius + 12, -Math.PI / 2, -Math.PI / 2 + world.surveyProgress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawHud(ctx, world) {
  const r = world.resources;
  const charted = world.sites.filter((s) => s.surveyed).length;
  // Top bar.
  ctx.fillStyle = 'rgba(5, 10, 22, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, 46);
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('VOID CHART', 16, 29);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#dfe9ff';
  const fuelColor = world.ship.fuel < 25 ? '#ff7a6a' : '#8fe6a0';
  ctx.fillStyle = fuelColor;
  ctx.fillText(`FUEL ${Math.round(world.ship.fuel)}`, 170, 29);
  ctx.fillStyle = world.ship.hull < 30 ? '#ff7a6a' : '#dfe9ff';
  ctx.fillText(`HULL ${Math.round(world.ship.hull)}%`, 260, 29);
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(`◈ ${r.credits} cr`, 370, 29);
  ctx.fillStyle = '#7fe0ff';
  ctx.fillText(`He-3 ${r.he3}`, 470, 29);
  ctx.fillStyle = '#b678e8';
  ctx.fillText(`Xeno ${r.xeno}`, 550, 29);
  ctx.fillStyle = '#ff9ad5';
  ctx.fillText(`Relic ${r.relic}`, 630, 29);
  ctx.fillStyle = '#8fe6a0';
  ctx.fillText(`CHART ${charted}/6`, 720, 29);
  ctx.fillStyle = '#ffd76a';
  ctx.textAlign = 'right';
  ctx.fillText(`SCORE ${world.score}`, VIEW.width - 16, 29);
  ctx.textAlign = 'left';
  // Objective line under the bar.
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(223, 233, 255, 0.85)';
  const next = world.sites.find((s) => !s.surveyed);
  ctx.fillText(
    next
      ? `Objective: survey ${next.known ? next.name : 'the unknown sites'} — scan (Q), dock (E), waypoint (click)`
      : 'Objective: sector charted — fly home, surveyor.',
    16, 66,
  );
  // Flare warning.
  if (world.flareActive) {
    ctx.fillStyle = '#ff7a6a';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ SOLAR FLARE — SHELTER BEHIND A PLANET ⚠', VIEW.width / 2, 88);
    ctx.textAlign = 'left';
  }
  // Transient message.
  if (world.message && world.time - world.messageAt < 4) {
    ctx.fillStyle = 'rgba(5, 10, 22, 0.7)';
    const w = ctx.measureText(world.message).width + 24;
    roundRect(ctx, VIEW.width / 2 - w / 2, 96, w, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.message, VIEW.width / 2, 115);
    ctx.textAlign = 'left';
  }
  // Discovery log, bottom left.
  ctx.fillStyle = 'rgba(5, 10, 22, 0.72)';
  roundRect(ctx, 12, VIEW.height - 24 - world.log.length * 20 - 30, 560, world.log.length * 20 + 30, 8);
  ctx.fill();
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillStyle = '#7fe0ff';
  ctx.fillText('DISCOVERY LOG', 24, VIEW.height - 24 - world.log.length * 20 - 10);
  ctx.font = '12px system-ui, sans-serif';
  world.log.forEach((line, i) => {
    ctx.fillStyle = i === 0 ? '#ffffff' : 'rgba(223, 233, 255, 0.75)';
    ctx.fillText(line, 24, VIEW.height - 24 - world.log.length * 20 + 10 + i * 20);
  });
  // Minimap, bottom right.
  const mm = VIEW.minimap;
  ctx.fillStyle = 'rgba(5, 10, 22, 0.78)';
  roundRect(ctx, mm.x - 6, mm.y - 20, mm.w + 12, mm.h + 26, 8);
  ctx.fill();
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.fillStyle = '#7fe0ff';
  ctx.fillText('SECTOR MAP', mm.x, mm.y - 8);
  const kx = mm.w / WORLD.width;
  const ky = mm.h / WORLD.height;
  for (const s of world.sites) {
    ctx.fillStyle = s.surveyed ? '#8fe6a0' : s.known ? s.color : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(mm.x + s.x * kx, mm.y + s.y * ky, s.surveyed ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mm.x + world.ship.x * kx, mm.y + world.ship.y * ky, 3, 0, Math.PI * 2);
  ctx.fill();
  if (world.waypoint) {
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(mm.x + world.waypoint.x * kx, mm.y + world.waypoint.y * ky, 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Controls reminder.
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(223, 233, 255, 0.6)';
  ctx.fillText('WASD / ←↑→↓ thrust · Q scan · E survey · Click waypoint · M mute · P pause', 16, VIEW.height - 8);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = '700 64px system-ui, sans-serif';
  ctx.fillText('VOID CHART', VIEW.width / 2, 250);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Survey of the Kestrel Reach', VIEW.width / 2, 292);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(223, 233, 255, 0.9)';
  ctx.fillText('Six sites. One ship. Fuel enough for the careful, never for the careless.', VIEW.width / 2, 330);
  ctx.fillText('Chart every site — planets, a derelict station, an anomaly that hums.', VIEW.width / 2, 354);
  ctx.fillStyle = '#7fe0ff';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('WASD thrust · Q scan · E survey · Click to set a waypoint · Enter to launch', VIEW.width / 2, 420);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText(world.time % 1 < 0.6 ? '— PRESS ENTER TO LAUNCH —' : '', VIEW.width / 2, 470);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, world, won) {
  ctx.fillStyle = won ? 'rgba(6, 26, 12, 0.78)' : 'rgba(26, 6, 6, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#8fe6a0' : '#ff7a6a';
  ctx.font = '700 52px system-ui, sans-serif';
  ctx.fillText(won ? 'SECTOR CHARTED' : 'THE KESTREL IS LOST', VIEW.width / 2, 250);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = '18px system-ui, sans-serif';
  const charted = world.sites.filter((s) => s.surveyed).length;
  ctx.fillText(
    won
      ? `All six sites surveyed. The Kestrel Reach is yours, surveyor.`
      : `You charted ${charted} of 6 sites before the dark took the ship.`,
    VIEW.width / 2, 296,
  );
  ctx.fillStyle = '#ffd76a';
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText(`FINAL SCORE ${world.score}`, VIEW.width / 2, 350);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Press R to fly again', VIEW.width / 2, 400);
  ctx.textAlign = 'left';
}

/** Draw the whole frame: space, sites, ship, interface, and any screen over it. */
export function drawWorld(ctx, world, width, height) {
  const cam = cameraFor(world, width, height);
  drawStars(ctx, world, cam, width, height);
  // Scan-range ring around the ship, so the player sees what a ping reaches.
  const sx = world.ship.x - cam.x;
  const sy = world.ship.y - cam.y;
  ctx.setLineDash([3, 9]);
  ctx.strokeStyle = 'rgba(127, 224, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, SHIP.scanRange, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const site of world.sites) drawSite(ctx, site, cam, world.time);
  drawAsteroids(ctx, world, cam);
  // Waypoint marker in the world.
  if (world.waypoint) {
    const wx = world.waypoint.x - cam.x;
    const wy = world.waypoint.y - cam.y;
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wx, wy, 10, 0, Math.PI * 2);
    ctx.moveTo(wx - 16, wy);
    ctx.lineTo(wx + 16, wy);
    ctx.moveTo(wx, wy - 16);
    ctx.lineTo(wx, wy + 16);
    ctx.stroke();
  }
  drawShip(ctx, world, cam);
  drawHud(ctx, world);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  else if (world.screen === SCREEN_OVER) drawEnd(ctx, world, false);
  else if (world.screen === SCREEN_WIN) drawEnd(ctx, world, true);
  return cam;
}

export { SCREEN_PLAY };
