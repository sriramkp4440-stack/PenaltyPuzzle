/**
 * Penalty Puzzle - Main UI, menu navigation, settings, and multi-device input controller.
 */

(function () {
  "use strict";

  const ZONES = ["left", "center", "right"];
  const DIFFICULTIES = ["easy", "normal", "hard"];
  const SETTINGS_STORAGE_KEY = "penalty_puzzle_settings_v1";
  const SWIPE_THRESHOLD_PX = 36;
  const BLOCKED_SCROLL_KEYS = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    " ",
    "Spacebar",
  ]);

  const DEFAULT_SETTINGS = {
    soundEnabled: true,
    volume: 70,
    difficulty: "normal",
    showHints: true,
  };

  const gameState = {
    initialized: false,
    gameplayActive: true,
    screen: "menu",
    activeModal: null,
    soundEnabled: DEFAULT_SETTINGS.soundEnabled,
    settings: Object.assign({}, DEFAULT_SETTINGS),
    level: 1,
    score: 0,
    attempts: 0,
    selectedZone: null,
    keeperPosition: "center",
    device: "desktop",
    orientation: "landscape",
    primaryInput: "mouse",
  };

  const elements = {};
  let lastModalOpener = null;

  const pointerTracker = {
    activeId: null,
    startX: 0,
    startY: 0,
  };

  function getAudio() {
    return window.PenaltyAudio || null;
  }

  function playSfx(name) {
    const audio = getAudio();
    if (!audio || typeof audio[name] !== "function") {
      return;
    }
    audio[name]();
  }

  function loadSettings() {
    try {
      const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) {
        return Object.assign({}, DEFAULT_SETTINGS);
      }
      const parsed = JSON.parse(raw);
      return {
        soundEnabled:
          typeof parsed.soundEnabled === "boolean"
            ? parsed.soundEnabled
            : DEFAULT_SETTINGS.soundEnabled,
        volume: Number.isFinite(Number(parsed.volume))
          ? Math.min(100, Math.max(0, Math.round(Number(parsed.volume))))
          : DEFAULT_SETTINGS.volume,
        difficulty: DIFFICULTIES.includes(parsed.difficulty)
          ? parsed.difficulty
          : DEFAULT_SETTINGS.difficulty,
        showHints:
          typeof parsed.showHints === "boolean"
            ? parsed.showHints
            : DEFAULT_SETTINGS.showHints,
      };
    } catch (_) {
      return Object.assign({}, DEFAULT_SETTINGS);
    }
  }

  function saveSettings() {
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(gameState.settings));
    } catch (_) {
      // Ignore storage failures in restricted browsing modes
    }
  }

  function cacheElements() {
    elements.app = document.getElementById("app");
    elements.gameContainer = document.getElementById("game-container");
    elements.statusMessage = document.getElementById("status-message");
    elements.selectionIndicator = document.getElementById("selection-indicator");
    elements.deviceBadge = document.getElementById("device-badge");
    elements.inputBadge = document.getElementById("input-badge");
    elements.menuDeviceInfo = document.getElementById("menu-device-info");
    elements.menuDifficultyInfo = document.getElementById("menu-difficulty-info");

    elements.hudLevel = document.getElementById("hud-level");
    elements.hudScore = document.getElementById("hud-score");
    elements.hudAttempts = document.getElementById("hud-attempts");
    elements.hudDifficulty = document.getElementById("hud-difficulty");
    elements.hudHomeButton = document.getElementById("hud-home-btn");
    elements.hudMenuButton = document.getElementById("hud-menu-btn");
    elements.hudSettingsButton = document.getElementById("hud-settings-btn");
    elements.hudSoundButton = document.getElementById("hud-sound-btn");

    elements.mainMenu = document.getElementById("main-menu");
    elements.playButton = document.getElementById("play-btn");
    elements.instructionsButton = document.getElementById("instructions-btn");
    elements.settingsButton = document.getElementById("settings-btn");
    elements.menuSoundButton = document.getElementById("menu-sound-btn");
    elements.exitButton = document.getElementById("exit-btn");

    elements.instructionsModal = document.getElementById("instructions-modal");
    elements.instructionsBackButton = document.getElementById("instructions-back-btn");
    elements.instructionsPlayButton = document.getElementById("instructions-play-btn");

    elements.settingsModal = document.getElementById("settings-modal");
    elements.settingSoundToggle = document.getElementById("setting-sound-toggle");
    elements.settingVolumeRange = document.getElementById("setting-volume-range");
    elements.settingVolumeValue = document.getElementById("setting-volume-value");
    elements.settingTestSoundButton = document.getElementById("setting-test-sound-btn");
    elements.difficultyButtons = Array.from(document.querySelectorAll(".segment-btn[data-difficulty]"));
    elements.settingHintsToggle = document.getElementById("setting-hints-toggle");
    elements.settingsResetButton = document.getElementById("settings-reset-btn");
    elements.settingsDoneButton = document.getElementById("settings-done-btn");

    elements.exitModal = document.getElementById("exit-modal");
    elements.exitModalTitle = document.getElementById("exit-modal-title");
    elements.exitModalMessage = document.getElementById("exit-modal-message");
    elements.exitConfirmButton = document.getElementById("exit-confirm-btn");
    elements.exitCancelButton = document.getElementById("exit-cancel-btn");
    elements.exitBackButton = document.getElementById("exit-back-btn");

    elements.goalkeeper = document.getElementById("goalkeeper");
    elements.goalZones = Array.from(document.querySelectorAll(".goal-zone"));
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

    const deviceLabel =
      formatLabel(gameState.device) + " · " + formatLabel(gameState.orientation);

    if (elements.app) {
      elements.app.dataset.device = gameState.device;
      elements.app.dataset.orientation = gameState.orientation;
      elements.app.dataset.input = gameState.primaryInput;
    }

    if (elements.deviceBadge) {
      elements.deviceBadge.textContent = deviceLabel;
    }

    if (elements.menuDeviceInfo) {
      elements.menuDeviceInfo.textContent = deviceLabel;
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

  function applySettings() {
    gameState.soundEnabled = gameState.settings.soundEnabled;

    const audio = getAudio();
    if (audio) {
      audio.setEnabled(gameState.settings.soundEnabled);
      audio.setVolume(gameState.settings.volume / 100);
    }

    if (elements.app) {
      elements.app.dataset.showHints = String(gameState.settings.showHints);
      elements.app.dataset.difficulty = gameState.settings.difficulty;
    }

    updateSoundUI();
    updateSettingsUI();
    updateHud();
  }

  function updateSettingsUI() {
    if (elements.settingSoundToggle) {
      const soundOn = gameState.settings.soundEnabled;
      elements.settingSoundToggle.setAttribute("aria-checked", String(soundOn));
      elements.settingSoundToggle.textContent = soundOn ? "On" : "Off";
    }

    if (elements.settingVolumeRange) {
      elements.settingVolumeRange.value = String(gameState.settings.volume);
    }

    if (elements.settingVolumeValue) {
      elements.settingVolumeValue.textContent = gameState.settings.volume + "%";
    }

    elements.difficultyButtons.forEach((btn) => {
      const isSelected = btn.dataset.difficulty === gameState.settings.difficulty;
      btn.classList.toggle("is-active", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    });

    if (elements.settingHintsToggle) {
      const hintsOn = gameState.settings.showHints;
      elements.settingHintsToggle.setAttribute("aria-checked", String(hintsOn));
      elements.settingHintsToggle.textContent = hintsOn ? "On" : "Off";
    }

    if (elements.menuDifficultyInfo) {
      elements.menuDifficultyInfo.textContent =
        "Mode: " + formatLabel(gameState.settings.difficulty);
    }
  }

  function updateHud() {
    if (elements.hudLevel) {
      elements.hudLevel.textContent = String(gameState.level);
    }
    if (elements.hudScore) {
      elements.hudScore.textContent = String(gameState.score);
    }
    if (elements.hudAttempts) {
      elements.hudAttempts.textContent = String(gameState.attempts);
    }
    if (elements.hudDifficulty) {
      elements.hudDifficulty.textContent = formatLabel(gameState.settings.difficulty);
    }
  }

  function updateSoundUI() {
    const label = gameState.soundEnabled ? "Sound: On" : "Sound: Off";
    const pressed = String(gameState.soundEnabled);

    if (elements.hudSoundButton) {
      elements.hudSoundButton.setAttribute("aria-pressed", pressed);
      elements.hudSoundButton.setAttribute("title", label);
      elements.hudSoundButton.setAttribute(
        "aria-label",
        gameState.soundEnabled ? "Mute sound" : "Enable sound"
      );
    }

    if (elements.menuSoundButton) {
      elements.menuSoundButton.setAttribute("aria-pressed", pressed);
      elements.menuSoundButton.textContent = label;
    }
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

    elements.goalZones.forEach((zoneEl) => {
      const isTargeted = zoneEl.dataset.goalZone === gameState.selectedZone;
      zoneEl.classList.toggle("is-targeted", isTargeted);
    });

    if (elements.selectionIndicator) {
      elements.selectionIndicator.textContent = gameState.selectedZone
        ? "Target: " + formatLabel(gameState.selectedZone)
        : "Target: None";
    }
  }

  function setKeeperPosition(position) {
    if (!ZONES.includes(position)) {
      return;
    }
    gameState.keeperPosition = position;
    if (elements.goalkeeper) {
      elements.goalkeeper.dataset.keeperPos = position;
    }
  }

  function setScreen(screen) {
    gameState.screen = screen === "game" ? "game" : "menu";
    if (elements.app) {
      elements.app.dataset.screen = gameState.screen;
    }
    if (elements.mainMenu) {
      elements.mainMenu.setAttribute("aria-hidden", String(gameState.screen !== "menu"));
    }
  }

  function getModalElement(name) {
    if (name === "instructions") {
      return elements.instructionsModal;
    }
    if (name === "settings") {
      return elements.settingsModal;
    }
    if (name === "exit") {
      return elements.exitModal;
    }
    return null;
  }

  function closeAllModals(restoreFocus) {
    [elements.instructionsModal, elements.settingsModal, elements.exitModal].forEach((modal) => {
      if (modal) {
        modal.hidden = true;
      }
    });
    gameState.activeModal = null;

    if (restoreFocus && lastModalOpener && typeof lastModalOpener.focus === "function") {
      lastModalOpener.focus({ preventScroll: true });
      lastModalOpener = null;
    }
  }

  function openModal(name, opener, focusTarget) {
    const modal = getModalElement(name);
    if (!modal) {
      return;
    }
    closeAllModals(false);
    lastModalOpener = opener || document.activeElement;
    modal.hidden = false;
    gameState.activeModal = name;

    if (focusTarget && typeof focusTarget.focus === "function") {
      focusTarget.focus({ preventScroll: true });
    }
  }

  function startGame() {
    closeAllModals(false);
    lastModalOpener = null;
    setScreen("game");
    setGameplayActive(true);
    setKeeperPosition("center");
    setStatus("Pick a corner and take the penalty!");
    playSfx("playStart");
    if (elements.gameContainer) {
      elements.gameContainer.focus({ preventScroll: true });
    }
    dispatchGameInput("start", { zone: gameState.selectedZone });
  }

  function showMenu() {
    closeAllModals(false);
    lastModalOpener = null;
    setScreen("menu");
    playSfx("playClick");
    if (elements.playButton) {
      elements.playButton.focus({ preventScroll: true });
    }
    dispatchGameInput("menu", { zone: gameState.selectedZone });
  }

  function openInstructions(opener) {
    playSfx("playClick");
    openModal("instructions", opener || elements.instructionsButton, elements.instructionsBackButton);
  }

  function openSettings(opener) {
    playSfx("playClick");
    updateSettingsUI();
    openModal("settings", opener || elements.settingsButton, elements.settingsDoneButton);
  }

  function resetExitModalCopy() {
    if (elements.exitModalTitle) {
      elements.exitModalTitle.textContent = "Exit Penalty Puzzle?";
    }
    if (elements.exitModalMessage) {
      elements.exitModalMessage.textContent =
        "You can close the game if supported by your browser or device, or return to the main menu.";
    }
    if (elements.exitConfirmButton) {
      elements.exitConfirmButton.hidden = false;
    }
    if (elements.exitBackButton) {
      elements.exitBackButton.hidden = window.history.length <= 1;
    }
  }

  function openExit(opener) {
    playSfx("playClick");
    resetExitModalCopy();
    openModal("exit", opener || elements.exitButton, elements.exitCancelButton);
  }

  function confirmExit() {
    playSfx("playClick");
    dispatchGameInput("exit", {});

    // Attempt to close window where permitted (PWA / standalone / script-opened tab)
    try {
      window.close();
    } catch (_) {
      // Ignore browsers that block window.close()
    }

    // Fallback when running inside a regular browser tab
    window.setTimeout(() => {
      if (!window.closed) {
        if (elements.exitModalTitle) {
          elements.exitModalTitle.textContent = "Thanks for Playing!";
        }
        if (elements.exitModalMessage) {
          elements.exitModalMessage.textContent =
            "Your browser prevented automatic closing. Close this tab to exit, or press Return to Menu to keep playing.";
        }
        if (elements.exitConfirmButton) {
          elements.exitConfirmButton.hidden = true;
        }
        if (elements.exitCancelButton) {
          elements.exitCancelButton.focus({ preventScroll: true });
        }
      }
    }, 120);
  }

  function goBackPage() {
    playSfx("playClick");
    if (window.history.length > 1) {
      window.history.back();
    }
  }

  function toggleSound() {
    gameState.settings.soundEnabled = !gameState.settings.soundEnabled;
    saveSettings();
    applySettings();
    if (gameState.settings.soundEnabled) {
      playSfx("playClick");
    }
    dispatchGameInput("sound", { soundEnabled: gameState.settings.soundEnabled });
  }

  function setVolume(percent) {
    const parsed = Math.min(100, Math.max(0, Math.round(Number(percent) || 0)));
    gameState.settings.volume = parsed;
    if (parsed > 0 && !gameState.settings.soundEnabled) {
      gameState.settings.soundEnabled = true;
    }
    saveSettings();
    applySettings();
    dispatchGameInput("volume", { volume: parsed });
  }

  function setDifficulty(difficulty) {
    if (!DIFFICULTIES.includes(difficulty)) {
      return;
    }
    gameState.settings.difficulty = difficulty;
    saveSettings();
    applySettings();
    playSfx("playClick");
    dispatchGameInput("difficulty", { difficulty });
  }

  function toggleHints() {
    gameState.settings.showHints = !gameState.settings.showHints;
    saveSettings();
    applySettings();
    playSfx("playClick");
    dispatchGameInput("hints", { showHints: gameState.settings.showHints });
  }

  function resetSettings() {
    gameState.settings = Object.assign({}, DEFAULT_SETTINGS);
    saveSettings();
    applySettings();
    playSfx("playReset");
    dispatchGameInput("settings-reset", Object.assign({}, gameState.settings));
  }

  function dispatchGameInput(action, detail) {
    window.dispatchEvent(
      new CustomEvent("penalty:input", {
        detail: Object.assign(
          {
            action,
            screen: gameState.screen,
            zone: gameState.selectedZone,
            difficulty: gameState.settings.difficulty,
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
    playSfx("playAim");
    setStatus("Aimed " + zone + ". Ready to shoot!");
    dispatchGameInput("zone", { zone });
  }

  function triggerShoot(source) {
    if (source) {
      setActiveInput(source);
    }
    if (!gameState.selectedZone) {
      setStatus("Pick Left, Center, or Right first.");
      playSfx("playClick");
      return;
    }
    gameState.attempts += 1;
    updateHud();
    playSfx("playShoot");
    setStatus(
      "Shot aimed " +
        gameState.selectedZone +
        " (" +
        gameState.attempts +
        " total). Ready for match rules."
    );
    dispatchGameInput("shoot", { zone: gameState.selectedZone });
  }

  function resetSelection(source) {
    if (source) {
      setActiveInput(source);
    }
    gameState.selectedZone = null;
    setKeeperPosition("center");
    updateSelectionUI();
    playSfx("playReset");
    setStatus("Ready for kickoff. Pick a target zone.");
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
        if (!gameState.gameplayActive) {
          return;
        }
        // Allow scrolling inside open modal dialogs on small screens
        if (event.target && event.target.closest && event.target.closest(".modal-card")) {
          return;
        }
        event.preventDefault();
      },
      { passive: false }
    );

    document.addEventListener(
      "wheel",
      (event) => {
        if (gameState.gameplayActive && !gameState.activeModal) {
          event.preventDefault();
        }
      },
      { passive: false }
    );
  }

  function bindMenuAndHudControls() {
    if (elements.playButton) {
      elements.playButton.addEventListener("click", startGame);
    }
    if (elements.instructionsButton) {
      elements.instructionsButton.addEventListener("click", () => {
        openInstructions(elements.instructionsButton);
      });
    }
    if (elements.settingsButton) {
      elements.settingsButton.addEventListener("click", () => {
        openSettings(elements.settingsButton);
      });
    }
    if (elements.menuSoundButton) {
      elements.menuSoundButton.addEventListener("click", toggleSound);
    }
    if (elements.exitButton) {
      elements.exitButton.addEventListener("click", () => {
        openExit(elements.exitButton);
      });
    }

    // HUD Controls
    if (elements.hudHomeButton) {
      elements.hudHomeButton.addEventListener("click", showMenu);
    }
    if (elements.hudMenuButton) {
      elements.hudMenuButton.addEventListener("click", showMenu);
    }
    if (elements.hudSettingsButton) {
      elements.hudSettingsButton.addEventListener("click", () => {
        openSettings(elements.hudSettingsButton);
      });
    }
    if (elements.hudSoundButton) {
      elements.hudSoundButton.addEventListener("click", toggleSound);
    }

    // Instructions Modal
    if (elements.instructionsBackButton) {
      elements.instructionsBackButton.addEventListener("click", () => {
        playSfx("playClick");
        closeAllModals(true);
      });
    }
    if (elements.instructionsPlayButton) {
      elements.instructionsPlayButton.addEventListener("click", startGame);
    }

    // Settings Modal
    if (elements.settingSoundToggle) {
      elements.settingSoundToggle.addEventListener("click", toggleSound);
    }
    if (elements.settingVolumeRange) {
      elements.settingVolumeRange.addEventListener("input", (event) => {
        setVolume(event.target.value);
      });
      elements.settingVolumeRange.addEventListener("change", () => {
        playSfx("playClick");
      });
    }
    if (elements.settingTestSoundButton) {
      elements.settingTestSoundButton.addEventListener("click", () => {
        if (!gameState.settings.soundEnabled) {
          gameState.settings.soundEnabled = true;
          saveSettings();
          applySettings();
        }
        playSfx("playTest");
      });
    }
    elements.difficultyButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        setDifficulty(btn.dataset.difficulty);
      });
    });
    if (elements.settingHintsToggle) {
      elements.settingHintsToggle.addEventListener("click", toggleHints);
    }
    if (elements.settingsResetButton) {
      elements.settingsResetButton.addEventListener("click", resetSettings);
    }
    if (elements.settingsDoneButton) {
      elements.settingsDoneButton.addEventListener("click", () => {
        playSfx("playClick");
        closeAllModals(true);
      });
    }

    // Exit Modal
    if (elements.exitConfirmButton) {
      elements.exitConfirmButton.addEventListener("click", confirmExit);
    }
    if (elements.exitCancelButton) {
      elements.exitCancelButton.addEventListener("click", () => {
        playSfx("playClick");
        closeAllModals(true);
      });
    }
    if (elements.exitBackButton) {
      elements.exitBackButton.addEventListener("click", goBackPage);
    }

    // Click backdrop to close any open modal
    [elements.instructionsModal, elements.settingsModal, elements.exitModal].forEach((modal) => {
      if (!modal) {
        return;
      }
      modal.addEventListener("click", (event) => {
        if (event.target === modal) {
          playSfx("playClick");
          closeAllModals(true);
        }
      });
    });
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
      if (gameState.screen !== "game" || gameState.activeModal) {
        return;
      }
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
        if (event.key === "Escape" && gameState.activeModal) {
          closeAllModals(true);
        }
        return;
      }

      const isButtonSpace =
        targetTag === "BUTTON" && (event.key === " " || event.key === "Spacebar");
      if (gameState.gameplayActive && BLOCKED_SCROLL_KEYS.has(event.key) && !isButtonSpace) {
        event.preventDefault();
      }

      const key = event.key.toLowerCase();

      if (gameState.activeModal) {
        if (key === "escape") {
          playSfx("playClick");
          closeAllModals(true);
        }
        return;
      }

      if (gameState.screen === "menu") {
        if ((key === "enter" || key === " ") && targetTag !== "BUTTON") {
          setActiveInput("keyboard");
          startGame();
        }
        return;
      }

      if (key === "arrowleft" || key === "a") {
        selectZone("left", "keyboard");
      } else if (key === "arrowup" || key === "w") {
        selectZone("center", "keyboard");
      } else if (key === "arrowright" || key === "d") {
        selectZone("right", "keyboard");
      } else if (key === " " || key === "enter") {
        if (targetTag === "BUTTON") {
          setActiveInput("keyboard");
          return;
        }
        triggerShoot("keyboard");
      } else if (key === "escape") {
        if (gameState.selectedZone) {
          resetSelection("keyboard");
        } else {
          showMenu();
        }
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
    gameState.settings = loadSettings();
    setGameplayActive(true);
    setScreen("menu");
    updateViewportState();
    applySettings();
    updateSelectionUI();

    bindScrollPrevention();
    bindMenuAndHudControls();
    bindButtonControls();
    bindPitchPointers();
    bindKeyboardControls();
    bindResizeListeners();

    gameState.initialized = true;
  }

  window.PenaltyPuzzle = {
    state: gameState,
    startGame,
    showMenu,
    openInstructions,
    openSettings,
    openHelp: openInstructions,
    closeHelp: () => closeAllModals(true),
    closeModals: () => closeAllModals(true),
    openExit,
    toggleSound,
    setVolume,
    setDifficulty,
    toggleHints,
    resetSettings,
    selectZone,
    triggerShoot,
    resetSelection,
    setKeeperPosition,
    setGameplayActive,
    updateHud,
    updateViewportState,
  };

  document.addEventListener("DOMContentLoaded", initGame);
})();
