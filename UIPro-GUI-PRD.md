# PRD: UI UX Pro Max GUI
**Project:** uipro-gui  
**Owner:** Axly's Customs  
**Version:** 1.0  
**Status:** Ready for Claude Code

---

## Overview

A local web-based GUI that wraps the UI UX Pro Max skill's design system generator. Instead of crafting long CLI commands, the user fills out a simple form, clicks Generate, and gets a fully-formatted design system output ready to paste directly into a Claude Code session. Optional one-click persist writes a `MASTER.md` into any project folder on disk.

This is a local-only tool. No cloud, no accounts, no auth. Windows-first.

---

## Problem Statement

The UI UX Pro Max skill's core value (the design system generator) is locked behind a Python CLI command that's verbose and easy to get wrong. The goal is to eliminate that friction entirely — form in, formatted output out, done.

---

## Tech Stack

- **Runtime:** Node.js
- **Server:** Express
- **Frontend:** Vanilla HTML + CSS + JS (single `index.html` — no build step)
- **Python bridge:** Node `child_process.spawn()` calling the local Python script
- **Process manager:** PM2
- **Port:** 3458
- **Config storage:** `config.json` (flat file, lives in app root)

> **Windows note:** The Python bridge must try `python` before `python3` and surface a clear error if neither resolves. Do not assume `python3` is in PATH on Windows.

---

## Core Features

### 1. Design System Generator (Primary Screen)

The main form. All fields except Business Name and Business Type are optional.

| Field | Type | Notes |
|---|---|---|
| Business Name | Text input | Used as `-p` label in output |
| Business Type | Text input with suggestions | Free-text; suggestions pulled from a hardcoded list of common types |
| Style Keywords | Text input | Optional extra context ("luxury, minimal, dark") |
| Output Format | Toggle: ASCII / Markdown | Maps to `--design-system` vs `-f markdown` |
| Persist to Project | Toggle on/off | When on, reveals project path selector |
| Project Path | Directory path input | Shown only when Persist is on; points to client project root |

**Generate button** runs the Python script via Node `child_process.spawn()` and streams output into the Output Panel below.

---

### 2. Output Panel

Live-streaming result display that appears below the form once Generate is clicked.

- Renders the ASCII or Markdown output as-is in a `<pre>` block with a monospace font
- **"Copy for Claude Code"** button: copies the output wrapped in a short context block:

```
[Paste this into your Claude Code session before building]

=== DESIGN SYSTEM: {Business Name} ===
{full output}
===================================
```

- **"Copy Raw"** button: copies the plain output with no wrapper
- **"Save as .md"** button: downloads the output as `{business-name}-design-system.md`
- If Persist was toggled on, a confirmation line shows: `✓ Saved to {project-path}/design-system/MASTER.md`

---

### 3. Settings Panel

Accessible via a gear icon. Persists to `config.json`.

| Setting | Purpose |
|---|---|
| Skill Path | Full path to the installed uipro skill folder (e.g., `C:\Projects\client1\.claude\skills\ui-ux-pro-max`) |
| Default Project Root | Optional base folder; pre-fills the project path picker |
| Python Executable | Auto-detected on first launch; overridable if needed |
| Theme | Light / Dark |

On first launch with no `config.json`, the app shows a one-time setup prompt asking for the skill path before anything else.

---

### 4. Business Type Suggestions

The Business Type field has a simple suggestion dropdown (not a locked select — still free text). Suggestions are hardcoded from the most common categories in the uipro database:

**Services:** Beauty/Spa, Restaurant, Hotel, Legal, Home Services, Plumbing, HVAC, Dental, Medical Clinic, Veterinary, Auto Repair, Cleaning Service, Landscaping, Photography, Real Estate

**Tech/SaaS:** SaaS, B2B Service, Developer Tool, AI Platform, Cybersecurity

**E-commerce:** General E-commerce, Specialty Retail, Food Delivery

**Other:** Portfolio, Agency, Nonprofit, Church/Religious, Fitness/Gym, Education

User can type anything — the suggestions are just a convenience, not a constraint.

---

## UI Layout

