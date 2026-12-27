# Penalty Puzzle

A responsive, cross-device **penalty shootout puzzle game** built with pure HTML5, CSS3, and modular vanilla JavaScript. Features inline SVG stadium artwork, Web Audio synthesized sound effects & music, zero external dependencies, and full offline playability.

---

## Features

- **10 Progressive Levels:** Escalating stages from *Training Ground* (`Very Easy`) to *World Final* (`Master`) with increasing goalkeeper speed, feints, and moving barrier challenges.
- **Shooting & Goalkeeper Physics:** Exact 2D goal aiming, live curved SVG trajectory preview, power meter (`25%–100%`), hold-to-charge shooting, swipe-to-shoot gestures, directional dives, glove deflection rebounds, crossbar/post detection, and barrier collisions.
- **Three-Chance System:** Every level grants `3` chances. Unsuccessful shots (save, block, or crossbar/post miss) deduct 1 chance; failing all 3 restarts from **Level 1**.
- **3:00 Timer & Cumulative Speed Bonus:** Drift-free monotonic `3:00` countdown per level. Clearing a level in **`≤ 1:30`** earns **`+1:00`** carried forward cumulatively into all subsequent levels (with duplicate-reward protection).
- **Five-Pause Session Limit:** Pause up to `5` times per session (`P` or HUD Pause icon), freezing timer, goalkeeper, and moving blockers while preserving full state.
- **30-Minute Background Timeout:** Independent of in-game pauses — leaving an active session in the background for `≥ 30` minutes expires the run and requires restarting from Level 1.
- **Audio, Music & Animations:** Dual-harmonic referee **whistle**, multi-snap **crowd clapping**, vocal-formant **audience cheering** on goals, disappointed **crowd groan + sad trombone** on goalie saves, original 118 BPM **stadium football anthem** music, optional custom MP3/WAV loader (`PenaltyAudio.registerSoundBuffer`), camera shake, floodlight flash, confetti, kick puffs, and hot-streak fire aura.
- **Career Stats & Achievements:** Persistent `localStorage` stats panel (`Stats` button) tracking career goals, accuracy, best streak, highest level, clean sheets, wins, and 6 unlockable trophies.
- **Advanced Shot Mechanics:** Left/Straight/Right **curl/spin** (`Z`/`X`/`C`), dynamic **wind drift** on Levels `5–10`, last-shot **landing pin**, early-level open-corner hints, and Android **haptic vibration** feedback.
- **Accessibility & UX:** Persistent `localStorage` settings & high score, restart confirmation dialog, `role="alert"` error toast, modal `Tab` focus trap, screen-reader live announcer, keyboard shortcuts, and `prefers-reduced-motion` support.
- **Multi-Device Support:** Tailored responsive layouts for **Windows desktop**, **Windows laptop**, **Android smartphones** (portrait & compact/ultra-short landscape), and **Android tablets** with scroll-lock during gameplay.

---

## Project Structure

```text
PenaltyPuzzle/
├── index.html          # App shell, stadium/goal/keeper SVG, HUD, and modals
├── css/
│   └── style.css       # Stadium theme, animations, accessibility, and responsive layouts
├── js/
│   ├── audio.js        # Web Audio SFX synthesizer and ambient music loop
│   ├── challenges.js   # Static, shifting, and moving goal blockers (Levels 4–10)
│   ├── football.js     # Penalty spot positioning, trajectory, power, and flight physics
│   ├── goalkeeper.js   # Goalkeeper AI, speed tiers, feints, dives, and collision
│   ├── scoring.js      # 10-level progression, scoring, streaks, chances, and time bonus
│   ├── session.js      # 30-minute background session timeout monitor
│   ├── stats.js        # Persistent career statistics and unlockable achievements
│   ├── timer.js        # Drift-free 3-minute countdown timer with duplicate guard
│   └── main.js         # UI orchestration, menus, settings, input, and accessibility
├── assets/
│   ├── images/         # Reserved for optional future image assets
│   └── sounds/         # Reserved for optional future audio assets
├── .gitignore          # Ignored local/editor files
└── README.md           # Documentation
```

---

## Setup & Running Locally

No build step or package installation is required.

1. **Open directly:** Double-click `index.html` to launch in Chrome, Edge, Firefox, or Safari.
2. **Or serve locally (recommended for mobile testing):**
   ```bash
   python -m http.server 8000
   ```
   Then visit `http://localhost:8000` (or `http://<your-computer-ip>:8000` from an Android phone or tablet on the same Wi-Fi network).

---

## Controls

| Action | Mouse / Touch | Keyboard |
|---|---|---|
| Aim anywhere in goal | Click, tap, or drag inside goal mouth | `A`/`←` (Left), `W`/`↑` (Center), `D`/`→` (Right) |
| Aim & shoot gesture | Drag/swipe upward from ball or pitch | — |
| Adjust shot power | Shot Power slider or swipe distance | `Q`/`-` (−5%), `E`/`+` (+5%) |
| Shot curve / spin | Curve buttons (`↶` / `↑` / `↷`) | `Z` (Left), `X` (Straight), `C` (Right) |
| Shoot | Tap **Shoot** (or hold to charge) | `Space` / `Enter` (or hold to charge) |
| Reset target | **Reset** button | `Esc` |
| Pause / Resume | HUD **Pause** button (`5` max/session) | `P` (`Esc` to resume) |

---

## 10-Level Campaign

| Level | Stage | Difficulty | Target | Keeper Speed | Challenge Complexity |
|---|---|---|---|---|---|
| 1 | Training Ground | Very Easy | 2 Goals | `0.72×` | Open goal |
| 2 | Local Friendly | Easy | 3 Goals | `0.84×` | Open goal |
| 3 | City Derby | Easy | 3 Goals | `0.92×` | Faster patrol sway |
| 4 | Regional Cup | Medium | 3 Goals | `1.04×` | 1 static blocker |
| 5 | National Qualifier | Medium | 4 Goals | `1.12×` | 1 shifting blocker |
| 6 | Group Stage | Medium-Hard | 4 Goals | `1.22×` | Blocker + keeper feint |
| 7 | Round of 16 | Hard | 4 Goals | `1.32×` | Moving blocker |
| 8 | Quarter-Final | Very Hard | 5 Goals | `1.44×` | Fast elevated sweeper |
| 9 | Semi-Final | Expert | 5 Goals | `1.56×` | Expert sweeper + keeper feint |
| 10 | World Final | Master | 5 Goals | `1.70×` | Double moving sweepers + keeper feint |

### Cumulative Time Bonus Example
- **Level 1** cleared in `1:20` (`≤ 1:30`) → earns `+1:00` → **Level 2 starts with `4:00`**.
- **Level 2** cleared in `1:10` (`≤ 1:30`) → earns `+1:00` → **Level 3 starts with `5:00`**.
- **Level 3** cleared in `2:00` (`> 1:30`) → no new bonus → **Level 4 keeps `5:00`**.

---

## Browser Compatibility & Notes

- Tested via automated syntax, DOM ID, CSS balance, and core logic test suites.
- Supports modern desktop & mobile browsers (Chrome, Edge, Firefox, Safari / Android WebView) with `-webkit-backdrop-filter` fallbacks and touch-callout suppression.
- Audio unlocks automatically on your first click/tap/keypress to comply with browser autoplay policies.
- High score, SFX/Music toggles, volumes, and hint visibility persist in `localStorage`. Difficulty scales automatically per level (`Very Easy` → `Master`).
