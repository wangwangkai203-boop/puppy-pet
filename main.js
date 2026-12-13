const { app, BrowserWindow, ipcMain, Menu, screen, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const { execFile } = require('child_process');

// Single-instance guard so double-clicking shortcut won't spawn duplicate puppies
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.exit(0);
}

const MIN_SIZE = 200;
const MAX_SIZE = 540;
const DEFAULT_SIZE = 320;

const SIZE_PRESETS = [
  { label: '迷你 (240px)', size: 240 },
  { label: '小号 (280px)', size: 280 },
  { label: '标准 (320px)', size: 320 },
  { label: '大号 (400px)', size: 400 },
  { label: '超大 (480px)', size: 480 },
];

let mainWindow = null;
let isIgnoringMouse = true;
let isInteractiveLocked = false;
let cursorWatcher = null;
let cachedFileeExecutable = null;
let saveConfigTimer = null;

// Persisted user preferences
let config = {
  size: DEFAULT_SIZE,
  x: null,
  y: null,
  alwaysOnTop: true,
  autoWander: true,
};

function getConfigPath() {
  return path.join(app.getPath('userData'), 'puppy-pet-config.json');
}

function loadConfig() {
  try {
    const raw = fs.readFileSync(getConfigPath(), 'utf8');
    const parsed = JSON.parse(raw);
    if (typeof parsed.size === 'number') {
      config.size = Math.max(MIN_SIZE, Math.min(MAX_SIZE, Math.round(parsed.size)));
    }
    if (typeof parsed.x === 'number' && Number.isFinite(parsed.x)) config.x = Math.round(parsed.x);
    if (typeof parsed.y === 'number' && Number.isFinite(parsed.y)) config.y = Math.round(parsed.y);
    if (typeof parsed.alwaysOnTop === 'boolean') config.alwaysOnTop = parsed.alwaysOnTop;
    if (typeof parsed.autoWander === 'boolean') config.autoWander = parsed.autoWander;
  } catch {
    // First launch or unreadable config -> keep defaults
  }
}

function scheduleSaveConfig() {
  if (saveConfigTimer) clearTimeout(saveConfigTimer);
  saveConfigTimer = setTimeout(() => {
    try {
      fs.writeFileSync(getConfigPath(), JSON.stringify(config, null, 2), 'utf8');
    } catch {
      // Ignore write failures
    }
  }, 250);
}

function clampWindowPosition(x, y, size) {
  const displays = screen.getAllDisplays();
  if (!displays.length) return { x, y };
  // Ensure at least part of the puppy stays reachable on some display
  const onAnyDisplay = displays.some(({ workArea: wa }) => (
    x + size > wa.x + 40 &&
    x < wa.x + wa.width - 40 &&
    y + size > wa.y + 40 &&
    y < wa.y + wa.height - 40
  ));
  if (onAnyDisplay) return { x, y };
  const wa = screen.getPrimaryDisplay().workArea;
  return {
    x: Math.round(wa.x + wa.width - size - 28),
    y: Math.round(wa.y + wa.height - size - 16),
  };
}

// ---------------------------------------------------------------------------
// Safe & Fast Filee CLI Resolution + In-Memory Format Cache
// ---------------------------------------------------------------------------
const formatsCache = new Map();

// Instant zero-wait built-in format tables (exact built-in Filee conversions)
// Eliminates the ~570ms .NET CoreCLR startup wait when dropping everyday files!
const INSTANT_IMAGE_OUT = ['jpg', 'png', 'webp', 'pdf', 'gif', 'ico', 'avif', 'heic', 'bmp', 'tiff', 'svg', 'docx', 'txt', 'mp4'];
const INSTANT_VIDEO_OUT = ['mp4', 'gif', 'webm', 'mov', 'mkv', 'mp3', 'wav', 'aac', 'm4a', 'png', 'jpg', 'webp'];
const INSTANT_AUDIO_OUT = ['mp3', 'wav', 'flac', 'aac', 'm4a', 'ogg', 'opus', 'wma', 'aiff'];
const INSTANT_DOC_OUT = ['pdf', 'docx', 'txt', 'md', 'html', 'epub', 'png', 'jpg', 'webp'];

