// All sound is synthesised in the browser with WebAudio: no audio files.
// Engine hum that climbs with speed, a boost whoosh, checkpoint chimes,
// a thud for contact and a crowd cheer at the finish.

export function makeAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (started) return;
    started = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineOsc2.frequency.value = 28;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineOsc.connect(filter);
      engineOsc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      engineOsc2.start();
    } catch {
      ctx = null;
    }
  }

  function noiseBurst(dur, freq, gainVal, type = 'bandpass') {
    if (!ctx || muted) return;
    try {
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = gainVal;
      src.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      src.start();
    } catch { /* sound is decoration; never break the race */ }
  }

  function tone(freq, dur, gainVal, type = 'sine', when = 0) {
    if (!ctx || muted) return;
    try {
      const t0 = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(gainVal, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch { /* sound is decoration */ }
  }

  return {
    ensure,
    get muted() { return muted; },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; },
    engine(ratio, boosting, racing) {
      if (!ctx || muted || !engineGain) return;
      try {
        const f = 55 + ratio * 190 + (boosting ? 60 : 0);
        engineOsc.frequency.setTargetAtTime(f, ctx.currentTime, 0.05);
        engineOsc2.frequency.setTargetAtTime(f * 0.5, ctx.currentTime, 0.05);
        engineGain.gain.setTargetAtTime(racing ? 0.045 + ratio * 0.05 : 0, ctx.currentTime, 0.1);
      } catch { /* ignore */ }
    },
    whoosh() { noiseBurst(0.5, 1400, 0.5); tone(180, 0.4, 0.12, 'sawtooth'); },
    chime() { tone(880, 0.18, 0.16); tone(1318, 0.3, 0.14, 'sine', 0.09); },
    thud() { noiseBurst(0.12, 220, 0.4, 'lowpass'); },
    cheer() {
      noiseBurst(1.4, 900, 0.35);
      tone(523, 0.5, 0.1, 'triangle', 0.05);
      tone(659, 0.5, 0.1, 'triangle', 0.15);
      tone(784, 0.8, 0.12, 'triangle', 0.25);
    },
    click() { tone(660, 0.08, 0.1, 'square'); },
  };
}
