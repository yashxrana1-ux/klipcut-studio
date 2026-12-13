const { app, BrowserWindow, shell, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { spawn } = require('node:child_process');
const pkg = require('../package.json');

let backendProcess = null;
let mainWindow = null;

function compareSemver(a, b) {
  const pa = String(a).replace(/^v/, '').split('.').map(Number);
  const pb = String(b).replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function getPublishRepo() {
  const pub = pkg.build?.publish?.[0] || pkg.build?.publish;
  if (pub?.owner && pub?.repo) return `${pub.owner}/${pub.repo}`;
  return '';
}

function startBackend() {
  return new Promise((resolve) => {
    const serverEntry = path.join(__dirname, '..', 'server', 'index.js');
    const distDir = path.join(__dirname, '..', 'dist');
    const dataDir = app.getPath('userData');

    backendProcess = spawn(process.execPath, [serverEntry], {
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: '1',
        KLIPCUT_PORT: '0',
        KLIPCUT_DATA_DIR: dataDir,
        KLIPCUT_DIST_DIR: distDir,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    let resolved = false;
    backendProcess.stdout.on('data', (chunk) => {
      const text = chunk.toString();
      const match = text.match(/KLIPCUT_READY:(\d+)/);
      if (match && !resolved) {
        resolved = true;
        resolve(Number(match[1]));
      }
    });

    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve(5174);
      }
    }, 2500);
  });
}

function createWindow(port) {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: '#050505',
    title: `KlipCut Studio v${pkg.version} — AI Viral Video Clipper`,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (
      url.startsWith('https://accounts.google.com') ||
      url.startsWith('https://www.dropbox.com') ||
      url.startsWith('https://www.facebook.com')
    ) {
      return { action: 'allow' };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadURL(`http://127.0.0.1:${port}`);
  }
}

// IPC: Check GitHub Releases for newer version
ipcMain.handle('klipcut:check-update', async (_event, overrideRepo) => {
  const repo = (overrideRepo || getPublishRepo() || '').trim();
  if (!repo || repo.includes('YOUR_GITHUB_USERNAME')) {
    return {
      ok: false,
      currentVersion: pkg.version,
      message: 'Set your GitHub repo (owner/repo) in package.json build.publish.',
    };
  }
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { 'User-Agent': 'KlipCut-Studio-Updater' },
    });
    if (!res.ok) {
      return { ok: false, currentVersion: pkg.version, message: `GitHub Releases HTTP ${res.status}` };
    }
    const release = await res.json();
    const latestVersion = String(release.tag_name || '').replace(/^v/, '');
    const exeAsset = (release.assets || []).find((a) => a.name.toLowerCase().endsWith('.exe'));

    const hasUpdate = latestVersion && compareSemver(latestVersion, pkg.version) > 0 && Boolean(exeAsset);
    return {
      ok: true,
      currentVersion: pkg.version,
      latestVersion: latestVersion || pkg.version,
      hasUpdate,
      downloadUrl: exeAsset?.browser_download_url || '',
      releaseNotes: release.body || '',
    };
  } catch (err) {
    return { ok: false, currentVersion: pkg.version, message: err.message };
  }
});

// IPC: Download new .exe installer with progress and launch it automatically
ipcMain.handle('klipcut:install-update', async (_event, downloadUrl) => {
  if (!downloadUrl) throw new Error('Missing update download URL');
  const res = await fetch(downloadUrl, { headers: { 'User-Agent': 'KlipCut-Studio-Updater' } });
  if (!res.ok) throw new Error(`Download failed (${res.status})`);

  const total = Number(res.headers.get('content-length') || 0);
  const reader = res.body.getReader();
  const chunks = [];
  let received = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    if (mainWindow && total > 0) {
      mainWindow.webContents.send('klipcut:update-progress', Math.round((received / total) * 100));
    }
  }

  const outPath = path.join(app.getPath('temp'), `KlipCut-Update-${Date.now()}.exe`);
  fs.writeFileSync(outPath, Buffer.concat(chunks));

  // Launch NSIS installer silently (/S) and exit current app so files can be replaced
  const installer = spawn(outPath, ['/S'], { detached: true, stdio: 'ignore' });
  installer.unref();
  setTimeout(() => app.quit(), 400);
  return { ok: true };
});

app.whenReady().then(async () => {
  const port = await startBackend();
  createWindow(port);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow(port);
  });
});

app.on('window-all-closed', () => {
  if (backendProcess) {
    backendProcess.kill();
    backendProcess = null;
  }
  if (process.platform !== 'darwin') app.quit();
});
