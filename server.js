const express = require('express');
const { spawn, execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3458;
const CONFIG_PATH = path.join(__dirname, 'config.json');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- Config helpers ---

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function writeConfig(config) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf8');
}

// --- Python detection ---

function detectPython() {
  const config = readConfig();
  if (config.pythonExecutable) {
    try {
      execSync(`"${config.pythonExecutable}" --version`, { stdio: 'pipe' });
      return config.pythonExecutable;
    } catch { /* fall through */ }
  }
  for (const cmd of ['python', 'python3']) {
    try {
      execSync(`${cmd} --version`, { stdio: 'pipe' });
      return cmd;
    } catch { /* try next */ }
  }
  return null;
}

// --- API: Config ---

app.get('/api/config', (req, res) => {
  res.json(readConfig());
});

app.post('/api/config', (req, res) => {
  const current = readConfig();
  const updated = { ...current, ...req.body };
  writeConfig(updated);
  res.json(updated);
});

// --- API: Detect Python ---

app.get('/api/detect-python', (req, res) => {
  const python = detectPython();
  if (python) {
    res.json({ found: true, executable: python });
  } else {
    res.json({ found: false, executable: null });
  }
});

// --- API: Generate (SSE) ---

app.get('/api/generate', (req, res) => {
  const { businessName, businessType, styleKeywords, outputFormat, persist, projectPath } = req.query;

  // Validate required fields
  if (!businessName || !businessType) {
    res.writeHead(400, { 'Content-Type': 'text/event-stream' });
    res.write('data: ERROR: Business Name and Business Type are required.\n\n');
    res.write('event: done\ndata: \n\n');
    return res.end();
  }

  const config = readConfig();

  // Validate skill path
  if (!config.skillPath) {
    res.writeHead(400, { 'Content-Type': 'text/event-stream' });
    res.write('data: ERROR: Skill path not configured. Open Settings and set the path to your uipro skill folder.\n\n');
    res.write('event: done\ndata: \n\n');
    return res.end();
  }

  const scriptPath = path.join(config.skillPath, 'scripts', 'search.py');
  if (!fs.existsSync(scriptPath)) {
    res.writeHead(400, { 'Content-Type': 'text/event-stream' });
    res.write(`data: ERROR: Script not found at ${scriptPath}. Make sure you've run \`uipro init --ai claude\` in a project first.\n\n`);
    res.write('event: done\ndata: \n\n');
    return res.end();
  }

  // Detect Python
  const python = detectPython();
  if (!python) {
    res.writeHead(400, { 'Content-Type': 'text/event-stream' });
    res.write('data: ERROR: Python not found. Check Settings > Python Executable and point it to your Python install.\n\n');
    res.write('event: done\ndata: \n\n');
    return res.end();
  }

  // Build command args
  const searchQuery = [businessType, styleKeywords].filter(Boolean).join(' ');
  const args = [scriptPath, searchQuery, '--design-system', '-p', businessName];

  if (outputFormat === 'markdown') {
    args.push('-f', 'markdown');
  }

  if (persist === 'true' && projectPath) {
    args.push('--persist', '--output-dir', projectPath);
  }

  // Set up SSE
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
  });

  const proc = spawn(python, args, {
    cwd: path.join(config.skillPath, 'scripts'),
    env: { ...process.env, PYTHONUNBUFFERED: '1' },
  });

  let stderrBuffer = '';

  proc.stdout.on('data', (chunk) => {
    const lines = chunk.toString().split('\n');
    for (const line of lines) {
      res.write(`data: ${line}\n\n`);
    }
  });

  proc.stderr.on('data', (chunk) => {
    stderrBuffer += chunk.toString();
  });

  proc.on('close', (code) => {
    if (code !== 0 && stderrBuffer) {
      res.write(`data: \n\n`);
      res.write(`data: STDERR: ${stderrBuffer.replace(/\n/g, ' ')}\n\n`);
    }

    // Handle persist confirmation
    if (persist === 'true' && projectPath && code === 0) {
      const projectSlug = businessName.toLowerCase().replace(/\s+/g, '-');
      const masterPath = path.join(projectPath, 'design-system', projectSlug, 'MASTER.md');
      if (fs.existsSync(masterPath)) {
        res.write(`data: \n\ndata: PERSIST_OK: Saved to ${masterPath}\n\n`);
      } else {
        res.write(`data: \n\ndata: PERSIST_FAIL: Could not write to ${masterPath}. Check that the folder exists and you have write access.\n\n`);
      }
    }

    res.write('event: done\ndata: \n\n');
    res.end();
  });

  proc.on('error', (err) => {
    res.write(`data: ERROR: Failed to start Python process: ${err.message}\n\n`);
    res.write('event: done\ndata: \n\n');
    res.end();
  });

  // Clean up if client disconnects
  req.on('close', () => {
    proc.kill();
  });
});

// --- Start server ---

app.listen(PORT, () => {
  console.log(`UIPro GUI running at http://localhost:${PORT}`);
});
