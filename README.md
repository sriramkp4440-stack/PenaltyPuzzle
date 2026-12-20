# Penalty Puzzle

A web-based penalty shootout puzzle game built with HTML, CSS, and JavaScript.

## Project Structure

```text
PenaltyPuzzle/
├── index.html          # Main HTML entry point
├── css/
│   └── style.css       # Game styling and layout
├── js/
│   └── main.js         # Core JavaScript entry point
├── assets/
│   ├── images/         # Sprites, backgrounds, and UI graphics
│   └── sounds/         # Sound effects and audio clips
├── .gitignore          # Ignored local/editor files
└── README.md           # Project documentation
```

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
