// Procedural WebAudio, no sound files: an engine hum whose pitch tracks
// throttle and airspeed, a two-note ring chime (brighter dead centre), a
// stall warning buzz, wind rush in a dive, and a landing thud. Created on
// first user gesture; M mutes. Silent in shot/selftest modes.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;
  let lastWarn = 0;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    // Wind: filtered noise, louder with speed.
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noise;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 900;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilter).connect(windGain).connect(ctx.destination);
    windSrc.start();
    return true;
  }

  function tone(freq, start, dur, type = 'sine', gain = 0.16) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime + start;
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
      return muted;
    },
    /** Per-frame engine/wind update from the flight state. */
    update(flight, running) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      const target = running ? 0.045 + flight.throttle * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, t, 0.12);
      engineOsc.frequency.setTargetAtTime(52 + flight.throttle * 68 + flight.speed * 0.55, t, 0.1);
      windGain.gain.setTargetAtTime(running ? Math.max(0, (flight.speed - 34)) * 0.0016 : 0, t, 0.2);
      if (running && flight.stalled && t - lastWarn > 0.55) {
        lastWarn = t;
        tone(880, 0, 0.16, 'square', 0.05);
        tone(880, 0.2, 0.16, 'square', 0.05);
      }
    },
    ringChime(centre) {
      tone(880, 0, 0.34, 'sine', 0.17);
      tone(1318, 0.09, 0.4, 'sine', 0.15);
      if (centre) tone(1760, 0.18, 0.5, 'sine', 0.14);
    },
    missBuzz() { tone(196, 0, 0.3, 'triangle', 0.14); },
    touchdownThud(firm) {
      tone(firm ? 58 : 74, 0, 0.4, 'sine', 0.3);
      tone(118, 0.02, 0.22, 'triangle', 0.12);
    },
    crashNoise() {
      tone(46, 0, 0.8, 'sawtooth', 0.22);
      tone(92, 0.05, 0.6, 'square', 0.1);
    },
    fanfare() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.55, 'triangle', 0.16));
    },
  };
}
