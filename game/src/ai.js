// The rival skip: reads the house, weighs draw / guard / take-out / freeze,
// and plays the shot whose simulated end position scores best.
import { SHEET } from './config.js';
import { simulate, scoreEnd, distToTee, clamp } from './physics.js';

// Angle and weight that carry a stone to (u, v) with the chosen turn.
// Found by shooting the simulation and correcting, so curl is accounted for.
export function shotTo(stones, team, u, v, spin, extraPower = 0) {
  let angle = Math.atan2(v, u - SHEET.hackU);
  let power = Math.sqrt(2 * 0.16 * (u - SHEET.hackU)) * 1.02 + extraPower;
  for (let i = 0; i < 5; i++) {
    const { stone } = simulate(stones, { team, angle, power, spin });
    const du = u - stone.u, dv = v - stone.v;
    if (Math.hypot(du, dv) < 0.03) break;
    angle += dv / Math.max(8, u - SHEET.hackU);
    power += du * 0.16 / Math.max(power, 1);
  }
  return { team, angle, power: clamp(power, 1.2, 5.4), spin };
}

function evaluate(stones, team) {
  const { team: scorer, points } = scoreEnd(stones);
  let value = scorer === team ? points * 1.6 : scorer === -1 ? 0 : -points * 1.6;
  // Tie-break texture: own stones near the tee and guards in front are assets.
  for (const s of stones) {
    if (!s.live) continue;
    const d = distToTee(s);
    const sign = s.team === team ? 1 : -1;
    if (d < 2.4) value += sign * (2.4 - d) * 0.35;
    if (s.u > SHEET.hogU && s.u < SHEET.teeU - 1.9 && Math.abs(s.v) < 1.1) value += sign * 0.18;
  }
  return value;
}

export function chooseShot(stones, team, stonesLeft, noise) {
  const live = stones.filter((s) => s.live);
  const mine = live.filter((s) => s.team === team);
  const theirs = live.filter((s) => s.team !== team)
    .sort((a, b) => distToTee(a) - distToTee(b));
  const candidates = [];
  const add = (shot, label) => candidates.push({ ...shot, label });

  // Draws: to the button, either side of it, and behind cover.
  for (const spin of [1, -1]) {
    add(shotTo(stones, team, SHEET.teeU, 0, spin), 'draw to the button');
    add(shotTo(stones, team, SHEET.teeU - 0.55, 0.5 * spin, spin), 'draw, top of the house');
    add(shotTo(stones, team, SHEET.teeU + 0.7, -0.45 * spin, spin), 'draw behind');
  }
  // Guard when ahead in the house or early in the end.
  if (mine.length && (!theirs.length || distToTee(mine[0]) < distToTee(theirs[0])) || stonesLeft >= 6) {
    add(shotTo(stones, team, SHEET.teeU - 3.1, 0.15, 1), 'centre guard');
    add(shotTo(stones, team, SHEET.teeU - 2.6, -0.8, -1), 'corner guard');
  }
  // Take-outs and the freeze on their best stones.
  for (const target of theirs.slice(0, 3)) {
    for (const spin of [1, -1]) {
      add(shotTo(stones, team, target.u, target.v, spin, 0.85), 'take-out');
      add(shotTo(stones, team, target.u, target.v, spin, 1.7), 'peel');
    }
    add(shotTo(stones, team, target.u - 0.32, target.v, target.v > 0 ? -1 : 1), 'freeze');
  }

  let best = null;
  for (const c of candidates) {
    const { stones: after } = simulate(stones, c);
    const value = evaluate(after, team) + (Math.random() - 0.5) * noise;
    if (!best || value > best.value) best = { ...c, value };
  }
  // Execution error: the rival is human, more so on Club.
  best.angle += (Math.random() - 0.5) * noise * 0.012;
  best.power *= 1 + (Math.random() - 0.5) * noise * 0.05;
  return best;
}
