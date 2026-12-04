// The renderer: one canvas, one fixed 1280x720 field scaled to the window. It draws
// the star map (star, named planets, the ship with its thrust flame), the HUD with
// big legible numbers, the discovery log, and the title, pause and end screens.

import { FIELD, PALETTE, FONT, MISSION_SECONDS } from './config.js';
import { SITES, STAR, TOTAL_YIELD, distanceToSite } from './starMap.js';
import { isScanned } from './scanning.js';
import { recentDiscoveries } from './discoveryLog.js';
import { shipSpeed } from './navigation.js';
import { landableSite } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** On-screen buttons, in field coordinates; main.js checks clicks against these. */
export const SCAN_BUTTON = { x: 1036, y: 648, w: 112, h: 44 };
export const LAND_BUTTON = { x: 1156, y: 648, w: 112, h: 44 };

const LOG_PANEL = { x: 972, y: 84, w: 292, h: 330 };

function formatTime(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function pointInRect(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

export function clickHitsButton(point) {
  if (pointInRect(point, SCAN_BUTTON)) return 'scan';
  if (pointInRect(point, LAND_BUTTON)) return 'land';
  return null;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    offsetX = (canvas.width - FIELD.width * scale) / 2;
    offsetY = (canvas.height - FIELD.height * scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function textOutlined(text, x, y, size, colour, weight = '700', align = 'left') {
    context.font = `${weight} ${size}px ${FONT}`;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.lineWidth = 4;
    context.strokeStyle = 'rgba(3,5,10,0.85)';
    context.strokeText(text, x, y);
    context.fillStyle = colour;
    context.fillText(text, x, y);
  }

  function drawStarfield(world, time) {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const star of world.stars) {
      const alpha = 0.45 + 0.4 * Math.sin(time * 0.001 + star.twinkle);
      context.globalAlpha = alpha;
      context.fillStyle = '#dfe8ff';
      context.fillRect(star.x, star.y, star.size, star.size);
    }
    context.globalAlpha = 1;
  }

  function drawStar() {
    const glow = context.createRadialGradient(STAR.x, STAR.y, 8, STAR.x, STAR.y, 130);
    glow.addColorStop(0, 'rgba(255,180,80,0.55)');
    glow.addColorStop(0.5, 'rgba(255,140,66,0.16)');
    glow.addColorStop(1, 'rgba(255,140,66,0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(STAR.x, STAR.y, 130, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = STAR.colour;
    context.beginPath();
    context.arc(STAR.x, STAR.y, STAR.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ffe9b8';
    context.beginPath();
    context.arc(STAR.x - 10, STAR.y - 10, STAR.radius * 0.45, 0, Math.PI * 2);
    context.fill();
    textOutlined(STAR.name, STAR.x, STAR.y + STAR.radius + 24, 20, PALETTE.bright, '700', 'center');
  }

  function drawPlanet(world, site) {
    const scanned = site.id === 'haven' || isScanned(world.scans, site);
    const charted = world.charted.has(site.id);
    // Orbit ring around the star, so the map reads as a system.
    context.strokeStyle = 'rgba(150,170,210,0.20)';
    context.lineWidth = 1;
    context.beginPath();
    context.arc(STAR.x, STAR.y, Math.hypot(site.x - STAR.x, site.y - STAR.y), 0, Math.PI * 2);
    context.stroke();
    // Planet body with a shaded edge and a highlight.
    context.fillStyle = site.colour;
    context.beginPath();
    context.arc(site.x, site.y, site.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(0,0,0,0.28)';
    context.beginPath();
    context.arc(site.x + site.radius * 0.25, site.y + site.radius * 0.3, site.radius * 0.75, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.35)';
    context.beginPath();
    context.arc(site.x - site.radius * 0.35, site.y - site.radius * 0.35, site.radius * 0.28, 0, Math.PI * 2);
    context.fill();
    // Ring for the gas giant, and a halo for the anomaly.
    if (site.id === 'thistledown') {
      context.strokeStyle = site.ring;
      context.lineWidth = 5;
      context.beginPath();
      context.ellipse(site.x, site.y, site.radius + 16, (site.radius + 16) * 0.32, -0.4, 0, Math.PI * 2);
      context.stroke();
    }
    if (site.id === 'shimmer') {
      context.strokeStyle = 'rgba(179,136,255,0.7)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(site.x, site.y, site.radius + 8 + 3 * Math.sin(Date.now() * 0.004), 0, Math.PI * 2);
      context.stroke();
    }
    if (site.id === 'haven') {
      context.strokeStyle = '#e8f5e9';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(site.x, site.y, site.radius + 6, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = '#e8f5e9';
      context.fillRect(site.x - 2, site.y - site.radius - 14, 4, 8);
    }
    // Name, always visible; resource once scanned; a check once charted.
    textOutlined(site.name, site.x, site.y - site.radius - 10, 21, PALETTE.text, '800', 'center');
    if (charted) {
      textOutlined(`✓ ${site.resource ? site.resource : 'home'}`, site.x, site.y + site.radius + 22, 16, '#7ddf8a', '700', 'center');
    } else if (scanned) {
      textOutlined(site.resource ? `${site.resource} · ${site.yield}` : 'home station', site.x, site.y + site.radius + 22, 16, PALETTE.resource, '700', 'center');
    } else {
      textOutlined('? — scan me', site.x, site.y + site.radius + 22, 15, PALETTE.muted, '600', 'center');
    }
  }

  function drawShip(world) {
    const ship = world.ship;
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    if (ship.thrusting) {
      context.fillStyle = PALETTE.flame;
      context.beginPath();
      context.moveTo(-16, 8);
      context.lineTo(-32 - Math.random() * 10, 0);
      context.lineTo(-16, -8);
      context.closePath();
      context.fill();
    }
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(24, 0);
    context.lineTo(-16, 14);
    context.lineTo(-8, 0);
    context.lineTo(-16, -14);
    context.closePath();
    context.fill();
    context.fillStyle = '#1b2a44';
    context.beginPath();
    context.arc(3, 0, 5, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Speed readout under the ship, small.
    textOutlined(`${Math.round(shipSpeed(ship))} px/s`, ship.x, ship.y + 30, 13, PALETTE.muted, '600', 'center');
  }

  function drawNavLine(world) {
    let target = null;
    let bestDistance = Infinity;
    const candidates = world.allCharted
      ? [SITES.find((site) => site.id === 'haven')]
      : SITES.filter((site) => site.id !== 'haven' && !world.charted.has(site.id));
    for (const site of candidates) {
      const d = distanceToSite(world.ship, site);
      if (d < bestDistance) {
        bestDistance = d;
        target = site;
      }
    }
    if (target === null) return;
    context.save();
    context.setLineDash([8, 8]);
    context.strokeStyle = 'rgba(111,211,255,0.55)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(world.ship.x, world.ship.y);
    context.lineTo(target.x, target.y);
    context.stroke();
    context.restore();
    textOutlined(
      world.allCharted ? 'RETURN TO HAVEN' : `NEXT: ${target.name.toUpperCase()} · ${Math.round(bestDistance)} px`,
      world.ship.x,
      world.ship.y - 34,
      15,
      PALETTE.resource,
      '700',
      'center',
    );
  }

  function drawScanPulse(world) {
    if (world.scanPulse === null) return;
    const progress = 1 - world.scanPulse.timer / 0.9;
    const radius = 20 + progress * 130;
    context.save();
    context.globalAlpha = Math.max(0, 1 - progress);
    context.strokeStyle = PALETTE.scan;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(world.scanPulse.x, world.scanPulse.y, radius, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }

  function drawHud(world) {
    // Top bar.
    context.fillStyle = 'rgba(16,24,39,0.88)';
    context.fillRect(0, 0, FIELD.width, 64);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, 64, FIELD.width, 2);
    const fuelFraction = world.fuel.amount / world.fuel.max;
    const fuelColour = fuelFraction < 0.25 ? PALETTE.fuelLow : PALETTE.fuel;
    textOutlined('FUEL', 24, 28, 16, PALETTE.muted, '700');
    textOutlined(`${Math.round(world.fuel.amount)}`, 24, 56, 32, fuelColour, '800');
    context.fillStyle = 'rgba(255,255,255,0.14)';
    context.fillRect(120, 30, 170, 16);
    context.fillStyle = fuelColour;
    context.fillRect(120, 30, 170 * fuelFraction, 16);
    textOutlined('RESOURCE', 330, 28, 16, PALETTE.muted, '700');
    textOutlined(`${world.resource} / ${TOTAL_YIELD}`, 330, 56, 32, PALETTE.resource, '800');
    textOutlined('CHARTED', 580, 28, 16, PALETTE.muted, '700');
    textOutlined(`${world.charted.size} / 5`, 580, 56, 32, PALETTE.text, '800');
    textOutlined('TIME', 760, 28, 16, PALETTE.muted, '700');
    const timeColour = world.timeLeft < 60 ? PALETTE.fuelLow : PALETTE.text;
    textOutlined(formatTime(world.timeLeft), 760, 56, 32, timeColour, '800');
    const goal = world.allCharted ? 'RETURN TO HAVEN!' : 'CHART ALL 5 SITES';
    textOutlined(goal, 1256, 40, 20, world.allCharted ? '#7ddf8a' : PALETTE.bright, '800', 'right');
  }

  function drawLog(world) {
    const panel = LOG_PANEL;
    context.fillStyle = 'rgba(16,24,39,0.88)';
    context.fillRect(panel.x, panel.y, panel.w, panel.h);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(panel.x, panel.y, panel.w, panel.h);
    textOutlined('DISCOVERY LOG', panel.x + 14, panel.y + 26, 17, PALETTE.bright, '800');
    const entries = recentDiscoveries(world.log, 9);
    context.font = `600 15px ${FONT}`;
    context.textAlign = 'left';
    context.textBaseline = 'alphabetic';
    let y = panel.y + 54;
    for (const entry of entries) {
      const wrapped = wrapText(entry, panel.w - 28);
      for (const line of wrapped) {
        if (y > panel.y + panel.h - 10) break;
        context.fillStyle = PALETTE.log;
        context.fillText(line, panel.x + 14, y);
        y += 19;
      }
    }
    if (entries.length === 0) {
      context.fillStyle = PALETTE.muted;
      context.fillText('Nothing found yet.', panel.x + 14, panel.y + 54);
      context.fillText('Scan a planet, then land.', panel.x + 14, panel.y + 76);
    }
  }

  function wrapText(text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line === '' ? word : `${line} ${word}`;
      if (context.measureText(test).width > maxWidth && line !== '') {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line !== '') lines.push(line);
    return lines;
  }

  function drawButtons(world) {
    const landable = landableSite(world);
    drawButton(SCAN_BUTTON, 'SCAN  [Space]', '#2a2140', PALETTE.scan);
    drawButton(LAND_BUTTON, landable ? `LAND  [Enter]` : 'LAND', landable ? '#12351c' : '#1c2433', landable ? '#7ddf8a' : PALETTE.muted);
  }

  function drawButton(rect, label, background, colour) {
    context.fillStyle = background;
    context.fillRect(rect.x, rect.y, rect.w, rect.h);
    context.strokeStyle = colour;
    context.lineWidth = 2;
    context.strokeRect(rect.x, rect.y, rect.w, rect.h);
    context.font = `800 15px ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = colour;
    context.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  }

  function drawHints() {
    context.font = `600 15px ${FONT}`;
    context.textAlign = 'left';
    context.textBaseline = 'alphabetic';
    context.fillStyle = PALETTE.muted;
    context.fillText('Arrows / WASD thrust  ·  Space scan  ·  Enter land  ·  Esc pause  ·  hold mouse to steer', 24, 700);
  }

  function drawBanner(world) {
    if (world.landedBanner === null) return;
    const alpha = Math.min(1, world.landedBanner.timer);
    context.save();
    context.globalAlpha = alpha;
    textOutlined(world.landedBanner.text, FIELD.width / 2, 108, 26, '#ffd166', '800', 'center');
    context.restore();
  }

  function drawTitle(world) {
    context.fillStyle = 'rgba(3,5,10,0.62)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    textOutlined('STARLIGHT', FIELD.width / 2, 210, 72, PALETTE.text, '800', 'center');
    textOutlined('CARTOGRAPHER', FIELD.width / 2, 282, 72, PALETTE.bright, '800', 'center');
    textOutlined('Chart the Velora system — scan it, land on it, bring it home.', FIELD.width / 2, 330, 22, PALETTE.log, '600', 'center');
    textOutlined('Land on all 5 resource worlds, then return to Haven before fuel or time runs out.', FIELD.width / 2, 362, 19, PALETTE.muted, '600', 'center');
    textOutlined('Fuel only refills at Haven or by mining a landing. Scan first — flying blind wastes fuel.', FIELD.width / 2, 390, 19, PALETTE.muted, '600', 'center');
    textOutlined('Press Enter or click to launch', FIELD.width / 2, 470, 26, '#7ddf8a', '800', 'center');
    textOutlined('Arrows / WASD thrust  ·  Space scan  ·  Enter land  ·  Esc pause  ·  hold mouse to steer', FIELD.width / 2, 510, 17, PALETTE.muted, '600', 'center');
  }

  function drawPaused() {
    context.fillStyle = 'rgba(3,5,10,0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    textOutlined('PAUSED', FIELD.width / 2, 350, 56, PALETTE.text, '800', 'center');
    textOutlined('Press Esc or click to keep flying', FIELD.width / 2, 400, 20, PALETTE.muted, '600', 'center');
  }

  function drawOver(world, best) {
    const won = world.status === 'won';
    context.fillStyle = 'rgba(3,5,10,0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    textOutlined(
      won ? 'MISSION COMPLETE' : 'MISSION FAILED',
      FIELD.width / 2, 150, 58, won ? '#7ddf8a' : PALETTE.fuelLow, '800', 'center',
    );
    textOutlined(
      won
        ? 'Every site charted — the crew is home.'
        : world.loseReason === 'fuel'
          ? 'Out of fuel — the ship drifts, stranded.'
          : 'The mission clock ran out.',
      FIELD.width / 2, 196, 22, PALETTE.log, '600', 'center',
    );
    const distanceKm = Math.round(world.ship.distanceFlown * 2);
    const stats = [
      `Discoveries: ${world.log.entries.length}`,
      `Resource brought home: ${world.resource} / ${TOTAL_YIELD}`,
      `Sites charted: ${world.charted.size} / 5`,
      `Distance flown: ${distanceKm.toLocaleString('en-US')} km`,
      `Fuel left: ${Math.round(world.fuel.amount)}`,
      `Time used: ${formatTime(world.timeUsed)} of ${formatTime(MISSION_SECONDS)}`,
    ];
    let y = 250;
    for (const line of stats) {
      textOutlined(line, FIELD.width / 2, y, 24, PALETTE.text, '700', 'center');
      y += 38;
    }
    if (best > 0) textOutlined(`Best resource: ${best}`, FIELD.width / 2, y + 8, 19, PALETTE.muted, '600', 'center');
    textOutlined('Press Enter or click to fly again', FIELD.width / 2, 640, 24, '#7ddf8a', '800', 'center');
  }

  return {
    draw(world, screen, best) {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.setTransform(scale, 0, 0, scale, offsetX, offsetY);
      const time = performance.now();
      drawStarfield(world, time);
      drawStar();
      for (const site of SITES) drawPlanet(world, site);
      drawNavLine(world);
      drawScanPulse(world);
      drawShip(world);
      drawHud(world);
      drawLog(world);
      drawButtons(world);
      drawHints();
      drawBanner(world);
      if (screen === SCREEN_TITLE) drawTitle(world);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawOver(world, best);
    },
  };
}