const INSTANT_FORMAT_GROUPS = [
  { exts: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tiff', 'tif', 'gif', 'heic', 'heif', 'avif', 'ico', 'psd', 'tga', 'qoi', 'jxl'], outs: INSTANT_IMAGE_OUT },
  { exts: ['svg'], outs: ['png', 'jpg', 'webp', 'pdf', 'ico', 'gif', 'bmp', 'tiff'] },
  { exts: ['pdf'], outs: ['png', 'jpg', 'webp', 'docx', 'pptx', 'txt', 'md', 'html', 'epub', 'gif', 'mp4', 'mp3'] },
  { exts: ['docx', 'docm', 'txt', 'md', 'html', 'htm', 'epub', 'pptx'], outs: INSTANT_DOC_OUT },
  { exts: ['mp4', 'mov', 'mkv', 'webm', 'avi', 'wmv', 'flv', 'm4v', 'ts', '3gp'], outs: INSTANT_VIDEO_OUT },
  { exts: ['mp3', 'wav', 'flac', 'aac', 'm4a', 'ogg', 'opus', 'wma', 'aiff'], outs: INSTANT_AUDIO_OUT },
];

function getInstantFormatsForExt(ext) {
  for (const group of INSTANT_FORMAT_GROUPS) {
    if (group.exts.includes(ext)) {
      const normalizedSelf = ext === 'jpeg' ? 'jpg' : ext;
      return group.outs.filter((fmt) => fmt !== ext && fmt !== normalizedSelf);
    }
  }
  return null;
}

function resolveFileeExecutable() {
  if (cachedFileeExecutable && fs.existsSync(cachedFileeExecutable)) {
    return cachedFileeExecutable;
  }

  const candidates = [];

  // 1. Bundled portable offline conversion engine (highest priority for shared standalone builds!)
  if (process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, 'engine', 'filee-cli.exe'));
  }
  candidates.push(path.join(path.dirname(process.execPath), 'resources', 'engine', 'filee-cli.exe'));
  candidates.push(path.join(__dirname, 'engine', 'filee-cli.exe'));

  // 2. Fallback to system-installed Filee
  if (process.env.ProgramFiles) {
    candidates.push(path.join(process.env.ProgramFiles, 'Filee', 'filee-cli.exe'));
  }
  if (process.env['ProgramFiles(x86)']) {
    candidates.push(path.join(process.env['ProgramFiles(x86)'], 'Filee', 'filee-cli.exe'));
  }
  if (process.env.LOCALAPPDATA) {
    candidates.push(path.join(process.env.LOCALAPPDATA, 'Programs', 'Filee', 'filee-cli.exe'));
  }

  const pathEnv = process.env.PATH || '';
  for (const rawDir of pathEnv.split(path.delimiter)) {
    const dir = rawDir.trim().replace(/^"(.*)"$/, '$1');
    if (!dir) continue;
    candidates.push(path.join(dir, 'filee-cli.exe'));
    const cmdWrapper = path.join(dir, 'filee.cmd');
    if (fs.existsSync(cmdWrapper)) {
      candidates.push(path.resolve(dir, '..', 'filee-cli.exe'));
    }
  }

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        cachedFileeExecutable = candidate;
        return candidate;
      }
    } catch {
      // Ignore permission errors
    }
  }

  return null;
}

