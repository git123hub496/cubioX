import { app, BrowserWindow, ipcMain, screen } from 'electron';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Raspberry Pi GPU & kiosk hardware acceleration flags
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-webgl');
app.commandLine.appendSwitch('enable-accelerated-2d-canvas');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('disable-features', 'OverscrollHistoryNavigation');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.wav': 'audio/wav',
};

let mainWindow = null;
let staticServer = null;

function runCmd(cmd, args) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: 5000 }, (err) => {
      resolve(!err);
    });
  });
}

function clampPercent(value, min = 0, max = 100) {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.round(Math.max(min, Math.min(max, num)));
}

function resolveWindowIcon() {
  const candidates = [
    path.join(__dirname, 'public', 'cubiox-icon.png'),
    path.join(__dirname, 'dist', 'cubiox-icon.png'),
    path.join(__dirname, 'public', 'pwa-512x512.png'),
    path.join(__dirname, 'public', 'cubiox-icon.svg'),
  ];
  return candidates.find((p) => fs.existsSync(p));
}

function startDistServer(distDir) {
  return new Promise((resolve, reject) => {
    const resolvedRoot = path.resolve(distDir);
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent(String(req.url || '/').split('?')[0]);
      const safeRel = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(resolvedRoot, safeRel === '/' ? 'index.html' : safeRel);

      if (!filePath.startsWith(resolvedRoot)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(resolvedRoot, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
      });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        resolve({ server, url: `http://127.0.0.1:${addr.port}` });
      } else {
        reject(new Error('Failed to bind local CubioX server'));
      }
    });
  });
}

function registerSystemIpcHandlers() {
  ipcMain.handle('cubiox:getSystemInfo', () => ({
    platform: process.platform,
    arch: process.arch,
    electron: process.versions.electron,
  }));

  ipcMain.handle('cubiox:setVolume', async (_event, rawPercent) => {
    const pct = clampPercent(rawPercent, 0, 100);
    if (pct === null) return false;
    if (process.platform !== 'linux') return false;
    const okPulse = await runCmd('pactl', ['set-sink-volume', '@DEFAULT_SINK@', `${pct}%`]);
    if (okPulse) return true;
    return runCmd('amixer', ['sset', 'Master', `${pct}%`]);
  });

  ipcMain.handle('cubiox:setBrightness', async (_event, rawPercent) => {
    const pct = clampPercent(rawPercent, 20, 100);
    if (pct === null) return false;
    if (process.platform !== 'linux') return false;
    const okCtl = await runCmd('brightnessctl', ['set', `${pct}%`]);
    if (okCtl) return true;
    // Fallback for Raspberry Pi official touchscreen backlight sysfs
    const blPath = '/sys/class/backlight/rpi_backlight/brightness';
    try {
      if (fs.existsSync(blPath)) {
        const hwVal = Math.round((pct / 100) * 255);
        fs.writeFileSync(blPath, String(hwVal));
        return true;
      }
    } catch {}
    return false;
  });

  ipcMain.handle('cubiox:setWifi', async (_event, enabled) => {
    if (process.platform !== 'linux') return false;
    return runCmd('nmcli', ['radio', 'wifi', enabled ? 'on' : 'off']);
  });

  ipcMain.handle('cubiox:setBluetooth', async (_event, enabled) => {
    if (process.platform !== 'linux') return false;
    return runCmd('rfkill', [enabled ? 'unblock' : 'block', 'bluetooth']);
  });

  ipcMain.handle('cubiox:power', async (_event, action) => {
    if (
      action !== 'shutdown' &&
      action !== 'reboot' &&
      action !== 'sleep' &&
      action !== 'quit'
    ) {
      return false;
    }
    if (action === 'quit') {
      setTimeout(() => app.quit(), 120);
      return true;
    }
    if (process.platform !== 'linux') return false;
    if (action === 'sleep') {
      const okX11 = await runCmd('xset', ['dpms', 'force', 'off']);
      if (okX11) return true;
      const okWayland = await runCmd('wlopm', ['--off', '*']);
      if (okWayland) return true;
      return runCmd('vcgencmd', ['display_power', '0']);
    }
    if (action === 'reboot') {
      const ok = await runCmd('systemctl', ['reboot']);
      if (ok) return true;
      const okSudo = await runCmd('sudo', ['-n', 'systemctl', 'reboot']);
      if (okSudo) return true;
      return runCmd('sudo', ['-n', 'reboot']);
    }
    const ok = await runCmd('systemctl', ['poweroff']);
    if (ok) return true;
    const okSudo = await runCmd('sudo', ['-n', 'systemctl', 'poweroff']);
    if (okSudo) return true;
    return runCmd('sudo', ['-n', 'poweroff']);
  });
}

async function createWindow() {
  const display = screen.getPrimaryDisplay();
  const { width, height } = display.size;
  const iconPath = resolveWindowIcon();

  mainWindow = new BrowserWindow({
    title: 'CubioX',
    width,
    height,
    kiosk: true,
    fullscreen: true,
    frame: false,
    autoHideMenuBar: true,
    backgroundColor: '#111113',
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, 'electron-preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  const externalUrl = process.env.CUBIOX_URL;
  if (externalUrl) {
    await mainWindow.loadURL(externalUrl);
  } else {
    const distDir = path.join(__dirname, 'dist');
    if (fs.existsSync(path.join(distDir, 'index.html'))) {
      const started = await startDistServer(distDir);
      staticServer = started.server;
      await mainWindow.loadURL(started.url);
    } else {
      await mainWindow.loadURL('http://127.0.0.1:3000');
    }
  }

  // Keep kiosk navigation clean: allow Ctrl+Shift+Q / Alt+F4 to quit if needed
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      mainWindow?.setFullScreen(!mainWindow.isFullScreen());
      event.preventDefault();
    }
    if (input.type === 'keyDown' && input.control && input.shift && input.key.toLowerCase() === 'q') {
      app.quit();
      event.preventDefault();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  registerSystemIpcHandlers();
  await createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (staticServer) {
    staticServer.close();
    staticServer = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
