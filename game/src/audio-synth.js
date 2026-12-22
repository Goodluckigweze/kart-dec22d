// audio-synth.js — every sound is synthesised with WebAudio: engine hum
// that climbs with speed and morph stage, pickup chimes, drift-boost
// whoosh, morph arpeggio, spin thud and the finish fanfare. No files.

export function createAudio() {
  let ctx = null, engineOsc = null, engineGain = null, muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = ctx.createOscillator();
      engineGain = ctx.createGain();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 620;
      engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();
    } catch {
      ctx = null;
      return false;
    }
    return true;
  }

  function tone(freq, seconds, type = 'square', volume = 0.08, slideTo = null, delay = 0) {
    if (muted || !ensure()) return;
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + seconds);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + seconds + 0.02);
  }

  return {
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    engine(speedRatio, morphStage, racing) {
      if (!ctx || muted) return;
      engineOsc.frequency.value = 55 + speedRatio * 165 + morphStage * 22;
      engineGain.gain.value = racing ? 0.028 + speedRatio * 0.03 : 0;
    },
    pickup() { tone(880, 0.12, 'square', 0.07); tone(1318, 0.16, 'square', 0.07, null, 0.07); },
    coin() { tone(1568, 0.09, 'square', 0.05); },
    boost() { tone(220, 0.42, 'sawtooth', 0.09, 880); },
    morph(stage) { [523, 659, 784, 1046].slice(0, stage + 2).forEach((f, i) => tone(f, 0.18, 'triangle', 0.1, null, i * 0.07)); },
    spin() { tone(320, 0.4, 'sawtooth', 0.09, 70); },
    shieldPop() { tone(1200, 0.18, 'sine', 0.1, 2400); },
    countdown(final) { tone(final ? 1046 : 523, final ? 0.5 : 0.22, 'square', 0.1); },
    fanfare() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.11, null, i * 0.16)); },
  };
}
