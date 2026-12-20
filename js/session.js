/**
 * Penalty Puzzle - 30-minute background session expiration tracker.
 * Completely independent from the in-game 5-pause system.
 */

(function () {
  "use strict";

  const BACKGROUND_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
  const STORAGE_KEY = "penalty_puzzle_bg_started_v1";

  function formatDuration(ms) {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) {
      return hours + "h " + minutes + "m";
    }
    if (minutes > 0) {
      return minutes + "m " + seconds + "s";
    }
    return seconds + "s";
  }

  function saveTimestamp(ts) {
    try {
      if (ts === null) {
        window.localStorage.removeItem(STORAGE_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, String(ts));
      }
    } catch (_) {
      // Ignore storage errors in restricted browsing modes
    }
  }

  function readTimestamp() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return null;
      }
      const parsed = Number(raw);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function createMonitor(options) {
    const opts = options || {};
    const timeoutMs =
      Number.isFinite(Number(opts.timeoutMs)) && Number(opts.timeoutMs) > 0
        ? Number(opts.timeoutMs)
        : BACKGROUND_TIMEOUT_MS;
    const getNow = typeof opts.now === "function" ? opts.now : () => Date.now();

    const state = {
      sessionActive: false,
      inBackground: false,
      backgroundStartedAt: null,
      lastBackgroundDurationMs: 0,
      isExpired: false,
    };

    function clearStoredBackground() {
      state.backgroundStartedAt = null;
      state.inBackground = false;
      saveTimestamp(null);
    }

    function setSessionActive(active) {
      state.sessionActive = Boolean(active);
      if (!state.sessionActive) {
        clearStoredBackground();
      }
    }

    function resetSession() {
      state.isExpired = false;
      state.lastBackgroundDurationMs = 0;
      clearStoredBackground();
    }

    function enterBackground() {
      if (!state.sessionActive || state.isExpired) {
        return false;
      }
      // Guard against duplicate background events (e.g. visibilitychange + pagehide)
      if (state.backgroundStartedAt !== null) {
        state.inBackground = true;
        return false;
      }
      const now = getNow();
      state.backgroundStartedAt = now;
      state.inBackground = true;
      saveTimestamp(now);
      return true;
    }

    function returnToForeground() {
      const startedAt =
        state.backgroundStartedAt !== null ? state.backgroundStartedAt : readTimestamp();

      if (startedAt === null) {
        state.inBackground = false;
        return { expired: false, elapsedMs: 0 };
      }

      const elapsedMs = Math.max(0, getNow() - startedAt);
      state.lastBackgroundDurationMs = elapsedMs;
      clearStoredBackground();

      if (state.sessionActive && !state.isExpired && elapsedMs >= timeoutMs) {
        state.isExpired = true;
        state.sessionActive = false;
        const info = {
          expired: true,
          elapsedMs,
          formattedDuration: formatDuration(elapsedMs),
          timeoutMs,
        };
        if (typeof opts.onExpire === "function") {
          opts.onExpire(info);
        }
        return info;
      }

      return {
        expired: false,
        elapsedMs,
        formattedDuration: formatDuration(elapsedMs),
        timeoutMs,
      };
    }

    function bindListeners() {
      if (typeof document === "undefined" || typeof window === "undefined") {
        return;
      }

      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          enterBackground();
        } else {
          returnToForeground();
        }
      });

      window.addEventListener("pagehide", () => {
        enterBackground();
      });

      window.addEventListener("pageshow", () => {
        returnToForeground();
      });
    }

    // Clear any stale background marker from a previous full page load
    saveTimestamp(null);

    return {
      state,
      BACKGROUND_TIMEOUT_MS: timeoutMs,
      setSessionActive,
      resetSession,
      enterBackground,
      returnToForeground,
      formatDuration,
      bindListeners,
    };
  }

  window.PenaltySession = {
    createMonitor,
    BACKGROUND_TIMEOUT_MS,
    formatDuration,
  };
})();
