// Sheet geometry and tuning for Granite & Ice, in metres.
// u runs down the sheet (hack -> house), v runs across it.
export const SHEET = {
  halfWidth: 2.375,        // 4.75 m sheet
  hackU: 1.2,
  hogU: 23.0,              // far hog line
  teeU: 30.0,              // centre of the house
  backU: 32.2,             // back line
  endU: 33.4,              // boards
  rings: [1.83, 1.22, 0.61, 0.15],
};
export const STONE_R = 0.145;
export const FRICTION = 0.16;      // m/s^2, pebbled ice
export const CURL = 0.052;         // lateral accel at full turn, grows as the stone slows
export const RESTITUTION = 0.93;   // granite on granite
export const STONES_PER_END = 8;
export const ENDS = 4;
export const TEAMS = [
  { id: 'you', name: 'YOU', colour: '#d7263d', dark: '#8f1626', light: '#ff7a8a' },
  { id: 'ai', name: 'RIVAL', colour: '#f2a007', dark: '#9a6400', light: '#ffd166' },
];
export const DIFFICULTY = {
  club: { label: 'Club', aiNoise: 0.16, aiSweep: 0.3 },
  pro: { label: 'Pro', aiNoise: 0.07, aiSweep: 0.65 },
  world: { label: 'World', aiNoise: 0.03, aiSweep: 0.9 },
};
