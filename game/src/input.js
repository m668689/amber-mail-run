// Keyboard and mouse controls: arrows/WASD pitch and bank, Shift/Ctrl or
// +/- throttle, Space boost, mouse hold-and-move steering, P pause,
// R restart, M mute, Enter start. Input only reports stick positions;
// the flight model decides what they do.

import { STICK } from './config.js';
import { clamp } from './random.js';

export function createInput(canvas, hooks) {
  const keys = new Set();
  const mouse = { down: false, x: 0, y: 0 };
  let mouseSteerUntil = 0;

  const down = (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    if (key === 'enter') hooks.onStart();
    if (key === 'p' || key === 'escape') hooks.onPause();
    if (key === 'r') hooks.onRestart();
    if (key === 'm') hooks.onMute();
  };
  const up = (event) => keys.delete(event.key.toLowerCase());
  const pointerDown = (event) => {
    mouse.down = true;
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    hooks.onStart();
  };
  const pointerMove = (event) => {
    if (!mouse.down) return;
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    mouseSteerUntil = performance.now() + 400;
  };
  const pointerUp = () => { mouse.down = false; };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('pointerdown', pointerDown);
  window.addEventListener('pointermove', pointerMove);
  window.addEventListener('pointerup', pointerUp);

  // Keyboard stick position, ramped: a tap nudges, a hold manoeuvres.
  const stick = { pitch: 0, bank: 0 };
  function ramp(current, target, dt) {
    const rate = target === 0 ? STICK.releasePerSecond : STICK.rampPerSecond;
    return current + clamp(target - current, -rate * dt, rate * dt);
  }

  /** Current stick: pitch/bank -1..1, throttleDelta -1..1, boost. */
  function read(dt = 1 / 60) {
    let pitch = 0;
    let bank = 0;
    if (keys.has('arrowup') || keys.has('w')) pitch += 1;
    if (keys.has('arrowdown') || keys.has('s')) pitch -= 1;
    if (keys.has('arrowright') || keys.has('d')) bank += 1;
    if (keys.has('arrowleft') || keys.has('a')) bank -= 1;
    stick.pitch = ramp(stick.pitch, pitch, dt);
    stick.bank = ramp(stick.bank, bank, dt);
    const expo = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
    pitch = expo(stick.pitch, STICK.pitchExpo);
    bank = expo(stick.bank, STICK.bankExpo);
    if (mouse.down && performance.now() < mouseSteerUntil + 4000) {
      const rect = canvas.getBoundingClientRect();
      const relX = (mouse.x - rect.left) / rect.width - 0.5;
      const relY = (mouse.y - rect.top) / rect.height - 0.5;
      if (Math.abs(relX) > 0.04) bank = clamp(relX * 2.4, -1, 1);
      if (Math.abs(relY) > 0.04) pitch = clamp(-relY * 2.4, -1, 1);
      // Keep the keyboard stick in sync (inverse expo) for a smooth hand-off.
      stick.pitch = Math.sign(pitch) * Math.pow(Math.abs(pitch), 1 / STICK.pitchExpo);
      stick.bank = Math.sign(bank) * Math.pow(Math.abs(bank), 1 / STICK.bankExpo);
    }
    let throttleDelta = 0;
    if (keys.has('shift') || keys.has('+') || keys.has('=')) throttleDelta += 1;
    if (keys.has('control') || keys.has('-') || keys.has('_')) throttleDelta -= 1;
    return { pitch, bank, throttleDelta, boost: keys.has(' ') };
  }

  return { read };
}
