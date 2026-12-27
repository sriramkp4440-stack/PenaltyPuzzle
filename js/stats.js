/**
 * Penalty Puzzle - Persistent career statistics and achievement badges.
 */

(function () {
  "use strict";

  const STORAGE_KEY = "penalty_puzzle_career_stats_v1";

  const ACHIEVEMENTS = [
    { id: "first_goal", label: "First Goal", icon: "⚽", test: (s) => s.goals >= 1 },
    { id: "hat_trick", label: "Hat-Trick (x3)", icon: "🔥", test: (s) => s.bestStreak >= 3 },
    { id: "sharpshooter", label: "Sharpshooter (x5)", icon: "🎯", test: (s) => s.bestStreak >= 5 },
    { id: "clean_sheet", label: "Flawless Level", icon: "🛡️", test: (s) => s.cleanSheets >= 1 },
    { id: "speed_demon", label: "Speed Bonus", icon: "⏱️", test: (s) => s.speedBonuses >= 1 },
    { id: "champion", label: "World Champion", icon: "🏆", test: (s) => s.wins >= 1 },
  ];

  const DEFAULT_STATS = {
    goals: 0,
    shots: 0,
    saves: 0,
    blocks: 0,
    misses: 0,
    bestStreak: 0,
    highestLevel: 1,
    cleanSheets: 0,
    speedBonuses: 0,
    wins: 0,
  };

  function load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return Object.assign({}, DEFAULT_STATS);
      }
      const parsed = JSON.parse(raw);
      const merged = Object.assign({}, DEFAULT_STATS);
      Object.keys(DEFAULT_STATS).forEach((k) => {
        const num = Number(parsed[k]);
        if (Number.isFinite(num) && num >= 0) {
          merged[k] = Math.floor(num);
        }
      });
      merged.highestLevel = Math.max(1, merged.highestLevel);
      return merged;
    } catch (_) {
      return Object.assign({}, DEFAULT_STATS);
    }
  }

  function save(stats) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch (_) {
      // Ignore storage failures
    }
  }

  function createManager() {
    let stats = load();

    function recordShotResult(record) {
      if (!record) {
        return;
      }
      stats.shots += 1;
      if (record.outcome === "goal") {
        stats.goals += 1;
        stats.bestStreak = Math.max(stats.bestStreak, Number(record.streak) || 0);
      } else if (record.outcome === "save") {
        stats.saves += 1;
      } else if (record.outcome === "block") {
        stats.blocks += 1;
      } else {
        stats.misses += 1;
      }

      if (record.config && record.config.level) {
        stats.highestLevel = Math.max(stats.highestLevel, record.config.level);
      }

      const lr = record.levelResult;
      if (lr && (lr.status === "complete" || lr.status === "victory")) {
        if (lr.chancesRemaining === 3) {
          stats.cleanSheets += 1;
        }
        if (lr.speedBonusSecondsEarned > 0) {
          stats.speedBonuses += 1;
        }
        if (lr.status === "victory") {
          stats.wins += 1;
          stats.highestLevel = 10;
        }
      }

      save(stats);
    }

    function getAccuracy() {
      if (stats.shots === 0) {
        return 0;
      }
      return Math.round((stats.goals / stats.shots) * 100);
    }

    function getAchievements() {
      return ACHIEVEMENTS.map((a) => ({
        id: a.id,
        label: a.label,
        icon: a.icon,
        unlocked: Boolean(a.test(stats)),
      }));
    }

    function reset() {
      stats = Object.assign({}, DEFAULT_STATS);
      save(stats);
      return stats;
    }

    return {
      getStats: () => Object.assign({}, stats),
      recordShotResult,
      getAccuracy,
      getAchievements,
      reset,
    };
  }

  window.PenaltyStats = {
    createManager,
    ACHIEVEMENTS,
  };
})();