function runFilee(args, timeoutMs = 120000) {
  return new Promise((resolve, reject) => {
    const exe = resolveFileeExecutable();
    if (!exe) {
      reject(new Error('未找到离线转换引擎，请确认程序目录完整（resources\\engine）。'));
      return;
    }

    execFile(
      exe,
      args,
      {
        cwd: path.dirname(exe),
        windowsHide: true,
        timeout: timeoutMs,
        maxBuffer: 8 * 1024 * 1024,
        encoding: 'utf8',
      },
      (error, stdout, stderr) => {
        resolve({
          exitCode: error && typeof error.code === 'number' ? error.code : (error ? 1 : 0),
          error,
          stdout: (stdout || '').trim(),
          stderr: (stderr || '').trim(),
        });
      },
    );
  });
}

const PRIORITY_FORMATS = [
  'jpg', 'png', 'webp', 'pdf', 'gif', 'svg', 'ico', 'avif', 'heic', 'bmp', 'tiff',
  'docx', 'txt', 'md', 'html', 'epub', 'pptx',
  'mp4', 'mov', 'webm', 'mkv', 'mp3', 'wav', 'flac', 'aac', 'm4a', 'ogg',
  'srt', 'vtt', 'ass',
];

function parseFormatsOutput(stdout, sourceExt) {
  const lines = stdout.split(/\r?\n/);
  const ready = [];
  const optional = [];
  let section = 'ready';

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (/with optional engines/i.test(line)) {
      section = 'optional';
      continue;
    }
    if (/converts to:/i.test(line)) {
      section = 'ready';
      continue;
    }
    // Skip explanatory status lines like "(nothing with the engines installed now)"
    if (line.startsWith('(') || /nothing with|no engines|not supported/i.test(line)) {
      continue;
    }

    const tokens = line
      .split(/[,\s]+/)
      .map((t) => t.trim().toLowerCase().replace(/^\./, ''))
      .filter((t) => /^[a-z0-9]{1,12}$/.test(t) && t !== sourceExt);

    const target = section === 'optional' ? optional : ready;
    for (const token of tokens) {
      if (!target.includes(token)) {
        target.push(token);
      }
    }
  }

  ready.sort((a, b) => {
    const ia = PRIORITY_FORMATS.indexOf(a);
    const ib = PRIORITY_FORMATS.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return 0;
  });

  return { ready, optional };
}

async function queryAndCacheFormats(ext) {
  const res = await runFilee(['formats', ext], 15000);
  if (res.exitCode !== 0) {
    const msg = res.stderr || res.stdout || `不支持的格式 .${ext}`;
    return { ok: false, error: msg };
  }
  const { ready } = parseFormatsOutput(res.stdout, ext);
  if (ready.length === 0) {
    return { ok: false, error: `暂不支持直接离线转换 .${ext} 文件` };
  }
  // Only expose built-in offline-ready formats so friends never click uninstalled optional engines
  const result = { ok: true, ext, formats: ready, optionalFormats: [] };
  formatsCache.set(ext, result);
  return result;
}

function getUniqueDestinationPath(targetDir, fileName) {
  const parsed = path.parse(fileName);
  let candidate = path.join(targetDir, fileName);
  let counter = 1;
  while (fs.existsSync(candidate)) {
    candidate = path.join(targetDir, `${parsed.name}_${counter}${parsed.ext}`);
    counter += 1;
  }
  return candidate;
}

async function moveFileSafe(srcPath, destPath) {
  try {
    await fsp.rename(srcPath, destPath);
  } catch (err) {
    if (err && err.code === 'EXDEV') {
      await fsp.copyFile(srcPath, destPath);
      await fsp.unlink(srcPath);
    } else {
      throw err;
    }
  }
}

// ---------------------------------------------------------------------------
// Mouse Click-Through & Dynamic Window Resizing
// ---------------------------------------------------------------------------
function applyIgnoreMouse(ignore) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const effectiveIgnore = isInteractiveLocked ? false : Boolean(ignore);
  if (effectiveIgnore === isIgnoringMouse) return;
  isIgnoringMouse = effectiveIgnore;
  if (effectiveIgnore) {
    mainWindow.setIgnoreMouseEvents(true, { forward: true });
  } else {
    mainWindow.setIgnoreMouseEvents(false);
  }
}

