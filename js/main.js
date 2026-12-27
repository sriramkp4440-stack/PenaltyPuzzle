/**
 * Penalty Puzzle - Main UI, menu navigation, settings, and multi-device input controller.
 */

(function () {
  "use strict";

  const ZONES = ["left", "center", "right"];
  const MAX_PAUSES = 5;
  const SETTINGS_STORAGE_KEY = "penalty_puzzle_settings_v1";
  const SWIPE_THRESHOLD_PX = 28;
  const SWIPE_SHOOT_DY_PX = 44;
  const HOLD_CHARGE_DELAY_MS = 180;
  const BLOCKED_SCROLL_KEYS = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    " ",
    "Spacebar",
  ]);

  const PRO_TIPS = [
    "Tip: Use Left Curl (Z) or Right Curl (C) to bend around blockers!",
    "Tip: Clear any level in 1:30 or less to earn +1:00 cumulative bonus time.",
    "Tip: Watch the wind indicator on Levels 5–10 before taking your shot.",
    "Tip: Hold Shoot or Space to charge shot power dynamically.",
    "Tip: Aim top corner with 86%+ power for maximum bonus points.",
    "Tip: Press P anytime to pause (max 5 pauses per session).",
  ];

  const DEFAULT_SETTINGS = {
    soundEnabled: true,
    volume: 70,
    musicEnabled: true,
    musicVolume: 35,
    showHints: true,
  };

  const gameState = {
    initialized: false,
    gameplayActive: true,
    screen: "menu",
    activeModal: null,
    isPaused: false,
    pausesUsed: 0,
    pausesRemaining: MAX_PAUSES,
    soundEnabled: DEFAULT_SETTINGS.soundEnabled,
    settings: Object.assign({}, DEFAULT_SETTINGS),
    level: 1,
    score: 0,
    highScore: 0,
    goals: 0,
    saves: 0,
    misses: 0,
    failedShots: 0,
    attempts: 0,
    chancesRemaining: 3,
    maxChances: 3,
    bonusTimeRemaining: 180,
    streak: 0,
    selectedZone: null,
    keeperPosition: "center",
    device: "desktop",
    orientation: "landscape",
    primaryInput: "mouse",
  };

  const elements = {};
  let lastModalOpener = null;
  let football = null;
  let goalkeeper = null;
  let challenges = null;
  let scoring = null;
  let careerStats = null;
  let levelTimer = null;
  let sessionMonitor = null;
  let levelModalTimerId = null;
  let errorToastTimerId = null;
  let confettiTimerIds = [];
  let lastTimerWarning = null;
  let holdTimerId = null;
  let holdActive = false;
  let suppressNextShootClick = false;
  let keyHoldActive = false;
  let keyHoldTimerId = null;

  const pointerTracker = {
    activeId: null,
    startX: 0,
    startY: 0,
    moved: false,
    startedOnGoal: false,
    dragAimed: false,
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
        musicEnabled:
          typeof parsed.musicEnabled === "boolean"
            ? parsed.musicEnabled
            : DEFAULT_SETTINGS.musicEnabled,
        musicVolume: Number.isFinite(Number(parsed.musicVolume))
          ? Math.min(100, Math.max(0, Math.round(Number(parsed.musicVolume))))
          : DEFAULT_SETTINGS.musicVolume,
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
    elements.stadiumFlash = document.getElementById("stadium-flash");
    elements.srAnnouncer = document.getElementById("sr-announcer");
    elements.errorToast = document.getElementById("error-toast");
    elements.errorToastText = document.getElementById("error-toast-text");
    elements.errorToastClose = document.getElementById("error-toast-close");
    elements.gameContainer = document.getElementById("game-container");
    elements.statusMessage = document.getElementById("status-message");
    elements.selectionIndicator = document.getElementById("selection-indicator");
    elements.deviceBadge = document.getElementById("device-badge");
    elements.inputBadge = document.getElementById("input-badge");
    elements.menuDeviceInfo = document.getElementById("menu-device-info");
    elements.menuHighscoreInfo = document.getElementById("menu-highscore-info");
    elements.menuDifficultyInfo = document.getElementById("menu-difficulty-info");
    elements.menuProTip = document.getElementById("menu-pro-tip");

    elements.hudLevel = document.getElementById("hud-level");
    elements.hudScore = document.getElementById("hud-score");
    elements.hudGoals = document.getElementById("hud-goals");
    elements.hudChances = document.getElementById("hud-chances");
    elements.hudFailed = document.getElementById("hud-failed");
    elements.hudDifficulty = document.getElementById("hud-difficulty");
    elements.hudDifficultyStat = elements.hudDifficulty ? elements.hudDifficulty.parentElement : null;
    elements.levelObjective = document.getElementById("level-objective");
    elements.shotPips = document.getElementById("shot-pips");
    elements.bonusTimer = document.getElementById("bonus-timer");
    elements.carryBonusBadge = document.getElementById("carry-bonus-badge");
    elements.windBadge = document.getElementById("wind-badge");
    elements.streakBadge = document.getElementById("streak-badge");
    elements.scorePopup = document.getElementById("score-popup");
    elements.confettiLayer = document.getElementById("confetti-layer");
    elements.outcomeBanner = document.getElementById("outcome-banner");
    elements.outcomeTitle = document.getElementById("outcome-title");
    elements.outcomeSubtitle = document.getElementById("outcome-subtitle");
    elements.lastShotPin = document.getElementById("last-shot-pin");
    elements.hudHomeButton = document.getElementById("hud-home-btn");
    elements.hudPauseButton = document.getElementById("hud-pause-btn");
    elements.pauseCountBadge = document.getElementById("pause-count-badge");
    elements.hudMenuButton = document.getElementById("hud-menu-btn");
    elements.hudSettingsButton = document.getElementById("hud-settings-btn");
    elements.hudSoundButton = document.getElementById("hud-sound-btn");

    elements.mainMenu = document.getElementById("main-menu");
    elements.playButton = document.getElementById("play-btn");
    elements.instructionsButton = document.getElementById("instructions-btn");
    elements.settingsButton = document.getElementById("settings-btn");
    elements.statsButton = document.getElementById("stats-btn");
    elements.statsModal = document.getElementById("stats-modal");
    elements.statGoals = document.getElementById("stat-goals");
    elements.statAccuracy = document.getElementById("stat-accuracy");
    elements.statStreak = document.getElementById("stat-streak");
    elements.statLevel = document.getElementById("stat-level");
    elements.statCleans = document.getElementById("stat-cleans");
    elements.statWins = document.getElementById("stat-wins");
    elements.achievementsGrid = document.getElementById("achievements-grid");
    elements.statsResetButton = document.getElementById("stats-reset-btn");
    elements.statsCloseButton = document.getElementById("stats-close-btn");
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
    elements.settingMusicToggle = document.getElementById("setting-music-toggle");
    elements.settingMusicVolumeRange = document.getElementById("setting-music-volume-range");
    elements.settingMusicVolumeValue = document.getElementById("setting-music-volume-value");
    elements.settingHintsToggle = document.getElementById("setting-hints-toggle");
    elements.settingsResetButton = document.getElementById("settings-reset-btn");
    elements.settingsDoneButton = document.getElementById("settings-done-btn");

    elements.exitModal = document.getElementById("exit-modal");
    elements.exitModalTitle = document.getElementById("exit-modal-title");
    elements.exitModalMessage = document.getElementById("exit-modal-message");
    elements.exitConfirmButton = document.getElementById("exit-confirm-btn");
    elements.exitCancelButton = document.getElementById("exit-cancel-btn");
    elements.exitBackButton = document.getElementById("exit-back-btn");

    elements.pauseModal = document.getElementById("pause-modal");
    elements.pauseRemainingText = document.getElementById("pause-remaining-text");
    elements.pauseLevel = document.getElementById("pause-level");
    elements.pauseScore = document.getElementById("pause-score");
    elements.pauseTime = document.getElementById("pause-time");
    elements.resumeButton = document.getElementById("resume-btn");
    elements.pauseRestartButton = document.getElementById("pause-restart-btn");
    elements.pauseMenuButton = document.getElementById("pause-menu-btn");

    elements.restartConfirmModal = document.getElementById("restart-confirm-modal");
    elements.restartCancelButton = document.getElementById("restart-cancel-btn");
    elements.restartConfirmButton = document.getElementById("restart-confirm-btn");

    elements.sessionExpiredModal = document.getElementById("session-expired-modal");
    elements.sessionExpiredMessage = document.getElementById("session-expired-message");
    elements.sessionExpiredDuration = document.getElementById("session-expired-duration");
    elements.sessionRestartButton = document.getElementById("session-restart-btn");
    elements.sessionMenuButton = document.getElementById("session-menu-btn");

    elements.levelModal = document.getElementById("level-modal");
    elements.levelModalBadge = document.getElementById("level-modal-badge");
    elements.levelModalTitle = document.getElementById("level-modal-title");
    elements.levelModalSubtitle = document.getElementById("level-modal-subtitle");
    elements.summaryGoalsLabel = document.getElementById("summary-goals-label");
    elements.summaryGoals = document.getElementById("summary-goals");
    elements.summaryChancesLabel = document.getElementById("summary-chances-label");
    elements.summaryChances = document.getElementById("summary-chances");
    elements.summaryTimeLabel = document.getElementById("summary-time-label");
    elements.summaryTime = document.getElementById("summary-time");
    elements.summaryAccuracy = document.getElementById("summary-accuracy");
    elements.summaryScore = document.getElementById("summary-score");
    elements.summaryBest = document.getElementById("summary-best");
    elements.levelPrimaryButton = document.getElementById("level-primary-btn");
    elements.levelMenuButton = document.getElementById("level-menu-btn");
    elements.campaignStageLabel = document.getElementById("campaign-stage-label");
    elements.campaignDots = document.getElementById("campaign-dots");
    elements.modalCampaignDots = document.getElementById("modal-campaign-dots");

    elements.levelIntroModal = document.getElementById("level-intro-modal");
    elements.introBadge = document.getElementById("intro-badge");
    elements.introTitle = document.getElementById("intro-title");
    elements.introDifficulty = document.getElementById("intro-difficulty");
    elements.introChallenge = document.getElementById("intro-challenge");
    elements.introCampaignDots = document.getElementById("intro-campaign-dots");
    elements.introGoals = document.getElementById("intro-goals");
    elements.introChances = document.getElementById("intro-chances");
    elements.introTime = document.getElementById("intro-time");
    elements.introBonusNote = document.getElementById("intro-bonus-note");
    elements.introTip = document.getElementById("intro-tip");
    elements.introStartButton = document.getElementById("intro-start-btn");

    elements.victoryModal = document.getElementById("victory-modal");
    elements.victoryBadge = document.getElementById("victory-badge");
    elements.victoryGoals = document.getElementById("victory-goals");
    elements.victoryFailed = document.getElementById("victory-failed");
    elements.victoryAccuracy = document.getElementById("victory-accuracy");
    elements.victoryStreak = document.getElementById("victory-streak");
    elements.victoryScore = document.getElementById("victory-score");
    elements.victoryReplayButton = document.getElementById("victory-replay-btn");
    elements.victoryMenuButton = document.getElementById("victory-menu-btn");

    elements.goalkeeper = document.getElementById("goalkeeper");
    elements.goalZonesContainer = document.querySelector(".goal-zones");
    elements.goalZones = Array.from(document.querySelectorAll(".goal-zone"));
    elements.zoneButtons = Array.from(document.querySelectorAll(".zone-btn"));
    elements.shootButton = document.getElementById("shoot-btn");
    elements.resetButton = document.getElementById("reset-btn");
    elements.powerSlider = document.getElementById("power-slider");
    elements.powerFill = document.getElementById("power-fill");
    elements.powerValue = document.getElementById("power-value");
    elements.spinButtons = Array.from(document.querySelectorAll(".spin-btn[data-spin]"));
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

  function announce(message) {
    if (!elements.srAnnouncer) {
      return;
    }
    elements.srAnnouncer.textContent = "";
    window.setTimeout(() => {
      if (elements.srAnnouncer) {
        elements.srAnnouncer.textContent = message;
      }
    }, 20);
  }

  function hideErrorMessage() {
    if (errorToastTimerId !== null) {
      window.clearTimeout(errorToastTimerId);
      errorToastTimerId = null;
    }
    if (elements.errorToast) {
      elements.errorToast.hidden = true;
    }
  }

  function showErrorMessage(message) {
    if (!elements.errorToast || !elements.errorToastText) {
      setStatus(message);
      return;
    }
    hideErrorMessage();
    elements.errorToastText.textContent = message;
    elements.errorToast.hidden = false;
    announce(message);
    errorToastTimerId = window.setTimeout(() => {
      errorToastTimerId = null;
      if (elements.errorToast) {
        elements.errorToast.hidden = true;
      }
    }, 3800);
  }

  function applySettings() {
    gameState.soundEnabled = gameState.settings.soundEnabled;

    const audio = getAudio();
    if (audio) {
      audio.setEnabled(gameState.settings.soundEnabled);
      audio.setVolume(gameState.settings.volume / 100);
      if (typeof audio.setMusicEnabled === "function") {
        audio.setMusicEnabled(gameState.settings.musicEnabled);
      }
      if (typeof audio.setMusicVolume === "function") {
        audio.setMusicVolume(gameState.settings.musicVolume / 100);
      }
    }

    if (elements.app) {
      elements.app.dataset.showHints = String(gameState.settings.showHints);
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

    if (elements.settingMusicToggle) {
      const musicOn = gameState.settings.musicEnabled;
      elements.settingMusicToggle.setAttribute("aria-checked", String(musicOn));
      elements.settingMusicToggle.textContent = musicOn ? "On" : "Off";
    }

    if (elements.settingMusicVolumeRange) {
      elements.settingMusicVolumeRange.value = String(gameState.settings.musicVolume);
    }

    if (elements.settingMusicVolumeValue) {
      elements.settingMusicVolumeValue.textContent = gameState.settings.musicVolume + "%";
    }

    if (elements.settingHintsToggle) {
      const hintsOn = gameState.settings.showHints;
      elements.settingHintsToggle.setAttribute("aria-checked", String(hintsOn));
      elements.settingHintsToggle.textContent = hintsOn ? "On" : "Off";
    }

    if (elements.menuDifficultyInfo) {
      elements.menuDifficultyInfo.textContent = "10 Levels · 3 Chances · 3:00";
    }
  }

  function syncStateFromScoring() {
    if (!scoring) {
      return;
    }
    gameState.level = scoring.state.level;
    gameState.score = scoring.state.score;
    gameState.highScore = scoring.state.highScore;
    gameState.goals = scoring.state.goals;
    gameState.saves = scoring.state.saves;
    gameState.misses = scoring.state.misses;
    gameState.failedShots = scoring.state.failedShots;
    gameState.attempts = scoring.state.attempts;
    gameState.chancesRemaining = scoring.state.chancesRemaining;
    gameState.maxChances = scoring.state.maxChances;
    gameState.bonusTimeRemaining = scoring.state.bonusTimeRemaining;
    gameState.streak = scoring.state.streak;
  }

  function formatClock(seconds) {
    if (window.PenaltyTimer && typeof window.PenaltyTimer.formatMMSS === "function") {
      return window.PenaltyTimer.formatMMSS(Math.max(0, seconds) * 1000);
    }
    const total = Math.max(0, Math.ceil(Number(seconds) || 0));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function updateBonusTimerUI() {
    if (!elements.bonusTimer) {
      return;
    }
    const secs = levelTimer
      ? levelTimer.getState().remainingSeconds
      : scoring
        ? Math.max(0, Math.ceil(scoring.state.bonusTimeRemaining))
        : 180;
    const formatted = levelTimer ? levelTimer.getState().formatted : formatClock(secs);
    elements.bonusTimer.textContent = formatted;
    elements.bonusTimer.classList.toggle("is-low", secs > 10 && secs <= 30);
    elements.bonusTimer.classList.toggle("is-critical", secs > 0 && secs <= 10);
    elements.bonusTimer.classList.toggle("is-expired", secs <= 0);
  }

  function stopBonusTimer() {
    if (levelTimer) {
      levelTimer.pause();
    }
  }

  function haltBonusTimer() {
    if (levelTimer) {
      levelTimer.stop();
    }
  }

  function resetBonusTimer(durationSeconds) {
    const secs =
      Number(durationSeconds) ||
      (scoring ? scoring.getLevelDurationSeconds() : 180);
    lastTimerWarning = null;
    if (levelTimer) {
      levelTimer.reset(secs);
    }
    if (scoring) {
      scoring.setRemainingTime(secs);
    }
    updateBonusTimerUI();
  }

  function startBonusTimer() {
    if (
      !levelTimer ||
      gameState.screen !== "game" ||
      gameState.activeModal ||
      !scoring ||
      scoring.state.levelStatus !== "playing" ||
      document.hidden
    ) {
      return;
    }
    levelTimer.start();
    updateBonusTimerUI();
  }

  function handleTimerExpire() {
    if (!scoring || scoring.state.levelStatus !== "playing") {
      return;
    }
    clearShootChargeState();
    cancelLevelModalTimer();
    haltBonusTimer();
    if (football) {
      football.reset(false);
    }
    if (goalkeeper) {
      goalkeeper.reset();
    }
    const timeoutResult = scoring.expireTime();
    syncSessionActivity();
    setWorldPaused(true);
    const audio = getAudio();
    if (audio && typeof audio.stopMusic === "function") {
      audio.stopMusic();
    }
    updateHud();
    playSfx("playLevelFail");
    showOutcomeBanner("miss", "TIME'S UP!", "3:00 expired — restarting from Level 1");
    showScorePopup("TIME'S UP!", "miss");
    setStatus("Time expired! Progress and 3:00 timer will reset from Level 1.");
    openLevelSummary(timeoutResult);
    dispatchGameInput("timeout", {
      level: timeoutResult.config.level,
      score: gameState.score,
    });
  }

  function initTimer() {
    if (!window.PenaltyTimer) {
      return;
    }
    const initialDuration = scoring ? scoring.getLevelConfig().bonusTime : 180;
    levelTimer = window.PenaltyTimer.createCountdownTimer({
      durationSeconds: initialDuration,
      onTick(info) {
        if (scoring && scoring.state.levelStatus === "playing") {
          scoring.setRemainingTime(info.remainingMs / 1000);
          gameState.bonusTimeRemaining = info.remainingSeconds;
          if (info.remainingSeconds === 30 && lastTimerWarning !== 30) {
            lastTimerWarning = 30;
            announce("30 seconds remaining.");
          } else if (info.remainingSeconds === 10 && lastTimerWarning !== 10) {
            lastTimerWarning = 10;
            announce("10 seconds remaining!");
          } else if (info.remainingSeconds > 30) {
            lastTimerWarning = null;
          }
        }
        updateBonusTimerUI();
      },
      onExpire() {
        handleTimerExpire();
      },
    });
    updateBonusTimerUI();
  }

  function pulseElement(el) {
    if (!el) {
      return;
    }
    el.classList.remove("is-popping");
    void el.offsetWidth;
    el.classList.add("is-popping");
  }

  function showScorePopup(text, tone) {
    if (!elements.scorePopup) {
      return;
    }
    elements.scorePopup.textContent = text;
    elements.scorePopup.dataset.tone = tone || "goal";
    elements.scorePopup.classList.remove("is-floating");
    void elements.scorePopup.offsetWidth;
    elements.scorePopup.classList.add("is-floating");
  }

  function triggerCameraShake() {
    if (!elements.gameContainer) {
      return;
    }
    const reduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      return;
    }
    elements.gameContainer.classList.remove("camera-shake");
    void elements.gameContainer.offsetWidth;
    elements.gameContainer.classList.add("camera-shake");
  }

  function triggerHaptic(pattern) {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      try {
        navigator.vibrate(pattern);
      } catch (_) {
        // Ignore unsupported or blocked haptics
      }
    }
  }

  function triggerStadiumFlash() {
    if (!elements.stadiumFlash) {
      return;
    }
    const reduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      return;
    }
    elements.stadiumFlash.classList.remove("is-flashing");
    void elements.stadiumFlash.offsetWidth;
    elements.stadiumFlash.classList.add("is-flashing");
  }

  function clearConfetti() {
    confettiTimerIds.forEach((id) => window.clearTimeout(id));
    confettiTimerIds = [];
    if (elements.confettiLayer) {
      elements.confettiLayer.innerHTML = "";
    }
  }

  function spawnConfetti(count) {
    if (!elements.confettiLayer) {
      return;
    }
    const reduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      return;
    }
    const colors = ["#fde047", "#4ade80", "#ffffff", "#38bdf8", "#fb7185", "#f59e0b"];
    const total = Math.min(42, Math.max(8, Number(count) || 20));
    const frag = document.createDocumentFragment();
    const created = [];

    for (let i = 0; i < total; i += 1) {
      const piece = document.createElement("span");
      piece.className = "confetti-piece";
      const startLeft = 22 + Math.random() * 56;
      const startTop = 26 + Math.random() * 20;
      const dx = (Math.random() - 0.5) * 260;
      const dy = 110 + Math.random() * 190;
      const rot = (Math.random() > 0.5 ? 1 : -1) * (280 + Math.random() * 440);
      const dur = 0.9 + Math.random() * 0.6;

      piece.style.left = startLeft.toFixed(1) + "%";
      piece.style.top = startTop.toFixed(1) + "%";
      piece.style.backgroundColor = colors[i % colors.length];
      piece.style.setProperty("--dx", dx.toFixed(0) + "px");
      piece.style.setProperty("--dy", dy.toFixed(0) + "px");
      piece.style.setProperty("--rot", rot.toFixed(0) + "deg");
      piece.style.setProperty("--fall-duration", dur.toFixed(2) + "s");

      frag.appendChild(piece);
      created.push(piece);
    }

    elements.confettiLayer.appendChild(frag);
    const tid = window.setTimeout(() => {
      confettiTimerIds = confettiTimerIds.filter((id) => id !== tid);
      created.forEach((node) => {
        if (node.parentNode) {
          node.parentNode.removeChild(node);
        }
      });
    }, 1650);
    confettiTimerIds.push(tid);
  }

  function renderShotPips() {
    if (!elements.shotPips || !scoring) {
      return;
    }
    const total = scoring.state.maxChances;
    const remaining = scoring.state.chancesRemaining;
    elements.shotPips.innerHTML = "";
    for (let i = 0; i < total; i += 1) {
      const pip = document.createElement("span");
      const isLost = i >= remaining;
      pip.className = "shot-pip" + (isLost ? " pip-lost" : "");
      pip.setAttribute(
        "aria-label",
        isLost ? "Chance " + (i + 1) + ": used" : "Chance " + (i + 1) + ": remaining"
      );
      elements.shotPips.appendChild(pip);
    }
  }

  function renderCampaignDots(container) {
    if (!container || !scoring) {
      return;
    }
    const total = scoring.TOTAL_LEVELS || 10;
    const current = scoring.state.level;
    const highestDone = scoring.state.highestCompletedLevel;
    container.innerHTML = "";
    for (let i = 1; i <= total; i += 1) {
      const dot = document.createElement("span");
      let cls = "campaign-dot";
      if (i <= highestDone) {
        cls += " is-complete";
      } else if (i === current) {
        cls += " is-current";
      }
      dot.className = cls;
      dot.setAttribute("role", "listitem");
      dot.setAttribute("aria-label", "Level " + i + (i <= highestDone ? " completed" : i === current ? " current" : " locked"));
      container.appendChild(dot);
    }
  }

  function updateLevelProgressUI() {
    if (!scoring) {
      return;
    }
    const cfg = scoring.getLevelConfig();
    const total = scoring.TOTAL_LEVELS || 10;
    if (elements.campaignStageLabel) {
      elements.campaignStageLabel.textContent =
        "Level " + cfg.level + "/" + total + " · " + cfg.name + " (" + cfg.difficultyLabel + ")";
    }
    renderCampaignDots(elements.campaignDots);
    renderCampaignDots(elements.modalCampaignDots);
    renderCampaignDots(elements.introCampaignDots);

    if (elements.levelObjective) {
      elements.levelObjective.textContent =
        "LVL " + cfg.level + "/" + total + " · " + scoring.state.levelGoals + "/" + cfg.targetGoals;
    }
    if (elements.streakBadge) {
      const showStreak = scoring.state.streak >= 2;
      elements.streakBadge.hidden = !showStreak;
      if (showStreak) {
        elements.streakBadge.textContent = "Streak x" + scoring.state.streak;
      }
    }
    if (elements.app) {
      elements.app.dataset.hotStreak = String(scoring.state.streak >= 3);
      elements.app.dataset.openHint = String(scoring.state.level <= 2 && !gameState.selectedZone);
    }
    if (elements.carryBonusBadge) {
      const carried = scoring.state.accumulatedBonusSeconds || 0;
      elements.carryBonusBadge.hidden = carried <= 0;
      if (carried > 0) {
        elements.carryBonusBadge.textContent = "+" + formatClock(carried);
        elements.carryBonusBadge.title =
          "Includes +" + formatClock(carried) + " carried speed bonus";
      }
    }
    updateBonusTimerUI();
    renderShotPips();
  }

  function updatePauseUI() {
    const remaining = Math.max(0, gameState.pausesRemaining);
    if (elements.pauseCountBadge) {
      elements.pauseCountBadge.textContent = String(remaining);
    }
    if (elements.hudPauseButton) {
      const exhausted = remaining <= 0;
      elements.hudPauseButton.disabled = exhausted;
      elements.hudPauseButton.setAttribute("aria-disabled", String(exhausted));
      elements.hudPauseButton.setAttribute(
        "aria-label",
        exhausted
          ? "Pause disabled (0 of " + MAX_PAUSES + " pauses left)"
          : "Pause game (" + remaining + " of " + MAX_PAUSES + " pauses left)"
      );
      elements.hudPauseButton.setAttribute(
        "title",
        exhausted
          ? "No pauses remaining (0/" + MAX_PAUSES + ")"
          : "Pause (P) · " + remaining + " left"
      );
    }
  }

  function resetPauseLimit() {
    gameState.pausesUsed = 0;
    gameState.pausesRemaining = MAX_PAUSES;
    gameState.isPaused = false;
    setWorldPaused(false);
    updatePauseUI();
  }

  function setWorldPaused(paused) {
    if (goalkeeper && typeof goalkeeper.setPaused === "function") {
      goalkeeper.setPaused(paused);
    }
    if (challenges && typeof challenges.setPaused === "function") {
      challenges.setPaused(paused);
    }
  }

  function pauseGame() {
    if (
      gameState.screen !== "game" ||
      gameState.activeModal ||
      gameState.isPaused ||
      !scoring ||
      scoring.state.levelStatus !== "playing"
    ) {
      return false;
    }
    if (football && football.state.isShooting) {
      showErrorMessage("Wait for the current shot to finish before pausing.");
      return false;
    }
    if (gameState.pausesRemaining <= 0) {
      playSfx("playClick");
      showErrorMessage("No pauses remaining (0/" + MAX_PAUSES + " used this session).");
      updatePauseUI();
      return false;
    }

    clearShootChargeState();
    gameState.pausesUsed += 1;
    gameState.pausesRemaining = Math.max(0, MAX_PAUSES - gameState.pausesUsed);
    gameState.isPaused = true;

    stopBonusTimer();
    setWorldPaused(true);
    updatePauseUI();

    if (elements.pauseRemainingText) {
      elements.pauseRemainingText.textContent =
        gameState.pausesRemaining === 0
          ? "This was your final pause (0 of " + MAX_PAUSES + " remaining)."
          : gameState.pausesRemaining + " of " + MAX_PAUSES + " pauses remaining this session.";
    }
    if (elements.pauseLevel) {
      elements.pauseLevel.textContent = String(gameState.level);
    }
    if (elements.pauseScore) {
      elements.pauseScore.textContent = String(gameState.score);
    }
    if (elements.pauseTime) {
      elements.pauseTime.textContent = levelTimer
        ? levelTimer.getState().formatted
        : formatClock(gameState.bonusTimeRemaining);
    }

    playSfx("playClick");
    openModal("pause", elements.hudPauseButton, elements.resumeButton);
    dispatchGameInput("pause", {
      pausesUsed: gameState.pausesUsed,
      pausesRemaining: gameState.pausesRemaining,
    });
    return true;
  }

  function resumeGame() {
    if (!gameState.isPaused && gameState.activeModal !== "pause") {
      return false;
    }
    gameState.isPaused = false;
    setWorldPaused(false);
    playSfx("playClick");
    closeAllModals(true);
    updatePauseUI();
    if (elements.gameContainer) {
      elements.gameContainer.focus({ preventScroll: true });
    }
    dispatchGameInput("resume", {
      pausesUsed: gameState.pausesUsed,
      pausesRemaining: gameState.pausesRemaining,
    });
    return true;
  }

  function updateHud() {
    syncStateFromScoring();
    if (elements.hudLevel) {
      elements.hudLevel.textContent = String(gameState.level);
    }
    if (elements.hudScore) {
      elements.hudScore.textContent = String(gameState.score);
    }
    if (elements.hudGoals) {
      elements.hudGoals.textContent = String(gameState.goals);
    }
    if (elements.hudChances) {
      elements.hudChances.textContent =
        gameState.chancesRemaining + "/" + gameState.maxChances;
      elements.hudChances.classList.toggle("is-danger", gameState.chancesRemaining <= 1);
    }
    if (elements.hudFailed) {
      elements.hudFailed.textContent = String(gameState.failedShots);
    }
    if (elements.hudDifficulty) {
      const cfg = scoring ? scoring.getLevelConfig() : null;
      elements.hudDifficulty.textContent = cfg ? cfg.difficultyLabel : "Very Easy";
      if (elements.hudDifficultyStat && cfg) {
        elements.hudDifficultyStat.dataset.tier = cfg.difficultyTier || "very-easy";
      }
    }
    if (elements.menuHighscoreInfo) {
      elements.menuHighscoreInfo.textContent = "Best: " + gameState.highScore;
    }
    updatePauseUI();
    updateLevelProgressUI();
  }

  function cancelLevelModalTimer() {
    if (levelModalTimerId !== null) {
      window.clearTimeout(levelModalTimerId);
      levelModalTimerId = null;
    }
  }

  function applyWindForLevel(cfg) {
    const lvl = cfg ? cfg.level : 1;
    let wind = 0;
    if (lvl >= 5) {
      const strength = Math.min(1, 0.25 + (lvl - 5) * 0.15);
      wind = (Math.random() >= 0.5 ? 1 : -1) * Number(strength.toFixed(2));
    }
    if (football && typeof football.setWind === "function") {
      football.setWind(wind);
    }
    if (elements.windBadge) {
      elements.windBadge.hidden = wind === 0;
      if (wind !== 0) {
        const kmh = Math.round(Math.abs(wind) * 14);
        elements.windBadge.textContent = (wind > 0 ? "→ " : "← ") + kmh + " km/h";
      }
    }
  }

  function applyLevelToGoalkeeper(cfg) {
    if (goalkeeper && typeof goalkeeper.setLevelModifier === "function") {
      goalkeeper.setLevelModifier(cfg);
    }
    if (challenges && typeof challenges.setLevel === "function") {
      challenges.setLevel(cfg);
    }
    applyWindForLevel(cfg);
  }

  function openLevelIntro(cfg) {
    if (!elements.levelIntroModal || !scoring) {
      startBonusTimer();
      return;
    }
    stopBonusTimer();
    const activeCfg = cfg || scoring.getLevelConfig();
    applyLevelToGoalkeeper(activeCfg);

    if (elements.introBadge) {
      elements.introBadge.textContent =
        "Level " + activeCfg.level + " of " + (scoring.TOTAL_LEVELS || 10);
    }
    if (elements.introTitle) {
      elements.introTitle.textContent = activeCfg.name;
    }
    if (elements.introDifficulty) {
      elements.introDifficulty.textContent = activeCfg.difficultyLabel;
      elements.introDifficulty.dataset.tier = activeCfg.difficultyTier || "medium";
    }
    if (elements.introChallenge) {
      elements.introChallenge.textContent =
        activeCfg.challenge && activeCfg.challenge.label
          ? activeCfg.challenge.label
          : "Open Goal";
    }
    if (elements.introGoals) {
      elements.introGoals.textContent = activeCfg.targetGoals + " Goals";
    }
    if (elements.introChances) {
      elements.introChances.textContent = String(activeCfg.maxChances);
    }
    const totalDuration = scoring.getLevelDurationSeconds();
    if (elements.introTime) {
      elements.introTime.textContent = formatClock(totalDuration);
    }
    if (elements.introBonusNote) {
      const carried = scoring.state.accumulatedBonusSeconds || 0;
      const alreadyEarned = Boolean(scoring.state.awardedBonusLevels[activeCfg.level]);
      if (alreadyEarned) {
        elements.introBonusNote.textContent =
          "Includes +" + formatClock(carried) + " bonus · Speed bonus already earned for this level.";
      } else if (carried > 0) {
        elements.introBonusNote.textContent =
          "Includes +" + formatClock(carried) + " carried bonus · Clear in 1:30 for +1:00 more!";
      } else {
        elements.introBonusNote.textContent =
          "Clear in 1:30 or less to earn +1:00 bonus for the next level!";
      }
    }
    if (elements.introTip) {
      elements.introTip.textContent = activeCfg.tip || "Aim cleanly to beat the keeper.";
    }
    renderCampaignDots(elements.introCampaignDots);
    openModal("intro", elements.gameContainer, elements.introStartButton);
  }

  function beginActiveLevel() {
    closeAllModals(false);
    setWorldPaused(false);
    playSfx("playStart");
    if (scoring) {
      const cfg = scoring.getLevelConfig();
      applyLevelToGoalkeeper(cfg);
      setStatus(
        "Level " +
          cfg.level +
          " (" +
          cfg.name +
          "): Score " +
          cfg.targetGoals +
          " goals · " +
          scoring.state.chancesRemaining +
          " chances left!"
      );
    }
    startBonusTimer();
    const audio = getAudio();
    if (audio && typeof audio.startMusic === "function") {
      audio.startMusic();
    }
    if (elements.gameContainer) {
      elements.gameContainer.focus({ preventScroll: true });
    }
  }

  function openVictoryScreen() {
    if (!elements.victoryModal || !scoring) {
      return;
    }
    stopBonusTimer();
    setWorldPaused(true);
    if (elements.victoryBadge) {
      elements.victoryBadge.textContent = scoring.state.newHighScore
        ? "Champion · New Best!"
        : "Champion · 10 / 10";
    }
    if (elements.victoryGoals) {
      elements.victoryGoals.textContent = String(scoring.state.goals);
    }
    if (elements.victoryFailed) {
      elements.victoryFailed.textContent = String(scoring.state.failedShots);
    }
    if (elements.victoryAccuracy) {
      elements.victoryAccuracy.textContent = scoring.getOverallAccuracy() + "%";
    }
    if (elements.victoryStreak) {
      elements.victoryStreak.textContent = String(scoring.state.bestStreak);
    }
    if (elements.victoryScore) {
      elements.victoryScore.textContent = String(scoring.state.score);
    }
    openModal("victory", elements.gameContainer, elements.victoryReplayButton);
  }

  function openLevelSummary(levelResult) {
    if (levelResult.status === "victory") {
      openVictoryScreen();
      return;
    }
    if (!elements.levelModal || !scoring) {
      return;
    }
    haltBonusTimer();
    setWorldPaused(true);
    const isComplete = levelResult.status === "complete";
    const isTimeout = levelResult.reason === "timeout";
    const cfg = levelResult.config;

    elements.levelModal.dataset.mode = isComplete ? "complete" : "fail";
    renderCampaignDots(elements.modalCampaignDots);

    if (elements.levelModalBadge) {
      elements.levelModalBadge.textContent = isComplete
        ? scoring.state.newHighScore
          ? "Level Clear · New Best!"
          : "Level Clear"
        : isTimeout
          ? "Time Expired · Game Over"
          : "Out of Chances · Game Over";
    }
    if (elements.levelModalTitle) {
      elements.levelModalTitle.textContent = isComplete
        ? "Level " + cfg.level + " Complete!"
        : isTimeout
          ? "Time's Up!"
          : "All 3 Chances Failed";
    }
    if (elements.levelModalSubtitle) {
      if (isComplete) {
        const clearTimeStr = formatClock(levelResult.elapsedSeconds);
        const nextTimeStr = formatClock(levelResult.nextLevelDurationSeconds);
        if (levelResult.speedBonusSecondsEarned > 0) {
          elements.levelModalSubtitle.textContent =
            "Cleared in " +
            clearTimeStr +
            " (≤1:30)! +1:00 bonus earned — Next level gets " +
            nextTimeStr +
            "!";
        } else if (levelResult.speedBonusDuplicate) {
          elements.levelModalSubtitle.textContent =
            "Cleared in " +
            clearTimeStr +
            " (bonus already earned). Carries " +
            nextTimeStr +
            " forward!";
        } else {
          elements.levelModalSubtitle.textContent =
            "Cleared in " +
            clearTimeStr +
            " (>1:30). No new bonus — Next level keeps " +
            nextTimeStr +
            "!";
        }
      } else if (isTimeout) {
        elements.levelModalSubtitle.textContent =
          "The countdown expired on Level " +
          cfg.level +
          ". Progress and bonus time reset — restart from Level 1!";
      } else {
        elements.levelModalSubtitle.textContent =
          "Progress and bonus time reset. Restart from Level 1 to try again!";
      }
    }
    if (elements.summaryGoalsLabel) {
      elements.summaryGoalsLabel.textContent = isComplete ? "Goals" : "Reached";
    }
    if (elements.summaryGoals) {
      elements.summaryGoals.textContent = isComplete
        ? scoring.state.levelGoals + "/" + cfg.targetGoals
        : "LVL " + cfg.level;
    }
    if (elements.summaryChancesLabel) {
      elements.summaryChancesLabel.textContent = isComplete ? "Chances Left" : "Chances";
    }
    if (elements.summaryChances) {
      elements.summaryChances.textContent =
        scoring.state.chancesRemaining + "/" + scoring.state.maxChances;
    }
    if (elements.summaryTimeLabel) {
      elements.summaryTimeLabel.textContent = isComplete ? "Next Time" : "Bonus Time";
    }
    if (elements.summaryTime) {
      elements.summaryTime.textContent = isComplete
        ? formatClock(levelResult.nextLevelDurationSeconds)
        : "Reset";
    }
    if (elements.summaryAccuracy) {
      elements.summaryAccuracy.textContent = scoring.getAccuracy() + "%";
    }
    if (elements.summaryScore) {
      elements.summaryScore.textContent = String(scoring.state.score);
    }
    if (elements.summaryBest) {
      elements.summaryBest.textContent = String(scoring.state.highScore);
    }
    if (elements.levelPrimaryButton) {
      elements.levelPrimaryButton.textContent = isComplete ? "Next Level" : "Restart from Level 1";
    }

    openModal("level", elements.gameContainer, elements.levelPrimaryButton);
  }

  function advanceFromLevelModal(actionType) {
    cancelLevelModalTimer();
    stopBonusTimer();
    hideOutcomeBanner();
    closeAllModals(false);
    if (!scoring) {
      return;
    }

    const mode = elements.levelModal ? elements.levelModal.dataset.mode : "complete";
    let cfg;
    if (actionType === "primary") {
      playSfx("playClick");
      // Complete -> Next Level | Failed (all 3 chances used) -> Restart from Level 1
      if (mode === "complete") {
        cfg = scoring.nextLevel();
      } else {
        cfg = scoring.resetMatch();
        resetPauseLimit();
      }
    } else {
      if (mode !== "complete") {
        scoring.resetMatch();
        resetPauseLimit();
      }
      showMenu();
      return;
    }

    if (football) {
      football.reset(true);
    }
    if (goalkeeper) {
      applyLevelToGoalkeeper(cfg);
      goalkeeper.reset();
    }
    gameState.selectedZone = null;
    updateSelectionUI();
    resetBonusTimer(scoring.getLevelDurationSeconds());
    updateHud();
    syncSessionActivity();
    openLevelIntro(cfg);
  }

  function showOutcomeBanner(outcome, title, subtitle) {
    if (!elements.outcomeBanner) {
      return;
    }
    elements.outcomeBanner.dataset.outcome = outcome;
    elements.outcomeBanner.setAttribute("aria-hidden", "false");
    if (elements.outcomeTitle) {
      elements.outcomeTitle.textContent = title;
    }
    if (elements.outcomeSubtitle) {
      elements.outcomeSubtitle.textContent = subtitle;
    }
    elements.outcomeBanner.classList.add("is-visible");
  }

  function updateLastShotPin(shot, outcome) {
    const pin = elements.lastShotPin;
    const goalZones = elements.goalZonesContainer;
    const goalStage = document.querySelector(".goal-stage");
    if (!pin || !goalZones || !goalStage || !shot) {
      return;
    }
    const stageRect = goalStage.getBoundingClientRect();
    const zoneRect = goalZones.getBoundingClientRect();
    const relX = zoneRect.left - stageRect.left + Math.min(0.96, Math.max(0.04, shot.aimX)) * zoneRect.width;
    const relY = zoneRect.top - stageRect.top + Math.min(0.94, Math.max(0.04, shot.aimY)) * zoneRect.height;
    pin.style.left = relX.toFixed(1) + "px";
    pin.style.top = relY.toFixed(1) + "px";
    pin.dataset.outcome = outcome || "goal";
    pin.classList.add("is-visible");
  }

  function clearLastShotPin() {
    if (elements.lastShotPin) {
      elements.lastShotPin.classList.remove("is-visible");
    }
  }

  function hideOutcomeBanner() {
    if (!elements.outcomeBanner) {
      return;
    }
    elements.outcomeBanner.classList.remove("is-visible");
    elements.outcomeBanner.setAttribute("aria-hidden", "true");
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

  function updatePowerUI(power) {
    const minP = football ? football.MIN_POWER : 25;
    const maxP = football ? football.MAX_POWER : 100;
    const pct = Math.min(100, Math.max(0, ((power - minP) / (maxP - minP)) * 100));

    if (elements.powerSlider) {
      elements.powerSlider.value = String(power);
    }
    if (elements.powerFill) {
      elements.powerFill.style.width = pct.toFixed(1) + "%";
    }
    if (elements.powerValue) {
      elements.powerValue.textContent = power + "%";
    }
  }

  function setShotSpin(spinVal) {
    const normalized = Number(spinVal) < 0 ? -1 : Number(spinVal) > 0 ? 1 : 0;
    if (football && typeof football.setSpin === "function") {
      football.setSpin(normalized);
    }
    if (elements.spinButtons) {
      elements.spinButtons.forEach((btn) => {
        const active = Number(btn.dataset.spin) === normalized;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
      });
    }
    playSfx("playClick");
  }

  function formatShotLabel(shot) {
    if (!shot) {
      return "Shot fired!";
    }
    const powerTag =
      shot.power >= 88 ? "Rocket" : shot.power >= 62 ? "Driven" : "Placed";
    const heightTag = shot.aimY < 0.32 ? "high " : shot.aimY > 0.68 ? "low " : "";
    return powerTag + " " + heightTag + shot.zone + " (" + shot.power + "%)";
  }

  function clearShootChargeState() {
    if (holdTimerId !== null) {
      window.clearTimeout(holdTimerId);
      holdTimerId = null;
    }
    if (keyHoldTimerId !== null) {
      window.clearTimeout(keyHoldTimerId);
      keyHoldTimerId = null;
    }
    holdActive = false;
    keyHoldActive = false;
    if (football) {
      football.stopPowerCharge();
    }
    if (elements.shootButton) {
      elements.shootButton.classList.remove("is-charging");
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
    if (goalkeeper) {
      goalkeeper.setPosition(position);
    } else if (elements.goalkeeper) {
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
    if (name === "level") {
      return elements.levelModal;
    }
    if (name === "intro") {
      return elements.levelIntroModal;
    }
    if (name === "victory") {
      return elements.victoryModal;
    }
    if (name === "pause") {
      return elements.pauseModal;
    }
    if (name === "session-expired") {
      return elements.sessionExpiredModal;
    }
    if (name === "restart-confirm") {
      return elements.restartConfirmModal;
    }
    if (name === "stats") {
      return elements.statsModal;
    }
    return null;
  }

  function closeAllModals(restoreFocus) {
    [
      elements.instructionsModal,
      elements.settingsModal,
      elements.exitModal,
      elements.levelModal,
      elements.levelIntroModal,
      elements.victoryModal,
      elements.pauseModal,
      elements.sessionExpiredModal,
      elements.restartConfirmModal,
      elements.statsModal,
    ].forEach((modal) => {
      if (modal) {
        modal.hidden = true;
      }
    });
    gameState.activeModal = null;

    if (restoreFocus && lastModalOpener && typeof lastModalOpener.focus === "function") {
      lastModalOpener.focus({ preventScroll: true });
      lastModalOpener = null;
    }

    if (
      restoreFocus &&
      gameState.screen === "game" &&
      !gameState.activeModal &&
      !gameState.isPaused &&
      scoring &&
      scoring.state.levelStatus === "playing"
    ) {
      startBonusTimer();
    }
  }

  function openModal(name, opener, focusTarget) {
    const modal = getModalElement(name);
    if (!modal) {
      return;
    }
    stopBonusTimer();
    closeAllModals(false);
    lastModalOpener = opener || document.activeElement;
    modal.hidden = false;
    gameState.activeModal = name;

    if (focusTarget && typeof focusTarget.focus === "function") {
      focusTarget.focus({ preventScroll: true });
    }
  }

  function syncSessionActivity() {
    if (!sessionMonitor) {
      return;
    }
    const active =
      gameState.screen === "game" &&
      Boolean(scoring) &&
      scoring.state.levelStatus !== "failed" &&
      scoring.state.levelStatus !== "victory";
    sessionMonitor.setSessionActive(active);
  }

  function handleSessionExpired(info) {
    cancelLevelModalTimer();
    clearShootChargeState();
    haltBonusTimer();
    gameState.isPaused = false;
    setWorldPaused(false);
    hideOutcomeBanner();
    const audio = getAudio();
    if (audio && typeof audio.stopMusic === "function") {
      audio.stopMusic();
    }

    if (football) {
      football.reset(false);
    }
    if (goalkeeper) {
      goalkeeper.reset();
    }

    // Reset expired run state immediately while keeping user informed on return
    if (scoring) {
      scoring.resetMatch();
    }
    resetPauseLimit();
    resetBonusTimer(scoring ? scoring.getLevelDurationSeconds() : 180);
    gameState.selectedZone = null;
    updateSelectionUI();
    updateHud();

    if (elements.sessionExpiredMessage) {
      elements.sessionExpiredMessage.textContent =
        "Your game remained in the background for over 30 minutes. Session progress has been reset — please restart from Level 1.";
    }
    if (elements.sessionExpiredDuration) {
      elements.sessionExpiredDuration.textContent =
        "Away: " + (info && info.formattedDuration ? info.formattedDuration : "30m+");
    }

    playSfx("playLevelFail");
    openModal("session-expired", elements.gameContainer, elements.sessionRestartButton);
    dispatchGameInput("session-expired", {
      elapsedMs: info && info.elapsedMs,
    });
  }

  function initSessionMonitor() {
    if (!window.PenaltySession) {
      return;
    }
    sessionMonitor = window.PenaltySession.createMonitor({
      onExpire: handleSessionExpired,
    });
    sessionMonitor.bindListeners();
  }

  function startGame() {
    cancelLevelModalTimer();
    closeAllModals(false);
    lastModalOpener = null;
    clearShootChargeState();
    if (sessionMonitor && sessionMonitor.state.isExpired) {
      sessionMonitor.resetSession();
    }
    setScreen("game");
    setGameplayActive(true);
    hideOutcomeBanner();
    const isFreshLevel =
      scoring &&
      scoring.state.levelAttempts === 0 &&
      (!levelTimer || levelTimer.getState().remainingMs >= levelTimer.getState().durationMs - 50);

    if (scoring && (scoring.state.levelStatus === "failed" || scoring.state.levelStatus === "victory")) {
      scoring.resetMatch();
      resetPauseLimit();
      resetBonusTimer(scoring.getLevelDurationSeconds());
    } else if (scoring && scoring.state.levelStatus === "complete") {
      scoring.nextLevel();
      resetBonusTimer(scoring.getLevelDurationSeconds());
    } else if (isFreshLevel) {
      resetBonusTimer(scoring.getLevelDurationSeconds());
    }
    gameState.isPaused = false;
    setWorldPaused(false);
    syncSessionActivity();
    const activeCfg = scoring ? scoring.getLevelConfig() : null;
    if (goalkeeper) {
      applyLevelToGoalkeeper(activeCfg);
      goalkeeper.reset();
    } else {
      setKeeperPosition("center");
    }
    if (football) {
      football.reset(false);
      window.requestAnimationFrame(() => {
        football.renderTrajectory();
      });
    }
    updateHud();
    if (isFreshLevel || (scoring && scoring.state.levelAttempts === 0 && levelTimer && levelTimer.getState().remainingMs >= levelTimer.getState().durationMs - 50)) {
      openLevelIntro(activeCfg);
    } else {
      startBonusTimer();
      const audio = getAudio();
      if (audio && typeof audio.startMusic === "function") {
        audio.startMusic();
      }
      playSfx("playStart");
      if (elements.gameContainer) {
        elements.gameContainer.focus({ preventScroll: true });
      }
    }
    dispatchGameInput("start", { zone: gameState.selectedZone });
  }

  function showMenu() {
    cancelLevelModalTimer();
    stopBonusTimer();
    clearConfetti();
    gameState.isPaused = false;
    closeAllModals(false);
    lastModalOpener = null;
    clearShootChargeState();
    hideOutcomeBanner();
    if (football) {
      football.reset(false);
    }
    if (goalkeeper) {
      goalkeeper.reset();
    }
    setWorldPaused(true);
    setScreen("menu");
    const audio = getAudio();
    if (audio && typeof audio.stopMusic === "function") {
      audio.stopMusic();
    }
    if (sessionMonitor) {
      sessionMonitor.setSessionActive(false);
    }
    updateHud();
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

  function updateStatsUI() {
    if (!careerStats) {
      return;
    }
    const s = careerStats.getStats();
    if (elements.statGoals) elements.statGoals.textContent = String(s.goals);
    if (elements.statAccuracy) elements.statAccuracy.textContent = careerStats.getAccuracy() + "%";
    if (elements.statStreak) elements.statStreak.textContent = String(s.bestStreak);
    if (elements.statLevel) elements.statLevel.textContent = String(s.highestLevel);
    if (elements.statCleans) elements.statCleans.textContent = String(s.cleanSheets);
    if (elements.statWins) elements.statWins.textContent = String(s.wins);

    if (elements.achievementsGrid) {
      elements.achievementsGrid.innerHTML = "";
      careerStats.getAchievements().forEach((a) => {
        const chip = document.createElement("div");
        chip.className = "achievement-chip" + (a.unlocked ? " is-unlocked" : "");
        chip.textContent = a.icon + " " + a.label;
        elements.achievementsGrid.appendChild(chip);
      });
    }
  }

  function openStats(opener) {
    playSfx("playClick");
    updateStatsUI();
    openModal("stats", opener || elements.statsButton, elements.statsCloseButton);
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

  function toggleMusic() {
    gameState.settings.musicEnabled = !gameState.settings.musicEnabled;
    saveSettings();
    applySettings();
    if (gameState.settings.musicEnabled && gameState.screen === "game") {
      const audio = getAudio();
      if (audio && typeof audio.startMusic === "function") {
        audio.startMusic();
      }
    }
    playSfx("playClick");
    dispatchGameInput("music", { musicEnabled: gameState.settings.musicEnabled });
  }

  function setMusicVolume(percent) {
    const parsed = Math.min(100, Math.max(0, Math.round(Number(percent) || 0)));
    gameState.settings.musicVolume = parsed;
    if (parsed > 0 && !gameState.settings.musicEnabled) {
      gameState.settings.musicEnabled = true;
    }
    saveSettings();
    applySettings();
    dispatchGameInput("music-volume", { volume: parsed });
  }

  function openRestartConfirm() {
    playSfx("playClick");
    openModal("restart-confirm", elements.pauseRestartButton, elements.restartCancelButton);
  }

  function cancelRestartConfirm() {
    playSfx("playClick");
    if (gameState.isPaused) {
      openModal("pause", elements.hudPauseButton, elements.resumeButton);
    } else {
      closeAllModals(true);
    }
  }

  function confirmRestartMatch() {
    playSfx("playClick");
    cancelLevelModalTimer();
    hideOutcomeBanner();
    hideErrorMessage();
    closeAllModals(false);
    if (sessionMonitor) {
      sessionMonitor.resetSession();
    }
    if (scoring) {
      const cfg = scoring.resetMatch();
      resetPauseLimit();
      resetBonusTimer(scoring.getLevelDurationSeconds());
      if (football) {
        football.reset(true);
      }
      if (goalkeeper) {
        applyLevelToGoalkeeper(cfg);
        goalkeeper.reset();
      }
      gameState.selectedZone = null;
      updateSelectionUI();
      updateHud();
      syncSessionActivity();
      announce("Match restarted from Level 1.");
      openLevelIntro(cfg);
    }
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
            difficulty: scoring ? scoring.getLevelConfig().difficultyLabel : "Very Easy",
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
    if (football && football.state.isShooting) {
      return;
    }
    gameState.selectedZone = zone;
    if (source) {
      setActiveInput(source);
    }
    if (football) {
      football.setZone(zone, { source });
    }
    updateSelectionUI();
    playSfx("playAim");
    setStatus("Aimed " + formatLabel(zone) + ". Tap Shoot or swipe up!");
    dispatchGameInput("zone", { zone });
  }

  function triggerShoot(source) {
    if (source) {
      setActiveInput(source);
    }
    if (football && football.state.isShooting) {
      return;
    }
    if (scoring && scoring.state.levelStatus !== "playing") {
      return;
    }
    if (!gameState.selectedZone) {
      showErrorMessage("Please aim at Left, Center, or Right inside the goal first.");
      playSfx("playClick");
      return;
    }

    if (football) {
      const started = football.shoot({ source });
      if (!started) {
        return;
      }
      hideOutcomeBanner();
      const shot = football.state.lastShot;
      if (goalkeeper && shot) {
        goalkeeper.startDive(shot);
      }
      triggerHaptic(24);
      const powerRatio = shot ? shot.power / 100 : 0.72;
      const audio = getAudio();
      if (audio && typeof audio.playKick === "function") {
        audio.playKick(powerRatio);
      } else {
        playSfx("playShoot");
      }
      setStatus(formatShotLabel(shot) + "!");
      dispatchGameInput("shoot", {
        zone: gameState.selectedZone,
        power: shot ? shot.power : football.state.power,
        aimX: shot ? shot.aimX : football.state.aimX,
        aimY: shot ? shot.aimY : football.state.aimY,
      });
      return;
    }

    gameState.attempts += 1;
    updateHud();
    playSfx("playShoot");
    dispatchGameInput("shoot", { zone: gameState.selectedZone });
  }

  function resetSelection(source) {
    if (source) {
      setActiveInput(source);
    }
    clearShootChargeState();
    hideOutcomeBanner();
    clearLastShotPin();
    gameState.selectedZone = null;
    if (football) {
      football.reset(true);
    }
    if (goalkeeper) {
      goalkeeper.reset();
    } else {
      setKeeperPosition("center");
    }
    updateSelectionUI();
    playSfx("playReset");
    setStatus("Ready for kickoff. Aim at the goal.");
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
        // Allow scrolling inside open modal dialogs and dragging the power slider
        if (
          event.target &&
          event.target.closest &&
          (event.target.closest(".modal-card") || event.target.closest(".power-bar"))
        ) {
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
    if (elements.statsButton) {
      elements.statsButton.addEventListener("click", () => {
        openStats(elements.statsButton);
      });
    }
    if (elements.statsCloseButton) {
      elements.statsCloseButton.addEventListener("click", () => {
        playSfx("playClick");
        closeAllModals(true);
      });
    }
    if (elements.statsResetButton) {
      elements.statsResetButton.addEventListener("click", () => {
        if (careerStats) {
          careerStats.reset();
          updateStatsUI();
          playSfx("playReset");
        }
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
    if (elements.hudPauseButton) {
      elements.hudPauseButton.addEventListener("click", pauseGame);
    }
    if (elements.hudMenuButton) {
      elements.hudMenuButton.addEventListener("click", showMenu);
    }
    if (elements.resumeButton) {
      elements.resumeButton.addEventListener("click", resumeGame);
    }
    if (elements.pauseRestartButton) {
      elements.pauseRestartButton.addEventListener("click", openRestartConfirm);
    }
    if (elements.pauseMenuButton) {
      elements.pauseMenuButton.addEventListener("click", showMenu);
    }
    if (elements.restartCancelButton) {
      elements.restartCancelButton.addEventListener("click", cancelRestartConfirm);
    }
    if (elements.restartConfirmButton) {
      elements.restartConfirmButton.addEventListener("click", confirmRestartMatch);
    }

    // Session Expired Modal (30-min background timeout)
    if (elements.sessionRestartButton) {
      elements.sessionRestartButton.addEventListener("click", () => {
        playSfx("playClick");
        if (sessionMonitor) {
          sessionMonitor.resetSession();
        }
        closeAllModals(false);
        startGame();
      });
    }
    if (elements.sessionMenuButton) {
      elements.sessionMenuButton.addEventListener("click", () => {
        if (sessionMonitor) {
          sessionMonitor.resetSession();
        }
        showMenu();
      });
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
        const audio = getAudio();
        if (audio && typeof audio.isSupported === "function" && !audio.isSupported()) {
          showErrorMessage("Audio is not supported in this browser.");
          return;
        }
        if (!gameState.settings.soundEnabled) {
          gameState.settings.soundEnabled = true;
          saveSettings();
          applySettings();
        }
        playSfx("playTest");
      });
    }
    if (elements.settingMusicToggle) {
      elements.settingMusicToggle.addEventListener("click", toggleMusic);
    }
    if (elements.settingMusicVolumeRange) {
      elements.settingMusicVolumeRange.addEventListener("input", (event) => {
        setMusicVolume(event.target.value);
      });
    }
    if (elements.errorToastClose) {
      elements.errorToastClose.addEventListener("click", hideErrorMessage);
    }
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

    // Level Summary Modal
    if (elements.levelPrimaryButton) {
      elements.levelPrimaryButton.addEventListener("click", () => {
        advanceFromLevelModal("primary");
      });
    }
    if (elements.levelMenuButton) {
      elements.levelMenuButton.addEventListener("click", () => {
        advanceFromLevelModal("menu");
      });
    }

    // Level Intro Modal
    if (elements.introStartButton) {
      elements.introStartButton.addEventListener("click", beginActiveLevel);
    }

    // Final Victory Modal
    if (elements.victoryReplayButton) {
      elements.victoryReplayButton.addEventListener("click", () => {
        playSfx("playClick");
        cancelLevelModalTimer();
        hideOutcomeBanner();
        closeAllModals(false);
        if (scoring) {
          scoring.resetMatch();
          resetPauseLimit();
          resetBonusTimer(scoring.getLevelDurationSeconds());
          const cfg = scoring.getLevelConfig();
          if (football) {
            football.reset(true);
          }
          if (goalkeeper) {
            applyLevelToGoalkeeper(cfg);
            goalkeeper.reset();
          }
          gameState.selectedZone = null;
          updateSelectionUI();
          updateHud();
          syncSessionActivity();
          openLevelIntro(cfg);
        }
      });
    }
    if (elements.victoryMenuButton) {
      elements.victoryMenuButton.addEventListener("click", () => {
        if (scoring) {
          scoring.resetMatch();
        }
        resetPauseLimit();
        resetBonusTimer(scoring ? scoring.getLevelDurationSeconds() : 180);
        showMenu();
      });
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

    if (elements.powerSlider) {
      elements.powerSlider.addEventListener("input", (event) => {
        if (football) {
          football.setPower(event.target.value);
        } else {
          updatePowerUI(Number(event.target.value));
        }
      });
    }

    if (elements.spinButtons) {
      elements.spinButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
          setShotSpin(btn.dataset.spin);
        });
      });
    }

    if (elements.shootButton) {
      elements.shootButton.addEventListener("pointerdown", () => {
        if (gameState.screen !== "game" || gameState.activeModal) {
          return;
        }
        if (football && football.state.isShooting) {
          return;
        }
        if (!gameState.selectedZone) {
          return;
        }
        suppressNextShootClick = false;
        holdTimerId = window.setTimeout(() => {
          holdTimerId = null;
          holdActive = true;
          suppressNextShootClick = true;
          if (elements.shootButton) {
            elements.shootButton.classList.add("is-charging");
          }
          setStatus("Charging shot power... release to strike!");
          if (football) {
            football.startPowerCharge();
          }
        }, HOLD_CHARGE_DELAY_MS);
      });

      const releaseCharge = () => {
        if (holdTimerId !== null) {
          window.clearTimeout(holdTimerId);
          holdTimerId = null;
        }
        if (holdActive) {
          holdActive = false;
          if (elements.shootButton) {
            elements.shootButton.classList.remove("is-charging");
          }
          if (football) {
            football.stopPowerCharge();
          }
          triggerShoot(gameState.primaryInput);
        }
      };

      elements.shootButton.addEventListener("pointerup", releaseCharge);
      elements.shootButton.addEventListener("pointercancel", () => {
        clearShootChargeState();
      });
      elements.shootButton.addEventListener("pointerleave", () => {
        if (holdActive) {
          releaseCharge();
        } else if (holdTimerId !== null) {
          window.clearTimeout(holdTimerId);
          holdTimerId = null;
        }
      });

      elements.shootButton.addEventListener("click", () => {
        if (suppressNextShootClick) {
          suppressNextShootClick = false;
          return;
        }
        triggerShoot(gameState.primaryInput);
      });
    }

    if (elements.resetButton) {
      elements.resetButton.addEventListener("click", () => {
        resetSelection(gameState.primaryInput);
      });
    }
  }

  function isClientPointInGoal(clientX, clientY) {
    if (!elements.goalZonesContainer) {
      return false;
    }
    const rect = elements.goalZonesContainer.getBoundingClientRect();
    return (
      clientX >= rect.left - 8 &&
      clientX <= rect.right + 8 &&
      clientY >= rect.top - 8 &&
      clientY <= rect.bottom + 8
    );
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
      if (football && football.state.isShooting) {
        return;
      }
      const source = event.pointerType === "touch" ? "touch" : "mouse";
      pointerTracker.activeId = event.pointerId;
      pointerTracker.startX = event.clientX;
      pointerTracker.startY = event.clientY;
      pointerTracker.moved = false;
      pointerTracker.dragAimed = false;
      pointerTracker.startedOnGoal = isClientPointInGoal(event.clientX, event.clientY);
      setActiveInput(source);

      if (pointerTracker.startedOnGoal && football) {
        football.updateAimFromClientPoint(event.clientX, event.clientY, source);
      }

      if (container.setPointerCapture) {
        try {
          container.setPointerCapture(event.pointerId);
        } catch (_) {
          // Ignore browsers that reject capture on synthetic events
        }
      }
    });

    container.addEventListener("pointermove", (event) => {
      if (pointerTracker.activeId !== event.pointerId || !football) {
        return;
      }
      const dx = event.clientX - pointerTracker.startX;
      const dy = event.clientY - pointerTracker.startY;
      const dist = Math.hypot(dx, dy);

      if (dist >= 10) {
        pointerTracker.moved = true;
      }

      const source = event.pointerType === "touch" ? "touch" : "mouse";

      if (pointerTracker.startedOnGoal) {
        football.updateAimFromClientPoint(event.clientX, event.clientY, source);
      } else if (pointerTracker.moved && pointerTracker.startY - event.clientY >= 16) {
        pointerTracker.dragAimed = football.updateAimFromDrag(
          pointerTracker.startX,
          pointerTracker.startY,
          event.clientX,
          event.clientY,
          source
        );
      }
    });

    container.addEventListener("pointerup", (event) => {
      if (pointerTracker.activeId !== event.pointerId) {
        return;
      }
      const dx = event.clientX - pointerTracker.startX;
      const dy = event.clientY - pointerTracker.startY;
      const startedOnGoal = pointerTracker.startedOnGoal;
      const dragAimed = pointerTracker.dragAimed;
      const source = event.pointerType === "touch" ? "touch" : "mouse";

      pointerTracker.activeId = null;
      pointerTracker.moved = false;
      pointerTracker.dragAimed = false;
      pointerTracker.startedOnGoal = false;

      if (football) {
        football.endDrag();
      }

      if (startedOnGoal) {
        if (football) {
          football.updateAimFromClientPoint(event.clientX, event.clientY, source);
        }
        playSfx("playAim");
        setStatus("Target locked (" + formatLabel(gameState.selectedZone || "center") + "). Tap Shoot!");
        return;
      }

      // Swipe upward from ball/pitch launches shot with drag direction & power
      if (dragAimed && -dy >= SWIPE_SHOOT_DY_PX) {
        triggerShoot(source);
        return;
      }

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
      pointerTracker.moved = false;
      pointerTracker.dragAimed = false;
      pointerTracker.startedOnGoal = false;
      if (football) {
        football.endDrag();
      }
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
        // Accessible focus trap inside the active modal dialog
        if (event.key === "Tab") {
          const activeModalEl = getModalElement(gameState.activeModal);
          if (activeModalEl) {
            const focusables = Array.from(
              activeModalEl.querySelectorAll(
                'button:not([disabled]):not([hidden]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
              )
            ).filter((el) => el.offsetParent !== null);
            if (focusables.length > 0) {
              const first = focusables[0];
              const last = focusables[focusables.length - 1];
              if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
              } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
              }
            }
          }
          return;
        }
        if (gameState.activeModal === "restart-confirm" && key === "escape") {
          cancelRestartConfirm();
          return;
        }
        if (gameState.activeModal === "pause" && (key === "escape" || key === "p")) {
          resumeGame();
          return;
        }
        if (gameState.activeModal === "intro" && (key === "enter" || key === " ") && targetTag !== "BUTTON") {
          beginActiveLevel();
          return;
        }
        if (
          key === "escape" &&
          gameState.activeModal !== "level" &&
          gameState.activeModal !== "intro" &&
          gameState.activeModal !== "victory" &&
          gameState.activeModal !== "session-expired"
        ) {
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

      if (key === "p") {
        pauseGame();
      } else if (key === "arrowleft" || key === "a") {
        selectZone("left", "keyboard");
      } else if (key === "arrowup" || key === "w") {
        selectZone("center", "keyboard");
      } else if (key === "arrowright" || key === "d") {
        selectZone("right", "keyboard");
      } else if (key === "+" || key === "=" || key === "e") {
        if (football) {
          football.adjustPower(5);
        }
      } else if (key === "-" || key === "_" || key === "q") {
        if (football) {
          football.adjustPower(-5);
        }
      } else if (key === "z") {
        setShotSpin(-1);
      } else if (key === "x") {
        setShotSpin(0);
      } else if (key === "c") {
        setShotSpin(1);
      } else if (key === " " || key === "enter") {
        if (targetTag === "BUTTON") {
          setActiveInput("keyboard");
          return;
        }
        if (event.repeat || keyHoldTimerId !== null || keyHoldActive) {
          return;
        }
        setActiveInput("keyboard");
        if (football && gameState.selectedZone && !football.state.isShooting) {
          keyHoldTimerId = window.setTimeout(() => {
            keyHoldTimerId = null;
            keyHoldActive = true;
            if (elements.shootButton) {
              elements.shootButton.classList.add("is-charging");
            }
            setStatus("Charging shot power... release to strike!");
            football.startPowerCharge();
          }, HOLD_CHARGE_DELAY_MS);
        } else {
          triggerShoot("keyboard");
        }
      } else if (key === "escape") {
        if (gameState.selectedZone) {
          resetSelection("keyboard");
        } else {
          showMenu();
        }
      }
    });

    document.addEventListener("keyup", (event) => {
      const key = event.key.toLowerCase();
      if (key !== " " && key !== "enter") {
        return;
      }
      if (keyHoldTimerId !== null) {
        window.clearTimeout(keyHoldTimerId);
        keyHoldTimerId = null;
        triggerShoot("keyboard");
      } else if (keyHoldActive) {
        keyHoldActive = false;
        if (elements.shootButton) {
          elements.shootButton.classList.remove("is-charging");
        }
        if (football) {
          football.stopPowerCharge();
        }
        triggerShoot("keyboard");
      }
    });
  }

  function bindResizeListeners() {
    const handleViewportChange = () => {
      updateViewportState();
      if (football) {
        football.handleResize();
      }
    };

    // Prevent Android long-press context menu popup on hold-to-charge Shoot / pitch
    document.addEventListener("contextmenu", (event) => {
      if (
        gameState.gameplayActive &&
        event.target &&
        event.target.closest &&
        (event.target.closest("#game-container") || event.target.closest(".control-btn"))
      ) {
        event.preventDefault();
      }
    });

    window.addEventListener("resize", handleViewportChange, { passive: true });
    window.addEventListener(
      "orientationchange",
      () => {
        handleViewportChange();
        // Android Chrome finishes updating viewport bounds shortly after orientationchange
        window.setTimeout(handleViewportChange, 150);
      },
      { passive: true }
    );

    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", handleViewportChange, { passive: true });
    }

    document.addEventListener("visibilitychange", () => {
      const audio = getAudio();
      if (document.hidden) {
        stopBonusTimer();
        setWorldPaused(true);
        if (audio && typeof audio.stopMusic === "function") {
          audio.stopMusic();
        }
      } else if (!gameState.isPaused && (!sessionMonitor || !sessionMonitor.state.isExpired)) {
        if (gameState.screen === "game" && !gameState.activeModal) {
          setWorldPaused(false);
          startBonusTimer();
        }
        if (gameState.screen === "game" && audio && typeof audio.startMusic === "function") {
          audio.startMusic();
        }
      }
    });
  }

  function initGoalkeeper() {
    if (!window.PenaltyGoalkeeper) {
      return;
    }
    goalkeeper = window.PenaltyGoalkeeper.createController({
      onDiveStart(info) {
        gameState.keeperPosition = info.direction;
      },
    });
    if (scoring) {
      goalkeeper.setLevelModifier(scoring.getLevelConfig());
    }
  }

  function initScoring() {
    if (!window.PenaltyScoring) {
      return;
    }
    scoring = window.PenaltyScoring.createTracker();
    syncStateFromScoring();
    if (window.PenaltyStats) {
      careerStats = window.PenaltyStats.createManager();
    }
  }

  function initChallenges() {
    if (!window.PenaltyChallenges) {
      return;
    }
    challenges = window.PenaltyChallenges.createController();
  }

  function initFootball() {
    if (!window.PenaltyFootball) {
      return;
    }
    football = window.PenaltyFootball.createController({
      onAimChange(info) {
        gameState.selectedZone = info.zone;
        updateSelectionUI();
      },
      onPowerChange(power) {
        updatePowerUI(power);
      },
      onShotStart() {
        // Dive and kick audio triggered inside triggerShoot
      },
      onShotResolve(resolvedShot) {
        if (scoring) {
          const frame = scoring.evaluateGoalFrame(resolvedShot);
          if (!frame.inGoal) {
            return {
              isSaved: false,
              isMiss: true,
              missType: frame.missType,
              outcome: "miss",
            };
          }
        }
        if (challenges) {
          const blk = challenges.checkCollision(resolvedShot);
          if (blk.isBlocked) {
            return {
              isSaved: true,
              isBlocked: true,
              outcome: "block",
              keeperX: blk.blockerX,
              keeperDirection: blk.blockerX < 0.5 ? "left" : "right",
            };
          }
        }
        if (!goalkeeper) {
          return { isSaved: false, outcome: "goal" };
        }
        return goalkeeper.checkCollision(resolvedShot);
      },
      onShotComplete(shot, collisionResult) {
        // Sync exact remaining clock before scoring checks <= 1:30 elapsed bonus
        if (levelTimer && scoring && scoring.state.levelStatus === "playing") {
          levelTimer.pause();
          scoring.setRemainingTime(levelTimer.getState().remainingMs / 1000);
        }
        const record = scoring
          ? scoring.recordShot(shot, collisionResult)
          : {
              outcome: collisionResult && collisionResult.isSaved ? "save" : "goal",
              isGoal: !(collisionResult && collisionResult.isSaved),
              isFailed: Boolean(collisionResult && collisionResult.isSaved),
              missType: null,
              pointsEarned: 100,
              tags: [],
              streak: 1,
              levelResult: { status: "playing", config: { level: 1, name: "Training Ground" } },
            };

        if (goalkeeper) {
          goalkeeper.markOutcome(record.outcome === "goal" ? "goal" : "save");
        }

        if (careerStats) {
          careerStats.recordShotResult(record);
        }

        updateHud();
        updateLastShotPin(shot, record.outcome);

        if (record.outcome === "miss") {
          pulseElement(elements.hudFailed);
          pulseElement(elements.hudChances);
          triggerCameraShake();
          triggerHaptic(85);
          playSfx("playPost");
          const label = record.missType === "crossbar" ? "CROSSBAR!" : "OFF THE POST!";
          const chanceMsg =
            record.chancesRemaining === 0
              ? "No chances left — restarting from Level 1!"
              : record.chancesRemaining === 1
                ? "1 chance left!"
                : record.chancesRemaining + " chances left";
          showOutcomeBanner("miss", label, chanceMsg);
          showScorePopup(label, "miss");
          setStatus(label + " " + chanceMsg);
          announce(label + " " + chanceMsg);
        } else if (record.outcome === "block") {
          pulseElement(elements.hudFailed);
          pulseElement(elements.hudChances);
          triggerCameraShake();
          triggerHaptic([45, 30, 45]);
          playSfx("playBlock");
          const chanceMsg =
            record.chancesRemaining === 0
              ? "No chances left — restarting from Level 1!"
              : record.chancesRemaining === 1
                ? "1 chance left!"
                : record.chancesRemaining + " chances left";
          showOutcomeBanner("miss", "BLOCKED!", chanceMsg);
          showScorePopup("BLOCKED!", "miss");
          setStatus("Blocked by barrier! " + chanceMsg);
          announce("Blocked! " + chanceMsg);
        } else if (record.outcome === "save") {
          pulseElement(elements.hudFailed);
          pulseElement(elements.hudChances);
          triggerHaptic([60, 40, 60]);
          playSfx("playSave");
          const chanceMsg =
            record.chancesRemaining === 0
              ? "No chances left — restarting from Level 1!"
              : record.chancesRemaining === 1
                ? "1 chance left!"
                : record.chancesRemaining + " chances left";
          showOutcomeBanner("save", "SAVED!", chanceMsg);
          showScorePopup("SAVED", "save");
          setStatus("Saved! " + chanceMsg);
          announce("Saved! " + chanceMsg);
        } else {
          pulseElement(elements.hudScore);
          pulseElement(elements.hudGoals);
          if (shot && shot.power >= 86) {
            triggerCameraShake();
          }
          playSfx("playGoal");
          triggerHaptic([35, 30, 60]);
          triggerStadiumFlash();
          spawnConfetti(record.streak >= 3 ? 28 : 18);
          const tagText = record.tags.length ? record.tags.join(" · ") : "Back of the Net!";
          showOutcomeBanner("goal", "GOAL!", tagText + " (+" + record.pointsEarned + ")");
          showScorePopup("+" + record.pointsEarned + (record.streak >= 2 ? " x" + record.streak : ""), "goal");
          setStatus("GOAL! +" + record.pointsEarned + " points (" + tagText + ").");
          announce("Goal! Plus " + record.pointsEarned + " points.");
        }

        dispatchGameInput("result", {
          outcome: record.outcome,
          pointsEarned: record.pointsEarned,
          score: gameState.score,
          highScore: gameState.highScore,
          goals: gameState.goals,
          failedShots: gameState.failedShots,
          chancesRemaining: gameState.chancesRemaining,
          bonusTimeRemaining: gameState.bonusTimeRemaining,
          saves: gameState.saves,
          misses: gameState.misses,
          streak: gameState.streak,
          levelStatus: record.levelResult.status,
          keeperDirection: collisionResult && collisionResult.keeperDirection,
        });

        if (record.levelResult.status !== "playing") {
          haltBonusTimer();
          if (sessionMonitor && (record.levelResult.status === "failed" || record.levelResult.status === "victory")) {
            sessionMonitor.setSessionActive(false);
          }
          cancelLevelModalTimer();
          levelModalTimerId = window.setTimeout(() => {
            levelModalTimerId = null;
            if (record.levelResult.status === "victory") {
              playSfx("playVictory");
              spawnConfetti(42);
            } else if (record.levelResult.status === "complete") {
              playSfx("playLevelComplete");
              spawnConfetti(28);
            } else {
              playSfx("playLevelFail");
            }
            updateHud();
            openLevelSummary(record.levelResult);
          }, 900);
        } else {
          // Resume countdown immediately after a non-final shot
          startBonusTimer();
        }
      },
      onBallReset() {
        hideOutcomeBanner();
        if (goalkeeper) {
          goalkeeper.reset();
        }
        if (challenges) {
          challenges.randomizePositions();
        }
        if (scoring && scoring.state.levelStatus !== "playing") {
          return;
        }
        if (gameState.selectedZone) {
          setStatus("Ready again! Adjust aim or tap Shoot.");
        } else {
          setStatus("Ready for kickoff. Aim at the goal.");
        }
      },
    });
    updatePowerUI(football.state.power);
  }

  function startTipRotator() {
    if (!elements.menuProTip || !PRO_TIPS.length) {
      return;
    }
    let idx = 0;
    window.setInterval(() => {
      if (gameState.screen !== "menu" || document.hidden) {
        return;
      }
      idx = (idx + 1) % PRO_TIPS.length;
      elements.menuProTip.style.opacity = "0";
      window.setTimeout(() => {
        if (elements.menuProTip) {
          elements.menuProTip.textContent = PRO_TIPS[idx];
          elements.menuProTip.style.opacity = "1";
        }
      }, 220);
    }, 5000);
  }

  function initGame() {
    cacheElements();
    gameState.settings = loadSettings();
    initScoring();
    initTimer();
    initSessionMonitor();
    initGoalkeeper();
    initChallenges();
    initFootball();
    setGameplayActive(true);
    setScreen("menu");
    setWorldPaused(true);
    updateViewportState();
    applySettings();
    updateSelectionUI();
    startTipRotator();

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
    get football() {
      return football;
    },
    get goalkeeper() {
      return goalkeeper;
    },
    get challenges() {
      return challenges;
    },
    get scoring() {
      return scoring;
    },
    get timer() {
      return levelTimer;
    },
    get session() {
      return sessionMonitor;
    },
    pauseGame,
    resumeGame,
    resetMatch: () => {
      haltBonusTimer();
      cancelLevelModalTimer();
      clearConfetti();
      hideErrorMessage();
      hideOutcomeBanner();
      resetPauseLimit();
      if (scoring) {
        const cfg = scoring.resetMatch();
        resetBonusTimer(scoring.getLevelDurationSeconds());
        applyLevelToGoalkeeper(cfg);
      }
      if (football) {
        football.reset(true);
      }
      if (goalkeeper) {
        goalkeeper.reset();
      }
      if (sessionMonitor) {
        sessionMonitor.resetSession();
      }
      gameState.selectedZone = null;
      updateSelectionUI();
      updateHud();
      syncSessionActivity();
      if (gameState.screen === "game") {
        setWorldPaused(false);
        startBonusTimer();
      } else {
        setWorldPaused(true);
      }
    },
    startGame,
    showMenu,
    openInstructions,
    openSettings,
    openHelp: openInstructions,
    closeHelp: () => closeAllModals(true),
    closeModals: () => closeAllModals(true),
    openExit,
    toggleSound,
    toggleMusic,
    setVolume,
    setMusicVolume,
    showErrorMessage,
    toggleHints,
    resetSettings,
    selectZone,
    setPower: (value) => (football ? football.setPower(value) : null),
    triggerShoot,
    resetSelection,
    setKeeperPosition,
    setGameplayActive,
    updateHud,
    updateViewportState,
  };

  document.addEventListener("DOMContentLoaded", initGame);
})();
