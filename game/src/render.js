// Top-down rink rendering: pebbled ice, the house, granite stones,
// brush trails, sweepers, and the scoreboard in the sport's own spirit.
import { SHEET, STONE_R, TEAMS, ENDS } from './config.js';
import { distToTee, clamp } from './physics.js';

export const VIEW_W = 1280, VIEW_H = 720;
const BOARD_H = 108;               // scoreboard strip across the top
let pebble = null;

function makePebble() {
  pebble = document.createElement('canvas');
  pebble.width = pebble.height = 256;
  const g = pebble.getContext('2d');
  g.fillStyle = '#e8f1f6'; g.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * 256, y = rnd() * 256, r = 0.6 + rnd() * 1.5;
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.55)' : 'rgba(150,180,200,0.28)';
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
}

// Camera: centre u and metres across the screen. The sheet is drawn
// left (hack) to right (house); v across becomes screen y.
export function makeCamera() { return { u: 24, span: 17 }; }
function projector(cam) {
  const scale = VIEW_W / cam.span;
  const top = BOARD_H + 26, height = VIEW_H - top - 54;
  const midY = top + height / 2;
  return {
    scale,
    x: (u) => VIEW_W / 2 + (u - cam.u) * scale,
    y: (v) => midY + v * scale * 1.27,   // gentle vertical stretch: stones read round, sheet reads wide
    top, height, midY,
  };
}

function drawSheet(g, cam, p) {
  const grad = g.createLinearGradient(0, p.top, 0, p.top + p.height);
  grad.addColorStop(0, '#dfeef6'); grad.addColorStop(0.5, '#f2f8fb'); grad.addColorStop(1, '#d9e9f2');
  g.fillStyle = '#16222e'; g.fillRect(0, BOARD_H, VIEW_W, VIEW_H - BOARD_H);
  const y0 = p.y(-SHEET.halfWidth), y1 = p.y(SHEET.halfWidth);
  g.fillStyle = grad; g.fillRect(0, y0, VIEW_W, y1 - y0);
  if (!pebble) makePebble();
  g.save();
  g.beginPath(); g.rect(0, y0, VIEW_W, y1 - y0); g.clip();
  g.globalAlpha = 0.5;
  const pat = g.createPattern(pebble, 'repeat');
  g.fillStyle = pat;
  g.fillRect(-((cam.u * p.scale) % 256), y0, VIEW_W + 256, y1 - y0);
  g.globalAlpha = 1;
  // Centre line and side lines
  g.strokeStyle = 'rgba(40,90,140,0.35)'; g.lineWidth = 2;
  line(g, 0, p.y(0), VIEW_W, p.y(0));
  g.strokeStyle = 'rgba(30,60,90,0.8)'; g.lineWidth = 3;
  line(g, 0, y0, VIEW_W, y0); line(g, 0, y1, VIEW_W, y1);
  // Hog line, tee line, back line
  g.fillStyle = 'rgba(215,38,61,0.75)';
  g.fillRect(p.x(SHEET.hogU) - 3, y0, 6, y1 - y0);
  g.strokeStyle = 'rgba(40,90,140,0.55)'; g.lineWidth = 2;
  line(g, p.x(SHEET.teeU), y0, p.x(SHEET.teeU), y1);
  line(g, p.x(SHEET.backU), y0, p.x(SHEET.backU), y1);
  // The house: blue, white, red, button
  const cx = p.x(SHEET.teeU), cy = p.y(0);
  const ringCols = ['#2b6cb0', '#f7fafc', '#c53030', '#f7fafc'];
  SHEET.rings.forEach((r, i) => {
    g.fillStyle = ringCols[i];
    g.beginPath();
    g.ellipse(cx, cy, r * p.scale, r * p.scale * 1.27, 0, 0, 7);
    g.fill();
  });
  g.strokeStyle = 'rgba(30,60,90,0.35)'; g.lineWidth = 1.5;
  SHEET.rings.forEach((r) => {
    g.beginPath(); g.ellipse(cx, cy, r * p.scale, r * p.scale * 1.27, 0, 0, 7); g.stroke();
  });
  // Hack
  g.fillStyle = '#243447';
  g.fillRect(p.x(SHEET.hackU) - 14, p.y(-0.22), 10, p.y(0.22) - p.y(-0.22));
  g.fillRect(p.x(SHEET.hackU) - 4, p.y(-0.3), 4, p.y(-0.05) - p.y(-0.3));
  g.fillRect(p.x(SHEET.hackU) - 4, p.y(0.05), 4, p.y(0.3) - p.y(0.05));
  g.restore();
  // Boards with rink character
  g.fillStyle = '#0e2a3f'; g.fillRect(0, y0 - 26, VIEW_W, 26); g.fillRect(0, y1, VIEW_W, 26);
  g.font = '700 15px Georgia, serif'; g.textAlign = 'center';
  const words = ['GRANITE & ICE', 'EST. 2026', 'SWEEP HARD', 'HAMMER TIME', 'THE BUTTON'];
  for (let i = 0; i < 5; i++) {
    g.fillStyle = i % 2 ? '#9fd8ef' : '#ffd166';
    const bx = ((i * 340 - cam.u * p.scale * 0.6) % (VIEW_W + 340) + VIEW_W + 340) % (VIEW_W + 340) - 170;
    g.fillText(words[i], bx, y0 - 8);
    g.fillText(words[(i + 2) % 5], bx, y1 + 18);
  }
}
function line(g, x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }

