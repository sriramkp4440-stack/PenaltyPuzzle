# Penalty Puzzle

A web-based penalty shootout puzzle game built with HTML, CSS, and JavaScript.

## Project Structure

```text
PenaltyPuzzle/
├── index.html          # Main HTML entry point
├── css/
│   └── style.css       # Game styling and layout
├── js/
│   ├── audio.js        # Web Audio sound effects & volume control
│   ├── challenges.js   # Progressive goal blockers & obstacle collisions (Levels 4–10)
│   ├── football.js     # Ball positioning, aiming, shot power, and flight physics
│   ├── goalkeeper.js   # Goalkeeper AI, speed profiles, feints, and collision
│   ├── scoring.js      # 10-level progressive difficulty, scoring, and chances
│   ├── session.js      # 30-minute background session timeout tracker
│   ├── timer.js        # Drift-free 3-minute countdown timer with duplicate guard
│   └── main.js         # Core UI, menu navigation, settings, and input controller
├── assets/
│   ├── images/         # Sprites, backgrounds, and UI graphics
│   └── sounds/         # Sound effects and audio clips
├── .gitignore          # Ignored local/editor files
└── README.md           # Project documentation
```

## Cross-Device Compatibility & Performance

- **Verified layouts:** Windows desktop (`1920×1080` / `1440×900`), Windows laptop (`1366×768` / `1280×720`), Android tablets (`768×1024` / `1280×800`), and Android smartphones in both portrait (`320–480px`) and short/ultra-short landscape (`≤520px` / `≤360px` height).
- **Android & browser compatibility:** Added `-webkit-backdrop-filter` prefixes, `-webkit-touch-callout: none` + `contextmenu` suppression for clean hold-to-charge shooting, delayed post-`orientationchange` trajectory recalculation, scrollable `.menu-card`, ellipsis overflow protection on narrow status pills, and `contain: strict` on the stadium backdrop for smooth mobile frame rates.

## Settings, Accessibility & UX

- **Sound & Music settings:** Independent **Sound Effects** toggle + **SFX Volume** slider (with **Test** button) and **Background Music** toggle + **Music Volume** slider (ambient stadium pulse pausing automatically in menus and hidden tabs), persisted in `localStorage`.
- **Restart confirmation:** **Restart Match** inside the Pause menu prompts a confirmation dialog before resetting progress, score, bonus time, chances, and pauses back to Level 1.
- **Clear error & validation alerts:** Dismissible `role="alert"` toast notifications for missing aim, mid-shot pause attempts, exhausted pauses, and unsupported audio.
- **Accessibility:** Modal `Tab`/`Shift+Tab` focus trap, screen-reader live announcer (`#sr-announcer`) for goals/saves/blocks/timer warnings, labelled switches & sliders (`aria-labelledby` / `aria-describedby`), high-contrast `:focus-visible` outlines, enlarged touch sliders on mobile, and full `prefers-reduced-motion` support.

## Sound Effects & Gameplay Animations

- **Web Audio sound engine (`js/audio.js`):** Layered synthesized SFX with filtered white-noise bursts — power-scaled football **kick** (thump + boot snap + whoosh), **goal** (net swish + stadium crowd roar + fanfare), **goalkeeper save** (glove slap + crowd gasp), **level complete** (ascending cheer chime), **failure/timeout** (whistle + descending brass), **post clang**, **barrier block**, and **button clicks**, with synced **Sound On/Off** and volume controls in Menu, Settings, and HUD.
- **Football animations:** Idle ready pulse, red power-charge glow, penalty-spot kick puff burst, directional launch squash-and-stretch, spinning Bezier flight, fading motion trail, turf-projected shadow, and celebration confetti burst.
- **Goalkeeper animations:** Ready-stance breathing & patrol, directional horizontal/high/low dives with glow streaks, save celebration bounce, beaten slump, and pause freeze.

## Background Session Timeout (30 Minutes)

- **Background detection:** Tracks active sessions entering the background via `visibilitychange` and `pagehide` using wall-clock `Date.now()` timestamps (`js/session.js`, persisted in `localStorage`).
- **30-minute expiration:** Returning after `≥ 30` minutes expires the session, displays the **Session Expired** screen with total time away, resets progress/score/bonus time/pauses, and requires restarting from **Level 1**.
- **Separate from Pause:** Background timeout never consumes or affects the in-game 5-pause limit; returns under 30 minutes preserve manual pause state and resume cleanly.

## Pause System (5-Pause Limit)

- **Five pauses per session:** Maximum `5` pauses across a game session, displayed directly on the HUD **Pause** button (`5` → `0`) and inside the **Pause** modal.
- **Pause & Resume:** Accessible via the HUD **Pause** button or **`P`** key (`Resume` button, `P`, or `Esc` to resume).
- **Full freeze & state preservation:** Freezes the countdown timer, goalkeeper motion, and moving blockers while preserving level, score, chances, aim, power, streak, and remaining time.
- **Auto-disable:** After all `5` pauses are used, the Pause button disables until a new game session starts (`Restart from Level 1` / `Play Again`).