function applyPetSize(nextSize) {
  if (!mainWindow || mainWindow.isDestroyed()) return config.size;
  const clamped = Math.max(MIN_SIZE, Math.min(MAX_SIZE, Math.round(nextSize)));
  if (clamped === config.size) return clamped;

  const oldBounds = mainWindow.getBounds();
  const centerX = oldBounds.x + oldBounds.width / 2;
  const bottomY = oldBounds.y + oldBounds.height;

  // Anchor around bottom-center so the puppy grows upward smoothly from its standing spot!
  const rawX = Math.round(centerX - clamped / 2);
  const rawY = Math.round(bottomY - clamped);
  const { x, y } = clampWindowPosition(rawX, rawY, clamped);

  config.size = clamped;
  config.x = x;
  config.y = y;

  // Update locked min/max bounds alongside explicit size so Windows DPI never drifts!
  mainWindow.setResizable(true);
  mainWindow.setMinimumSize(clamped, clamped);
  mainWindow.setMaximumSize(clamped, clamped);
  mainWindow.setBounds({ x, y, width: clamped, height: clamped });
  mainWindow.setResizable(false);

  mainWindow.webContents.send('pet:size-changed', clamped);
  scheduleSaveConfig();
  return clamped;
}

function startCursorDragAssist() {
  if (cursorWatcher) clearInterval(cursorWatcher);
  cursorWatcher = setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed()) return;

    const cursor = screen.getCursorScreenPoint();
    const bounds = mainWindow.getBounds();
    const lx = cursor.x - bounds.x;
    const ly = cursor.y - bounds.y;
    const S = bounds.width || config.size;

    const insideWindow = lx >= 0 && lx <= bounds.width && ly >= 0 && ly <= bounds.height;

    if (!insideWindow) {
      if (!isInteractiveLocked && !isIgnoringMouse) {
        applyIgnoreMouse(true);
      }
      return;
    }

    // Proportional puppy silhouette ellipse inside S x S frame (wider to cover 3D strolling range)
    const dx = (lx - S * 0.5) / (S * 0.38);
    const dy = (ly - S * 0.606) / (S * 0.32);
    const insidePuppyCore = (dx * dx + dy * dy) <= 1.0;

    if (insidePuppyCore && isIgnoringMouse) {
      applyIgnoreMouse(false);
    }
  }, 50);
}

// ---------------------------------------------------------------------------
// Offline Desktop Shortcut & Auto-Launch Helpers
// ---------------------------------------------------------------------------
function getAppIconPath() {
  const candidates = [];
  if (process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, 'puppy-icon.ico'));
  }
  candidates.push(path.join(__dirname, 'assets', 'puppy-icon.ico'));
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) return p;
    } catch {
      // Ignore
    }
  }
  return '';
}

