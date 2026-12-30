// Stone physics: ice friction, curl from the turn, granite collisions, sweeping.
import { SHEET, STONE_R, FRICTION, CURL, RESTITUTION } from './config.js';

let nextId = 1;
export function makeStone(team, u, v) {
  return {
    id: nextId++, team, u, v, vu: 0, vv: 0, spin: 0,
    angle: Math.random() * Math.PI * 2, moving: false, live: true,
    crossedHog: false, touched: false, trail: [],
  };
}
export const speed = (s) => Math.hypot(s.vu, s.vv);
export const distToTee = (s) => Math.hypot(s.u - SHEET.teeU, s.v);

// One fixed step. `sweeping` is true while sweepers work the stone's line:
// it eases friction and straightens the curl, as on real ice.
export function stepStone(s, dt, sweeping) {
  const sp = speed(s);
  if (sp < 0.015) { s.vu = 0; s.vv = 0; s.moving = false; return; }
  s.moving = true;
  const dirU = s.vu / sp, dirV = s.vv / sp;
  const friction = FRICTION * (sweeping ? 0.62 : 1);
  // Curl bites harder as the stone slows: the classic late break.
  const curl = CURL * s.spin * (sweeping ? 0.35 : 1) * Math.min(2.2, 1.15 / Math.max(sp, 0.35));
  const au = -dirU * friction - dirV * curl;
  const av = -dirV * friction + dirU * curl;
  s.vu += au * dt; s.vv += av * dt;
  s.u += s.vu * dt; s.v += s.vv * dt;
  s.angle += s.spin * dt * 1.4;
  if (s.u > SHEET.hogU) s.crossedHog = true;
}

// Equal-mass elastic collision with a whisper of spin transfer.
export function collide(a, b, onHit) {
  const du = b.u - a.u, dv = b.v - a.v;
  const d2 = du * du + dv * dv, min = STONE_R * 2;
  if (d2 >= min * min || d2 === 0) return;
  const d = Math.sqrt(d2), nu = du / d, nv = dv / d;
  const overlap = (min - d) / 2;
  a.u -= nu * overlap; a.v -= nv * overlap;
  b.u += nu * overlap; b.v += nv * overlap;
  const rel = (a.vu - b.vu) * nu + (a.vv - b.vv) * nv;
  if (rel <= 0) return;
  const impulse = ((1 + RESTITUTION) / 2) * rel;
  a.vu -= impulse * nu; a.vv -= impulse * nv;
  b.vu += impulse * nu; b.vv += impulse * nv;
  a.touched = b.touched = true;
  const tangent = (a.vu - b.vu) * -nv + (a.vv - b.vv) * nu;
  b.spin = clamp(b.spin + tangent * 0.12, -1, 1);
  a.spin = clamp(a.spin - tangent * 0.05, -1, 1);
  if (onHit) onHit(Math.min(1, rel / 2.2), b);
}

export function stepAll(stones, dt, sweepId, onHit) {
  const sub = 4, h = dt / sub;
  for (let i = 0; i < sub; i++) {
    for (const s of stones) if (s.live) stepStone(s, h, s.id === sweepId);
    for (let a = 0; a < stones.length; a++)
      for (let b = a + 1; b < stones.length; b++)
        if (stones[a].live && stones[b].live) collide(stones[a], stones[b], onHit);
  }
  for (const s of stones) {
    if (!s.live) continue;
    if (Math.abs(s.v) > SHEET.halfWidth + STONE_R || s.u > SHEET.backU + STONE_R || s.u < -1) s.live = false;
  }
}
export const anyMoving = (stones) => stones.some((s) => s.live && speed(s) > 0.015);

// A delivered stone that stops short of the hog line untouched is removed.
export function enforceHogRule(stone) {
  if (stone.live && !stone.crossedHog && !stone.touched) stone.live = false;
}

// Who scores the end, and how many: closest stone's team counts every
// stone nearer the tee than the opponent's best.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter((s) => s.live && distToTee(s) <= SHEET.rings[0] + STONE_R)
    .sort((a, b) => distToTee(a) - distToTee(b));
  if (!inHouse.length) return { team: -1, points: 0, counting: [] };
  const team = inHouse[0].team;
  const counting = [];
  for (const s of inHouse) {
    if (s.team !== team) break;
    counting.push(s);
  }
  return { team, points: counting.length, counting };
}

// Simulate a delivery on a clone; the AI and the aim preview share this.
export function simulate(stones, shot) {
  const clones = stones.filter((s) => s.live).map((s) => ({ ...s, trail: [] }));
  const stone = makeStone(shot.team, SHEET.hackU, 0);
  stone.vu = Math.cos(shot.angle) * shot.power;
  stone.vv = Math.sin(shot.angle) * shot.power;
  stone.spin = shot.spin;
  clones.push(stone);
  for (let t = 0; t < 30; t += 1 / 60) {
    stepAll(clones, 1 / 60, -1, null);
    if (!anyMoving(clones)) break;
  }
  enforceHogRule(stone);
  return { stones: clones, stone };
}
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
