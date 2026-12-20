/**
 * Penalty Puzzle - Main entry point.
 */

(function () {
  "use strict";

  const gameState = {
    initialized: false,
    score: 0,
    attempts: 0,
  };

  function initGame() {
    const statusEl = document.getElementById("status-message");
    gameState.initialized = true;

    if (statusEl) {
      statusEl.textContent = "Penalty Puzzle initialized. Ready for kickoff!";
    }
  }

  document.addEventListener("DOMContentLoaded", initGame);
})();