function drawStone(g, p, s, highlight) {
  const x = p.x(s.u), y = p.y(s.v), r = STONE_R * p.scale * 1.28;
  g.fillStyle = 'rgba(20,40,60,0.28)';
  g.beginPath(); g.ellipse(x + 3, y + 5, r, r * 0.82, 0, 0, 7); g.fill();
  const grad = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  grad.addColorStop(0, '#8d99a6'); grad.addColorStop(0.65, '#5b6773'); grad.addColorStop(1, '#39434d');
  g.fillStyle = grad;
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.4;
  g.beginPath(); g.arc(x, y, r * 0.86, 0, 7); g.stroke();
  // Handle in team colours, turned by the stone's rotation
  const team = TEAMS[s.team];
  g.save(); g.translate(x, y); g.rotate(s.angle);
  g.fillStyle = team.colour;
  roundRect(g, -r * 0.72, -r * 0.2, r * 1.44, r * 0.4, r * 0.2); g.fill();
  g.fillStyle = team.light;
  roundRect(g, -r * 0.72, -r * 0.2, r * 1.44, r * 0.16, r * 0.08); g.fill();
  g.fillStyle = '#e8edf1';
  g.beginPath(); g.arc(0, 0, r * 0.17, 0, 7); g.fill();
  g.restore();
  if (highlight) {
    g.strokeStyle = '#fff'; g.lineWidth = 2.5;
    g.setLineDash([6, 5]);
    g.beginPath(); g.arc(x, y, r + 7, 0, 7); g.stroke();
    g.setLineDash([]);
  }
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawTrail(g, p, trail, colour) {
  if (trail.length < 2) return;
  g.strokeStyle = colour; g.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1], b = trail[i];
    g.globalAlpha = 0.05 + 0.3 * (i / trail.length);
    g.lineWidth = 3 + 9 * (i / trail.length);
    line(g, p.x(a.u), p.y(a.v), p.x(b.u), p.y(b.v));
  }
  g.globalAlpha = 1;
}

// Two sweepers working the line ahead of the stone, brushes down.
function drawSweepers(g, p, s, t, team) {
  const sp = Math.hypot(s.vu, s.vv) || 1;
  const du = s.vu / sp, dv = s.vv / sp;
  for (const side of [-1, 1]) {
    const bu = s.u + du * 0.55 - dv * side * 0.34;
    const bv = s.v + dv * 0.55 + du * side * 0.34;
    const bx = p.x(bu), by = p.y(bv);
    const scrub = Math.sin(t * 26 + side * 2) * 7;
    // Brush trail: polished streaks where the brush has passed
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 7; g.lineCap = 'round';
    line(g, bx - du * 46, by - dv * 46 + scrub * 0.4, bx + scrub * 0.3, by + scrub);
    g.strokeStyle = 'rgba(160,210,240,0.8)'; g.lineWidth = 3;
    line(g, bx - du * 60, by - dv * 60 - scrub * 0.4, bx, by - scrub * 0.6);
    // Sweeper figure from above: shoulders, head, brush handle
    const px = bx - du * 34, py = by - dv * 34;
    g.strokeStyle = '#5a4632'; g.lineWidth = 4;
    line(g, px, py, bx, by);
    g.fillStyle = TEAMS[team].dark;
    g.beginPath(); g.ellipse(px, py, 13, 10, Math.atan2(dv, du), 0, 7); g.fill();
    g.fillStyle = '#e8c39a';
    g.beginPath(); g.arc(px + du * 6, py + dv * 6, 6.5, 0, 7); g.fill();
    g.fillStyle = TEAMS[team].colour;
    g.beginPath(); g.arc(px + du * 6, py + dv * 6, 6.5, Math.PI, Math.PI * 2); g.fill();
  }
}

