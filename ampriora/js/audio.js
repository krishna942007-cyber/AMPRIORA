/**
 * AMPRIORA — Studio Ambient Audio & Sound Engine
 * Auto-starts uplifting studio ambient music on load (with browser autoplay-safe
 * first-gesture fallback) and lets the user mute/unmute, adjust volume, or load .MP3.
 */
window.AMPRIORA_AUDIO = (function () {
  const LS_ENABLED = 'ampriora_audio_enabled_v2';
  const LS_VOL = 'ampriora_audio_vol';

  let enabled = true; // Starts ON by default unless user explicitly stops it
  let volume = 0.68;  // Clear, comfortable default volume
  let playing = false;
  let waitingGesture = false;
  let pausedByGuard = false;
  let sourceMode = 'synth'; // 'synth' | 'custom'
  let customTrackName = 'AMPRIORA Studio Theme';
  let customUrl = null;
  let audioEl = null;

  // Web Audio Synth internals
  let audioCtx = null;
  let masterGain = null;
  let padBus = null;
  let filterNode = null;
  let chordTimer = null;
  let arpTimer = null;
  let activeNodes = [];
  let chordIndex = 0;
  let arpStep = 0;

  // Warm, uplifting modern progression: Fmaj9 -> G6 -> Em7 -> Am9
  const PROGRESSION = [
    {
      pad: [174.61, 261.63, 329.63, 392.0],
      arp: [349.23, 440.0, 523.25, 659.25, 783.99, 659.25, 523.25, 440.0]
    },
    {
      pad: [196.0, 293.66, 329.63, 440.0],
      arp: [392.0, 493.88, 587.33, 659.25, 783.99, 659.25, 587.33, 493.88]
    },
    {
      pad: [164.81, 246.94, 293.66, 392.0],
      arp: [329.63, 392.0, 493.88, 587.33, 783.99, 587.33, 493.88, 392.0]
    },
    {
      pad: [220.0, 261.63, 329.63, 493.88],
      arp: [440.0, 523.25, 659.25, 783.99, 987.77, 783.99, 659.25, 523.25]
    }
  ];

  const listeners = new Set();

  try {
    const saved = localStorage.getItem(LS_ENABLED);
    enabled = saved === null ? true : saved === '1';
    const savedVol = parseFloat(localStorage.getItem(LS_VOL));
    if (!Number.isNaN(savedVol) && savedVol >= 0 && savedVol <= 1) {
      volume = savedVol;
    }
  } catch (_) {
    enabled = true;
  }

  function notify() {
    listeners.forEach((fn) => {
      try { fn(getState()); } catch (_) {}
    });
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function ensureAudioContext() {
    if (audioCtx) return audioCtx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;

    audioCtx = new Ctx();
    masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    masterGain.connect(audioCtx.destination);

    filterNode = audioCtx.createBiquadFilter();
    filterNode.type = 'lowpass';
    filterNode.frequency.setValueAtTime(2400, audioCtx.currentTime);
    filterNode.Q.setValueAtTime(0.65, audioCtx.currentTime);

    // Gentle organic filter shimmer
    const lfo = audioCtx.createOscillator();
    const lfoGain = audioCtx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.09, audioCtx.currentTime);
    lfoGain.gain.setValueAtTime(520, audioCtx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(filterNode.frequency);
    lfo.start();

    // Studio spatial echo
    const delay = audioCtx.createDelay(1.0);
    delay.delayTime.setValueAtTime(0.36, audioCtx.currentTime);
    const fb = audioCtx.createGain();
    fb.gain.setValueAtTime(0.3, audioCtx.currentTime);
    const wet = audioCtx.createGain();
    wet.gain.setValueAtTime(0.28, audioCtx.currentTime);

    padBus = audioCtx.createGain();
    padBus.gain.setValueAtTime(1.0, audioCtx.currentTime);
    padBus.connect(filterNode);
    filterNode.connect(masterGain);
    filterNode.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(wet);
    wet.connect(masterGain);

    audioCtx.onstatechange = () => {
      if (audioCtx && audioCtx.state === 'running' && enabled && !pausedByGuard && !playing && sourceMode === 'synth') {
        disarmGestureUnlock();
        playing = true;
        waitingGesture = false;
        beginSynthVoices();
        notify();
      }
    };

    return audioCtx;
  }

  function spawnPadChord(freqs, fastAttack = false) {
    if (!audioCtx || !padBus) return;
    const now = audioCtx.currentTime;
    const holdSec = 5.8;
    const attackSec = fastAttack ? 0.12 : 0.9;

    freqs.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const oscGain = audioCtx.createGain();

      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx % 2 === 0 ? 1 : -1) * 5, now);

      const voicePeak = idx === 0 ? 0.17 : 0.12;
      oscGain.gain.setValueAtTime(0.0001, now);
      oscGain.gain.linearRampToValueAtTime(voicePeak, now + attackSec);
      oscGain.gain.setValueAtTime(voicePeak, now + holdSec - 1.3);
      oscGain.gain.linearRampToValueAtTime(0.0001, now + holdSec + 0.5);

      osc.connect(oscGain);
      oscGain.connect(padBus);
      osc.start(now);
      osc.stop(now + holdSec + 0.6);

      const entry = { osc, oscGain };
      activeNodes.push(entry);
      osc.onended = () => {
        activeNodes = activeNodes.filter((n) => n !== entry);
      };
    });
  }

  function spawnArpPluck(freq) {
    if (!audioCtx || !padBus) return;
    const now = audioCtx.currentTime;

    const osc = audioCtx.createOscillator();
    const overtone = audioCtx.createOscillator();
    const g = audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const overGain = audioCtx.createGain();
    overGain.gain.setValueAtTime(0.18, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.15, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);

    osc.connect(g);
    overtone.connect(overGain);
    overGain.connect(g);
    g.connect(padBus);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.9);
    overtone.stop(now + 0.9);
  }

  function beginSynthVoices() {
    if (!audioCtx || !masterGain) return;
    if (chordTimer) clearInterval(chordTimer);
    if (arpTimer) clearInterval(arpTimer);

    const now = audioCtx.currentTime;
    const targetGain = Math.max(0.01, volume * 0.85);
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setTargetAtTime(targetGain, now, 0.03);

    spawnPadChord(PROGRESSION[chordIndex % PROGRESSION.length].pad, true);
    spawnArpPluck(PROGRESSION[chordIndex % PROGRESSION.length].arp[arpStep % 8]);
    arpStep++;

    chordTimer = setInterval(() => {
      if (!playing || sourceMode !== 'synth') return;
      chordIndex = (chordIndex + 1) % PROGRESSION.length;
      arpStep = 0;
      spawnPadChord(PROGRESSION[chordIndex].pad, false);
    }, 5200);

    arpTimer = setInterval(() => {
      if (!playing || sourceMode !== 'synth') return;
      const notes = PROGRESSION[chordIndex % PROGRESSION.length].arp;
      spawnArpPluck(notes[arpStep % notes.length]);
      arpStep++;
    }, 560);
  }

  function startSynth(fromAutoInit = false) {
    const ctx = ensureAudioContext();
    if (!ctx) return false;

    const activate = () => {
      if (!enabled || pausedByGuard || sourceMode !== 'synth') return;
      if (playing) return;
      disarmGestureUnlock();
      playing = true;
      waitingGesture = false;
      beginSynthVoices();
      notify();
    };

    if (ctx.state === 'running') {
      activate();
    } else {
      // Never block a real user gesture behind an earlier pending auto-init resume
      if (!fromAutoInit || !chordTimer) {
        try {
          const res = ctx.resume();
          if (res && typeof res.then === 'function') {
            res.then(() => {
              if (ctx.state === 'running') {
                activate();
              }
            }).catch(() => {});
          }
        } catch (_) {}
      }

      if (ctx.state !== 'running') {
        playing = false;
        waitingGesture = true;
        armFirstGestureUnlock();
        notify();
      }
    }
    return true;
  }

  function stopSynth(immediate = false) {
    if (chordTimer) {
      clearInterval(chordTimer);
      chordTimer = null;
    }
    if (arpTimer) {
      clearInterval(arpTimer);
      arpTimer = null;
    }
    if (!audioCtx || !masterGain) return;
    const now = audioCtx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    if (immediate) {
      masterGain.gain.setValueAtTime(0.0001, now);
      activeNodes.forEach(({ osc }) => {
        try { osc.stop(); } catch (_) {}
      });
      activeNodes = [];
    } else {
      masterGain.gain.setTargetAtTime(0.0001, now, 0.14);
      setTimeout(() => {
        if (!playing || sourceMode !== 'synth') {
          activeNodes.forEach(({ osc }) => {
            try { osc.stop(); } catch (_) {}
          });
          activeNodes = [];
        }
      }, 360);
    }
  }

  function ensureAudioEl() {
    if (audioEl) return audioEl;
    audioEl = document.createElement('audio');
    audioEl.preload = 'none';
    audioEl.loop = true;
    audioEl.volume = volume * 0.85;
    return audioEl;
  }

  function startCustomAudio() {
    if (!customUrl) return false;
    const el = ensureAudioEl();
    if (el.src !== customUrl) el.src = customUrl;
    el.volume = 0;
    const p = el.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        playing = true;
        waitingGesture = false;
        fadeAudioElTo(volume * 0.85);
        notify();
      }).catch(() => {
        waitingGesture = true;
        playing = false;
        armFirstGestureUnlock();
        notify();
      });
    } else {
      playing = true;
      waitingGesture = false;
      fadeAudioElTo(volume * 0.85);
      notify();
    }
    return true;
  }

  function fadeAudioElTo(target) {
    if (!audioEl) return;
    const steps = 10;
    const start = audioEl.volume;
    const delta = (target - start) / steps;
    let count = 0;
    const timer = setInterval(() => {
      count++;
      if (!audioEl) { clearInterval(timer); return; }
      audioEl.volume = Math.max(0, Math.min(1, start + delta * count));
      if (count >= steps) clearInterval(timer);
    }, 40);
  }

  function stopCustomAudio() {
    if (!audioEl) return;
    audioEl.pause();
  }

  let gestureArmed = false;
  const GESTURE_EVENTS = ['mousedown', 'click', 'touchend', 'keydown'];

  function onFirstGesture(e) {
    // Let explicit music toggle button handle itself
    if (e.target && e.target.closest && e.target.closest('.amp-audio-btn')) return;
    if (!enabled) {
      disarmGestureUnlock();
      return;
    }
    if (pausedByGuard || playing) return;
    playInternal(false);
  }

  function disarmGestureUnlock() {
    if (!gestureArmed) return;
    gestureArmed = false;
    GESTURE_EVENTS.forEach((ev) => window.removeEventListener(ev, onFirstGesture, true));
  }

  function armFirstGestureUnlock() {
    if (gestureArmed) return;
    gestureArmed = true;
    GESTURE_EVENTS.forEach((ev) => window.addEventListener(ev, onFirstGesture, true));
  }

  function playInternal(fromAutoInit = false) {
    if (pausedByGuard) return;
    if (sourceMode === 'custom' && customUrl) {
      stopSynth(true);
      startCustomAudio();
    } else {
      stopCustomAudio();
      startSynth(fromAutoInit);
    }
  }

  function pauseInternal() {
    playing = false;
    stopSynth(false);
    stopCustomAudio();
    notify();
  }

  function toggle() {
    // If enabled & waiting for browser gesture, clicking Sound button should start it rather than disable it
    if (enabled && !playing && waitingGesture && !pausedByGuard) {
      playInternal(false);
      playChime('on');
      return true;
    }

    enabled = !enabled;
    try { localStorage.setItem(LS_ENABLED, enabled ? '1' : '0'); } catch (_) {}
    if (enabled) {
      if (pausedByGuard) {
        notify();
      } else {
        playInternal(false);
        playChime('on');
      }
    } else {
      waitingGesture = false;
      pauseInternal();
    }
    return enabled;
  }

  function setVolume(val) {
    volume = Math.max(0, Math.min(1, Number(val) || 0));
    try { localStorage.setItem(LS_VOL, String(volume)); } catch (_) {}
    if (audioCtx && masterGain && playing && sourceMode === 'synth') {
      masterGain.gain.setTargetAtTime(Math.max(0.001, volume * 0.85), audioCtx.currentTime, 0.06);
    }
    if (audioEl && playing && sourceMode === 'custom') {
      audioEl.volume = volume * 0.85;
    }
    notify();
  }

  function uploadTrack(file) {
    if (!file) return;
    if (customUrl) URL.revokeObjectURL(customUrl);
    customUrl = URL.createObjectURL(file);
    customTrackName = file.name.replace(/\.[^.]+$/, '');
    sourceMode = 'custom';
    enabled = true;
    try { localStorage.setItem(LS_ENABLED, '1'); } catch (_) {}
    if (!pausedByGuard) {
      playInternal(false);
    } else {
      notify();
    }
  }

  function useBuiltInSynth() {
    sourceMode = 'synth';
    customTrackName = 'AMPRIORA Studio Theme';
    if (enabled && !pausedByGuard) {
      playInternal(false);
    } else {
      notify();
    }
  }

  function setContextGuard(shouldPause) {
    if (pausedByGuard === Boolean(shouldPause)) return;
    pausedByGuard = Boolean(shouldPause);
    if (pausedByGuard && playing) {
      pauseInternal();
    } else if (!pausedByGuard && enabled && !playing) {
      playInternal(true);
    } else {
      notify();
    }
  }

  function playChime(type = 'soft') {
    if (!enabled || pausedByGuard) return;
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const notes = type === 'on' ? [523.25, 659.25] : [659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      g.gain.setValueAtTime(0.0001, now + i * 0.07);
      g.gain.linearRampToValueAtTime(Math.max(0.04, volume * 0.14), now + i * 0.07 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.35);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.38);
    });
  }

  function getState() {
    return {
      enabled,
      playing,
      waitingGesture,
      pausedByGuard,
      volume,
      sourceMode,
      trackName: customTrackName,
      hasCustomTrack: Boolean(customUrl)
    };
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (playing) pauseInternal();
    } else if (enabled && !pausedByGuard) {
      playInternal(true);
    }
  });

  // Attempt automatic playback on page load when enabled
  function ensurePlaying() {
    if (enabled && !pausedByGuard && !playing) {
      playInternal(true);
    }
  }
  window.addEventListener('pageshow', ensurePlaying);
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', ensurePlaying);
  } else {
    ensurePlaying();
  }

  return {
    toggle,
    setVolume,
    uploadTrack,
    useBuiltInSynth,
    setContextGuard,
    ensurePlaying,
    playChime,
    getState,
    subscribe
  };
})();
