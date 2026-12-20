/**
 * Penalty Puzzle - Goalkeeper AI, speed profiles, dive animations, and collision detection.
 */

(function () {
  "use strict";

  const ZONES = ["left", "center", "right"];

  // Difficulty-tuned movement speed, reaction delay, reach, and read probability
  const SPEED_PROFILES = {
    easy: {
      label: "Slow",
      patrolSpeed: 0.14,     // normalized goal widths per second
      patrolRange: 0.1,
      diveDurationMs: 640,
      reactionDelayMs: 130,
      readChance: 0.24,
      hitboxWidth: 0.19,
      hitboxHeight: 0.62,
    },
    normal: {
      label: "Medium",
      patrolSpeed: 0.24,
      patrolRange: 0.15,
      diveDurationMs: 460,
      reactionDelayMs: 75,
      readChance: 0.44,
      hitboxWidth: 0.22,
      hitboxHeight: 0.68,
    },
    hard: {
      label: "Fast",
      patrolSpeed: 0.36,
      patrolRange: 0.21,
      diveDurationMs: 320,
      reactionDelayMs: 35,
      readChance: 0.64,
      hitboxWidth: 0.25,
      hitboxHeight: 0.74,
    },
  };

  const DIVE_TARGETS_X = {
    left: 0.18,
    center: 0.5,
    right: 0.82,
  };

  const HEIGHT_TARGETS_Y = {
    high: 0.3,
    mid: 0.54,
    low: 0.74,
  };

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function createController(options) {
    const callbacks = options || {};
    const els = {
      keeper: document.getElementById("goalkeeper"),
      goalStage: document.querySelector(".goal-stage"),
      goalZones: document.querySelector(".goal-zones"),
    };

    const state = {
      difficulty: "normal",
      stateName: "idle", // idle | dive-left | dive-right | dive-center | celebrate | beaten
      diveDirection: "center",
      diveHeight: "mid",
      speedMult: 1,
      readBoost: 0,
      hitboxMult: 1,
      patrolRangeOverride: null,
      feintEnabled: false,
      feintTimer: 0,
      feintOffset: 0,
      normX: 0.5,        // current center X inside .goal-zones (0..1)
      normY: 0.58,       // current center Y inside .goal-zones (0..1)
      patrolPhase: 0,
      isDiving: false,
      isPaused: false,
      diveStartX: 0.5,
      diveStartY: 0.58,
      diveTargetX: 0.5,
      diveTargetY: 0.58,
      diveStartTime: 0,
      diveDurationMs: SPEED_PROFILES.normal.diveDurationMs,
      reactionDelayMs: SPEED_PROFILES.normal.reactionDelayMs,
      lastFrameTime: 0,
      readShotCorrectly: false,
      lastOutcome: null,
    };

    let rafId = null;

    function getProfile() {
      const base = SPEED_PROFILES[state.difficulty] || SPEED_PROFILES.normal;
      const mult = Math.max(0.65, Number(state.speedMult) || 1);
      const boost = Number(state.readBoost) || 0;
      const hbMult = clamp(Number(state.hitboxMult) || 1, 0.78, 1.24);
      const patrolRange =
        state.patrolRangeOverride !== null
          ? clamp(state.patrolRangeOverride, 0.08, 0.26)
          : clamp(base.patrolRange * (0.9 + mult * 0.12), 0.08, 0.25);
      return {
        label: base.label,
        patrolSpeed: base.patrolSpeed * mult,
        patrolRange,
        diveDurationMs: Math.round(clamp(base.diveDurationMs / mult, 185, 780)),
        reactionDelayMs: Math.round(clamp(base.reactionDelayMs / mult, 16, 190)),
        readChance: clamp(base.readChance + boost, 0.1, 0.88),
        hitboxWidth: clamp(base.hitboxWidth * hbMult, 0.15, 0.3),
        hitboxHeight: clamp(base.hitboxHeight * (0.92 + hbMult * 0.08), 0.54, 0.8),
      };
    }

    function applyVisualState() {
      if (!els.keeper) {
        return;
      }

      els.keeper.dataset.keeperPos = state.diveDirection;
      els.keeper.dataset.keeperState = state.stateName;
      els.keeper.dataset.keeperHeight = state.diveHeight;
      els.keeper.dataset.keeperSpeed = state.difficulty;

      // Map normalized goal-zone X (0..1) onto .goal-stage left% (6.5%..93.5%)
      const stageLeftPercent = 6.5 + state.normX * 87;
      els.keeper.style.left = stageLeftPercent.toFixed(2) + "%";

      // Subtle vertical lift for high leaps / low crouches
      const baseLiftPx = state.isDiving
        ? state.diveHeight === "high"
          ? -18
          : state.diveHeight === "low"
            ? 6
            : -4
        : 0;
      els.keeper.style.setProperty("--keeper-lift", baseLiftPx + "px");
    }

    function decideDive(shot) {
      const profile = getProfile();
      const shotZone = shot && ZONES.includes(shot.zone) ? shot.zone : "center";
      const shotAimY = shot && Number.isFinite(shot.aimY) ? shot.aimY : 0.4;

      const roll = Math.random();
      let direction = shotZone;
      let readCorrectly = false;

      if (roll < profile.readChance) {
        direction = shotZone;
        readCorrectly = true;
      } else {
        // Pick one of the remaining zones so the dive feels dramatic and fair
        const others = ZONES.filter((z) => z !== shotZone);
        direction = others[Math.floor(Math.random() * others.length)];
        readCorrectly = false;
      }

      // Height tracking (higher difficulty tracks shot height more reliably)
      let heightKey = "mid";
      if (readCorrectly) {
        if (shotAimY < 0.34) {
          heightKey = "high";
        } else if (shotAimY > 0.66) {
          heightKey = "low";
        } else {
          heightKey = "mid";
        }
      } else {
        const heights = ["high", "mid", "low"];
        heightKey = heights[Math.floor(Math.random() * heights.length)];
      }

      state.readShotCorrectly = readCorrectly;
      return { direction, heightKey };
    }

    function startDive(shot) {
      const profile = getProfile();
      const decision = decideDive(shot);

      state.isDiving = true;
      state.diveDirection = decision.direction;
      state.diveHeight = decision.heightKey;
      state.diveStartX = state.normX;
      state.diveStartY = state.normY;

      // Dive toward exact corner inside the chosen direction (with slight variety)
      const baseTargetX = DIVE_TARGETS_X[decision.direction];
      const aimX = shot && Number.isFinite(shot.aimX) ? shot.aimX : baseTargetX;
      state.diveTargetX = state.readShotCorrectly
        ? clamp(aimX, 0.14, 0.86)
        : baseTargetX;
      state.diveTargetY = HEIGHT_TARGETS_Y[decision.heightKey];

      state.diveDurationMs = profile.diveDurationMs;
      state.reactionDelayMs = profile.reactionDelayMs;
      state.diveStartTime = performance.now();

      if (decision.direction === "left") {
        state.stateName = "dive-left";
      } else if (decision.direction === "right") {
        state.stateName = "dive-right";
      } else {
        state.stateName = "dive-center";
      }

      applyVisualState();

      if (typeof callbacks.onDiveStart === "function") {
        callbacks.onDiveStart({
          direction: state.diveDirection,
          height: state.diveHeight,
          speed: profile.label,
          readCorrectly: state.readShotCorrectly,
        });
      }
    }

    function getHitbox() {
      const profile = getProfile();
      const halfW = profile.hitboxWidth / 2;
      const halfH = profile.hitboxHeight / 2;

      // Extending dive reach slightly outward horizontally during left/right dives
      const reachBoost =
        state.stateName === "dive-left" || state.stateName === "dive-right" ? 0.035 : 0;

      return {
        minX: clamp(state.normX - halfW - (state.stateName === "dive-left" ? reachBoost : 0), 0, 1),
        maxX: clamp(state.normX + halfW + (state.stateName === "dive-right" ? reachBoost : 0), 0, 1),
        minY: clamp(state.normY - halfH, 0, 1),
        maxY: clamp(state.normY + halfH, 0, 1),
      };
    }

    function checkCollision(shot) {
      const aimX = clamp(shot && Number.isFinite(shot.aimX) ? shot.aimX : 0.5, 0.04, 0.96);
      const aimY = clamp(shot && Number.isFinite(shot.aimY) ? shot.aimY : 0.4, 0.08, 0.92);
      const power = shot && Number.isFinite(shot.power) ? shot.power : 72;

      const box = getHitbox();
      // Very high-power corner rockets are harder for the keeper to keep out
      const edgeShrink = power >= 90 ? 0.025 : 0;
      const effectiveMinX = box.minX + edgeShrink;
      const effectiveMaxX = box.maxX - edgeShrink;
      const effectiveMinY = box.minY + edgeShrink;
      const effectiveMaxY = box.maxY - edgeShrink;

      const isSaved =
        aimX >= effectiveMinX &&
        aimX <= effectiveMaxX &&
        aimY >= effectiveMinY &&
        aimY <= effectiveMaxY;

      state.lastOutcome = isSaved ? "save" : "goal";
      return {
        isSaved,
        outcome: state.lastOutcome,
        keeperX: state.normX,
        keeperY: state.normY,
        keeperDirection: state.diveDirection,
        hitbox: box,
      };
    }

    function markOutcome(outcome) {
      state.isDiving = false;
      if (outcome === "save") {
        state.stateName = "celebrate";
      } else {
        state.stateName = "beaten";
      }
      applyVisualState();
    }

    function setDifficulty(difficulty) {
      state.difficulty = SPEED_PROFILES[difficulty] ? difficulty : "normal";
      applyVisualState();
    }

    function setLevelModifier(levelConfig) {
      if (!levelConfig) {
        state.speedMult = 1;
        state.readBoost = 0;
        state.hitboxMult = 1;
        state.patrolRangeOverride = null;
        state.feintEnabled = false;
        state.feintOffset = 0;
        return;
      }
      state.speedMult = Number(levelConfig.keeperSpeedMult) || 1;
      state.readBoost = Number(levelConfig.keeperReadBoost) || 0;
      state.hitboxMult = Number(levelConfig.keeperHitboxMult) || 1;
      state.patrolRangeOverride = Number.isFinite(levelConfig.keeperPatrolRange)
        ? levelConfig.keeperPatrolRange
        : null;
      state.feintEnabled = Boolean(levelConfig.keeperFeint);
      state.feintOffset = 0;
      state.feintTimer = 1.6;
    }

    function setPosition(zone) {
      if (!ZONES.includes(zone)) {
        return;
      }
      state.diveDirection = zone;
      state.normX = DIVE_TARGETS_X[zone];
      state.normY = 0.58;
      applyVisualState();
    }

    function reset() {
      state.isDiving = false;
      state.stateName = "idle";
      state.diveDirection = "center";
      state.diveHeight = "mid";
      state.normX = 0.5;
      state.normY = 0.58;
      state.readShotCorrectly = false;
      state.lastOutcome = null;
      applyVisualState();
    }

    function updateFrame(now) {
      if (state.isPaused) {
        rafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - state.lastFrameTime) / 1000));
      state.lastFrameTime = now;

      const profile = getProfile();
      const prefersReducedMotion =
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (state.isDiving) {
        const elapsed = now - state.diveStartTime - state.reactionDelayMs;
        if (elapsed >= 0) {
          const rawT = clamp(elapsed / Math.max(120, state.diveDurationMs), 0, 1);
          const easeOut = prefersReducedMotion ? 1 : 1 - Math.pow(1 - rawT, 2.4);
          state.normX =
            state.diveStartX + (state.diveTargetX - state.diveStartX) * easeOut;
          state.normY =
            state.diveStartY + (state.diveTargetY - state.diveStartY) * easeOut;
          applyVisualState();
        }
      } else if (state.stateName === "idle" && !prefersReducedMotion) {
        // Gentle ready-stance lateral patrol inside the goal mouth (+ optional feint burst on higher levels)
        state.patrolPhase += dt * profile.patrolSpeed * Math.PI * 2;
        if (state.feintEnabled) {
          state.feintTimer -= dt;
          if (state.feintTimer <= 0) {
            state.feintOffset = (Math.random() >= 0.5 ? 1 : -1) * 0.085;
            state.feintTimer = 1.5 + Math.random() * 1.4;
          } else {
            state.feintOffset *= Math.max(0, 1 - dt * 4.5);
          }
        } else {
          state.feintOffset = 0;
        }
        state.normX = clamp(
          0.5 + Math.sin(state.patrolPhase) * profile.patrolRange + state.feintOffset,
          0.16,
          0.84
        );
        state.normY = 0.58;
        applyVisualState();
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
      if (els.keeper) {
        els.keeper.dataset.paused = String(next);
      }
      if (next) {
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

    reset();
    startLoop();

    return {
      state,
      SPEED_PROFILES,
      setDifficulty,
      setLevelModifier,
      setPosition,
      startDive,
      checkCollision,
      markOutcome,
      getHitbox,
      getProfile,
      reset,
      setPaused,
      startLoop,
      stopLoop,
    };
  }

  window.PenaltyGoalkeeper = {
    createController,
    SPEED_PROFILES,
  };
})();