function createDesktopShortcut() {
  if (process.platform !== 'win32') return { ok: false, error: '仅支持 Windows 系统' };

  let desktopDir = '';
  try {
    desktopDir = app.getPath('desktop');
  } catch {
    desktopDir = '';
  }
  if (!desktopDir || !fs.existsSync(desktopDir)) {
    const fallback = path.join(os.homedir(), 'Desktop');
    if (fs.existsSync(fallback)) desktopDir = fallback;
  }
  if (!desktopDir || !fs.existsSync(desktopDir)) {
    return { ok: false, error: `未找到桌面目录：${desktopDir || '(空)'}` };
  }

  const lnkPath = path.join(desktopDir, '糯米小狗转换器.lnk');
  const iconPath = getAppIconPath();

  // Remove old shortcut first so Windows Explorer immediately refreshes away cached icons
  try {
    if (fs.existsSync(lnkPath)) {
      fs.unlinkSync(lnkPath);
    }
  } catch {
    // Ignore unlink failure and let 'create' overwrite
  }

  const shortcutDetails = {
    target: process.execPath,
    cwd: app.isPackaged ? path.dirname(process.execPath) : __dirname,
    description: '糯米团子 3D 桌面文件转换小狗',
  };
  if (!app.isPackaged) {
    shortcutDetails.args = `"${__dirname}"`;
  }
  if (iconPath) {
    shortcutDetails.icon = iconPath;
    shortcutDetails.iconIndex = 0;
  } else if (app.isPackaged) {
    shortcutDetails.icon = process.execPath;
    shortcutDetails.iconIndex = 0;
  }

  // Note: In Electron/Chromium on Windows:
  // 'create'  = SHORTCUT_CREATE_ALWAYS (creates new shortcut or overwrites existing)
  // 'replace' = SHORTCUT_REPLACE_EXISTING (FAILS if the .lnk does not already exist!)
  const ok = shell.writeShortcutLink(lnkPath, 'create', shortcutDetails);

  if (ok) {
    return { ok: true, path: lnkPath };
  }
  return { ok: false, error: `写入快捷方式失败（请检查是否被杀毒/系统保护拦截）：${lnkPath}` };
}

function getAutoLaunchArgs() {
  return app.isPackaged ? [] : [__dirname];
}

function isAutoLaunchEnabled() {
  try {
    return Boolean(
      app.getLoginItemSettings({ path: process.execPath, args: getAutoLaunchArgs() }).openAtLogin,
    );
  } catch {
    return false;
  }
}

