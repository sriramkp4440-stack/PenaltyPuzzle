/**
 * Penalty Puzzle - Lightweight Web Audio synthesizer for UI and game cues.
 * Respects browser autoplay policies by unlocking on the first user gesture.
 */

(function () {
  "use strict";

  let audioCtx = null;
  let enabled = true;
  let volume = 0.7;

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
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), now + duration);
    }

    gainNode.gain.setValueAtTime(0.0001, now);
    gainNode.gain.linearRampToValueAtTime(peakGain, now + 0.012);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playClick() {
    playTone({ type: "triangle", freq: 520, endFreq: 380, duration: 0.06, gain: 0.14 });
  }

  function playAim() {
    playTone({ type: "sine", freq: 620, endFreq: 760, duration: 0.075, gain: 0.12 });
  }

  function playStart() {
    playTone({ type: "triangle", freq: 392, duration: 0.12, gain: 0.16, delay: 0 });
    playTone({ type: "triangle", freq: 523.25, duration: 0.14, gain: 0.18, delay: 0.09 });
    playTone({ type: "triangle", freq: 659.25, duration: 0.24, gain: 0.2, delay: 0.18 });
  }

  function playShoot() {
    playKick(0.72);
  }

  function playKick(powerRatio) {
    const p = Math.min(1, Math.max(0.25, Number(powerRatio) || 0.72));
    const startFreq = 135 + p * 85;
    const gain = 0.2 + p * 0.16;
    playTone({ type: "sine", freq: startFreq, endFreq: 48, duration: 0.17, gain });
    playTone({
      type: "triangle",
      freq: 260 + p * 120,
      endFreq: 110,
      duration: 0.09,
      gain: 0.09 + p * 0.06,
      delay: 0.015,
    });
  }

  function playNet() {
    playTone({ type: "triangle", freq: 240, endFreq: 120, duration: 0.11, gain: 0.11 });
    playTone({ type: "sine", freq: 480, endFreq: 310, duration: 0.14, gain: 0.08, delay: 0.03 });
  }

  function playGoal() {
    playNet();
    // Celebratory stadium chord fanfare
    playTone({ type: "triangle", freq: 523.25, duration: 0.22, gain: 0.18, delay: 0.04 });
    playTone({ type: "triangle", freq: 659.25, duration: 0.24, gain: 0.18, delay: 0.12 });
    playTone({ type: "triangle", freq: 783.99, duration: 0.36, gain: 0.2, delay: 0.2 });
    playTone({ type: "sine", freq: 1046.5, duration: 0.42, gain: 0.14, delay: 0.26 });
  }

  function playSave() {
    // Crisp glove parry thump + stop whistle cue
    playTone({ type: "square", freq: 165, endFreq: 72, duration: 0.12, gain: 0.18 });
    playTone({ type: "triangle", freq: 340, endFreq: 190, duration: 0.18, gain: 0.14, delay: 0.06 });
    playTone({ type: "sine", freq: 250, endFreq: 160, duration: 0.2, gain: 0.1, delay: 0.15 });
  }

  function playPost() {
    // Metallic crossbar/post clang
    playTone({ type: "triangle", freq: 640, endFreq: 480, duration: 0.22, gain: 0.2 });
    playTone({ type: "square", freq: 920, endFreq: 680, duration: 0.12, gain: 0.1, delay: 0.01 });
  }

  function playBlock() {
    // Solid barrier block thud
    playTone({ type: "square", freq: 140, endFreq: 58, duration: 0.14, gain: 0.22 });
    playTone({ type: "triangle", freq: 220, endFreq: 95, duration: 0.12, gain: 0.15, delay: 0.02 });
  }

  function playLevelComplete() {
    playTone({ type: "triangle", freq: 523.25, duration: 0.16, gain: 0.18, delay: 0 });
    playTone({ type: "triangle", freq: 659.25, duration: 0.16, gain: 0.18, delay: 0.1 });
    playTone({ type: "triangle", freq: 783.99, duration: 0.18, gain: 0.2, delay: 0.2 });
    playTone({ type: "triangle", freq: 1046.5, duration: 0.42, gain: 0.22, delay: 0.3 });
  }

  function playLevelFail() {
    playTone({ type: "sawtooth", freq: 280, endFreq: 210, duration: 0.22, gain: 0.12, delay: 0 });
    playTone({ type: "sawtooth", freq: 210, endFreq: 140, duration: 0.36, gain: 0.13, delay: 0.18 });
  }

  function playVictory() {
    // Extended championship fanfare
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
    const delays = [0, 0.1, 0.2, 0.32, 0.48, 0.6, 0.74];
    const durations = [0.14, 0.14, 0.16, 0.22, 0.16, 0.2, 0.56];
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
    playTone({ type: "sine", freq: 420, endFreq: 260, duration: 0.1, gain: 0.12 });
  }

  function playTest() {
    playTone({ type: "triangle", freq: 523.25, duration: 0.1, gain: 0.16, delay: 0 });
    playTone({ type: "triangle", freq: 783.99, duration: 0.18, gain: 0.18, delay: 0.09 });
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
    getState() {
      return { enabled, volume };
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
