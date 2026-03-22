# CLAUDE.md - UIPro GUI

## Project Overview
Local web-based GUI wrapping the UI UX Pro Max skill's design system generator. Form input -> formatted design system output ready for Claude Code. No cloud, no auth, Windows-first.

## Tech Stack
- **Runtime:** Node.js + Express
- **Frontend:** Vanilla HTML/CSS/JS in a single `public/index.html` (no build step, no bundler)
- **Python bridge:** `child_process.spawn()` calling the uipro skill's `scripts/search.py`
- **Process manager:** PM2
- **Port:** 3458
- **Config:** `config.json` (flat file in app root, gitignored)

## Commands
```bash
npm install          # Install dependencies
npm start            # Start server directly
pm2 start ecosystem.config.js   # Start via PM2
start.bat            # Windows PM2 launcher
```

## File Structure
```
uipro-gui/
├── server.js          # Express server + Python bridge + SSE endpoint
├── public/
│   └── index.html     # Full UI (single file)
├── config.json        # Auto-created on first launch (gitignored)
├── ecosystem.config.js
├── start.bat
├── package.json
└── README.md
```

## Key Conventions
- All path handling uses `path.join()` — never string concatenation (Windows backslash safety)
- SSE endpoint: `GET /api/generate` with form values as query params
- Python detection order: config override -> `python` -> `python3`
- CSS variables for theming (light/dark via class on `<body>`)
- No frontend build tools or bundlers — everything in `public/index.html`
- `config.json` is auto-created on first launch; gitignored

## API Endpoints
- `GET /` — serves the UI
- `GET /api/generate` — SSE stream; runs Python script, streams stdout, sends `event: done` on exit
- `GET /api/config` — returns current config
- `POST /api/config` — updates config.json
- `GET /api/detect-python` — auto-detect Python executable

## Python Bridge
```
python {skill-path}/scripts/search.py "{business-type} {style-keywords}" --design-system -p "{business-name}" [-f markdown] [--persist]
```
