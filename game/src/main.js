// Granite & Ice — a complete curling match: four ends, eight stones a side,
// hammer advantage, sweeping, and a rival skip who reads the house.
import { SHEET, STONES_PER_END, ENDS, TEAMS, DIFFICULTY } from './config.js';
import { makeStone, stepAll, anyMoving, enforceHogRule, scoreEnd, simulate, speed, clamp } from './physics.js';
import { chooseShot, shotTo } from './ai.js';
import { render, makeCamera, VIEW_W, VIEW_H } from './render.js';
import { makeInput } from './input.js';
import { ensureAudio, setRumble, clack, chime, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W; canvas.height = VIEW_H;
const g = canvas.getContext('2d');
const input = makeInput(canvas);
const params = new URLSearchParams(location.search);

const state = {
  phase: 'title',           // title | aim | sliding | ai-think | end-banner | match-over
  stones: [], scores: [], totals: [0, 0], end: 0, hammer: 0,
  thrown: [0, 0], turn: 0, activeStone: null, sweeping: false,
  counting: [], banner: null, difficulty: 'pro',
  aim: { angle: 0, power: 3.05, spin: 1, targetU: SHEET.teeU, targetV: 0, preview: [], powerLabel: '' },
  phaseLabel: '', hint: '', matchOver: false, timer: 0, chargeDir: 1, charging: false,
  aiShot: null, lastLabel: '',
};
Object.defineProperty(state, 'stonesLeft', {
  get: () => [STONES_PER_END - state.thrown[0], STONES_PER_END - state.thrown[1]],
});
Object.defineProperty(state, 'difficultyLabel', {
  get: () => DIFFICULTY[state.difficulty].label,
});
const cam = makeCamera();

function newMatch() {
  state.scores = []; state.totals = [0, 0]; state.end = 0;
  state.hammer = Math.random() < 0.5 ? 0 : 1; state.matchOver = false;
  newEnd();
}
function newEnd() {
  state.stones = []; state.thrown = [0, 0]; state.counting = [];
  state.banner = null; state.activeStone = null;
  nextTurn();
}
function thrower() {
  // Hammer team throws last; teams alternate until both are out of stones.
  const total = state.thrown[0] + state.thrown[1];
  const first = 1 - state.hammer;
  return total % 2 === 0 ? first : state.hammer;
}
function nextTurn() {
  if (state.thrown[0] >= STONES_PER_END && state.thrown[1] >= STONES_PER_END) return finishEnd();
  state.turn = thrower();
  state.sweeping = false; state.charging = false;
  if (state.turn === 0) {
    state.phase = 'aim';
    resetAim();
    state.phaseLabel = `Your stone ${state.thrown[0] + 1} of ${STONES_PER_END} — call the shot`;
    state.hint = 'Mouse aims · Q/E turn · hold SPACE for weight · M mute · R restart';
  } else {
    state.phase = 'ai-think'; state.timer = 1.15;
    state.phaseLabel = 'Rival skip is reading the house…';
    state.hint = 'Watch the line — you will sweep your own stones';
  }
}
function resetAim() {
  const s = shotTo(state.stones, 0, SHEET.teeU, 0, state.aim.spin);
  state.aim.angle = s.angle; state.aim.power = s.power;
  state.aim.targetU = SHEET.teeU; state.aim.targetV = 0;
}
function deliver(shot) {
  const stone = makeStone(shot.team, SHEET.hackU, 0);
  stone.vu = Math.cos(shot.angle) * shot.power;
  stone.vv = Math.sin(shot.angle) * shot.power;
  stone.spin = shot.spin; stone.moving = true;
  state.stones.push(stone);
  state.activeStone = stone;
  state.thrown[shot.team]++;
  state.phase = 'sliding';
  state.phaseLabel = shot.team === 0
    ? 'Stone away — hold SPACE to sweep it home'
    : `Rival plays: ${state.lastLabel || 'a stone'}`;
  state.hint = shot.team === 0 ? 'Hold SPACE / mouse to sweep: straighter and farther' : 'Sweeping bends the line — watch the brush trail';
}
function finishEnd() {
  const { team, points, counting } = scoreEnd(state.stones);
  state.counting = counting;
  const row = [0, 0];
  if (team >= 0) row[team] = points;
  state.scores[state.end] = row;
  state.totals[0] += row[0]; state.totals[1] += row[1];
  chime(team === 0);
  const last = state.end >= ENDS - 1;
  if (team >= 0) state.hammer = 1 - team;   // blank end: hammer stays
  state.phase = last ? 'match-over' : 'end-banner';
  state.matchOver = last;
  state.timer = 3.4;
  const scoreText = team === -1 ? 'Blank end — no score'
    : `${TEAMS[team].name} score${team === 0 ? '' : 's'} ${points}`;
  state.banner = last
    ? { title: state.totals[0] === state.totals[1] ? 'A DRAWN MATCH' : state.totals[0] > state.totals[1] ? 'YOU WIN THE MATCH' : 'RIVAL TAKES IT',
        sub: `Final ${state.totals[0]} – ${state.totals[1]} · click or SPACE for a rematch` }
    : { title: `END ${state.end + 1}: ${scoreText.toUpperCase()}`,
        sub: `Match ${state.totals[0]} – ${state.totals[1]} · hammer to ${TEAMS[state.hammer].name}` };
  state.phaseLabel = scoreText;
  state.hint = last ? 'Click or SPACE to play again' : 'Next end coming up';
}

function updateAim(dt) {
  // Mouse sets the broom target on the ice; arrow keys fine-tune the line.
  const span = cam.span, scale = VIEW_W / span;
  const u = cam.u + (input.mouseX - VIEW_W / 2) / scale;
  const v = (input.mouseY - 414) / (scale * 1.27);
  if (u > SHEET.hackU + 4) { state.aim.targetU = clamp(u, 12, 33); state.aim.targetV = clamp(v, -2.2, 2.2); }
  if (input.pressed('KeyQ')) state.aim.spin = 1;
  if (input.pressed('KeyE')) state.aim.spin = -1;
  if (input.keys.has('ArrowLeft')) state.aim.targetV -= dt * 0.7;
  if (input.keys.has('ArrowRight')) state.aim.targetV += dt * 0.7;
  if (input.keys.has('ArrowUp')) state.aim.targetU += dt * 2.2;
  if (input.keys.has('ArrowDown')) state.aim.targetU -= dt * 2.2;
  const base = shotTo(state.stones, 0, state.aim.targetU, state.aim.targetV, state.aim.spin);
  state.aim.angle = base.angle;
  // Hold SPACE (or mouse) to charge weight beyond / below the called shot.
  const holding = input.space || input.mouseDown;
  if (holding && !state.charging) { state.charging = true; state.chargeDir = 1; state.aim.power = base.power - 0.55; }
  if (state.charging && holding) {
    state.aim.power += state.chargeDir * dt * 1.5;
    if (state.aim.power > 5.3) state.chargeDir = -1;
    if (state.aim.power < 1.7) state.chargeDir = 1;
  }
  if (state.charging && !holding) {
    state.charging = false;
    ensureAudio();
    deliver({ team: 0, angle: state.aim.angle, power: state.aim.power, spin: state.aim.spin });
    return;
  }
  if (!state.charging) state.aim.power = base.power;
  const p = state.aim.power;
  state.aim.powerLabel = p < 2.6 ? 'guard weight' : p < 3.25 ? 'draw weight' : p < 3.9 ? 'firm draw' : p < 4.6 ? 'take-out weight' : 'peel weight';
  // Preview the line the stone will actually take, curl included.
  const { stone } = simulate(state.stones, { team: 0, angle: state.aim.angle, power: p, spin: state.aim.spin });
  state.aim.preview = previewPath(state.aim);
  state.aim.restU = stone.u; state.aim.restV = stone.v;
}
function previewPath(aim) {
  const clones = state.stones.filter((s) => s.live).map((s) => ({ ...s, trail: [] }));
  const stone = makeStone(0, SHEET.hackU, 0);
  stone.vu = Math.cos(aim.angle) * aim.power;
  stone.vv = Math.sin(aim.angle) * aim.power;
  stone.spin = aim.spin;
  clones.push(stone);
  const pts = [{ u: stone.u, v: stone.v }];
  for (let t = 0; t < 30; t += 1 / 30) {
    stepAll(clones, 1 / 30, -1, null);
    if (t % 0.24 < 1 / 30) pts.push({ u: stone.u, v: stone.v });
    if (!anyMoving(clones)) break;
  }
  pts.push({ u: stone.u, v: stone.v });
  return pts;
}

function update(dt, t) {
  if (input.pressed('KeyM')) toggleMute();
  if (input.pressed('KeyR')) { newMatch(); return; }
  if (input.pressed('Digit1')) state.difficulty = 'club';
  if (input.pressed('Digit2')) state.difficulty = 'pro';
  if (input.pressed('Digit3')) state.difficulty = 'world';

  if (state.phase === 'title') {
    cam.u += (24 - cam.u) * dt * 2; cam.span += (17 - cam.span) * dt * 2;
    if (input.consumeClick() || input.consumeSpace()) { ensureAudio(); newMatch(); }
    state.phaseLabel = 'A four-end match on fresh pebble';
    state.hint = 'Click or SPACE to start · 1/2/3 difficulty';
    return;
  }
  if (state.phase === 'aim') {
    cam.u += (19.5 - cam.u) * dt * 2.2; cam.span += (24 - cam.span) * dt * 2.2;
    updateAim(dt);
  } else if (state.phase === 'ai-think') {
    cam.u += (26.5 - cam.u) * dt * 2; cam.span += (15 - cam.span) * dt * 2;
    state.timer -= dt;
    if (state.timer <= 0) {
      const d = DIFFICULTY[state.difficulty];
      const shot = chooseShot(state.stones, 1, STONES_PER_END - state.thrown[1], d.aiNoise);
      state.lastLabel = shot.label;
      state.aiSweepPlan = Math.random() < d.aiSweep;
      deliver(shot);
    }
  } else if (state.phase === 'sliding') {
    const stone = state.activeStone;
    const playerStone = stone && stone.team === 0;
    state.sweeping = !!(stone && stone.live && speed(stone) > 0.25 &&
      (playerStone ? (input.space || input.mouseDown)
                   : state.aiSweepPlan && stone.u > 14 && speed(stone) < 1.7));
    stepAll(state.stones, dt, state.sweeping ? stone.id : -1, (hit) => clack(hit));
    if (stone && stone.live && speed(stone) > 0.2) {
      stone.trail.push({ u: stone.u, v: stone.v });
      if (stone.trail.length > 220) stone.trail.shift();
    }
    setRumble(stone && stone.live ? speed(stone) : 0, state.sweeping);
    const focus = stone && stone.live ? stone.u : SHEET.teeU - 2;
    cam.u += (clamp(focus + 2.5, 13, 27) - cam.u) * dt * 2.4;
    cam.span += (14.5 - cam.span) * dt * 2;
    if (!anyMoving(state.stones)) {
      setRumble(0, false);
      if (stone) enforceHogRule(stone);
      state.sweeping = false;
      nextTurn();
    }
  } else if (state.phase === 'end-banner' || state.phase === 'match-over') {
    cam.u += (27.5 - cam.u) * dt * 1.8; cam.span += (13.5 - cam.span) * dt * 1.8;
    state.timer -= dt;
    if (state.phase === 'match-over') {
      if (input.consumeClick() || input.consumeSpace()) { ensureAudio(); newMatch(); }
    } else if (state.timer <= 0 || input.consumeClick()) {
      state.end++; newEnd();
    }
  }
  document.getElementById('status').textContent =
    `${state.phaseLabel}. Score you ${state.totals[0]}, rival ${state.totals[1]}, end ${state.end + 1}.`;
}

// ---- Screenshot staging: ?shot=cover|aim|sweep|end builds a real mid-match
// position through the same physics, so the cover shows the game itself.
function stageShot(name) {
  state.scores = [[2, 0], [0, 1]]; state.totals = [2, 1]; state.end = 2; state.hammer = 1;
  const place = (team, u, v, angle) => {
    const s = makeStone(team, u, v); s.angle = angle; state.stones.push(s); return s;
  };
  place(0, SHEET.teeU - 0.18, 0.12, 0.6);            // shot stone on the button
  place(1, SHEET.teeU + 0.55, -0.5, 2.2);
  place(0, SHEET.teeU - 0.9, -0.75, 1.4);
  place(1, SHEET.teeU - 1.35, 0.55, -0.7);
  place(0, SHEET.teeU + 1.15, 0.85, 2.9);
  place(1, SHEET.teeU - 3.0, 0.1, 0.2);              // centre guard
  place(0, SHEET.teeU - 2.4, -1.0, 1.9);
  state.thrown = [4, 3];
  if (name === 'aim') {
    state.phase = 'aim'; state.turn = 0;
    state.aim.spin = 1; state.aim.targetU = SHEET.teeU - 0.2; state.aim.targetV = 0.55;
    const s = shotTo(state.stones, 0, state.aim.targetU, state.aim.targetV, 1);
    state.aim.angle = s.angle; state.aim.power = s.power + 0.35;
    state.aim.powerLabel = 'firm draw';
    state.aim.preview = previewPath(state.aim);
    cam.u = 19.5; cam.span = 24;
    state.phaseLabel = 'Your stone 5 of 8 — draw around the guard';
    state.hint = 'Mouse aims · Q/E turn · hold SPACE for weight';
    state.frozen = true;
  } else if (name === 'end') {
    const { counting } = scoreEnd(state.stones);
    state.counting = counting;
    state.scores[2] = [2, 0]; state.totals = [4, 1];
    state.phase = 'end-banner'; state.timer = 99;
    state.banner = { title: 'END 3: YOU SCORE 2', sub: 'Match 4 – 1 · hammer to RIVAL' };
    state.phaseLabel = 'You score 2';
    state.hint = 'Next end coming up';
    cam.u = 27.5; cam.span = 13.5;
    state.frozen = true;
  } else {
    // cover / sweep: a stone on its way in, sweepers working, trail behind
    const stone = place(0, SHEET.teeU - 4.6, 0.42, 0.9);
    stone.vu = 1.55; stone.vv = -0.1; stone.spin = 1; stone.moving = true;
    for (let i = 0; i < 90; i++) {
      const f = i / 90;
      stone.trail.push({ u: SHEET.hackU + 3 + (stone.u - SHEET.hackU - 3) * f, v: 0.42 * f * f + Math.sin(f * 5) * 0.05 });
    }
    state.activeStone = stone; state.sweeping = true; state.phase = 'sliding';
    state.phaseLabel = 'Stone away — sweeping it home';
    state.hint = 'Hold SPACE / mouse to sweep: straighter and farther';
    cam.u = name === 'sweep' ? 27.6 : 26.8; cam.span = name === 'sweep' ? 11.5 : 14.5;
    state.frozen = true;
  }
}
const shot = params.get('shot');
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!state.frozen) update(dt, now / 1000);
  render(g, state, cam, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
