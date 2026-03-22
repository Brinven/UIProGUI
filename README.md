# UIPro GUI

Local web-based GUI for the UI UX Pro Max design system generator. Fill out a form, click Generate, get a formatted design system ready to paste into Claude Code.

## Setup

```bash
npm install
```

## Run

**Direct:**
```bash
npm start
```

**Via PM2:**
```bash
# Windows
start.bat

# Or manually
pm2 start ecosystem.config.js
```

Open [http://localhost:3458](http://localhost:3458)

## First Launch

On first launch, the app prompts for the path to your installed UI UX Pro Max skill folder (e.g., `C:\Projects\client1\.claude\skills\ui-ux-pro-max`).

## Requirements

- Node.js
- Python (the skill's `search.py` script requires it)
- PM2 (optional, for process management)
