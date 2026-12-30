// Keyboard and mouse, normalised into game intents.
export function makeInput(canvas) {
  const input = {
    mouseX: 640, mouseY: 360, mouseDown: false,
    space: false, spacePressed: false, keys: new Set(), clicked: false,
  };
  const toLocal = (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * 1280;
    input.mouseY = ((e.clientY - r.top) / r.height) * 720;
  };
  canvas.addEventListener('pointermove', toLocal);
  canvas.addEventListener('pointerdown', (e) => { toLocal(e); input.mouseDown = true; input.clicked = true; });
  window.addEventListener('pointerup', () => { input.mouseDown = false; });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); if (!input.space) input.spacePressed = true; input.space = true; }
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') input.space = false;
    input.keys.delete(e.code);
  });
  input.consumeClick = () => { const c = input.clicked; input.clicked = false; return c; };
  input.consumeSpace = () => { const c = input.spacePressed; input.spacePressed = false; return c; };
  input.pressed = (code) => {
    if (!input.keys.has(code)) return false;
    input.keys.delete(code);
    return true;
  };
  return input;
}