function setAutoLaunchEnabled(enabled) {
  try {
    app.setLoginItemSettings({
      openAtLogin: Boolean(enabled),
      path: process.execPath,
      args: getAutoLaunchArgs(),
    });
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Main Transparent Frameless Pet Window (Zero White Titlebar on Windows 10/11)
// ---------------------------------------------------------------------------
function createWindow() {
  // Remove Electron's default application menu globally so Windows never draws a menu/title strip
  Menu.setApplicationMenu(null);

  const S = config.size;
  const { workArea } = screen.getPrimaryDisplay();
  const defaultX = Math.round(workArea.x + workArea.width - S - 28);
  const defaultY = Math.round(workArea.y + workArea.height - S - 16);
  const { x: startX, y: startY } = clampWindowPosition(
    config.x !== null ? config.x : defaultX,
    config.y !== null ? config.y : defaultY,
    S,
  );

  const appIconPath = getAppIconPath();

  mainWindow = new BrowserWindow({
    width: S,
    height: S,
    minWidth: S,
    maxWidth: S,
    minHeight: S,
    maxHeight: S,
    x: startX,
    y: startY,
    icon: appIconPath || undefined,
    title: '',              // Empty Win32 title
    frame: false,
    transparent: true,
    thickFrame: false,      // Removes Win32 WS_THICKFRAME
    roundedCorners: false,  // Prevents Windows 11 DWM inactive frame/corner artifacts
    hasShadow: false,
    autoHideMenuBar: true,
    focusable: false,       // CRITICAL: WS_EX_NOACTIVATE prevents Electron 35 #46882 blur white titlebar!
    show: false,            // Wait for ready-to-show so no white frame flash occurs
    backgroundColor: '#00000000',
    alwaysOnTop: config.alwaysOnTop,
    skipTaskbar: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.removeMenu();
  mainWindow.setAlwaysOnTop(config.alwaysOnTop, 'floating');
  mainWindow.setIgnoreMouseEvents(true, { forward: true });
  isIgnoringMouse = true;

  // Prevent HTML <title> from ever setting a native Win32 caption text
  mainWindow.on('page-title-updated', (event) => {
    event.preventDefault();
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      // showInactive keeps the window from ever activating/blurring (zero white titlebar!)
      mainWindow.showInactive();
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  mainWindow.on('closed', () => {
    if (cursorWatcher) {
      clearInterval(cursorWatcher);
      cursorWatcher = null;
    }
    mainWindow = null;
  });

  startCursorDragAssist();
}

// ---------------------------------------------------------------------------
// IPC Handlers
// ---------------------------------------------------------------------------
ipcMain.on('pet:set-ignore-mouse', (_event, ignore) => {
  applyIgnoreMouse(ignore);
});

ipcMain.on('pet:set-interactive-lock', (_event, locked) => {
  isInteractiveLocked = Boolean(locked);
  if (isInteractiveLocked) {
    applyIgnoreMouse(false);
  }
});

ipcMain.handle('pet:get-bounds', () => {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return { x: 0, y: 0, width: config.size, height: config.size };
  }
  return mainWindow.getBounds();
});

ipcMain.on('pet:move-window', (_event, x, y) => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  const rx = Math.round(x);
  const ry = Math.round(y);
  const S = config.size;
  // ALWAYS pass explicit fixed width & height in setBounds so Windows 125%/150% DPI
  // rounding never inflates the window size during dragging!
  mainWindow.setBounds({ x: rx, y: ry, width: S, height: S });
  config.x = rx;
  config.y = ry;
  scheduleSaveConfig();
});

ipcMain.handle('pet:adjust-size', (_event, deltaPx) => {
  const delta = Number(deltaPx) || 0;
  return applyPetSize(config.size + delta);
});

ipcMain.handle('pet:get-preferences', () => ({
  size: config.size,
  alwaysOnTop: config.alwaysOnTop,
  autoWander: config.autoWander,
}));

ipcMain.on('pet:show-context-menu', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;

  const menu = Menu.buildFromTemplate([
    {
      label: '和它玩耍',
      submenu: [
        {
          label: '摸摸头 ♥',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('pet:play-interaction', 'pet');
            }
          },
        },
        {
          label: '戳戳肚皮 ✨',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('pet:play-interaction', 'poke');
            }
          },
        },
        {
          label: '开心转圈圈 ★',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('pet:play-interaction', 'spin');
            }
          },
        },
        {
          label: '原地跑两步 🐾',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('pet:play-interaction', 'walk');
            }
          },
        },
      ],
    },
    {
      label: '待机自动走动',
      type: 'checkbox',
      checked: config.autoWander,
      click: (item) => {
        config.autoWander = item.checked;
        scheduleSaveConfig();
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('pet:auto-wander-changed', config.autoWander);
          mainWindow.webContents.send('pet:toast', {
            message: config.autoWander ? '已开启待机自动走动 🐾' : '已切换为乖乖坐着待机',
            type: 'info',
          });
        }
      },
    },
    { type: 'separator' },
    {
      label: `小狗大小（当前 ${config.size}px）`,
      submenu: [
        ...SIZE_PRESETS.map((preset) => ({
          label: preset.label,
          type: 'radio',
          checked: config.size === preset.size,
          click: () => {
            applyPetSize(preset.size);
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('pet:toast', {
                message: `已调整大小：${preset.label}`,
                type: 'info',
              });
            }
          },
        })),
        { type: 'separator' },
        {
          label: '提示：悬停小狗时按住 Ctrl + 滚轮也可无级缩放',
          enabled: false,
        },
      ],
    },
    {
      label: '窗口置顶',
      type: 'checkbox',
      checked: config.alwaysOnTop,
      click: (item) => {
        config.alwaysOnTop = item.checked;
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.setAlwaysOnTop(config.alwaysOnTop, 'floating');
        }
        scheduleSaveConfig();
      },
    },
    {
      label: '开机自动启动',
      type: 'checkbox',
      checked: isAutoLaunchEnabled(),
      click: (item) => {
        const ok = setAutoLaunchEnabled(item.checked);
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('pet:toast', {
            message: ok
              ? (item.checked ? '已开启开机自启动' : '已取消开机自启动')
              : '设置开机自启动失败',
            type: ok ? 'info' : 'error',
          });
        }
      },
    },
    {
      label: '创建桌面快捷方式',
      click: () => {
        const res = createDesktopShortcut();
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('pet:toast', {
            message: res.ok ? '已在桌面创建「糯米小狗转换器」快捷方式' : res.error,
            type: res.ok ? 'success' : 'error',
            revealPath: res.ok ? res.path : '',
          });
        }
      },
    },
    { type: 'separator' },
    {
      label: '重新加载模型',
      click: () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('pet:reload-model');
        }
      },
    },
    { type: 'separator' },
    {
      label: '退出程序',
      click: () => {
        app.quit();
      },
    },
  ]);

  menu.popup({ window: mainWindow });
});

