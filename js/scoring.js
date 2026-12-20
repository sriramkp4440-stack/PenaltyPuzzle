/**
 * Penalty Puzzle - Goal/shot evaluation, score & streak tracking, and level completion rules.
 */

(function () {
  "use strict";

  const HIGH_SCORE_KEY = "penalty_puzzle_highscore_v1";

  const LEVEL_CONFIGS = [
    { level: 1, name: "Warm-Up", targetGoals: 3, maxAttempts: 5, clearBonus: 200 },
    { level: 2, name: "Qualifier", targetGoals: 3, maxAttempts: 5, clearBonus: 250 },
    { level: 3, name: "Quarter-Final", targetGoals: 4, maxAttempts: 6, clearBonus: 300 },
    { level: 4, name: "Semi-Final", targetGoals: 4, maxAttempts: 6, clearBonus: 350 },
    { level: 5, name: "Cup Final", targetGoals: 5, maxAttempts: 7, clearBonus: 500 },
  ];

  function getLevelConfig(level) {
    const safeLevel = Math.max(1, Math.floor(Number(level) || 1));
    if (safeLevel <= LEVEL_CONFIGS.length) {
      return LEVEL_CONFIGS[safeLevel - 1];
    }
    return {
      level: safeLevel,
      name: "Legend Round " + (safeLevel - LEVEL_CONFIGS.length),
      targetGoals: 5,
      maxAttempts: 7,
      clearBonus: 550 + (safeLevel - LEVEL_CONFIGS.length) * 50,
    };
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
    const state = {
      level: 1,
      score: 0,
      highScore: loadHighScore(),
      newHighScore: false,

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
      levelHistory: [], // array of "goal" | "save" | "miss"
      levelStatus: "playing", // "playing" | "complete" | "failed"
      lastResult: null,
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

      // Crossbar graze if overpowered very high shot rises above frame
      if (aimY < 0.02) {
        return { inGoal: false, missType: "crossbar" };
      }

      // Outer post graze if aimed outside valid interior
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

    function checkLevelCondition() {
      const cfg = getLevelConfig(state.level);
      const remainingAttempts = Math.max(0, cfg.maxAttempts - state.levelAttempts);
      const goalsNeeded = Math.max(0, cfg.targetGoals - state.levelGoals);

      if (goalsNeeded === 0) {
        const unusedBonus = remainingAttempts * 50;
        const levelBonus = cfg.clearBonus + unusedBonus;
        state.score += levelBonus;
        state.levelStatus = "complete";
        updateHighScore();
        return {
          status: "complete",
          config: cfg,
          levelBonus,
          unusedBonus,
          remainingAttempts,
        };
      }

      // Fail early as soon as remaining shots can no longer reach the goal target
      if (goalsNeeded > remainingAttempts) {
        state.levelStatus = "failed";
        return {
          status: "failed",
          config: cfg,
          levelBonus: 0,
          unusedBonus: 0,
          remainingAttempts,
        };
      }

      state.levelStatus = "playing";
      return {
        status: "playing",
        config: cfg,
        levelBonus: 0,
        unusedBonus: 0,
        remainingAttempts,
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
        state.streak = 0;
      } else if (collisionResult && collisionResult.isSaved) {
        outcome = "save";
        state.failedShots += 1;
        state.saves += 1;
        state.levelFailed += 1;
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
      state.level = Math.max(1, Math.floor(Number(levelNumber) || 1));
      state.levelGoals = 0;
      state.levelFailed = 0;
      state.levelAttempts = 0;
      state.levelHistory = [];
      state.levelStatus = "playing";
      state.lastResult = null;
      return getLevelConfig(state.level);
    }

    function nextLevel() {
      return startLevel(state.level + 1);
    }

    function replayLevel() {
      state.streak = 0;
      return startLevel(state.level);
    }

    function resetMatch() {
      state.level = 1;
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
      getLevelConfig: () => getLevelConfig(state.level),
      evaluateGoalFrame,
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
  };
})();
