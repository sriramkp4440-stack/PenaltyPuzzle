/**
 * Penalty Puzzle - 10-level campaign, goal/shot evaluation, three-chance system,
 * bonus timer, score & streak tracking, and victory progression rules.
 */

(function () {
  "use strict";

  const HIGH_SCORE_KEY = "penalty_puzzle_highscore_v1";
  const MAX_CHANCES = 3;
  const TOTAL_LEVELS = 10;

  const LEVEL_CONFIGS = [
    {
      level: 1,
      name: "Training Ground",
      targetGoals: 2,
      maxChances: MAX_CHANCES,
      bonusTime: 32,
      clearBonus: 150,
      keeperSpeedMult: 0.85,
      keeperReadBoost: -0.06,
      tip: "Aim into either corner to beat the keeper cleanly.",
    },
    {
      level: 2,
      name: "Local Friendly",
      targetGoals: 3,
      maxChances: MAX_CHANCES,
      bonusTime: 30,
      clearBonus: 200,
      keeperSpeedMult: 0.92,
      keeperReadBoost: -0.02,
      tip: "Higher power shots travel faster toward the corners.",
    },
    {
      level: 3,
      name: "City Derby",
      targetGoals: 3,
      maxChances: MAX_CHANCES,
      bonusTime: 28,
      clearBonus: 250,
      keeperSpeedMult: 1.0,
      keeperReadBoost: 0.0,
      tip: "Watch the keeper's patrol sway before taking your shot.",
    },
    {
      level: 4,
      name: "Regional Cup",
      targetGoals: 3,
      maxChances: MAX_CHANCES,
      bonusTime: 27,
      clearBonus: 300,
      keeperSpeedMult: 1.06,
      keeperReadBoost: 0.04,
      tip: "Top-corner placements award +50 extra bonus points.",
    },
    {
      level: 5,
      name: "National Qualifier",
      targetGoals: 4,
      maxChances: MAX_CHANCES,
      bonusTime: 28,
      clearBonus: 350,
      keeperSpeedMult: 1.12,
      keeperReadBoost: 0.08,
      tip: "Hold Shoot or Space to fine-tune your shot power.",
    },
    {
      level: 6,
      name: "Group Stage",
      targetGoals: 4,
      maxChances: MAX_CHANCES,
      bonusTime: 26,
      clearBonus: 400,
      keeperSpeedMult: 1.18,
      keeperReadBoost: 0.12,
      tip: "Consecutive goals build a streak multiplier bonus!",
    },
    {
      level: 7,
      name: "Round of 16",
      targetGoals: 4,
      maxChances: MAX_CHANCES,
      bonusTime: 24,
      clearBonus: 450,
      keeperSpeedMult: 1.24,
      keeperReadBoost: 0.15,
      tip: "Avoid max-power high shots that risk clipping the crossbar.",
    },
    {
      level: 8,
      name: "Quarter-Final",
      targetGoals: 5,
      maxChances: MAX_CHANCES,
      bonusTime: 26,
      clearBonus: 500,
      keeperSpeedMult: 1.3,
      keeperReadBoost: 0.18,
      tip: "Quick decisive kicks protect your remaining bonus time.",
    },
    {
      level: 9,
      name: "Semi-Final",
      targetGoals: 5,
      maxChances: MAX_CHANCES,
      bonusTime: 24,
      clearBonus: 600,
      keeperSpeedMult: 1.38,
      keeperReadBoost: 0.21,
      tip: "Mix up left, center, and right corners under pressure.",
    },
    {
      level: 10,
      name: "World Final",
      targetGoals: 5,
      maxChances: MAX_CHANCES,
      bonusTime: 22,
      clearBonus: 1000,
      keeperSpeedMult: 1.46,
      keeperReadBoost: 0.24,
      tip: "Score 5 goals to lift the Penalty Puzzle Championship Trophy!",
    },
  ];

  function getLevelConfig(level) {
    const safeLevel = Math.min(
      TOTAL_LEVELS,
      Math.max(1, Math.floor(Number(level) || 1))
    );
    return LEVEL_CONFIGS[safeLevel - 1];
  }

  function loadHighScore() {
    try {
      const value = Number(window.localStorage.getItem(HIGH_SCORE_KEY));
      return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
    } catch (_) {
      return 0;
    }
  }

  function saveHighScore(value) {
    try {
      window.localStorage.setItem(HIGH_SCORE_KEY, String(Math.floor(value)));
    } catch (_) {
      // Ignore storage failures in restricted browsing modes
    }
  }

  function createTracker() {
    const initialCfg = getLevelConfig(1);
    const state = {
      level: 1,
      totalLevels: TOTAL_LEVELS,
      highestCompletedLevel: 0,
      score: 0,
      highScore: loadHighScore(),
      newHighScore: false,

      // Three-chance system
      maxChances: MAX_CHANCES,
      chancesRemaining: MAX_CHANCES,

      // Level bonus timer (seconds)
      bonusTimeTotal: initialCfg.bonusTime,
      bonusTimeRemaining: initialCfg.bonusTime,

      // Overall totals
      goals: 0,
      successfulShots: 0,
      failedShots: 0,
      saves: 0,
      misses: 0,
      attempts: 0,
      streak: 0,
      bestStreak: 0,

      // Current level progress
      levelGoals: 0,
      levelFailed: 0,
      levelAttempts: 0,
      levelHistory: [],
      levelStatus: "playing", // "playing" | "complete" | "victory" | "failed"
      lastResult: null,
      lastTimeBonus: 0,
      lastChancesBonus: 0,
    };

    function updateHighScore() {
      if (state.score > state.highScore) {
        state.highScore = state.score;
        state.newHighScore = true;
        saveHighScore(state.highScore);
      }
    }

    function evaluateGoalFrame(shot) {
      const aimX = shot && Number.isFinite(shot.aimX) ? shot.aimX : 0.5;
      const aimY = shot && Number.isFinite(shot.aimY) ? shot.aimY : 0.4;

      if (aimY < 0.02) {
        return { inGoal: false, missType: "crossbar" };
      }

      if (aimX < 0.035 || aimX > 0.965) {
        return { inGoal: false, missType: "post" };
      }

      return { inGoal: true, missType: null };
    }

    function computeGoalPoints(shot, nextStreak) {
      const aimX = shot && Number.isFinite(shot.aimX) ? shot.aimX : 0.5;
      const aimY = shot && Number.isFinite(shot.aimY) ? shot.aimY : 0.4;
      const power = shot && Number.isFinite(shot.power) ? shot.power : 72;

      const isCorner = aimX <= 0.22 || aimX >= 0.78;
      const isTop = aimY <= 0.3;
      const isPowerStrike = power >= 86;

      let points = 100;
      const tags = [];

      if (isCorner && isTop) {
        points += 50;
        tags.push("Top Corner");
      } else if (isCorner) {
        points += 25;
        tags.push("Corner");
      }

      if (isPowerStrike) {
        points += 25;
        tags.push("Power");
      }

      const streakBonus = nextStreak >= 2 ? Math.min(nextStreak - 1, 4) * 25 : 0;
      if (streakBonus > 0) {
        points += streakBonus;
        tags.push("Streak x" + nextStreak);
      }

      return { points, tags, isCorner, isTop, isPowerStrike, streakBonus };
    }

    function tickBonusTime(seconds) {
      if (state.levelStatus !== "playing") {
        return state.bonusTimeRemaining;
      }
      const delta = Number.isFinite(Number(seconds)) ? Number(seconds) : 1;
      state.bonusTimeRemaining = Math.max(0, state.bonusTimeRemaining - delta);
      return state.bonusTimeRemaining;
    }

    function resetBonusTime() {
      const cfg = getLevelConfig(state.level);
      state.bonusTimeTotal = cfg.bonusTime;
      state.bonusTimeRemaining = cfg.bonusTime;
      return state.bonusTimeRemaining;
    }

    function checkLevelCondition() {
      const cfg = getLevelConfig(state.level);
      const goalsNeeded = Math.max(0, cfg.targetGoals - state.levelGoals);

      if (goalsNeeded === 0) {
        const timeBonus = Math.ceil(state.bonusTimeRemaining) * 10;
        const chancesBonus = state.chancesRemaining * 75;
        const levelBonus = cfg.clearBonus + timeBonus + chancesBonus;
        state.lastTimeBonus = timeBonus;
        state.lastChancesBonus = chancesBonus;
        state.score += levelBonus;
        state.highestCompletedLevel = Math.max(state.highestCompletedLevel, cfg.level);
        const isFinalVictory = cfg.level >= TOTAL_LEVELS;
        state.levelStatus = isFinalVictory ? "victory" : "complete";
        updateHighScore();
        return {
          status: state.levelStatus,
          isFinalVictory,
          config: cfg,
          levelBonus,
          timeBonus,
          chancesBonus,
          chancesRemaining: state.chancesRemaining,
          bonusTimeRemaining: Math.ceil(state.bonusTimeRemaining),
        };
      }

      if (state.chancesRemaining <= 0) {
        state.bonusTimeRemaining = 0;
        state.lastTimeBonus = 0;
        state.lastChancesBonus = 0;
        state.levelStatus = "failed";
        return {
          status: "failed",
          isFinalVictory: false,
          config: cfg,
          levelBonus: 0,
          timeBonus: 0,
          chancesBonus: 0,
          chancesRemaining: 0,
          bonusTimeRemaining: 0,
        };
      }

      state.levelStatus = "playing";
      return {
        status: "playing",
        isFinalVictory: false,
        config: cfg,
        levelBonus: 0,
        timeBonus: 0,
        chancesBonus: 0,
        chancesRemaining: state.chancesRemaining,
        bonusTimeRemaining: Math.ceil(state.bonusTimeRemaining),
      };
    }

    function recordShot(shot, collisionResult) {
      const frame = evaluateGoalFrame(shot);
      let outcome = "goal";
      let pointsEarned = 0;
      let tags = [];
      let missType = null;

      state.attempts += 1;
      state.levelAttempts += 1;

      if (!frame.inGoal) {
        outcome = "miss";
        missType = frame.missType;
        state.failedShots += 1;
        state.misses += 1;
        state.levelFailed += 1;
        state.chancesRemaining = Math.max(0, state.chancesRemaining - 1);
        state.streak = 0;
      } else if (collisionResult && collisionResult.isSaved) {
        outcome = "save";
        state.failedShots += 1;
        state.saves += 1;
        state.levelFailed += 1;
        state.chancesRemaining = Math.max(0, state.chancesRemaining - 1);
        state.streak = 0;
      } else {
        outcome = "goal";
        state.goals += 1;
        state.successfulShots += 1;
        state.levelGoals += 1;
        state.streak += 1;
        state.bestStreak = Math.max(state.bestStreak, state.streak);

        const scoring = computeGoalPoints(shot, state.streak);
        pointsEarned = scoring.points;
        tags = scoring.tags;
        state.score += pointsEarned;
        updateHighScore();
      }

      state.levelHistory.push(outcome);
      const levelResult = checkLevelCondition();

      const result = {
        outcome,
        isGoal: outcome === "goal",
        isFailed: outcome !== "goal",
        missType,
        pointsEarned,
        tags,
        streak: state.streak,
        chancesRemaining: state.chancesRemaining,
        levelResult,
        config: levelResult.config,
      };

      state.lastResult = result;
      return result;
    }

    function getAccuracy() {
      if (state.levelAttempts === 0) {
        return 0;
      }
      return Math.round((state.levelGoals / state.levelAttempts) * 100);
    }

    function getOverallAccuracy() {
      if (state.attempts === 0) {
        return 0;
      }
      return Math.round((state.successfulShots / state.attempts) * 100);
    }

    function startLevel(levelNumber) {
      const cfg = getLevelConfig(levelNumber);
      state.level = cfg.level;
      state.maxChances = cfg.maxChances;
      state.chancesRemaining = cfg.maxChances;
      state.bonusTimeTotal = cfg.bonusTime;
      state.bonusTimeRemaining = cfg.bonusTime;
      state.levelGoals = 0;
      state.levelFailed = 0;
      state.levelAttempts = 0;
      state.levelHistory = [];
      state.levelStatus = "playing";
      state.lastResult = null;
      state.lastTimeBonus = 0;
      state.lastChancesBonus = 0;
      return cfg;
    }

    function nextLevel() {
      if (state.level >= TOTAL_LEVELS) {
        return getLevelConfig(TOTAL_LEVELS);
      }
      return startLevel(state.level + 1);
    }

    function replayLevel() {
      state.streak = 0;
      return startLevel(state.level);
    }

    function resetMatch() {
      state.level = 1;
      state.highestCompletedLevel = 0;
      state.score = 0;
      state.newHighScore = false;
      state.goals = 0;
      state.successfulShots = 0;
      state.failedShots = 0;
      state.saves = 0;
      state.misses = 0;
      state.attempts = 0;
      state.streak = 0;
      state.bestStreak = 0;
      return startLevel(1);
    }

    return {
      state,
      MAX_CHANCES,
      TOTAL_LEVELS,
      getLevelConfig: () => getLevelConfig(state.level),
      evaluateGoalFrame,
      tickBonusTime,
      resetBonusTime,
      recordShot,
      getAccuracy,
      getOverallAccuracy,
      startLevel,
      nextLevel,
      replayLevel,
      resetMatch,
    };
  }

  window.PenaltyScoring = {
    createTracker,
    getLevelConfig,
    LEVEL_CONFIGS,
    MAX_CHANCES,
    TOTAL_LEVELS,
  };
})();