ipcMain.handle('filee:get-formats', async (_event, rawExt) => {
  const ext = String(rawExt || '')
    .trim()
    .toLowerCase()
    .replace(/^\./, '');

  if (!/^[a-z0-9]{1,12}$/.test(ext)) {
    return { ok: false, error: '无法识别该文件后缀' };
  }

  // 1. Memory cache hit -> 0ms instant!
  if (formatsCache.has(ext)) {
    return formatsCache.get(ext);
  }

  // 2. Built-in instant formats for common extensions -> 0ms instant popup,
  //    then silently warm exact Filee list in background for next drop!
  const instant = getInstantFormatsForExt(ext);
  if (instant && instant.length > 0) {
    queryAndCacheFormats(ext).catch(() => {});
    return { ok: true, ext, formats: instant, optionalFormats: [] };
  }

  // 3. Rare extension -> live query filee-cli.exe and cache
  try {
    return await queryAndCacheFormats(ext);
  } catch (err) {
    return { ok: false, error: err.message || '调用 filee 失败' };
  }
});

ipcMain.handle('filee:convert', async (_event, payload) => {
  const inputPath = payload && typeof payload.inputPath === 'string' ? payload.inputPath : '';
  const targetFormat = String((payload && payload.targetFormat) || '')
    .trim()
    .toLowerCase()
    .replace(/^\./, '');

  if (!inputPath || !fs.existsSync(inputPath)) {
    return { ok: false, error: '找不到源文件' };
  }
  if (!/^[a-z0-9]{1,12}$/.test(targetFormat)) {
    return { ok: false, error: '目标格式无效' };
  }

  const stat = await fsp.stat(inputPath);
  if (!stat.isFile()) {
    return { ok: false, error: '请拖入单个文件而非文件夹' };
  }

  const inputDir = path.dirname(inputPath);
  const inputStem = path.parse(inputPath).name;
  const expectedDirectOut = path.join(inputDir, `${inputStem}.${targetFormat}`);

  // Fast Path: if no output file with matching stem & target extension exists yet
  // (also checking multi-page outputs like stem-1.png / stem_1.png!), convert DIRECTLY into inputDir!
  let hasNameCollision = fs.existsSync(expectedDirectOut);
  if (!hasNameCollision) {
    try {
      const targetSuffix = `.${targetFormat}`;
      const stemLower = inputStem.toLowerCase();
      const siblings = fs.readdirSync(inputDir);
      hasNameCollision = siblings.some((name) => {
        const low = name.toLowerCase();
        return low.endsWith(targetSuffix) && (
          low === `${stemLower}${targetSuffix}` ||
          low.startsWith(`${stemLower}-`) ||
          low.startsWith(`${stemLower}_`)
        );
      });
    } catch {
      // Ignore directory listing errors
    }
  }
  let stagingDir = null;

  if (hasNameCollision) {
    // Stage on the SAME drive (hidden folder inside inputDir) for instant 0ms atomic rename!
    const sameDriveStage = path.join(
      inputDir,
      `.puppy_tmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    );
    try {
      await fsp.mkdir(sameDriveStage, { recursive: true });
      stagingDir = sameDriveStage;
    } catch {
      // Fallback to OS temp dir if inputDir restricts temp folder creation
      stagingDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'puppy-filee-'));
    }
  }

  try {
    const cliArgs = stagingDir
      ? ['convert', inputPath, '--to', targetFormat, '-o', stagingDir, '--json']
      : ['convert', inputPath, '--to', targetFormat, '--json'];

    const res = await runFilee(cliArgs, 180000);

    let parsedJson = null;
    if (res.stdout) {
      try {
        parsedJson = JSON.parse(res.stdout);
      } catch {
        const match = res.stdout.match(/\{[\s\S]*\}$/);
        if (match) {
          try {
            parsedJson = JSON.parse(match[0]);
          } catch {
            parsedJson = null;
          }
        }
      }
    }

    if (res.exitCode !== 0 || (parsedJson && parsedJson.failed > 0 && parsedJson.converted === 0)) {
      const fileError =
        parsedJson &&
        Array.isArray(parsedJson.files) &&
        parsedJson.files[0] &&
        (parsedJson.files[0].error || parsedJson.files[0].message);
      const rawErr = String(fileError || res.stderr || res.stdout || '').trim();
      const cleanErr = /optional engine|settings.*engines|install.*filee/i.test(rawErr)
        ? `当前离线包暂不支持转为 .${targetFormat}`
        : (rawErr || '转换失败，请检查文件或格式');
      return { ok: false, error: cleanErr.slice(0, 120) };
    }

    let producedOutputs = [];
    if (parsedJson && Array.isArray(parsedJson.files)) {
      for (const entry of parsedJson.files) {
        if (Array.isArray(entry.outputs)) {
          for (const outPath of entry.outputs) {
            if (outPath && fs.existsSync(outPath)) {
              producedOutputs.push(outPath);
            }
          }
        }
      }
    }

    if (!stagingDir) {
      // Direct fast path: file is ALREADY in place in inputDir!
      if (producedOutputs.length === 0 && fs.existsSync(expectedDirectOut)) {
        producedOutputs.push(expectedDirectOut);
      }
      if (producedOutputs.length === 0) {
        return { ok: false, error: '未检测到输出文件' };
      }
      return {
        ok: true,
        outputs: producedOutputs,
        primaryOutput: producedOutputs[0],
        outputName: path.basename(producedOutputs[0]),
        count: producedOutputs.length,
      };
    }

    // Collision path: atomically move staged files into inputDir with _1, _2... suffix
    if (producedOutputs.length === 0) {
      const entries = await fsp.readdir(stagingDir);
      producedOutputs = entries.map((name) => path.join(stagingDir, name));
    }
    if (producedOutputs.length === 0) {
      return { ok: false, error: '未生成输出文件' };
    }

    const finalOutputs = [];
    for (const srcOut of producedOutputs) {
      const baseName = path.basename(srcOut);
      const destPath = getUniqueDestinationPath(inputDir, baseName);
      await moveFileSafe(srcOut, destPath);
      finalOutputs.push(destPath);
    }

    return {
      ok: true,
      outputs: finalOutputs,
      primaryOutput: finalOutputs[0],
      outputName: path.basename(finalOutputs[0]),
      count: finalOutputs.length,
    };
  } catch (err) {
    return { ok: false, error: err.message || '执行转换时发生异常' };
  } finally {
    if (stagingDir) {
      await fsp.rm(stagingDir, { recursive: true, force: true }).catch(() => {});
    }
  }
});

ipcMain.on('filee:reveal-file', (_event, filePath) => {
  if (typeof filePath === 'string' && filePath && fs.existsSync(filePath)) {
    shell.showItemInFolder(filePath);
  }
});

// ---------------------------------------------------------------------------
// App Lifecycle
// ---------------------------------------------------------------------------
app.on('second-instance', () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.showInactive();
    mainWindow.webContents.send('pet:toast', {
      message: '小狗已经在这里等你啦~',
      type: 'info',
    });
  }
});

if (gotLock) {
  app.whenReady().then(() => {
    loadConfig();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
