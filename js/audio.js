/**
 * Penalty Puzzle - Rich Web Audio synthesizer with filtered noise bursts,
 * crowd swells, kick impact, net swish, saves, level/victory fanfare, and UI cues.
 * Respects browser autoplay policies by unlocking on the first user gesture.
 */

(function () {
  "use strict";

  let audioCtx = null;
  let noiseBuffer = null;
  let enabled = true;
  let volume = 0.7;
  let musicEnabled = true;
  let musicVolume = 0.35;
  let musicIntervalId = null;
  let musicStep = 0;
  let musicShouldPlay = false;

  const MUSIC_BASS_NOTES = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
  const MUSIC_PAD_NOTES = [220, 261.63, 293.66, 329.63];

  function ensureContext() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        return null;
      }
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {
        // Ignore resume rejection if blocked prior to user interaction
      });
    }
    return audioCtx;
  }

  function ensureNoiseBuffer(ctx) {
    if (noiseBuffer) {
      return noiseBuffer;
    }
    const sampleRate = ctx.sampleRate || 44100;
    const length = sampleRate * 1.4;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buffer;
    return buffer;
  }

  function playTone(opts) {
    if (!enabled || volume <= 0) {
      return;
    }
    const ctx = ensureContext();
    if (!ctx) {
      return;
    }

    const now = ctx.currentTime + (opts.delay || 0);
    const duration = opts.duration || 0.12;
    const peakGain = Math.max(0.0001, (opts.gain || 0.18) * volume);

    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.type = opts.type || "sine";
    osc.frequency.setValueAtTime(opts.freq || 440, now);
    if (opts.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(35, opts.endFreq), now + duration);
    }

    gainNode.gain.setValueAtTime(0.0001, now);
    gainNode.gain.linearRampToValueAtTime(peakGain, now + (opts.attack || 0.012));
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  function playNoise(opts) {
    if (!enabled || volume <= 0) {
      return;
    }
    const ctx = ensureContext();
    if (!ctx) {
      return;
    }

    const buffer = ensureNoiseBuffer(ctx);
    const now = ctx.currentTime + (opts.delay || 0);
    const duration = opts.duration || 0.18;
    const peakGain = Math.max(0.0001, (opts.gain || 0.12) * volume);

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType || "bandpass";
    filter.frequency.setValueAtTime(opts.freq || 900, now);
    if (opts.endFreq) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, opts.endFreq), now + duration);
    }
    filter.Q.setValueAtTime(opts.q || 1.1, now);

    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0.0001, now);
    gainNode.gain.linearRampToValueAtTime(peakGain, now + (opts.attack || 0.015));
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(ctx.destination);

    source.start(now);
    source.stop(now + duration + 0.03);
  }

  function playClick() {
    playTone({ type: "triangle", freq: 580, endFreq: 390, duration: 0.055, gain: 0.13, attack: 0.005 });
  }

  function playAim() {
    playTone({ type: "sine", freq: 640, endFreq: 810, duration: 0.068, gain: 0.11, attack: 0.008 });
  }

  function playStart() {
    // Referee kickoff whistle + uplifting triad
    playTone({ type: "sine", freq: 2150, endFreq: 2050, duration: 0.16, gain: 0.06, attack: 0.015 });
    playTone({ type: "triangle", freq: 392, duration: 0.12, gain: 0.15, delay: 0.08 });
    playTone({ type: "triangle", freq: 523.25, duration: 0.14, gain: 0.17, delay: 0.17 });
    playTone({ type: "triangle", freq: 659.25, duration: 0.24, gain: 0.19, delay: 0.26 });
  }

  function playShoot() {
    playKick(0.72);
  }

  function playKick(powerRatio) {
    const p = Math.min(1, Math.max(0.25, Number(powerRatio) || 0.72));
    const startFreq = 135 + p * 95;
    // Deep leather thump
    playTone({ type: "sine", freq: startFreq, endFreq: 42, duration: 0.18, gain: 0.24 + p * 0.16, attack: 0.005 });
    // Boot snap transient
    playNoise({
      filterType: "bandpass",
      freq: 900 + p * 1200,
      endFreq: 280,
      q: 1.4,
      duration: 0.09,
      gain: 0.16 + p * 0.12,
      attack: 0.004,
    });
    // Subtle whoosh scaled with power
    playNoise({
      filterType: "highpass",
      freq: 1400,
      endFreq: 520,
      q: 0.7,
      duration: 0.16 + p * 0.08,
      gain: 0.04 + p * 0.05,
      delay: 0.025,
    });
  }

  function playNet() {
    playNoise({
      filterType: "bandpass",
      freq: 1600,
      endFreq: 480,
      q: 0.9,
      duration: 0.18,
      gain: 0.14,
      attack: 0.008,
    });
    playTone({ type: "triangle", freq: 240, endFreq: 110, duration: 0.11, gain: 0.1 });
  }

  function playGoal() {
    playNet();
    // Stadium crowd roar swell
    playNoise({
      filterType: "lowpass",
      freq: 620,
      endFreq: 1450,
      q: 0.7,
      duration: 0.95,
      gain: 0.16,
      attack: 0.18,
      delay: 0.04,
    });
    // Celebratory goal fanfare chord
    playTone({ type: "triangle", freq: 523.25, duration: 0.22, gain: 0.18, delay: 0.05 });
    playTone({ type: "triangle", freq: 659.25, duration: 0.24, gain: 0.18, delay: 0.13 });
    playTone({ type: "triangle", freq: 783.99, duration: 0.36, gain: 0.2, delay: 0.21 });
    playTone({ type: "sine", freq: 1046.5, duration: 0.48, gain: 0.14, delay: 0.28 });
  }

  function playSave() {
    // Punchy leather glove slap
    playNoise({
      filterType: "bandpass",
      freq: 1100,
      endFreq: 320,
      q: 1.5,
      duration: 0.11,
      gain: 0.22,
      attack: 0.004,
    });
    playTone({ type: "square", freq: 165, endFreq: 68, duration: 0.12, gain: 0.16, attack: 0.005 });
    // Brief crowd "ooh" downward sweep
    playNoise({
      filterType: "bandpass",
      freq: 760,
      endFreq: 340,
      q: 1.8,
      duration: 0.34,
      gain: 0.09,
      attack: 0.05,
      delay: 0.08,
    });
    playTone({ type: "triangle", freq: 310, endFreq: 185, duration: 0.2, gain: 0.11, delay: 0.08 });
  }

  function playPost() {
    // Metallic crossbar/post clang
    playTone({ type: "triangle", freq: 680, endFreq: 510, duration: 0.28, gain: 0.22, attack: 0.004 });
    playTone({ type: "square", freq: 1020, endFreq: 760, duration: 0.16, gain: 0.1, delay: 0.01 });
    playNoise({ filterType: "highpass", freq: 2400, duration: 0.08, gain: 0.08 });
  }

  function playBlock() {
    // Solid barrier block thud
    playTone({ type: "square", freq: 145, endFreq: 55, duration: 0.15, gain: 0.22, attack: 0.005 });
    playNoise({ filterType: "lowpass", freq: 650, endFreq: 200, duration: 0.14, gain: 0.16 });
  }

  function playLevelComplete() {
    playNoise({
      filterType: "lowpass",
      freq: 700,
      endFreq: 1800,
      q: 0.6,
      duration: 1.0,
      gain: 0.15,
      attack: 0.2,
    });
    playTone({ type: "triangle", freq: 523.25, duration: 0.16, gain: 0.18, delay: 0 });
    playTone({ type: "triangle", freq: 659.25, duration: 0.16, gain: 0.18, delay: 0.1 });
    playTone({ type: "triangle", freq: 783.99, duration: 0.18, gain: 0.2, delay: 0.2 });
    playTone({ type: "triangle", freq: 1046.5, duration: 0.45, gain: 0.22, delay: 0.3 });
    playTone({ type: "sine", freq: 1318.5, duration: 0.4, gain: 0.12, delay: 0.34 });
  }

  function playLevelFail() {
    // Referee full-time whistle + descending low brass
    playTone({ type: "sine", freq: 1920, endFreq: 1780, duration: 0.14, gain: 0.06, delay: 0 });
    playTone({ type: "sawtooth", freq: 280, endFreq: 210, duration: 0.22, gain: 0.11, delay: 0.08 });
    playTone({ type: "sawtooth", freq: 205, endFreq: 132, duration: 0.4, gain: 0.12, delay: 0.26 });
  }

  function playVictory() {
    playNoise({
      filterType: "lowpass",
      freq: 820,
      endFreq: 2100,
      q: 0.5,
      duration: 1.3,
      gain: 0.18,
      attack: 0.22,
    });
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
    const delays = [0, 0.1, 0.2, 0.32, 0.48, 0.6, 0.74];
    const durations = [0.14, 0.14, 0.16, 0.22, 0.16, 0.2, 0.6];
    notes.forEach((freq, i) => {
      playTone({
        type: "triangle",
        freq,
        duration: durations[i],
        gain: 0.18 + (i === notes.length - 1 ? 0.06 : 0),
        delay: delays[i],
      });
    });
  }

  function playReset() {
    playTone({ type: "sine", freq: 440, endFreq: 260, duration: 0.1, gain: 0.12 });
  }

  function playTest() {
    playTone({ type: "triangle", freq: 523.25, duration: 0.1, gain: 0.16, delay: 0 });
    playTone({ type: "triangle", freq: 783.99, duration: 0.18, gain: 0.18, delay: 0.09 });
  }

  function playMusicTick() {
    if (!musicEnabled || musicVolume <= 0 || !musicShouldPlay) {
      return;
    }
    const ctx = ensureContext();
    if (!ctx || ctx.state !== "running") {
      return;
    }
    const now = ctx.currentTime;
    const bassFreq = MUSIC_BASS_NOTES[musicStep % MUSIC_BASS_NOTES.length];
    const padFreq = MUSIC_PAD_NOTES[Math.floor(musicStep / 2) % MUSIC_PAD_NOTES.length];

    // Soft rhythmic stadium pulse
    const bassOsc = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bassOsc.type = "triangle";
    bassOsc.frequency.setValueAtTime(bassFreq, now);
    bassGain.gain.setValueAtTime(0.0001, now);
    bassGain.gain.linearRampToValueAtTime(0.06 * musicVolume, now + 0.03);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    bassOsc.connect(bassGain);
    bassGain.connect(ctx.destination);
    bassOsc.start(now);
    bassOsc.stop(now + 0.45);

    // Subtle warm pad chord every 2 beats
    if (musicStep % 2 === 0) {
      const padOsc = ctx.createOscillator();
      const padGain = ctx.createGain();
      padOsc.type = "sine";
      padOsc.frequency.setValueAtTime(padFreq, now);
      padGain.gain.setValueAtTime(0.0001, now);
      padGain.gain.linearRampToValueAtTime(0.035 * musicVolume, now + 0.15);
      padGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
      padOsc.connect(padGain);
      padGain.connect(ctx.destination);
      padOsc.start(now);
      padOsc.stop(now + 0.94);
    }

    musicStep += 1;
  }

  function startMusic() {
    musicShouldPlay = true;
    if (!musicEnabled || musicVolume <= 0 || musicIntervalId !== null) {
      return;
    }
    ensureContext();
    playMusicTick();
    musicIntervalId = window.setInterval(playMusicTick, 520);
  }

  function stopMusic() {
    musicShouldPlay = false;
    if (musicIntervalId !== null) {
      window.clearInterval(musicIntervalId);
      musicIntervalId = null;
    }
  }

  function syncMusicPlayback() {
    if (musicShouldPlay && musicEnabled && musicVolume > 0) {
      if (musicIntervalId === null) {
        musicIntervalId = window.setInterval(playMusicTick, 520);
      }
    } else if (musicIntervalId !== null) {
      window.clearInterval(musicIntervalId);
      musicIntervalId = null;
    }
  }

  window.PenaltyAudio = {
    setEnabled(nextEnabled) {
      enabled = Boolean(nextEnabled);
    },
    setVolume(nextVolume) {
      const parsed = Number(nextVolume);
      if (Number.isFinite(parsed)) {
        volume = Math.min(1, Math.max(0, parsed));
      }
    },
    setMusicEnabled(nextEnabled) {
      musicEnabled = Boolean(nextEnabled);
      syncMusicPlayback();
    },
    setMusicVolume(nextVolume) {
      const parsed = Number(nextVolume);
      if (Number.isFinite(parsed)) {
        musicVolume = Math.min(1, Math.max(0, parsed));
        syncMusicPlayback();
      }
    },
    startMusic,
    stopMusic,
    isSupported() {
      return Boolean(window.AudioContext || window.webkitAudioContext);
    },
    getState() {
      return { enabled, volume, musicEnabled, musicVolume };
    },
    unlock: ensureContext,
    playClick,
    playAim,
    playStart,
    playShoot,
    playKick,
    playNet,
    playGoal,
    playSave,
    playPost,
    playBlock,
    playLevelComplete,
    playLevelFail,
    playVictory,
    playReset,
    playTest,
  };
})();
