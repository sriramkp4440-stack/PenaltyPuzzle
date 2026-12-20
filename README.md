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
