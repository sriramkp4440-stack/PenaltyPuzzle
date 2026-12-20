/**
 * Penalty Puzzle - Drift-free countdown timer using monotonic timestamps.
 * Prevents duplicate intervals and supports accurate pause, resume, reset, and expiry.
 */

(function () {
  "use strict";

  const DEFAULT_DURATION_SECONDS = 180; // 3 minutes
  const TICK_INTERVAL_MS = 100;

  function getNow() {
    if (typeof performance !== "undefined" && typeof performance.now === "function") {
      return performance.now();
    }
    return Date.now();
  }

  function formatMMSS(remainingMs) {
    const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return minutes + ":" + (seconds < 10 ? "0" : "") + seconds;
  }

  function createCountdownTimer(options) {
    const opts = options || {};
    const defaultDurationMs =
      Math.max(1, Number(opts.durationSeconds) || DEFAULT_DURATION_SECONDS) * 1000;

    let durationMs = defaultDurationMs;
    let remainingMs = defaultDurationMs;
    let intervalId = null;
    let lastTickAt = null;
    let running = false;
    let expired = false;
    let lastDisplayedSecond = Math.ceil(remainingMs / 1000);

    function clearIntervalHandle() {
      if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
    }

    function emitTick(force) {
      const displaySec = Math.max(0, Math.ceil(remainingMs / 1000));
      if (force || displaySec !== lastDisplayedSecond) {
        lastDisplayedSecond = displaySec;
        if (typeof opts.onTick === "function") {
          opts.onTick({
            remainingMs,
            remainingSeconds: displaySec,
            formatted: formatMMSS(remainingMs),
            durationSeconds: Math.round(durationMs / 1000),
          });
        }
      }
    }

    function advanceClock() {
      if (!running || expired) {
        return;
      }
      const now = getNow();
      if (lastTickAt === null) {
        lastTickAt = now;
        return;
      }

      const elapsed = Math.max(0, now - lastTickAt);
      lastTickAt = now;
      remainingMs = Math.max(0, remainingMs - elapsed);

      emitTick(false);

      if (remainingMs <= 0) {
        running = false;
        expired = true;
        lastTickAt = null;
        clearIntervalHandle();
        emitTick(true);
        if (typeof opts.onExpire === "function") {
          opts.onExpire({
            remainingMs: 0,
            remainingSeconds: 0,
            formatted: "0:00",
          });
        }
      }
    }

    function start() {
      // Prevent duplicate timers if already actively running or expired
      if (running || expired || remainingMs <= 0) {
        return false;
      }
      clearIntervalHandle();
      running = true;
      lastTickAt = getNow();
      emitTick(true);
      intervalId = window.setInterval(advanceClock, TICK_INTERVAL_MS);
      return true;
    }

    function pause() {
      if (!running) {
        return false;
      }
      advanceClock();
      running = false;
      lastTickAt = null;
      clearIntervalHandle();
      return true;
    }

    function stop() {
      running = false;
      lastTickAt = null;
      clearIntervalHandle();
    }

    function reset(newDurationSeconds) {
      stop();
      if (newDurationSeconds !== undefined) {
        durationMs = Math.max(1, Number(newDurationSeconds) || DEFAULT_DURATION_SECONDS) * 1000;
      }
      remainingMs = durationMs;
      expired = false;
      lastDisplayedSecond = Math.ceil(remainingMs / 1000);
      emitTick(true);
    }

    function getState() {
      return {
        durationMs,
        remainingMs,
        remainingSeconds: Math.max(0, Math.ceil(remainingMs / 1000)),
        formatted: formatMMSS(remainingMs),
        isRunning: running,
        hasExpired: expired,
        hasInterval: intervalId !== null,
      };
    }

    return {
      start,
      pause,
      resume: start,
      stop,
      reset,
      advanceClock,
      getState,
      formatMMSS,
    };
  }

  window.PenaltyTimer = {
    createCountdownTimer,
    formatMMSS,
    DEFAULT_DURATION_SECONDS,
  };
})();
