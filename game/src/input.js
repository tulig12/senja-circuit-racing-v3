// Keyboard + mouse input. Holds the live state and the presses that
// happened since the last frame, so the game can react to taps.

export function makeInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let clicked = false;
  let clickX = 0;
  let clickY = 0;

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (e) => {
    clicked = true;
    clickX = e.clientX;
    clickY = e.clientY;
  });

  return {
    get up() { return keys.has('ArrowUp') || keys.has('KeyW'); },
    get down() { return keys.has('ArrowDown') || keys.has('KeyS'); },
    get left() { return keys.has('ArrowLeft') || keys.has('KeyA'); },
    get right() { return keys.has('ArrowRight') || keys.has('KeyD'); },
    get boostKey() { return keys.has('Space'); },
    wasPressed(code) { return pressed.has(code); },
    get enter() { return pressed.has('Enter') || pressed.has('NumpadEnter'); },
    get restart() { return pressed.has('KeyR'); },
    get pause() { return pressed.has('KeyP'); },
    get mute() { return pressed.has('KeyM'); },
    get clicked() { return clicked; },
    get clickPos() { return { x: clickX, y: clickY }; },
    endFrame() {
      pressed.clear();
      clicked = false;
    },
  };
}
