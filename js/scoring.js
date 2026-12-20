/**
 * Penalty Puzzle - 10-level progressive difficulty campaign, goal/shot evaluation,
 * three-chance system, bonus timer, score & streak tracking, and victory rules.
 */

(function () {
  "use strict";

  const HIGH_SCORE_KEY = "penalty_puzzle_highscore_v1";
  const MAX_CHANCES = 3;
  const TOTAL_LEVELS = 10;
  const LEVEL_DURATION_SECONDS = 180;       // 3:00 base time per level
  const SPEED_BONUS_THRESHOLD_SECONDS = 90; // 1:30 completion threshold
  const SPEED_BONUS_AWARD_SECONDS = 60;     // +1:00 bonus carried forward

  const LEVEL_CONFIGS = [
    {
      level: 1,
      name: "Training Ground",
      difficultyLabel: "Very Easy",
      difficultyTier: "very-easy",
      targetGoals: 2,
      maxChances: MAX_CHANCES,
      bonusTime: LEVEL_DURATION_SECONDS,
      clearBonus: 150,
      keeperSpeedMult: 0.72,
      keeperReadBoost: -0.14,
      keeperHitboxMult: 0.86,
      keeperPatrolRange: 0.09,
      keeperFeint: false,
      challenge: { type: "none", blockers: 0, speed: 0, label: "Open Goal" },
      tip: "Wide-open goal and slow keeper. Aim into either corner!",
    },
    {
      level: 2,
      name: "Local Friendly",
      difficultyLabel: "Easy",
      difficultyTier: "easy",
      targetGoals: 3,
      maxChances: MAX_CHANCES,
      bonusTime: LEVEL_DURATION_SECONDS,
      clearBonus: 200,
      keeperSpeedMult: 0.84,
      keeperReadBoost: -0.08,
      keeperHitboxMult: 0.9,
      keeperPatrolRange: 0.11,
      keeperFeint: false,
      challenge: { type: "none", blockers: 0, speed: 0, label: "Open Goal" },
      tip: "Higher power shots travel faster toward the corners.",
    },
    {
      level: 3,
      name: "City Derby",
      difficultyLabel: "Easy",
      difficultyTier: "easy",
      targetGoals: 3,
      maxChances: MAX_CHANCES,
      bonusTime: LEVEL_DURATION_SECONDS,
      clearBonus: 250,
      keeperSpeedMult: 0.92,
      keeperReadBoost: -0.03,
      keeperHitboxMult: 0.94,
      keeperPatrolRange: 0.13,
      keeperFeint: false,
      challenge: { type: "none", blockers: 0, speed: 0, label: "Faster Patrol" },
      tip: "Watch the keeper's quicker patrol sway before shooting.",
    },
    {
      level: 4,
      name: "Regional Cup",
      difficultyLabel: "Medium",
      difficultyTier: "medium",
      targetGoals: 3,
      maxChances: MAX_CHANCES,
      bonusTime: LEVEL_DURATION_SECONDS,
      clearBonus: 300,
      keeperSpeedMult: 1.04,
      keeperReadBoost: 0.04,
      keeperHitboxMult: 0.98,
      keeperPatrolRange: 0.15,
      keeperFeint: false,
      challenge: { type: "static-blocker", blockers: 1, speed: 0, label: "1 Blocker" },
      tip: "A defender barrier guards one side — go high or opposite corner!",
    },
    {
      level: 5,
      name: "National Qualifier",
      difficultyLabel: "Medium",
      difficultyTier: "medium",
      targetGoals: 4,
      maxChances: MAX_CHANCES,
      bonusTime: LEVEL_DURATION_SECONDS,
      clearBonus: 350,
      keeperSpeedMult: 1.12,
      keeperReadBoost: 0.08,
      keeperHitboxMult: 1.0,
      keeperPatrolRange: 0.16,
      keeperFeint: false,
      challenge: { type: "static-blocker", blockers: 1, speed: 0, label: "Shifting Blocker" },
      tip: "The blocker repositions between shots. Pick the open lane!",
    },
    {
      level: 6,
      name: "Group Stage",
      difficultyLabel: "Medium-Hard",
      difficultyTier: "medium-hard",
      targetGoals: 4,
      maxChances: MAX_CHANCES,
      bonusTime: LEVEL_DURATION_SECONDS,
      clearBonus: 400,
      keeperSpeedMult: 1.22,
      keeperReadBoost: 0.13,
      keeperHitboxMult: 1.04,
      keeperPatrolRange: 0.18,
      keeperFeint: true,
      challenge: { type: "static-blocker", blockers: 1, speed: 0, label: "Blocker · Keeper Feint" },
      tip: "The keeper uses quick feints now — aim past both keeper and wall!",
    },
    {
      level: 7,
      name: "Round of 16",
      difficultyLabel: "Hard",
      difficultyTier: "hard",
      targetGoals: 4,
      maxChances: MAX_CHANCES,
      bonusTime: LEVEL_DURATION_SECONDS,
      clearBonus: 450,
      keeperSpeedMult: 1.32,
      keeperReadBoost: 0.18,
      keeperHitboxMult: 1.06,
      keeperPatrolRange: 0.2,
      keeperFeint: false,
      challenge: { type: "moving-blocker", blockers: 1, speed: 0.17, elevated: false, label: "Moving Blocker" },
      tip: "Time your kick as the moving blocker clears your target lane.",
    },
    {
      level: 8,
      name: "Quarter-Final",
      difficultyLabel: "Very Hard",
      difficultyTier: "very-hard",
      targetGoals: 5,
      maxChances: MAX_CHANCES,
      bonusTime: LEVEL_DURATION_SECONDS,
      clearBonus: 500,
      keeperSpeedMult: 1.44,
      keeperReadBoost: 0.22,
      keeperHitboxMult: 1.09,
      keeperPatrolRange: 0.22,
      keeperFeint: false,
      challenge: { type: "moving-blocker", blockers: 1, speed: 0.25, elevated: true, label: "Fast Sweeper" },
      tip: "A faster elevated barrier guards mid-height. Target the corners!",
    },
    {
      level: 9,
      name: "Semi-Final",
      difficultyLabel: "Expert",
      difficultyTier: "expert",
      targetGoals: 5,
      maxChances: MAX_CHANCES,
      bonusTime: LEVEL_DURATION_SECONDS,
      clearBonus: 600,
      keeperSpeedMult: 1.56,
      keeperReadBoost: 0.26,
      keeperHitboxMult: 1.12,
      keeperPatrolRange: 0.23,
      keeperFeint: true,
      challenge: { type: "moving-blocker", blockers: 1, speed: 0.3, elevated: true, label: "Expert Sweeper · Feint" },
      tip: "Fast keeper with feints and a rapid barrier — strike decisively!",
    },
    {
      level: 10,
      name: "World Final",
      difficultyLabel: "Master",
      difficultyTier: "master",
      targetGoals: 5,
      maxChances: MAX_CHANCES,
      bonusTime: LEVEL_DURATION_SECONDS,
      clearBonus: 1000,
      keeperSpeedMult: 1.7,
      keeperReadBoost: 0.3,
      keeperHitboxMult: 1.16,
      keeperPatrolRange: 0.24,
      keeperFeint: true,
      challenge: { type: "moving-blocker", blockers: 2, speed: 0.24, elevated: false, label: "Double Sweeper · Feint" },
      tip: "Master keeper and dual moving blockers! Own the top corners!",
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

      // Level countdown timer (seconds) & cumulative speed bonus
      accumulatedBonusSeconds: 0,
      awardedBonusLevels: {},
      levelStartDurationSeconds: LEVEL_DURATION_SECONDS,
      bonusTimeTotal: initialCfg.bonusTime,
      bonusTimeRemaining: initialCfg.bonusTime,
      lastElapsedSeconds: 0,
      lastSpeedBonusEarned: false,
      lastSpeedBonusDuplicate: false,
      nextLevelDurationSeconds: LEVEL_DURATION_SECONDS,

      // Overall totals
      goals: 0,
      successfulShots: 0,
      failedShots: 0,
      saves: 0,
      misses: 0,
      blocks: 0,
      attempts: 0,
      streak: 0,
      bestStreak: 0,

      // Current level progress
      levelGoals: 0,
      levelFailed: 0,
      levelAttempts: 0,
      levelHistory: [],
      levelStatus: "playing", // "playing" | "complete" | "victory" | "failed"
      lastFailReason: null,   // null | "chances" | "timeout"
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

    function setRemainingTime(seconds) {
      const val = Number(seconds);
      if (Number.isFinite(val)) {
        state.bonusTimeRemaining = Math.max(0, Math.min(state.bonusTimeTotal, val));
      }
      return state.bonusTimeRemaining;
    }

    function expireTime() {
      const cfg = getLevelConfig(state.level);
      state.bonusTimeRemaining = 0;
      state.lastTimeBonus = 0;
      state.lastChancesBonus = 0;
      state.lastFailReason = "timeout";
      state.levelStatus = "failed";
      return {
        status: "failed",
        reason: "timeout",
        isFinalVictory: false,
        config: cfg,
        levelBonus: 0,
        timeBonus: 0,
        chancesBonus: 0,
        chancesRemaining: state.chancesRemaining,
        bonusTimeRemaining: 0,
      };
    }

    function getLevelDurationSeconds() {
      return LEVEL_DURATION_SECONDS + state.accumulatedBonusSeconds;
    }

    function resetBonusTime() {
      const totalDuration = getLevelDurationSeconds();
      state.levelStartDurationSeconds = totalDuration;
      state.bonusTimeTotal = totalDuration;
      state.bonusTimeRemaining = totalDuration;
      return state.bonusTimeRemaining;
    }

    function checkLevelCondition() {
      const cfg = getLevelConfig(state.level);
      const goalsNeeded = Math.max(0, cfg.targetGoals - state.levelGoals);

      if (goalsNeeded === 0) {
        const elapsedSeconds = Math.max(
          0,
          state.levelStartDurationSeconds - state.bonusTimeRemaining
        );
        state.lastElapsedSeconds = elapsedSeconds;

        // Earn +1:00 cumulative bonus if completed within 1:30 (90s), with duplicate prevention
        const alreadyAwarded = Boolean(state.awardedBonusLevels[cfg.level]);
        let speedBonusSecondsEarned = 0;
        let speedBonusDuplicate = false;

        if (elapsedSeconds <= SPEED_BONUS_THRESHOLD_SECONDS) {
          if (alreadyAwarded) {
            speedBonusDuplicate = true;
          } else {
            state.awardedBonusLevels[cfg.level] = true;
            state.accumulatedBonusSeconds += SPEED_BONUS_AWARD_SECONDS;
            speedBonusSecondsEarned = SPEED_BONUS_AWARD_SECONDS;
          }
        }

        state.lastSpeedBonusEarned = speedBonusSecondsEarned > 0;
        state.lastSpeedBonusDuplicate = speedBonusDuplicate;
        state.nextLevelDurationSeconds = getLevelDurationSeconds();

        const timeBonus = Math.ceil(state.bonusTimeRemaining) * 2;
        const chancesBonus = state.chancesRemaining * 75;
        const levelBonus = cfg.clearBonus + timeBonus + chancesBonus;
        state.lastTimeBonus = timeBonus;
        state.lastChancesBonus = chancesBonus;
        state.lastFailReason = null;
        state.score += levelBonus;
        state.highestCompletedLevel = Math.max(state.highestCompletedLevel, cfg.level);
        const isFinalVictory = cfg.level >= TOTAL_LEVELS;
        state.levelStatus = isFinalVictory ? "victory" : "complete";
        updateHighScore();
        return {
          status: state.levelStatus,
          reason: null,
          isFinalVictory,
          config: cfg,
          levelBonus,
          timeBonus,
          chancesBonus,
          elapsedSeconds,
          speedBonusSecondsEarned,
          speedBonusDuplicate,
          accumulatedBonusSeconds: state.accumulatedBonusSeconds,
          nextLevelDurationSeconds: state.nextLevelDurationSeconds,
          chancesRemaining: state.chancesRemaining,
          bonusTimeRemaining: Math.ceil(state.bonusTimeRemaining),
        };
      }

      if (state.chancesRemaining <= 0) {
        state.bonusTimeRemaining = 0;
        state.lastTimeBonus = 0;
        state.lastChancesBonus = 0;
        state.lastFailReason = "chances";
        state.levelStatus = "failed";
        return {
          status: "failed",
          reason: "chances",
          isFinalVictory: false,
          config: cfg,
          levelBonus: 0,
          timeBonus: 0,
          chancesBonus: 0,
          elapsedSeconds: Math.max(0, state.levelStartDurationSeconds - state.bonusTimeRemaining),
          speedBonusSecondsEarned: 0,
          speedBonusDuplicate: false,
          accumulatedBonusSeconds: state.accumulatedBonusSeconds,
          nextLevelDurationSeconds: LEVEL_DURATION_SECONDS,
          chancesRemaining: 0,
          bonusTimeRemaining: 0,
        };
      }

      state.levelStatus = "playing";
      return {
        status: "playing",
        reason: null,
        isFinalVictory: false,
        config: cfg,
        levelBonus: 0,
        timeBonus: 0,
        chancesBonus: 0,
        elapsedSeconds: Math.max(0, state.levelStartDurationSeconds - state.bonusTimeRemaining),
        speedBonusSecondsEarned: 0,
        speedBonusDuplicate: false,
        accumulatedBonusSeconds: state.accumulatedBonusSeconds,
        nextLevelDurationSeconds: getLevelDurationSeconds(),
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
      } else if (collisionResult && collisionResult.isBlocked) {
        outcome = "block";
        state.failedShots += 1;
        state.blocks += 1;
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
      const totalDuration = getLevelDurationSeconds();
      state.level = cfg.level;
      state.maxChances = cfg.maxChances;
      state.chancesRemaining = cfg.maxChances;
      state.levelStartDurationSeconds = totalDuration;
      state.bonusTimeTotal = totalDuration;
      state.bonusTimeRemaining = totalDuration;
      state.nextLevelDurationSeconds = totalDuration;
      state.levelGoals = 0;
      state.levelFailed = 0;
      state.levelAttempts = 0;
      state.levelHistory = [];
      state.levelStatus = "playing";
      state.lastFailReason = null;
      state.lastResult = null;
      state.lastTimeBonus = 0;
      state.lastChancesBonus = 0;
      state.lastElapsedSeconds = 0;
      state.lastSpeedBonusEarned = false;
      state.lastSpeedBonusDuplicate = false;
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
      state.accumulatedBonusSeconds = 0;
      state.awardedBonusLevels = {};
      state.score = 0;
      state.newHighScore = false;
      state.goals = 0;
      state.successfulShots = 0;
      state.failedShots = 0;
      state.saves = 0;
      state.misses = 0;
      state.blocks = 0;
      state.attempts = 0;
      state.streak = 0;
      state.bestStreak = 0;
      return startLevel(1);
    }

    return {
      state,
      MAX_CHANCES,
      TOTAL_LEVELS,
      LEVEL_DURATION_SECONDS,
      SPEED_BONUS_THRESHOLD_SECONDS,
      SPEED_BONUS_AWARD_SECONDS,
      getLevelConfig: () => getLevelConfig(state.level),
      getLevelDurationSeconds,
      evaluateGoalFrame,
      tickBonusTime,
      setRemainingTime,
      expireTime,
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
    LEVEL_DURATION_SECONDS,
    SPEED_BONUS_THRESHOLD_SECONDS,
    SPEED_BONUS_AWARD_SECONDS,
  };
})();
