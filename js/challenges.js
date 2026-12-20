/**
 * Penalty Puzzle - Progressive goal challenges & blocker obstacles (Levels 4–10).
 * Keeps puzzles fair and readable by always leaving wide open corner/lane shots.
 */

(function () {
  "use strict";

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function createController() {
    const container = document.getElementById("goal-obstacles");
    const state = {
      level: 1,
      config: null,
      isPaused: false,
      blockers: [], // { id, x, y, width, height, minX, maxX, speed, dir, phase, el }
      lastFrameTime: 0,
    };

    let rafId = null;

    function clearDom() {
      if (container) {
        container.innerHTML = "";
      }
      state.blockers = [];
    }

    function createBlockerElement(blocker) {
      const el = document.createElement("div");
      el.className =
        "goal-blocker" + (blocker.speed > 0 ? " is-moving" : " is-static");
      el.setAttribute("aria-hidden", "true");
      el.style.width = (blocker.width * 100).toFixed(1) + "%";
      el.style.height = (blocker.height * 100).toFixed(1) + "%";

      const badge = document.createElement("span");
      badge.className = "blocker-stripe";
      el.appendChild(badge);
      return el;
    }

    function positionBlockerEl(blocker) {
      if (!blocker.el) {
        return;
      }
      blocker.el.style.left = (blocker.x * 100).toFixed(2) + "%";
      blocker.el.style.top = (blocker.y * 100).toFixed(2) + "%";
    }

    function buildBlockers(challenge) {
      clearDom();
      if (!container || !challenge || !challenge.type || challenge.type === "none") {
        return;
      }

      const defs = [];
      if (challenge.type === "static-blocker") {
        // Place cleanly on one side lower-mid, leaving both top corners & opposite side wide open
        const onRight = Math.random() >= 0.5;
        defs.push({
          x: onRight ? 0.72 : 0.28,
          y: 0.62,
          width: 0.11,
          height: 0.42,
          minX: 0.12,
          maxX: 0.88,
          speed: 0,
          dir: 1,
        });
      } else if (challenge.type === "moving-blocker") {
        const count = challenge.blockers || 1;
        if (count === 1) {
          defs.push({
            x: 0.5,
            y: challenge.elevated ? 0.52 : 0.64,
            width: 0.115,
            height: 0.4,
            minX: 0.16,
            maxX: 0.84,
            speed: challenge.speed || 0.2,
            dir: Math.random() >= 0.5 ? 1 : -1,
          });
        } else {
          // Level 10 Master: two compact flank sweepers keeping center & top corners open
          defs.push({
            x: 0.24,
            y: 0.66,
            width: 0.1,
            height: 0.36,
            minX: 0.12,
            maxX: 0.38,
            speed: challenge.speed || 0.22,
            dir: 1,
          });
          defs.push({
            x: 0.76,
            y: 0.58,
            width: 0.1,
            height: 0.36,
            minX: 0.62,
            maxX: 0.88,
            speed: (challenge.speed || 0.22) * 1.08,
            dir: -1,
          });
        }
      }

      defs.forEach((def, idx) => {
        const blocker = Object.assign({ id: idx }, def, { el: null });
        blocker.el = createBlockerElement(blocker);
        container.appendChild(blocker.el);
        positionBlockerEl(blocker);
        state.blockers.push(blocker);
      });
    }

    function hasMovingBlockers() {
      return state.blockers.some((b) => b.speed > 0);
    }

    function setLevel(levelConfig) {
      state.config = levelConfig || null;
      state.level = levelConfig ? levelConfig.level : 1;
      buildBlockers(levelConfig ? levelConfig.challenge : null);
      if (hasMovingBlockers() && !state.isPaused) {
        startLoop();
      } else {
        stopLoop();
      }
    }

    function randomizePositions() {
      if (state.config && state.config.challenge && state.config.challenge.type === "static-blocker") {
        buildBlockers(state.config.challenge);
      }
    }

    function checkCollision(shot) {
      if (!state.blockers.length) {
        return { isBlocked: false };
      }
      const aimX = clamp(shot && Number.isFinite(shot.aimX) ? shot.aimX : 0.5, 0.04, 0.96);
      const aimY = clamp(shot && Number.isFinite(shot.aimY) ? shot.aimY : 0.4, 0.04, 0.96);

      for (let i = 0; i < state.blockers.length; i += 1) {
        const b = state.blockers[i];
        const halfW = b.width / 2;
        const halfH = b.height / 2;
        if (
          aimX >= b.x - halfW &&
          aimX <= b.x + halfW &&
          aimY >= b.y - halfH &&
          aimY <= b.y + halfH
        ) {
          if (b.el) {
            b.el.classList.remove("is-hit");
            void b.el.offsetWidth;
            b.el.classList.add("is-hit");
          }
          return {
            isBlocked: true,
            blockerId: b.id,
            blockerX: b.x,
            blockerY: b.y,
          };
        }
      }

      return { isBlocked: false };
    }

    function updateFrame(now) {
      if (state.isPaused || !hasMovingBlockers()) {
        rafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - state.lastFrameTime) / 1000));
      state.lastFrameTime = now;

      const prefersReducedMotion =
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (!prefersReducedMotion && state.blockers.length > 0) {
        state.blockers.forEach((b) => {
          if (b.speed <= 0) {
            return;
          }
          b.x += b.dir * b.speed * dt;
          if (b.x >= b.maxX) {
            b.x = b.maxX;
            b.dir = -1;
          } else if (b.x <= b.minX) {
            b.x = b.minX;
            b.dir = 1;
          }
          positionBlockerEl(b);
        });
      }

      rafId = window.requestAnimationFrame(updateFrame);
    }

    function startLoop() {
      if (rafId !== null) {
        return;
      }
      state.lastFrameTime = performance.now();
      rafId = window.requestAnimationFrame(updateFrame);
    }

    function setPaused(paused) {
      const next = Boolean(paused);
      state.isPaused = next;
      state.lastFrameTime = performance.now();
      if (next || !hasMovingBlockers()) {
        stopLoop();
      } else {
        startLoop();
      }
    }

    function stopLoop() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function reset() {
      clearDom();
      state.config = null;
      stopLoop();
    }

    return {
      state,
      setLevel,
      randomizePositions,
      checkCollision,
      reset,
      setPaused,
      startLoop,
      stopLoop,
    };
  }

  window.PenaltyChallenges = {
    createController,
  };
})();
