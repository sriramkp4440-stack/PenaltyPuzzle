/**
 * Penalty Puzzle - Football positioning, aiming, shot power, and flight physics.
 */

(function () {
  "use strict";

  const MIN_POWER = 25;
  const MAX_POWER = 100;
  const DEFAULT_POWER = 72;
  const RESET_DELAY_MS = 1050;
  const TRAIL_POINTS = 7;

  const ZONE_PRESETS = {
    left: { x: 0.16, y: 0.34 },
    center: { x: 0.5, y: 0.36 },
    right: { x: 0.84, y: 0.34 },
  };

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function zoneFromAimX(aimX) {
    if (aimX < 0.34) {
      return "left";
    }
    if (aimX > 0.66) {
      return "right";
    }
    return "center";
  }

  function createController(options) {
    const callbacks = options || {};
    const els = {
      scene: document.querySelector(".pitch-scene"),
      goalStage: document.querySelector(".goal-stage"),
      goalZones: document.querySelector(".goal-zones"),
      ballAnchor: document.getElementById("ball-anchor"),
      ballSvg: document.getElementById("soccer-ball"),
      ballShadow: document.getElementById("ball-shadow"),
      trajectorySvg: document.getElementById("trajectory-svg"),
      trajectoryPath: document.getElementById("trajectory-path"),
      trajectoryDot: document.getElementById("trajectory-dot"),
      aimReticle: document.getElementById("aim-reticle"),
      trailLayer: document.getElementById("shot-trail"),
      impactRing: document.getElementById("goal-impact-ring"),
      kickBurst: document.getElementById("kick-burst"),
    };

    const state = {
      aimX: null,
      aimY: 0.36,
      zone: null,
      power: DEFAULT_POWER,
      spin: 0, // -1 left curl | 0 straight | 1 right curl
      wind: 0, // lateral wind drift (-1..1) set by level
      isShooting: false,
      isDragging: false,
      isCharging: false,
      chargeDirection: 1,
      rotationDeg: 0,
      lastShot: null,
    };

    let rafId = null;
    let chargeRafId = null;
    let lastChargeTime = 0;
    let resetTimerId = null;
    let trailNodes = [];

    function initTrailPool() {
      if (!els.trailLayer) {
        return;
      }
      els.trailLayer.innerHTML = "";
      trailNodes = [];
      for (let i = 0; i < TRAIL_POINTS; i += 1) {
        const dot = document.createElement("span");
        dot.className = "trail-dot";
        dot.style.opacity = "0";
        els.trailLayer.appendChild(dot);
        trailNodes.push(dot);
      }
    }

    function clearTrail() {
      trailNodes.forEach((dot) => {
        dot.style.opacity = "0";
      });
    }

    function getSceneMetrics() {
      if (!els.scene || !els.goalZones) {
        return null;
      }
      const sceneRect = els.scene.getBoundingClientRect();
      const goalRect = els.goalZones.getBoundingClientRect();
      if (sceneRect.width <= 0 || sceneRect.height <= 0 || goalRect.width <= 0) {
        return null;
      }

      // Penalty spot coordinates relative to .pitch-scene
      const startX = sceneRect.width * 0.5;
      const startY = sceneRect.height * 0.825;

      return {
        sceneRect,
        goalRect,
        startX,
        startY,
      };
    }

    function getTargetCoords(aimX, aimY, power, metrics) {
      const m = metrics || getSceneMetrics();
      if (!m) {
        return null;
      }
      const clampedX = clamp(aimX, 0.04, 0.96);
      const clampedY = clamp(aimY, 0.08, 0.92);

      // Slight realistic lift when shot is fired near max power
      const liftRatio = power > 88 ? ((power - 88) / 12) * 0.09 : 0;
      const adjustedY = clamp(clampedY - liftRatio, -0.02, 0.92);

      const goalLeft = m.goalRect.left - m.sceneRect.left;
      const goalTop = m.goalRect.top - m.sceneRect.top;

      return {
        x: goalLeft + clampedX * m.goalRect.width,
        y: goalTop + adjustedY * m.goalRect.height,
        normX: clampedX,
        normY: adjustedY,
        groundY: goalTop + m.goalRect.height * 1.03,
      };
    }

    function getCurveControlPoint(startX, startY, targetX, targetY, power) {
      const dx = targetX - startX;
      // Combine natural angle bend + player spin/curl + level wind drift
      const spinOffset = (state.spin || 0) * 115;
      const windOffset = (state.wind || 0) * 42;
      const sideCurve = dx * 0.14 + spinOffset + windOffset;
      const arcBoost = 42 + (100 - power) * 0.7;
      return {
        cx: startX + dx * 0.52 + sideCurve,
        cy: Math.min(startY, targetY) - arcBoost,
      };
    }

    function setSpin(spinValue) {
      const v = Number(spinValue);
      state.spin = v < 0 ? -1 : v > 0 ? 1 : 0;
      renderTrajectory();
      return state.spin;
    }

    function setWind(windValue) {
      state.wind = clamp(Number(windValue) || 0, -1, 1);
      renderTrajectory();
      return state.wind;
    }

    function evalQuadratic(t, p0, p1, p2) {
      const u = 1 - t;
      return u * u * p0 + 2 * u * t * p1 + t * t * p2;
    }

    function renderTrajectory() {
      if (!els.trajectorySvg || !els.trajectoryPath || !els.aimReticle) {
        return;
      }

      if (state.aimX === null || state.isShooting) {
        els.trajectoryPath.setAttribute("opacity", "0");
        if (els.trajectoryDot) {
          els.trajectoryDot.setAttribute("opacity", "0");
        }
        els.aimReticle.classList.remove("is-visible");
        return;
      }

      const metrics = getSceneMetrics();
      if (!metrics) {
        return;
      }

      const target = getTargetCoords(state.aimX, state.aimY, state.power, metrics);
      if (!target) {
        return;
      }

      const { cx, cy } = getCurveControlPoint(
        metrics.startX,
        metrics.startY,
        target.x,
        target.y,
        state.power
      );

      els.trajectorySvg.setAttribute(
        "viewBox",
        "0 0 " + Math.round(metrics.sceneRect.width) + " " + Math.round(metrics.sceneRect.height)
      );

      const d =
        "M " +
        metrics.startX.toFixed(1) +
        " " +
        metrics.startY.toFixed(1) +
        " Q " +
        cx.toFixed(1) +
        " " +
        cy.toFixed(1) +
        " " +
        target.x.toFixed(1) +
        " " +
        target.y.toFixed(1);

      els.trajectoryPath.setAttribute("d", d);
      els.trajectoryPath.setAttribute("opacity", "0.92");

      // Color trajectory subtly by shot power
      const strokeColor =
        state.power >= 88 ? "#fb7185" : state.power >= 65 ? "#fde047" : "#6ee7b7";
      els.trajectoryPath.setAttribute("stroke", strokeColor);

      if (els.trajectoryDot) {
        els.trajectoryDot.setAttribute("cx", target.x.toFixed(1));
        els.trajectoryDot.setAttribute("cy", target.y.toFixed(1));
        els.trajectoryDot.setAttribute("fill", strokeColor);
        els.trajectoryDot.setAttribute("opacity", "0.95");
      }

      // Position interactive crosshair inside .goal-stage
      if (els.goalStage && els.goalZones) {
        const stageRect = els.goalStage.getBoundingClientRect();
        const relX =
          metrics.goalRect.left - stageRect.left + state.aimX * metrics.goalRect.width;
        const relY =
          metrics.goalRect.top - stageRect.top + state.aimY * metrics.goalRect.height;
        els.aimReticle.style.left = relX + "px";
        els.aimReticle.style.top = relY + "px";
        els.aimReticle.style.setProperty("--reticle-color", strokeColor);
        els.aimReticle.classList.add("is-visible");
      }
    }

    function placeBallAtSpot() {
      if (els.ballAnchor) {
        els.ballAnchor.style.transform = "translate(-50%, -62%) scale(1)";
        els.ballAnchor.dataset.inFlight = "false";
      }
      if (els.ballSvg) {
        els.ballSvg.style.transform = "rotate(0deg)";
      }
      if (els.ballShadow) {
        els.ballShadow.style.transform = "translate(-50%, 0) scale(1)";
        els.ballShadow.style.opacity = "1";
      }
      if (els.goalStage) {
        els.goalStage.classList.remove("net-ripple");
      }
      clearTrail();
      state.rotationDeg = 0;
    }

    function cancelTimers() {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (resetTimerId !== null) {
        window.clearTimeout(resetTimerId);
        resetTimerId = null;
      }
    }

    function showImpactRing(x, y, power, isSaved) {
      if (!els.impactRing || !els.goalStage || !els.scene) {
        return;
      }
      const stageRect = els.goalStage.getBoundingClientRect();
      const sceneRect = els.scene.getBoundingClientRect();
      const relX = sceneRect.left + x - stageRect.left;
      const relY = sceneRect.top + y - stageRect.top;

      els.impactRing.style.left = relX + "px";
      els.impactRing.style.top = relY + "px";
      els.impactRing.style.setProperty(
        "--impact-color",
        isSaved ? "#38bdf8" : power >= 88 ? "#fb7185" : "#4ade80"
      );
      els.impactRing.classList.remove("is-active");
      // Trigger reflow so repeated shots restart the burst animation
      void els.impactRing.offsetWidth;
      els.impactRing.classList.add("is-active");

      if (!isSaved) {
        els.goalStage.classList.remove("net-ripple");
        void els.goalStage.offsetWidth;
        els.goalStage.classList.add("net-ripple");
      }
    }

    function setAimPoint(aimX, aimY, meta) {
      if (state.isShooting) {
        return false;
      }
      state.aimX = clamp(aimX, 0.06, 0.94);
      state.aimY = clamp(aimY, 0.12, 0.88);
      state.zone = zoneFromAimX(state.aimX);
      renderTrajectory();

      if (typeof callbacks.onAimChange === "function") {
        callbacks.onAimChange({
          aimX: state.aimX,
          aimY: state.aimY,
          zone: state.zone,
          source: meta && meta.source,
        });
      }
      return true;
    }

    function setZone(zone, meta) {
      const preset = ZONE_PRESETS[zone];
      if (!preset) {
        return false;
      }
      return setAimPoint(preset.x, preset.y, meta);
    }

    function setPower(value) {
      const nextPower = clamp(Math.round(Number(value) || DEFAULT_POWER), MIN_POWER, MAX_POWER);
      state.power = nextPower;
      renderTrajectory();
      if (typeof callbacks.onPowerChange === "function") {
        callbacks.onPowerChange(nextPower);
      }
      return nextPower;
    }

    function adjustPower(delta) {
      return setPower(state.power + delta);
    }

    function startPowerCharge() {
      if (state.isShooting || state.isCharging) {
        return;
      }
      state.isCharging = true;
      if (els.ballAnchor) {
        els.ballAnchor.dataset.charging = "true";
      }
      state.chargeDirection = state.power >= MAX_POWER ? -1 : 1;
      lastChargeTime = performance.now();

      function tick(now) {
        if (!state.isCharging) {
          chargeRafId = null;
          return;
        }
        const dt = Math.min(0.05, (now - lastChargeTime) / 1000);
        lastChargeTime = now;

        const speed = 92; // % per second
        let next = state.power + state.chargeDirection * speed * dt;
        if (next >= MAX_POWER) {
          next = MAX_POWER;
          state.chargeDirection = -1;
        } else if (next <= MIN_POWER) {
          next = MIN_POWER;
          state.chargeDirection = 1;
        }
        state.power = Math.round(next);
        renderTrajectory();
        if (typeof callbacks.onPowerChange === "function") {
          callbacks.onPowerChange(state.power);
        }
        chargeRafId = window.requestAnimationFrame(tick);
      }

      chargeRafId = window.requestAnimationFrame(tick);
    }

    function stopPowerCharge() {
      state.isCharging = false;
      if (els.ballAnchor) {
        els.ballAnchor.dataset.charging = "false";
      }
      if (chargeRafId !== null) {
        window.cancelAnimationFrame(chargeRafId);
        chargeRafId = null;
      }
      return state.power;
    }

    function updateAimFromClientPoint(clientX, clientY, source) {
      const metrics = getSceneMetrics();
      if (!metrics) {
        return false;
      }
      const normX = (clientX - metrics.goalRect.left) / Math.max(metrics.goalRect.width, 1);
      const normY = (clientY - metrics.goalRect.top) / Math.max(metrics.goalRect.height, 1);
      return setAimPoint(normX, normY, { source });
    }

    function updateAimFromDrag(startX, startY, currentX, currentY, source) {
      const dx = currentX - startX;
      const dy = startY - currentY; // upward drag is positive
      if (dy < 16) {
        return false;
      }
      const dragDistance = Math.hypot(dx, dy);
      const aimX = clamp(0.5 + dx / 180, 0.06, 0.94);
      const aimY = clamp(0.84 - (dy / 190) * 0.68, 0.12, 0.86);
      const power = clamp(Math.round(30 + (dragDistance / 200) * 70), MIN_POWER, MAX_POWER);

      state.isDragging = true;
      setPower(power);
      return setAimPoint(aimX, aimY, { source });
    }

    function endDrag() {
      state.isDragging = false;
    }

    function shoot(meta) {
      if (state.isShooting) {
        return false;
      }
      if (state.aimX === null) {
        return false;
      }

      stopPowerCharge();
      cancelTimers();

      const metrics = getSceneMetrics();
      if (!metrics) {
        return false;
      }

      const shotPower = state.power;
      const shotZone = state.zone;
      const target = getTargetCoords(state.aimX, state.aimY, shotPower, metrics);
      if (!target) {
        return false;
      }

      const { cx, cy } = getCurveControlPoint(
        metrics.startX,
        metrics.startY,
        target.x,
        target.y,
        shotPower
      );

      state.isShooting = true;
      state.lastShot = {
        zone: shotZone,
        aimX: state.aimX,
        aimY: state.aimY,
        power: shotPower,
        source: meta && meta.source,
      };

      renderTrajectory();
      if (els.ballAnchor) {
        els.ballAnchor.dataset.inFlight = "true";
        els.ballAnchor.dataset.charging = "false";
      }
      if (els.kickBurst) {
        els.kickBurst.classList.remove("is-active");
        void els.kickBurst.offsetWidth;
        els.kickBurst.classList.add("is-active");
      }

      if (typeof callbacks.onShotStart === "function") {
        callbacks.onShotStart(state.lastShot);
      }

      const prefersReducedMotion =
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const powerRatio = (shotPower - MIN_POWER) / (MAX_POWER - MIN_POWER);
      const durationMs = prefersReducedMotion ? 80 : Math.round(780 - powerRatio * 360);
      const startTime = performance.now();
      const spinDir = state.spin !== 0 ? state.spin : state.aimX < 0.5 ? -1 : 1;
      const totalSpinDeg = spinDir * (260 + powerRatio * 340 + (state.spin !== 0 ? 220 : 0));

      function scheduleReset(delayMs) {
        resetTimerId = window.setTimeout(() => {
          state.isShooting = false;
          placeBallAtSpot();
          renderTrajectory();
          resetTimerId = null;
          if (typeof callbacks.onBallReset === "function") {
            callbacks.onBallReset();
          }
        }, delayMs);
      }

      function animateDeflection(fromX, fromY, keeperX, keeperDirection) {
        const deflectDir =
          keeperDirection === "left"
            ? -1
            : keeperDirection === "right"
              ? 1
              : fromX < metrics.startX
                ? -1
                : 1;
        const bounceX = fromX + deflectDir * (metrics.goalRect.width * 0.24 + 28);
        const bounceY = fromY + Math.max(48, metrics.sceneRect.height * 0.14);
        const bounceStart = performance.now();
        const bounceDuration = prefersReducedMotion ? 60 : 420;

        function bounceFrame(now) {
          const bt = clamp((now - bounceStart) / bounceDuration, 0, 1);
          const ease = 1 - Math.pow(1 - bt, 1.8);
          const bx = fromX + (bounceX - fromX) * ease;
          const by = fromY + (bounceY - fromY) * bt - Math.sin(bt * Math.PI) * 32;
          const bScale = 0.46 + bt * 0.2;

          if (els.ballAnchor) {
            els.ballAnchor.style.transform =
              "translate(-50%, -62%) translate(" +
              (bx - metrics.startX).toFixed(1) +
              "px, " +
              (by - metrics.startY).toFixed(1) +
              "px) scale(" +
              bScale.toFixed(3) +
              ")";
          }
          if (els.ballSvg) {
            els.ballSvg.style.transform =
              "rotate(" + (state.rotationDeg + deflectDir * bt * 240).toFixed(1) + "deg)";
          }
          if (els.ballShadow) {
            els.ballShadow.style.opacity = "0.4";
          }

          if (bt < 1) {
            rafId = window.requestAnimationFrame(bounceFrame);
          } else {
            rafId = null;
            scheduleReset(950);
          }
        }

        rafId = window.requestAnimationFrame(bounceFrame);
      }

      function finishShot() {
        rafId = null;
        clearTrail();

        const resolvedShot = Object.assign({}, state.lastShot, {
          aimX: target.normX,
          aimY: target.normY,
        });

        let resolveResult = { isSaved: false };
        if (typeof callbacks.onShotResolve === "function") {
          resolveResult = callbacks.onShotResolve(resolvedShot) || resolveResult;
        }

        showImpactRing(target.x, target.y, shotPower, Boolean(resolveResult.isSaved));

        if (typeof callbacks.onShotComplete === "function") {
          callbacks.onShotComplete(resolvedShot, resolveResult);
        }

        if (resolveResult.isSaved && !prefersReducedMotion) {
          animateDeflection(
            target.x,
            target.y,
            resolveResult.keeperX,
            resolveResult.keeperDirection
          );
        } else {
          scheduleReset(RESET_DELAY_MS);
        }
      }

      function frame(now) {
        const rawT = clamp((now - startTime) / durationMs, 0, 1);
        // Slightly snappier initial kick easing
        const t = 1 - Math.pow(1 - rawT, 1.45);

        const x = evalQuadratic(t, metrics.startX, cx, target.x);
        const y = evalQuadratic(t, metrics.startY, cy, target.y);

        const offsetX = x - metrics.startX;
        const offsetY = y - metrics.startY;
        const scale = 1 - t * 0.54;
        // Brief punchy squash-and-stretch on kick launch
        const launchStretch = rawT < 0.18 ? Math.sin((rawT / 0.18) * Math.PI) * (0.1 + powerRatio * 0.12) : 0;
        const scaleX = scale * (1 - launchStretch * 0.55);
        const scaleY = scale * (1 + launchStretch);

        if (els.ballAnchor) {
          els.ballAnchor.style.transform =
            "translate(-50%, -62%) translate(" +
            offsetX.toFixed(1) +
            "px, " +
            offsetY.toFixed(1) +
            "px) scale(" +
            scaleX.toFixed(3) +
            ", " +
            scaleY.toFixed(3) +
            ")";
        }

        if (els.ballSvg) {
          state.rotationDeg = totalSpinDeg * t;
          els.ballSvg.style.transform = "rotate(" + state.rotationDeg.toFixed(1) + "deg)";
        }

        if (els.ballShadow) {
          // Ground shadow tracks horizontally towards the goal line and shrinks with height
          const groundY = metrics.startY + (target.groundY - metrics.startY) * t;
          const heightAboveGround = Math.max(0, groundY - y);
          const shadowScale = clamp(1 - heightAboveGround / 280, 0.35, 1);
          const shadowOpacity = clamp(0.85 - heightAboveGround / 220, 0.16, 0.85);
          els.ballShadow.style.transform =
            "translate(-50%, " +
            ((groundY - y) / Math.max(scale, 0.25)).toFixed(1) +
            "px) scale(" +
            shadowScale.toFixed(2) +
            ")";
          els.ballShadow.style.opacity = shadowOpacity.toFixed(2);
        }

        // Update trailing motion dots
        trailNodes.forEach((dot, idx) => {
          const trailT = t - (idx + 1) * 0.055;
          if (trailT <= 0 || rawT > 0.98) {
            dot.style.opacity = "0";
            return;
          }
          const tx = evalQuadratic(trailT, metrics.startX, cx, target.x);
          const ty = evalQuadratic(trailT, metrics.startY, cy, target.y);
          const dotScale = (1 - trailT * 0.54) * (1 - idx * 0.1);
          const dotOpacity = (0.42 + powerRatio * 0.28) * (1 - idx / TRAIL_POINTS);
          dot.style.left = tx.toFixed(1) + "px";
          dot.style.top = ty.toFixed(1) + "px";
          dot.style.transform =
            "translate(-50%, -50%) scale(" + Math.max(0.2, dotScale).toFixed(2) + ")";
          dot.style.opacity = dotOpacity.toFixed(2);
          dot.style.backgroundColor = shotPower >= 88 ? "#fb7185" : "#fde047";
        });

        if (rawT < 1) {
          rafId = window.requestAnimationFrame(frame);
        } else {
          finishShot();
        }
      }

      rafId = window.requestAnimationFrame(frame);
      return true;
    }

    function reset(clearAim) {
      stopPowerCharge();
      cancelTimers();
      state.isShooting = false;
      state.isDragging = false;
      if (clearAim) {
        state.aimX = null;
        state.aimY = 0.36;
        state.zone = null;
      }
      placeBallAtSpot();
      renderTrajectory();
    }

    function handleResize() {
      if (!state.isShooting) {
        renderTrajectory();
      }
    }

    initTrailPool();
    placeBallAtSpot();

    return {
      state,
      MIN_POWER,
      MAX_POWER,
      DEFAULT_POWER,
      setAimPoint,
      setZone,
      setPower,
      setSpin,
      setWind,
      adjustPower,
      startPowerCharge,
      stopPowerCharge,
      updateAimFromClientPoint,
      updateAimFromDrag,
      endDrag,
      shoot,
      reset,
      renderTrajectory,
      handleResize,
    };
  }

  window.PenaltyFootball = {
    createController,
    MIN_POWER,
    MAX_POWER,
    DEFAULT_POWER,
  };
})();
