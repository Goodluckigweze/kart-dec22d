// input-controls.js — keyboard and mouse. Driving keys are read as held
// state every frame; item, pause, mute, restart and start are one-shot
// actions handed to the race through callbacks.

export function createInput(canvas, actions) {
  const held = new Set();
  const DRIVING = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight'];

  window.addEventListener('keydown', (event) => {
    if (DRIVING.includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'KeyE') actions.useItem();
    if (event.code === 'Enter') actions.confirm();
    if (event.code === 'KeyP') actions.pause();
    if (event.code === 'KeyM') actions.mute();
    if (event.code === 'KeyR') actions.restart();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('pointerdown', () => actions.pointer());
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  // readInput: the player's driving input in the shape kart-physics eats.
  // A gentle steering assist aligns the kart with the road when no steer
  // key is held, so a new driver survives the first lap.
  function readInput(playerAngle, roadAngle) {
    const left = held.has('KeyA') || held.has('ArrowLeft');
    const right = held.has('KeyD') || held.has('ArrowRight');
    let steer = (right ? 1 : 0) - (left ? 1 : 0);
    if (steer === 0 && roadAngle !== null) {
      let error = roadAngle - playerAngle;
      while (error > Math.PI) error -= Math.PI * 2;
      while (error < -Math.PI) error += Math.PI * 2;
      steer = Math.max(-0.45, Math.min(0.45, error * 0.9));
    }
    return {
      throttle: held.has('KeyW') || held.has('ArrowUp') ? 1 : 0,
      brake: held.has('KeyS') || held.has('ArrowDown') ? 1 : 0,
      steer,
      drift: held.has('Space') || held.has('ShiftLeft') || held.has('ShiftRight'),
    };
  }

  return { readInput };
}