function drawScoreboard(g, state) {
  g.fillStyle = '#0c1a28'; g.fillRect(0, 0, VIEW_W, BOARD_H);
  g.fillStyle = '#12314a'; g.fillRect(0, BOARD_H - 4, VIEW_W, 4);
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillStyle = '#f4f8fb';
  g.font = '800 30px Georgia, serif';
  g.fillText('GRANITE & ICE', 26, 34);
  g.font = '600 15px system-ui, sans-serif';
  g.fillStyle = '#9fd8ef';
  g.fillText(state.phaseLabel, 27, 68);
  // End-by-end table, as on a club scoreboard
  const tx = 590, tw = 62;
  g.font = '700 14px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillStyle = '#7fa6bd';
  for (let e = 0; e < ENDS; e++) g.fillText(String(e + 1), tx + e * tw + tw / 2, 24);
  g.fillText('TOTAL', tx + ENDS * tw + 42, 24);
  TEAMS.forEach((team, ti) => {
    const y = 52 + ti * 34;
    g.fillStyle = team.colour;
    g.beginPath(); g.arc(tx - 92, y, 10, 0, 7); g.fill();
    g.fillStyle = '#f4f8fb'; g.font = '800 17px system-ui, sans-serif'; g.textAlign = 'left';
    g.fillText(team.name, tx - 74, y + 1);
    g.textAlign = 'center'; g.font = '700 20px system-ui, sans-serif';
    for (let e = 0; e < ENDS; e++) {
      const v = state.scores[e] ? state.scores[e][ti] : null;
      g.fillStyle = e === state.end && !state.matchOver ? '#ffd166' : '#cfe3ee';
      g.fillText(v === null ? '·' : String(v), tx + e * tw + tw / 2, y + 1);
    }
    g.fillStyle = '#fff'; g.font = '900 26px system-ui, sans-serif';
    g.fillText(String(state.totals[ti]), tx + ENDS * tw + 42, y + 1);
  });
  // Hammer and stones remaining
  const hx = 1090;
  g.textAlign = 'left'; g.fillStyle = '#ffd166'; g.font = '800 16px system-ui, sans-serif';
  g.fillText(`END ${Math.min(state.end + 1, ENDS)} / ${ENDS}`, hx, 26);
  g.fillStyle = '#cfe3ee'; g.font = '600 14px system-ui, sans-serif';
  g.fillText(`🔨 hammer: ${TEAMS[state.hammer].name}`, hx, 52);
  TEAMS.forEach((team, ti) => {
    for (let i = 0; i < state.stonesLeft[ti]; i++) {
      g.fillStyle = team.colour;
      g.beginPath(); g.arc(hx + 8 + i * 20, 76 + ti * 20, 7, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.65)';
      g.beginPath(); g.arc(hx + 8 + i * 20, 76 + ti * 20, 2.6, 0, 7); g.fill();
    }
  });
}

