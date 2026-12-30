// Synthesised rink sound: stone rumble, granite clack, brush swish. No assets.
let ctx = null, master = null, rumble = null, muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
  } catch { ctx = null; }
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}
export function setRumble(level, sweeping) {
  if (!ctx) return;
  if (!rumble) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(2); src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 320;
    const gain = ctx.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    rumble = { filter, gain };
  }
  const t = ctx.currentTime;
  rumble.gain.gain.setTargetAtTime(Math.min(0.22, level * 0.09), t, 0.08);
  rumble.filter.frequency.setTargetAtTime(sweeping ? 1400 : 320, t, 0.1);
}
export function clack(strength) {
  if (!ctx || strength < 0.03) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1900 + strength * 900, t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
  gain.gain.setValueAtTime(strength * 0.5, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  osc.connect(gain).connect(master);
  osc.start(t); osc.stop(t + 0.14);
}
export function chime(good) {
  if (!ctx) return;
  const notes = good ? [523, 659, 784] : [392, 330, 262];
  notes.forEach((f, i) => {
    const t = ctx.currentTime + i * 0.13;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'triangle'; osc.frequency.value = f;
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    osc.connect(gain).connect(master);
    osc.start(t); osc.stop(t + 0.45);
  });
}
