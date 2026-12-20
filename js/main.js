/**
 * Penalty Puzzle - Main entry point with responsive multi-device support.
 */

(function () {
  "use strict";

  const ZONES = ["left", "center", "right"];
  const SWIPE_THRESHOLD_PX = 36;
  const BLOCKED_SCROLL_KEYS = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    " ",
    "Spacebar",
  ]);

  const gameState = {
    initialized: false,
    gameplayActive: true,
    score: 0,
    attempts: 0,
    selectedZone: null,
    device: "desktop",
    orientation: "landscape",
    primaryInput: "mouse",
  };

  const elements = {};
  const pointerTracker = {
    activeId: null,
    startX: 0,
    startY: 0,
  };

  function cacheElements() {
    elements.app = document.getElementById("app");
    elements.gameContainer = document.getElementById("game-container");
    elements.statusMessage = document.getElementById("status-message");
    elements.selectionIndicator = document.getElementById("selection-indicator");
    elements.deviceBadge = document.getElementById("device-badge");
    elements.inputBadge = document.getElementById("input-badge");
    elements.zoneButtons = Array.from(document.querySelectorAll(".zone-btn"));
    elements.shootButton = document.getElementById("shoot-btn");
    elements.resetButton = document.getElementById("reset-btn");
  }

  function detectDeviceType() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const shortest = Math.min(width, height);
    const isCoarse = window.matchMedia("(pointer: coarse)").matches;
    const hasTouch = navigator.maxTouchPoints > 0 || isCoarse;

    if (hasTouch) {
      if (shortest < 600) {
        return "phone";
      }
      if (width < 1200) {
        return "tablet";
      }
    }

    if (width >= 1200 && height >= 760) {
      return "desktop";
    }
    return "laptop";
  }

  function detectOrientation() {
    return window.innerWidth >= window.innerHeight ? "landscape" : "portrait";
  }

  function formatLabel(value) {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  function updateViewportState() {
    gameState.device = detectDeviceType();
    gameState.orientation = detectOrientation();

    if (elements.app) {
      elements.app.dataset.device = gameState.device;
      elements.app.dataset.orientation = gameState.orientation;
      elements.app.dataset.input = gameState.primaryInput;
    }

    if (elements.deviceBadge) {
      elements.deviceBadge.textContent =
        formatLabel(gameState.device) + " · " + formatLabel(gameState.orientation);
    }

    updateInputBadge();
  }

  function updateInputBadge() {
    if (!elements.inputBadge) {
      return;
    }

    const labels = {
      touch: "Touchscreen",
      mouse: "Mouse / Keyboard",
      keyboard: "Keyboard",
    };

    elements.inputBadge.textContent = labels[gameState.primaryInput] || "Mouse / Keyboard";
  }

  function setActiveInput(inputType) {
    if (gameState.primaryInput === inputType) {
      return;
    }
    gameState.primaryInput = inputType;
    if (elements.app) {
      elements.app.dataset.input = inputType;
    }
    updateInputBadge();
  }

  function setStatus(message) {
    if (elements.statusMessage) {
      elements.statusMessage.textContent = message;
    }
  }

  function updateSelectionUI() {
    elements.zoneButtons.forEach((btn) => {
      const isSelected = btn.dataset.zone === gameState.selectedZone;
      btn.classList.toggle("is-active", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });

    if (elements.selectionIndicator) {
      elements.selectionIndicator.textContent = gameState.selectedZone
        ? "Target: " + formatLabel(gameState.selectedZone)
        : "Target: None";
    }
  }

  function dispatchGameInput(action, detail) {
    window.dispatchEvent(
      new CustomEvent("penalty:input", {
        detail: Object.assign(
          {
            action,
            zone: gameState.selectedZone,
            input: gameState.primaryInput,
            device: gameState.device,
            orientation: gameState.orientation,
          },
          detail
        ),
      })
    );
  }

  function selectZone(zone, source) {
    if (!ZONES.includes(zone)) {
      return;
    }
    gameState.selectedZone = zone;
    if (source) {
      setActiveInput(source);
    }
    updateSelectionUI();
    setStatus("Aimed " + zone + ". Ready to shoot!");
    dispatchGameInput("zone", { zone });
  }

  function triggerShoot(source) {
    if (source) {
      setActiveInput(source);
    }
    if (!gameState.selectedZone) {
      setStatus("Pick Left, Center, or Right first.");
      return;
    }
    gameState.attempts += 1;
    setStatus(
      "Shot aimed " +
        gameState.selectedZone +
        " (" +
        gameState.attempts +
        " total). Waiting for gameplay rules."
    );
    dispatchGameInput("shoot", { zone: gameState.selectedZone });
  }

  function resetSelection(source) {
    if (source) {
      setActiveInput(source);
    }
    gameState.selectedZone = null;
    updateSelectionUI();
    setStatus("Ready for kickoff. Select a target zone.");
    dispatchGameInput("reset", { zone: null });
  }

  function setGameplayActive(active) {
    gameState.gameplayActive = Boolean(active);
    document.body.classList.toggle("gameplay-active", gameState.gameplayActive);
  }

  function resolvePointerZone(clientX) {
    if (!elements.gameContainer) {
      return "center";
    }
    const rect = elements.gameContainer.getBoundingClientRect();
    const ratio = (clientX - rect.left) / Math.max(rect.width, 1);
    if (ratio < 1 / 3) {
      return "left";
    }
    if (ratio > 2 / 3) {
      return "right";
    }
    return "center";
  }

  function bindScrollPrevention() {
    document.addEventListener(
      "touchmove",
      (event) => {
        if (gameState.gameplayActive) {
          event.preventDefault();
        }
      },
      { passive: false }
    );

    document.addEventListener(
      "wheel",
      (event) => {
        if (gameState.gameplayActive) {
          event.preventDefault();
        }
      },
      { passive: false }
    );
  }

  function bindButtonControls() {
    const allButtons = [
      ...elements.zoneButtons,
      elements.shootButton,
      elements.resetButton,
    ].filter(Boolean);

    allButtons.forEach((btn) => {
      btn.addEventListener("pointerdown", (event) => {
        btn.classList.add("is-pressed");
        setActiveInput(event.pointerType === "touch" ? "touch" : "mouse");
      });

      const release = () => btn.classList.remove("is-pressed");
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointercancel", release);
      btn.addEventListener("pointerleave", release);
    });

    elements.zoneButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        selectZone(btn.dataset.zone, gameState.primaryInput);
      });
    });

    if (elements.shootButton) {
      elements.shootButton.addEventListener("click", () => {
        triggerShoot(gameState.primaryInput);
      });
    }

    if (elements.resetButton) {
      elements.resetButton.addEventListener("click", () => {
        resetSelection(gameState.primaryInput);
      });
    }
  }

  function bindPitchPointers() {
    const container = elements.gameContainer;
    if (!container) {
      return;
    }

    container.addEventListener("pointerdown", (event) => {
      pointerTracker.activeId = event.pointerId;
      pointerTracker.startX = event.clientX;
      pointerTracker.startY = event.clientY;
      setActiveInput(event.pointerType === "touch" ? "touch" : "mouse");

      if (container.setPointerCapture) {
        try {
          container.setPointerCapture(event.pointerId);
        } catch (_) {
          // Ignore browsers that reject capture on synthetic events
        }
      }
    });

    container.addEventListener("pointerup", (event) => {
      if (pointerTracker.activeId !== event.pointerId) {
        return;
      }
      const dx = event.clientX - pointerTracker.startX;
      const dy = event.clientY - pointerTracker.startY;
      pointerTracker.activeId = null;

      const source = event.pointerType === "touch" ? "touch" : "mouse";

      if (Math.abs(dx) >= SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy)) {
        selectZone(dx < 0 ? "left" : "right", source);
        return;
      }

      if (dy <= -SWIPE_THRESHOLD_PX && Math.abs(dy) > Math.abs(dx)) {
        selectZone("center", source);
        return;
      }

      selectZone(resolvePointerZone(event.clientX), source);
    });

    container.addEventListener("pointercancel", () => {
      pointerTracker.activeId = null;
    });
  }

  function bindKeyboardControls() {
    document.addEventListener("keydown", (event) => {
      const targetTag = event.target && event.target.tagName;
      if (targetTag === "INPUT" || targetTag === "TEXTAREA" || targetTag === "SELECT") {
        return;
      }

      const isButtonSpace = targetTag === "BUTTON" && (event.key === " " || event.key === "Spacebar");
      if (gameState.gameplayActive && BLOCKED_SCROLL_KEYS.has(event.key) && !isButtonSpace) {
        event.preventDefault();
      }

      const key = event.key.toLowerCase();

      if (key === "arrowleft" || key === "a") {
        selectZone("left", "keyboard");
      } else if (key === "arrowup" || key === "w") {
        selectZone("center", "keyboard");
      } else if (key === "arrowright" || key === "d") {
        selectZone("right", "keyboard");
      } else if (key === " " || key === "enter") {
        // Avoid double-triggering when a native button already has focus on Enter/Space
        if (targetTag === "BUTTON") {
          setActiveInput("keyboard");
          return;
        }
        triggerShoot("keyboard");
      } else if (key === "escape") {
        resetSelection("keyboard");
      }
    });
  }

  function bindResizeListeners() {
    window.addEventListener("resize", updateViewportState, { passive: true });
    window.addEventListener("orientationchange", updateViewportState, { passive: true });

    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", updateViewportState, { passive: true });
    }
  }

  function initGame() {
    cacheElements();
    setGameplayActive(true);
    updateViewportState();
    updateSelectionUI();

    bindScrollPrevention();
    bindButtonControls();
    bindPitchPointers();
    bindKeyboardControls();
    bindResizeListeners();

    gameState.initialized = true;
    setStatus("Penalty Puzzle ready. Pick a target zone.");
  }

  window.PenaltyPuzzle = {
    state: gameState,
    selectZone,
    triggerShoot,
    resetSelection,
    setGameplayActive,
    updateViewportState,
  };

  document.addEventListener("DOMContentLoaded", initGame);
})();