```
┌─────────────────────────────────────────────────────┐
│  ⚙  UI UX Pro Max                           [gear]  │
├─────────────────────────────────────────────────────┤
│                                                     │
│  Business Name   [________________________]         │
│                                                     │
│  Business Type   [________________________]         │
│                  ↳ suggestion dropdown              │
│                                                     │
│  Style Keywords  [________________________]         │
│                  (optional: luxury, dark, playful)  │
│                                                     │
│  Output Format   [ASCII] [Markdown]                 │
│                                                     │
│  Persist to Project  [ toggle ]                     │
│  Project Path    [________________________] [Browse] │
│                                                     │
│  [  GENERATE DESIGN SYSTEM  ]                       │
│                                                     │
├─────────────────────────────────────────────────────┤
│  OUTPUT                                             │
│  ┌───────────────────────────────────────────────┐  │
│  │  (streaming result appears here)              │  │
│  └───────────────────────────────────────────────┘  │
│  [Copy for Claude Code]  [Copy Raw]  [Save .md]     │
│                                                     │
└─────────────────────────────────────────────────────┘
```

Clean, single-column layout. Dark/light theme via CSS variables. No tabs, no navigation — everything on one screen.

---

## Python Bridge Logic

The Node server constructs and runs the Python command based on form values:

```
python {skill-path}/scripts/search.py "{business-type} {style-keywords}" --design-system -p "{business-name}" [-f markdown] [--persist]
```

**Python detection order (Windows-safe):**
1. Check `config.json` for overridden executable path
2. Try `python --version` (Windows default)
3. Try `python3 --version` (Mac/Linux)
4. If both fail, surface a clear setup error with fix instructions

Output is streamed back to the browser via Server-Sent Events (SSE) so the user sees it populate in real time rather than waiting for the full result.

If persist is enabled, the `--persist` flag is added and the script writes to `{project-path}/design-system/MASTER.md`. The Node server confirms the file exists after the script exits and reports success/failure in the UI.

---

## Error Handling

| Error | User-Facing Message |
|---|---|
| Python not found | "Python not found. Check Settings → Python Executable and point it to your Python install." |
| Skill path not set | "Skill path not configured. Open Settings and set the path to your uipro skill folder." |
| Skill path invalid | "Script not found at {path}. Make sure you've run `uipro init --ai claude` in a project first." |
| Script exits non-zero | Show raw stderr output in red below the output panel |
| Persist write fails | "Could not write to {path}. Check that the folder exists and you have write access." |

---

## PM2 Integration

Include a `start.bat` in the project root:

```bat
@echo off
pm2 start server.js --name uipro-gui --watch
pm2 save
```

And an `ecosystem.config.js` for PM2:

```js
module.exports = {
  apps: [{
    name: 'uipro-gui',
    script: 'server.js',
    watch: false,
    env: { PORT: 3458, NODE_ENV: 'production' }
  }]
}
```

---

## File Structure

```
uipro-gui/
├── server.js          # Express server + Python bridge + SSE endpoint
├── public/
│   └── index.html     # Full UI — single file, no build step
├── config.json        # Auto-created on first launch (gitignored)
├── ecosystem.config.js
├── start.bat
├── package.json
└── README.md
```

---

## Out of Scope (v1.0)

- Multi-project management / project list UI (use file system for now)
- Page-level override generation (`--page` flag) — add in v1.1 if needed
- Domain-specific search mode (styles, typography, charts as separate lookups)
- Any cloud sync or sharing
- Electron wrapper (local web app is sufficient)

---

## Success Criteria

- User can go from blank form to clipboard-ready design system output in under 30 seconds
- Works on Windows with standard Python install (no `python3` requirement)
- Persist correctly writes `MASTER.md` to any project folder the user points at
- No setup beyond `npm install`, configuring the skill path in Settings, and running via PM2

---

## Notes for Claude Code

- Do not use any frontend build tools or bundlers. The entire UI lives in `public/index.html`.
- CSS variables for theming — light and dark both defined in `:root`, toggled via a class on `<body>`.
- The `config.json` path handling must use `path.join` consistently — never string concat — to avoid Windows backslash issues.
- SSE endpoint: `GET /api/generate` with form values as query params. Stream chunks as they come from the Python process stdout. Send a final `event: done` when the process exits.
- Browse button for project path: use a simple `<input type="text">` — Electron-style native file dialogs aren't available in a browser app. User types or pastes the path.