## Continuous Cumulative Bonus System

- **Base time:** `3:00` (`180s`) per level.
- **Speed bonus:** Completing a level in `≤ 1:30` (`90s`) earns **`+1:00` (`60s`)** carried forward into the next level and every subsequent level (e.g., L1 in `1:20` → L2 gets `4:00`; L2 in `1:10` → L3 gets `5:00`; L3 in `2:00` → L4 keeps `5:00`).
- **Carryover protection:** Earned bonus time is never removed unless the game is restarted (`resetMatch()`).
- **Duplicate guard:** Each level can award its `+1:00` speed bonus only once per run (replaying a cleared level will never double-award).

## Three-Minute Level Timer

- **3:00 per level:** Every level starts with a drift-free `3:00` (`180s`) countdown driven by `performance.now()` delta tracking (`js/timer.js`).
- **Duplicate timer guard:** Calling `start()` while active is a safe no-op, ensuring only one timer interval ever exists.
- **Pause, resume & stop:** Automatically pauses inside menus, modals, and hidden browser tabs; stops immediately on level completion, victory, failure, or timeout.
- **Expiration handling:** Reaching `0:00` triggers **Time's Up!**, resets progress and timer, and restarts from Level 1. Displays amber warning at `≤ 0:30` and urgent coral pulse at `≤ 0:10`.

## Progressive Difficulty System

| Level | Stage | Difficulty | Keeper Speed | Challenge Complexity |
|---|---|---|---|---|
| 1 | Training Ground | Very Easy | `0.72×` | Open goal |
| 2 | Local Friendly | Easy | `0.84×` | Open goal |
| 3 | City Derby | Easy | `0.92×` | Faster patrol sway |
| 4 | Regional Cup | Medium | `1.04×` | 1 static blocker |
| 5 | National Qualifier | Medium | `1.12×` | 1 shifting blocker |
| 6 | Group Stage | Medium-Hard | `1.22×` | Blocker + keeper feint |
| 7 | Round of 16 | Hard | `1.32×` | Moving blocker |
| 8 | Quarter-Final | Very Hard | `1.44×` | Fast elevated sweeper |
| 9 | Semi-Final | Expert | `1.56×` | Expert sweeper + keeper feint |
| 10 | World Final | Master | `1.70×` | Double moving sweepers + keeper feint |

## 10-Level Campaign Progression

- **Levels 1 to 10:** *Training Ground*, *Local Friendly*, *City Derby*, *Regional Cup*, *National Qualifier*, *Group Stage*, *Round of 16*, *Quarter-Final*, *Semi-Final*, and *World Final* — with escalating goal targets, bonus timers, clear bonuses, and goalkeeper speed/read scaling.
- **Level introduction:** Dedicated intro card before each stage showing stage number, name, 10-level progress bar, target goals, 3 chances, bonus timer, and tactical tip (timer waits until **Kick Off!**).
- **Progress indicators:** 10-node campaign tracker displayed above the pitch, inside the level intro card, and inside the level completion modal.
- **Final victory screen:** Clearing Level 10 triggers a championship trophy screen with full campaign statistics (levels cleared, total goals, failed shots, accuracy, best streak, and final score) plus **Play Again (Level 1)** and **Main Menu** actions.

## Three-Chance System & Bonus Timer

- **Three attempts per level:** Every level starts with `3` chances displayed as glowing tokens on the pitch strip and `3/3` in the HUD.
- **Chance deduction:** Every unsuccessful shot (save or crossbar/post miss) deducts 1 chance; goals keep your remaining chances intact.
- **Bonus timer:** Each level counts down a bonus timer (`30s` on Level 1, tightening on higher levels), pausing automatically inside menus/modals and awarding `+10` points per remaining second on level clear.
- **Level progression & reset on failure:** Clearing the goal target advances to the next level with fresh chances and bonus time. Failing all three chances resets level progress, score, streaks, and bonus time and restarts from **Level 1**.

## Scoring & Level System

- **Goal & failed-shot detection:** Distinguishes clean goals, goalkeeper saves, and crossbar/post grazes (failed shots), triggering dedicated audio cues (`playGoal`, `playSave`, `playPost`).
- **Score & streak tracking:** Awards `+100` base per goal plus bonuses for corner placement (`+25`), top corner (`+50`), power strikes (`+25`), and consecutive goal streaks (`+25` per streak step up to `+100`). Persists all-time **Best Score** in `localStorage`.
- **Visual score updates:** Animated HUD pop animations, floating `+points` / `SAVED` / `CROSSBAR!` popup, live goal/failed/shots strip with shot-result pips, and streak badge.
- **Level completion:** Progressive levels (*Warm-Up*, *Qualifier*, *Quarter-Final*, *Semi-Final*, *Cup Final*, and endless *Legend Rounds*) with goal targets, shot limits, early fail detection, completion bonuses, and a full summary modal (**Next Level**, **Replay Level**, **Retry Level**, **Restart Match**, **Main Menu**).