function drawAim(g, p, state) {
  const { aim } = state;
  const x0 = p.x(SHEET.hackU), y0 = p.y(0);
  // Predicted line with curl, fading as it goes
  const pts = aim.preview;
  g.lineCap = 'round';
  for (let i = 1; i < pts.length; i++) {
    g.strokeStyle = `rgba(20,80,150,${0.85 * (1 - i / pts.length) + 0.15})`;
    g.lineWidth = 4.5;
    g.setLineDash([2, 9]);
    line(g, p.x(pts[i - 1].u), p.y(pts[i - 1].v), p.x(pts[i].u), p.y(pts[i].v));
  }
  g.setLineDash([]);
  const end = pts[pts.length - 1];
  if (end) {
    g.strokeStyle = '#ffd166'; g.lineWidth = 3;
    g.beginPath(); g.arc(p.x(end.u), p.y(end.v), 13, 0, 7); g.stroke();
    line(g, p.x(end.u) - 18, p.y(end.v), p.x(end.u) + 18, p.y(end.v));
  }
  // Broom target at the skip's call
  const bx = p.x(aim.targetU), by = p.y(aim.targetV);
  g.strokeStyle = '#ffd166'; g.lineWidth = 4;
  line(g, bx, by - 26, bx, by + 10);
  g.fillStyle = '#ffd166';
  g.beginPath(); g.moveTo(bx - 11, by + 10); g.lineTo(bx + 11, by + 10); g.lineTo(bx + 6, by + 24); g.lineTo(bx - 6, by + 24); g.closePath(); g.fill();
  drawStone(g, p, { u: SHEET.hackU, v: 0, angle: aim.spin * 0.7, team: state.turn }, true);
  // Weight meter and turn indicator
  const mx = 46, my = VIEW_H - 44;
  g.fillStyle = 'rgba(10,25,40,0.82)';
  roundRect(g, mx - 16, my - 58, 330, 86, 12); g.fill();
  g.fillStyle = '#cfe3ee'; g.font = '700 14px system-ui, sans-serif'; g.textAlign = 'left';
  g.fillText('WEIGHT', mx, my - 38);
  g.fillStyle = '#274b66'; roundRect(g, mx, my - 28, 296, 16, 8); g.fill();
  const frac = clamp((aim.power - 1.6) / 3.6, 0, 1);
  const grad = g.createLinearGradient(mx, 0, mx + 296, 0);
  grad.addColorStop(0, '#57cc99'); grad.addColorStop(0.62, '#ffd166'); grad.addColorStop(1, '#ef476f');
  g.fillStyle = grad; roundRect(g, mx, my - 28, 296 * frac, 16, 8); g.fill();
  g.fillStyle = '#fff'; g.font = '600 13px system-ui, sans-serif';
  g.fillText(aim.powerLabel, mx, my + 8);
  g.fillText(aim.spin > 0 ? 'turn ⟳ in-turn (Q/E)' : 'turn ⟲ out-turn (Q/E)', mx + 168, my + 8);
}

function drawBanner(g, title, sub) {
  g.fillStyle = 'rgba(8,20,34,0.62)'; g.fillRect(0, BOARD_H, VIEW_W, VIEW_H - BOARD_H);
  g.textAlign = 'center';
  g.fillStyle = '#fff'; g.font = '900 64px Georgia, serif';
  g.fillText(title, VIEW_W / 2, 360);
  g.fillStyle = '#cfe3ee'; g.font = '600 24px system-ui, sans-serif';
  g.fillText(sub, VIEW_W / 2, 412);
}

export function render(g, state, cam, t) {
  const p = projector(cam);
  drawSheet(g, cam, p);
  for (const s of state.stones) if (s.live) drawTrail(g, p, s.trail, 'rgba(120,190,230,1)');
  const sorted = [...state.stones].filter((s) => s.live).sort((a, b) => a.v - b.v);
  for (const s of sorted) drawStone(g, p, s, state.counting.includes(s));
  if (state.activeStone && state.activeStone.live && state.sweeping) {
    drawSweepers(g, p, state.activeStone, t, state.activeStone.team);
  }
  if (state.phase === 'aim') drawAim(g, p, state);
  drawScoreboard(g, state);
  // Footer hints
  g.fillStyle = 'rgba(10,25,40,0.78)';
  roundRect(g, VIEW_W - 512, VIEW_H - 40, 486, 30, 9); g.fill();
  g.fillStyle = '#cfe3ee'; g.font = '600 13.5px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText(state.hint, VIEW_W - 269, VIEW_H - 24);
  if (state.banner) drawBanner(g, state.banner.title, state.banner.sub);
  if (state.phase === 'title') {
    drawBanner(g, 'GRANITE & ICE', 'Four ends against the rival skip · click or press SPACE to play');
    g.fillStyle = '#ffd166'; g.font = '700 19px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText('Aim with the mouse · Q/E set the turn · hold SPACE for weight, release to deliver · hold SPACE to sweep', VIEW_W / 2, 468);
    g.fillText(`Difficulty: ${state.difficultyLabel}  (1 Club · 2 Pro · 3 World)`, VIEW_W / 2, 502);
  }
}
export { distToTee };
