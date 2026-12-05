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

  function playSelect() {
    tone(420, 0.05, 'sine', 0.03, 0);
  }

  function playValidStep() {
    tone(330, 0.08, 'triangle', 0.07, 0);
    tone(495, 0.09, 'triangle', 0.06, 0.045);
  }

  function playPivotShift() {
    tone(392, 0.14, 'triangle', 0.09, 0);
    tone(523.25, 0.16, 'triangle', 0.09, 0.055);
    tone(783.99, 0.24, 'sine', 0.07, 0.11);
  }

  function playBlocked() {
    tone(175, 0.11, 'sawtooth', 0.045, 0);
    tone(145, 0.13, 'sawtooth', 0.04, 0.055);
  }

  function playSolved() {
    tone(392, 0.14, 'triangle', 0.08, 0);
    tone(493.88, 0.14, 'triangle', 0.08, 0.07);
    tone(587.33, 0.16, 'triangle', 0.08, 0.14);
    tone(783.99, 0.34, 'sine', 0.09, 0.21);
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
    setMuted,
    isMuted,
  };
})(typeof window !== 'undefined' ? window : globalThis);