## Goalkeeper Mechanics

- **Animations:** Ready-stance idle patrol sway, directional left/right horizontal dives, high leaps, low crouches, center saves, save celebration glow, and beaten stance (respecting `prefers-reduced-motion`).
- **Movement speeds:** Difficulty-driven profiles (`Easy`: Slow / 640ms dive, `Normal`: Medium / 460ms dive, `Hard`: Fast / 320ms dive) with tuned reaction delays, patrol speeds, read probabilities, and glove reach.
- **Collision, goal & save detection:** Computes the goalkeeper's live normalized hitbox against the ball's actual goal-line impact point (including power lift). Saves trigger a realistic rebound deflection, cyan impact burst, glove-parry sound, and `SAVED!` banner; goals trigger net shake, fanfare sound, `GOAL!` banner, and score bonuses for top-corner/high-power finishes.

## Football Shooting Mechanics

- **Football positioning:** Anchored on the penalty spot with a ground contact shadow that tracks horizontally and scales with height, resetting smoothly after each shot.
- **Shot direction:** Aim precisely anywhere inside the goal mouth (mouse click/drag or touch tap/drag), use `Left`/`Center`/`Right` buttons, or press `A`/`W`/`D` and Arrow keys — with a live curved SVG trajectory preview and target crosshair.
- **Shot power:** Control power (`25%–100%`) via the Shot Power meter slider, swipe/drag length from the pitch/ball, `Q`/`E` or `-`/`+` keys, or by **holding Shoot / `Space` / `Enter`** to charge.
- **Ball animation:** 60fps quadratic Bezier flight with perspective scaling, directional spin, fading motion trail, power-scaled kick audio, net-impact ring, and subtle net shake.

## Main Menu & Navigation

- **Start Game:** Enters the live stadium pitch with kickoff sound cue and focus management.
- **Instructions:** Dedicated modal detailing touch, mouse, and keyboard controls with Back and Start Game actions.
- **Settings:** Persistent preferences (`localStorage`) for Sound Effects toggle, Master Volume slider with Test Sound button, Difficulty (`Easy` / `Normal` / `Hard`), Key & Zone Hints toggle, and Reset Defaults.
- **Sound Controls:** Synced across the Main Menu, Settings modal, and gameplay HUD using a lightweight Web Audio synthesizer (`js/audio.js`).
- **Exit / Return:** HUD home, settings, and menu buttons return cleanly during gameplay (`Esc` clears target or returns to menu). Main Menu **Exit Game** supports window close where permitted and falls back gracefully in regular browser tabs (with optional Go Back when history exists).

## Game UI Design

- **Stadium backdrop:** Night sky, glowing floodlights with light beams, tiered grandstands with crowd texture, and LED perimeter boards.
- **Football field:** Perspective mowed grass pitch with crisp SVG markings (goal line, 18-yard box, 6-yard area, penalty arc, and penalty spot) plus a soccer ball ready for kickoff.
- **Goalpost & goalkeeper:** 3D-depth SVG goal frame with diamond net mesh, interactive target reticles (`Left`, `Center`, `Right`), and an animated goalkeeper ready stance.
- **Main menu & logo:** Custom SVG shield/ball crest logo, glowing gold **Play Match** CTA, **How to Play** modal, and synced **Sound** toggle.
- **Responsive HUD:** Compact top bar with home/logo button, Level/Score/Shots stats, device/input badges, sound toggle, and menu button.

## Responsive Multi-Device Support

- **Target devices:** Windows desktop, Windows laptop, Android smartphones, and Android tablets.
- **Orientations:** Dedicated responsive layouts for both portrait and landscape (including compact short-height phone landscape).
- **Input methods:** Unified Pointer Events for mouse and touchscreen (tap and swipe) plus full keyboard controls (`A`/`←`, `W`/`↑`, `D`/`→`, `Space`/`Enter`, `Esc`).
- **Touch targets:** Minimum 48px buttons on desktop/laptop and 52–54px on touch devices.
- **Scroll prevention:** Dynamic viewport sizing (`100dvh`), safe-area insets, `overscroll-behavior: none`, `touch-action` rules, and keyboard/wheel/touchmove scroll guards during active gameplay.

## Getting Started

Open `index.html` directly in a web browser, or serve the folder with any local static server (for example, Live Server in VS Code or `python -m http.server`).

## Status

Initial project structure created and ready for gameplay implementation.
