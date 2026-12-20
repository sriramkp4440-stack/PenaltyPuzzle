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

  // Original 118 BPM stadium football anthem (stomp-stomp-clap + terrace brass hook)
  // Step grid: 32 eighth-note steps (4 bars of 4/4, A minor / F / C / G epic progression)
  const ANTHEM_STEP_MS = 254;
  const ANTHEM_BASS = [
    110, 0, 110, 0, 110, 0, 130.81, 0,
    87.31, 0, 87.31, 0, 87.31, 0, 98.0, 0,
    130.81, 0, 130.81, 0, 130.81, 0, 146.83, 0,
    98.0, 0, 98.0, 0, 123.47, 0, 110, 0,
  ];
  const ANTHEM_CHORDS = [
    [220, 261.63, 329.63],   // Am
    [174.61, 220, 261.63],   // F
    [261.63, 329.63, 392.0], // C
    [196.0, 246.94, 293.66], // G
  ];
  const ANTHEM_MELODY = [
    440, 0, 440, 523.25, 493.88, 0, 440, 0,
    523.25, 0, 523.25, 587.33, 523.25, 0, 440, 0,
    659.25, 0, 659.25, 587.33, 523.25, 0, 587.33, 0,
    587.33, 0, 523.25, 493.88, 440, 0, 0, 0,
  ];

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

  function playWhistle(delay, duration) {
    if (!enabled || volume <= 0) {
      return;
    }
    const ctx = ensureContext();
    if (!ctx) {
      return;
    }

    const start = ctx.currentTime + (delay || 0);
    const dur = duration || 0.42;
    const peakGain = Math.max(0.0001, 0.13 * volume);

    // Carrier tone (bright referee whistle)
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(2680, start);
    osc.frequency.linearRampToValueAtTime(2740, start + dur * 0.25);
    osc.frequency.linearRampToValueAtTime(2640, start + dur);

    // Pea-whistle LFO trill (~36 Hz warble)
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(36, start);
    lfoGain.gain.setValueAtTime(115, start);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(peakGain, start + 0.018);
    env.gain.setValueAtTime(peakGain * 0.92, start + dur * 0.8);
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(env);
    env.connect(ctx.destination);

    lfo.start(start);
    osc.start(start);
    lfo.stop(start + dur + 0.03);
    osc.stop(start + dur + 0.03);

    // Subtle airy breath hiss through whistle slot
    playNoise({
      filterType: "bandpass",
      freq: 2700,
      q: 3.2,
      duration: dur,
      gain: 0.035,
      attack: 0.015,
      delay: delay || 0,
    });
  }

  function playClaps(delay, clapCount) {
    if (!enabled || volume <= 0) {
      return;
    }
    const baseDelay = delay || 0;
    const count = Math.min(28, Math.max(6, Number(clapCount) || 18));

    // Layered crowd hand-claps with randomized timing, pitch, and snap
    for (let i = 0; i < count; i += 1) {
      const progress = i / count;
      const offset = baseDelay + progress * 0.95 + (Math.random() - 0.5) * 0.04;
      const freq = 1150 + Math.random() * 820;
      const dur = 0.045 + Math.random() * 0.04;
      // Swell slightly in the middle of the applause, then taper off
      const envelope = 0.45 + Math.sin(progress * Math.PI) * 0.55;
      playNoise({
        filterType: "bandpass",
        freq,
        endFreq: freq * 0.65,
        q: 1.5 + Math.random() * 1.1,
        duration: dur,
        gain: (0.095 + Math.random() * 0.06) * envelope,
        attack: 0.003,
        delay: Math.max(0, offset),
      });
    }
  }

  function playGoal() {
    playNet();
    // Referee goal whistle shortly after ball hits the net
    playWhistle(0.08, 0.44);
    // Stadium crowd roar swell
    playNoise({
      filterType: "lowpass",
      freq: 620,
      endFreq: 1450,
      q: 0.7,
      duration: 1.15,
      gain: 0.16,
      attack: 0.18,
      delay: 0.04,
    });
    // Crowd applause / clapping volley
    playClaps(0.18, 20);
    // Celebratory goal fanfare chord
    playTone({ type: "triangle", freq: 523.25, duration: 0.22, gain: 0.16, delay: 0.06 });
    playTone({ type: "triangle", freq: 659.25, duration: 0.24, gain: 0.16, delay: 0.14 });
    playTone({ type: "triangle", freq: 783.99, duration: 0.36, gain: 0.18, delay: 0.22 });
    playTone({ type: "sine", freq: 1046.5, duration: 0.48, gain: 0.13, delay: 0.3 });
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

  function playBrassNote(freq, duration, gainLevel, delay) {
    if (!musicEnabled || musicVolume <= 0) {
      return;
    }
    const ctx = ensureContext();
    if (!ctx || ctx.state !== "running") {
      return;
    }
    const now = ctx.currentTime + (delay || 0);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(820, now + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gainLevel * musicVolume, now + 0.024);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    // Slight detune creates rich stadium horn chorus
    [-5, 5].forEach((cents) => {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime(cents, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + duration + 0.03);
    });

    filter.connect(env);
    env.connect(ctx.destination);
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
    const step = musicStep % 32;
    const barStep = step % 8;
    const barIndex = Math.floor(step / 8);

    // Classic football stadium "STOMP - STOMP - CLAP" rhythm
    if (barStep === 0 || barStep === 1 || barStep === 4 || barStep === 5) {
      const kickOsc = ctx.createOscillator();
      const kickGain = ctx.createGain();
      kickOsc.type = "sine";
      kickOsc.frequency.setValueAtTime(barStep === 0 || barStep === 4 ? 128 : 108, now);
      kickOsc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      kickGain.gain.setValueAtTime(0.0001, now);
      kickGain.gain.linearRampToValueAtTime(0.2 * musicVolume, now + 0.006);
      kickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      kickOsc.connect(kickGain);
      kickGain.connect(ctx.destination);
      kickOsc.start(now);
      kickOsc.stop(now + 0.2);
    }

    // Layered stadium hand-clap + crowd stomp burst on beats 2 & 4
    if (barStep === 2 || barStep === 6) {
      const buffer = ensureNoiseBuffer(ctx);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1450, now);
      bp.Q.setValueAtTime(1.1, now);
      const clapGain = ctx.createGain();
      clapGain.gain.setValueAtTime(0.0001, now);
      clapGain.gain.linearRampToValueAtTime(0.11 * musicVolume, now + 0.005);
      clapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      src.connect(bp);
      bp.connect(clapGain);
      clapGain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.13);
    }

    // Driving bassline
    const bassFreq = ANTHEM_BASS[step];
    if (bassFreq > 0) {
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = "triangle";
      bassOsc.frequency.setValueAtTime(bassFreq, now);
      bassGain.gain.setValueAtTime(0.0001, now);
      bassGain.gain.linearRampToValueAtTime(0.085 * musicVolume, now + 0.018);
      bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      bassOsc.connect(bassGain);
      bassGain.connect(ctx.destination);
      bassOsc.start(now);
      bassOsc.stop(now + 0.36);
    }

    // Warm brass-pad chord & crowd shimmer on each bar downbeat
    if (barStep === 0) {
      const chord = ANTHEM_CHORDS[barIndex];
      chord.forEach((f) => {
        playBrassNote(f, 1.85, 0.024, 0);
      });
      // Soft distant stadium crowd bed
      const buffer = ensureNoiseBuffer(ctx);
      const crowdSrc = ctx.createBufferSource();
      crowdSrc.buffer = buffer;
      const crowdFilter = ctx.createBiquadFilter();
      crowdFilter.type = "lowpass";
      crowdFilter.frequency.setValueAtTime(520, now);
      crowdFilter.frequency.linearRampToValueAtTime(760, now + 0.9);
      crowdFilter.frequency.linearRampToValueAtTime(480, now + 1.9);
      const crowdGain = ctx.createGain();
      crowdGain.gain.setValueAtTime(0.0001, now);
      crowdGain.gain.linearRampToValueAtTime(0.028 * musicVolume, now + 0.25);
      crowdGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.95);
      crowdSrc.connect(crowdFilter);
      crowdFilter.connect(crowdGain);
      crowdGain.connect(ctx.destination);
      crowdSrc.start(now);
      crowdSrc.stop(now + 1.98);
    }

    // Soaring football terrace horn melody
    const melodyFreq = ANTHEM_MELODY[step];
    if (melodyFreq > 0) {
      const isAccent = barStep === 0 || barStep === 4;
      playBrassNote(melodyFreq, isAccent ? 0.38 : 0.24, isAccent ? 0.055 : 0.04, 0);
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
    musicIntervalId = window.setInterval(playMusicTick, ANTHEM_STEP_MS);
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
        musicIntervalId = window.setInterval(playMusicTick, ANTHEM_STEP_MS);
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
    playWhistle,
    playClaps,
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
