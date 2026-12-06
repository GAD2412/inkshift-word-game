(function (root) {
  'use strict';

  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    const AudioCtx = root.AudioContext || root.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type, gainVal, delay) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + (delay || 0);
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal || 0.08, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function mechanicalClick(duration, freq, gainVal) {
    const audio = ensureContext();
    if (!audio) return;
    const len = Math.max(1, Math.floor(audio.sampleRate * duration));
    const buf = audio.createBuffer(1, len, audio.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    }
    const src = audio.createBufferSource();
    src.buffer = buf;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq || 1400, audio.currentTime);
    filter.Q.setValueAtTime(1.8, audio.currentTime);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(gainVal || 0.055, audio.currentTime);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    src.start();
  }

  function playSelect() {
    mechanicalClick(0.018, 1900, 0.025);
    tone(420, 0.045, 'sine', 0.025, 0);
  }

  function playValidStep() {
    mechanicalClick(0.032, 1300, 0.05);
    tone(330, 0.08, 'triangle', 0.065, 0);
    tone(495, 0.09, 'triangle', 0.055, 0.045);
  }

  function playPivotShift() {
    mechanicalClick(0.045, 950, 0.07);
    tone(392, 0.14, 'triangle', 0.09, 0);
    tone(523.25, 0.16, 'triangle', 0.09, 0.055);
    tone(783.99, 0.24, 'sine', 0.07, 0.11);
  }

  function playBlocked() {
    mechanicalClick(0.038, 420, 0.05);
    tone(175, 0.11, 'sawtooth', 0.045, 0);
    tone(145, 0.13, 'sawtooth', 0.04, 0.055);
  }

  function playSolved() {
    mechanicalClick(0.05, 1100, 0.06);
    tone(392, 0.14, 'triangle', 0.08, 0);
    tone(493.88, 0.14, 'triangle', 0.08, 0.07);
    tone(587.33, 0.16, 'triangle', 0.08, 0.14);
    tone(783.99, 0.34, 'sine', 0.09, 0.21);
  }

  function playOrderPrinted() {
    mechanicalClick(0.055, 760, 0.085);
    tone(440, 0.11, 'triangle', 0.08, 0);
    tone(554.37, 0.14, 'triangle', 0.085, 0.06);
    tone(659.25, 0.22, 'sine', 0.09, 0.12);
  }

  function playProofStamp() {
    mechanicalClick(0.065, 580, 0.09);
    mechanicalClick(0.04, 1450, 0.05);
    tone(329.63, 0.14, 'triangle', 0.08, 0.03);
    tone(493.88, 0.16, 'triangle', 0.08, 0.09);
    tone(659.25, 0.22, 'sine', 0.09, 0.16);
    tone(987.77, 0.32, 'sine', 0.07, 0.23);
  }

  function setMuted(next) {
    muted = Boolean(next);
    return muted;
  }

  function isMuted() {
    return muted;
  }

  root.InkshiftAudio = {
    playSelect,
    playValidStep,
    playPivotShift,
    playBlocked,
    playSolved,
    playOrderPrinted,
    playProofStamp,
    setMuted,
    isMuted,
  };
})(typeof window !== 'undefined' ? window : globalThis);
