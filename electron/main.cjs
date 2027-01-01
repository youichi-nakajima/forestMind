const { app, BrowserWindow, ipcMain, dialog, shell, Menu, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { fileURLToPath } = require('node:url');
const { createSettingsStore, resolveSaveDefaultPath, sanitizeFileName } = require('./settingsStore.cjs');
const { computeContentHash, detectExternalConflict } = require('./fileConflict.cjs');
const { resolveLocale, t: tElectron } = require('./i18n.cjs');
const {
  TEMPLATES_DIR_NAME,
  scanMmDirectory,
  scanMmDirectoryLimited,
  scanForestTemplatesDirectory,
} = require('./folderScanner.cjs');
const {
  MM_EXT_RE,
  normalizePathKey: pathKey,
  isPathInsideDir,
  findDeepestContainingDir,
  isMmTrashAllowed,
} = require('./fileSecurity.cjs');

let mainWindow = null;
let initialFilePath = null;
let isForceClosing = false;
let settingsStore = null;

// Files the renderer may overwrite via `file:save`.
// Only paths the user explicitly opened or chose in a save dialog during this session are allowed,
// so that compromised renderer content cannot write arbitrary files.
const writableFilePaths = new Set();
const READABLE_EXT_RE = /\.(mm|md|txt|itmz)$/i;
const ITMZ_EXT_RE = /\.itmz$/i;
const MAX_ITMZ_FILE_BYTES = 50 * 1024 * 1024;
const MAX_GRAPH_FILE_BYTES = 10 * 1024 * 1024;
const MAX_TEMPLATE_FILE_BYTES = 2 * 1024 * 1024;

function getActiveLocale() {
  return resolveLocale(settingsStore?.getLanguage() || 'auto', app.getLocale() || 'en');
}

function tr(key, params) {
  return tElectron(getActiveLocale(), key, params);
}

function isAuthorizedForestFolder(folderPath) {
  if (typeof folderPath !== 'string' || !folderPath.trim()) {
    return false;
  }
  const targetKey = pathKey(path.resolve(folderPath));
  const currentState = settingsStore?.getWorkspaceState() || {
    recentFiles: [],
    forestFolders: [],
  };
  return (
    currentState.forestFolders.some(f => pathKey(f.folderPath) === targetKey) ||
    Boolean(currentState.lastScannedFolder && pathKey(currentState.lastScannedFolder) === targetKey)
  );
}

function allowWrite(filePath) {
  if (typeof filePath === 'string' && filePath) {
    writableFilePaths.add(pathKey(filePath));
  }
}

function allowWriteIfMm(filePath) {
  if (typeof filePath === 'string' && MM_EXT_RE.test(filePath)) {
    allowWrite(filePath);
  }
}

function isWriteAllowed(filePath) {
  return typeof filePath === 'string' && filePath !== '' && writableFilePaths.has(pathKey(filePath));
}

function extractMmArg(argv) {
  for (const arg of argv) {
    if (arg && !arg.startsWith('-') && /\.(mm|md|itmz)$/i.test(arg) && fs.existsSync(arg)) {
      return path.resolve(arg);
    }
  }
  return null;
}

function readOpenFilePayload(filePath, options = {}) {
  const { trackRecent = true, saveLastDir = true } = options;
  if (ITMZ_EXT_RE.test(filePath)) {
    const stat = fs.statSync(filePath);
    if (stat.size > MAX_ITMZ_FILE_BYTES) {
      throw new Error(tr('error.fileTooLarge'));
    }
    const buf = fs.readFileSync(filePath);
    if (saveLastDir) {
      settingsStore?.saveLastUsedDir(path.dirname(filePath));
    }
    // Import-only: never register .itmz as writable or in recent .mm/.md history
    return {
      filePath,
      fileName: path.basename(filePath),
      content: '',
      binaryData: new Uint8Array(buf),
    };
  }
  const content = fs.readFileSync(filePath, 'utf8');
  const fileStat = fs.statSync(filePath);
  if (saveLastDir) {
    settingsStore?.saveLastUsedDir(path.dirname(filePath));
  }
  if (trackRecent) {
    settingsStore?.addRecentFile(filePath);
  }
  allowWriteIfMm(filePath);
  return {
    filePath,
    fileName: path.basename(filePath),
    content,
    contentHash: computeContentHash(content),
    modifiedTimeMs: Math.round(fileStat.mtimeMs),
  };
}

initialFilePath = extractMmArg(process.argv.slice(1));

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
      const fileArg = extractMmArg(commandLine.slice(1));
      if (fileArg) {
        try {
          const payload = readOpenFilePayload(fileArg);
          mainWindow.webContents.send('app:openFile', payload);
        } catch (err) {
          console.error('Failed to read file from second-instance:', err);
          dialog.showErrorBox(
            tr('dialog.openFailedTitle'),
            `${fileArg}\n${err instanceof Error ? err.message : String(err)}`
          );
        }
      }
    }
  });
}

function createWindow() {
  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 620,
    title: 'forestMind',
    icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#f8fafc',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Never let the app window navigate away from the bundled UI
  // (e.g. links inside map content, or a file dropped onto the window).
  // A remote page loaded here would otherwise get access to the preload API.
  mainWindow.webContents.on('will-navigate', (event, url) => {
    event.preventDefault();
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
  });
  mainWindow.webContents.on('will-attach-webview', event => {
    event.preventDefault();
  });

  const isDev = process.argv.includes('--dev') || Boolean(process.env.VITE_DEV_SERVER_URL);
  const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
  if (isDev) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('close', e => {
    if (!isForceClosing && mainWindow && !mainWindow.isDestroyed()) {
      e.preventDefault();
      mainWindow.webContents.send('app:requestClose');
    }
  });

  mainWindow.webContents.on('render-process-gone', () => {
    isForceClosing = true;
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    isForceClosing = false;
  });
}

function resolveTargetFilePath(rawTarget, baseFilePath) {
  let target = (rawTarget || '').trim();
  if (!target) return null;

  if (/^file:\/\//i.test(target)) {
    try {
      target = fileURLToPath(target);
    } catch {
      target = target.replace(/^file:\/\/\/?/i, '');
    }
  }

  if (path.isAbsolute(target)) {
    return path.normalize(target);
  }

  if (baseFilePath) {
    return path.resolve(path.dirname(baseFilePath), target);
  }

  return path.resolve(target);
}

function resolveTargetFilePathWithFallback(rawTarget, baseFilePath) {
  const initial = resolveTargetFilePath(rawTarget, baseFilePath);
  if (initial && fs.existsSync(initial)) {
    return initial;
  }
  const trimmed = (rawTarget || '').trim();
  if (trimmed && !/^file:\/\//i.test(trimmed) && trimmed.includes('%')) {
    try {
      const decoded = decodeURIComponent(trimmed);
      if (decoded !== trimmed) {
        const candidate = resolveTargetFilePath(decoded, baseFilePath);
        if (candidate && fs.existsSync(candidate)) {
          return candidate;
        }
      }
    } catch {
      // Ignore malformed percent-encoding and fall back to initial resolved path
    }
  }
  return initial;
}

app.whenReady().then(() => {
  settingsStore = createSettingsStore(path.join(app.getPath('userData'), 'settings.json'));

  // Only grant the permissions the app actually uses
  const ALLOWED_PERMISSIONS = new Set(['clipboard-read', 'clipboard-sanitized-write', 'fullscreen']);
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(ALLOWED_PERMISSIONS.has(permission));
  });

  ipcMain.handle('app:getInfo', () => ({
    version: app.getVersion(),
    electron: process.versions.electron || '',
    chrome: process.versions.chrome || '',
    node: process.versions.node || '',
    platform: process.platform,
    arch: process.arch,
  }));

  ipcMain.handle('settings:getLanguage', () => ({
    setting: settingsStore?.getLanguage() || 'auto',
    systemLocale: app.getLocale() || 'en',
  }));

  ipcMain.handle('settings:setLanguage', (_event, setting) => {
    const saved = settingsStore?.saveLanguage(setting) || 'auto';
    return {
      setting: saved,
      systemLocale: app.getLocale() || 'en',
    };
  });

  ipcMain.handle('settings:getAutoSave', () => {
    return settingsStore ? settingsStore.getAutoSaveEnabled() : true;
  });

  ipcMain.handle('settings:setAutoSave', (_event, enabled) => {
    return settingsStore ? settingsStore.saveAutoSaveEnabled(enabled) : Boolean(enabled);
  });

  ipcMain.handle('app:getInitialFile', () => {
    if (!initialFilePath || !fs.existsSync(initialFilePath)) return null;
    try {
      const result = readOpenFilePayload(initialFilePath);
      initialFilePath = null;
      return result;
    } catch (err) {
      console.error('Failed to read initial file:', err);
      dialog.showErrorBox(
        tr('dialog.openFailedTitle'),
        `${initialFilePath}\n${err instanceof Error ? err.message : String(err)}`
      );
      initialFilePath = null;
      return null;
    }
  });

  ipcMain.handle('dialog:openMmFile', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: tr('dialog.openMapTitle'),
      defaultPath: settingsStore?.getLastUsedDir(),
      properties: ['openFile'],
      filters: [
        { name: tr('filter.mindmapMarkdown'), extensions: ['mm', 'md', 'txt', 'itmz'] },
        { name: tr('filter.freemind'), extensions: ['mm'] },
        { name: tr('filter.ithoughts'), extensions: ['itmz'] },
        { name: tr('filter.markdown'), extensions: ['md', 'txt'] },
        { name: tr('filter.allFiles'), extensions: ['*'] },
      ],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    const filePath = res.filePaths[0];
    try {
      return readOpenFilePayload(filePath);
    } catch (err) {
      dialog.showErrorBox(
        tr('dialog.openFailedTitle'),
        `${filePath}\n${err instanceof Error ? err.message : String(err)}`
      );
      return null;
    }
  });

  ipcMain.handle('file:readByPath', (_event, targetPath, baseFilePath) => {
    const resolved = resolveTargetFilePath(
      typeof targetPath === 'string' ? targetPath : '',
      typeof baseFilePath === 'string' ? baseFilePath : undefined
    );
    if (resolved && !READABLE_EXT_RE.test(resolved)) {
      return {
        ok: false,
        error: tr('error.unsupportedFormat'),
        resolvedPath: resolved,
      };
    }
    if (!resolved || !fs.existsSync(resolved)) {
      return { ok: false, error: tr('error.fileNotFound'), resolvedPath: resolved };
    }
    try {
      const payload = readOpenFilePayload(resolved, { saveLastDir: false, trackRecent: true });
      return {
        ok: true,
        ...payload,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
        resolvedPath: resolved,
      };
    }
  });

  ipcMain.handle('graph:readMmFile', (_event, targetPath, baseFilePath) => {
    const resolved = resolveTargetFilePathWithFallback(
      typeof targetPath === 'string' ? targetPath : '',
      typeof baseFilePath === 'string' ? baseFilePath : undefined
    );
    if (!resolved || !MM_EXT_RE.test(resolved)) {
      return {
        ok: false,
        code: 'INVALID_TYPE',
        error: tr('error.mmOnly'),
        resolvedPath: resolved,
      };
    }
    let fileStat;
    try {
      fileStat = fs.statSync(resolved);
    } catch {
      return {
        ok: false,
        code: 'NOT_FOUND',
        error: tr('error.fileNotFound'),
        resolvedPath: resolved,
      };
    }
    if (!fileStat.isFile()) {
      return {
        ok: false,
        code: 'NOT_FOUND',
        error: tr('error.fileNotFound'),
        resolvedPath: resolved,
      };
    }
    if (fileStat.size > MAX_GRAPH_FILE_BYTES) {
      return {
        ok: false,
        code: 'TOO_LARGE',
        error: tr('error.fileTooLargeGraph'),
        resolvedPath: resolved,
      };
    }
    try {
      const xmlContent = fs.readFileSync(resolved, 'utf8');
      return {
        ok: true,
        filePath: resolved,
        fileName: path.basename(resolved),
        xmlContent,
        fileSize: fileStat.size,
        modifiedTimeMs: Math.round(fileStat.mtimeMs),
      };
    } catch (err) {
      return {
        ok: false,
        code: 'READ_FAILED',
        error: err instanceof Error ? err.message : String(err),
        resolvedPath: resolved,
      };
    }
  });

  ipcMain.handle('graph:scanContextFolder', async (_event, anchorFilePath) => {
    if (typeof anchorFilePath !== 'string' || !anchorFilePath.trim()) {
      return { ok: false, code: 'NOT_ALLOWED', error: tr('error.invalidAnchorPath') };
    }
    const trimmed = anchorFilePath.trim();
    if (!MM_EXT_RE.test(trimmed)) {
      return { ok: false, code: 'NOT_ALLOWED', error: tr('error.mmAnchorOnly') };
    }
    const resolved = path.resolve(trimmed);
    const currentState = settingsStore?.getWorkspaceState() || {
      recentFiles: [],
      forestFolders: [],
    };

    // Case ②A: Anchor file lives inside a registered Forest Folder (deepest match wins)
    const matchedForestFolder = findDeepestContainingDir(
      resolved,
      currentState.forestFolders.map(f => f.folderPath)
    );
    if (matchedForestFolder) {
      const resolvedFolder = path.resolve(matchedForestFolder);
      try {
        if (fs.existsSync(resolvedFolder) && fs.statSync(resolvedFolder).isDirectory()) {
          const res = await scanMmDirectory(resolvedFolder);
          return {
            ok: true,
            source: 'forest-folder',
            folderPath: res.rootDir,
            folderName: res.dirName,
            files: res.files,
            truncated: false,
          };
        }
      } catch (err) {
        return {
          ok: false,
          code: 'SCAN_FAILED',
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }

    // Case ②B: Unregistered same-folder fallback (read-only, authorized anchors only)
    const anchorKey = pathKey(resolved);
    const isAuthorizedAnchor =
      isWriteAllowed(resolved) ||
      currentState.recentFiles.some(r => r?.filePath && pathKey(r.filePath) === anchorKey) ||
      Boolean(currentState.lastScannedFolder && isPathInsideDir(resolved, currentState.lastScannedFolder));

    if (!isAuthorizedAnchor) {
      return {
        ok: false,
        code: 'NOT_ALLOWED',
        error: tr('error.contextScanNotAllowed'),
      };
    }

    const parentDir = path.dirname(resolved);
    try {
      if (!fs.existsSync(parentDir) || !fs.statSync(parentDir).isDirectory()) {
        return { ok: false, code: 'NOT_FOUND', error: tr('error.parentDirNotFound') };
      }
      const res = await scanMmDirectoryLimited(parentDir, {
        maxDepth: 2,
        maxFiles: 150,
        skipTemplatesDir: true,
      });
      return {
        ok: true,
        source: 'same-folder',
        folderPath: res.rootDir,
        folderName: res.dirName,
        files: res.files,
        truncated: res.truncated,
      };
    } catch (err) {
      return {
        ok: false,
        code: 'SCAN_FAILED',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  });

  ipcMain.handle('file:save', (_event, filePath, content, options) => {
    if (typeof content !== 'string' || !isWriteAllowed(filePath)) {
      return {
        ok: false,
        code: 'NOT_ALLOWED',
        error: tr('error.saveNotAllowed'),
      };
    }
    try {
      const shouldCheckConflict =
        !options?.forceOverwrite &&
        typeof options?.expectedContentHash === 'string' &&
        Boolean(options.expectedContentHash.trim()) &&
        fs.existsSync(filePath);

      if (shouldCheckConflict) {
        const currentDiskContent = fs.readFileSync(filePath, 'utf8');
        const { hasConflict, diskHash } = detectExternalConflict(
          currentDiskContent,
          options.expectedContentHash
        );
        if (hasConflict) {
          let diskModifiedTimeMs;
          try {
            diskModifiedTimeMs = Math.round(fs.statSync(filePath).mtimeMs);
          } catch {
            diskModifiedTimeMs = undefined;
          }
          return {
            ok: false,
            code: 'CONFLICT',
            filePath,
            error: tr('error.externalConflict'),
            diskContent: currentDiskContent,
            diskContentHash: diskHash,
            diskModifiedTimeMs,
          };
        }
      }

      fs.writeFileSync(filePath, content, 'utf8');
      if (!options?.skipWorkspaceTracking) {
        settingsStore?.saveLastUsedDir(path.dirname(filePath));
        settingsStore?.addRecentFile(filePath);
      }
      let modifiedTimeMs = Date.now();
      try {
        modifiedTimeMs = Math.round(fs.statSync(filePath).mtimeMs);
      } catch {
        // Fallback to Date.now()
      }
      return {
        ok: true,
        filePath,
        modifiedTimeMs,
        contentHash: computeContentHash(content),
      };
    } catch (err) {
      return {
        ok: false,
        code: 'WRITE_FAILED',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  });

  ipcMain.handle('dialog:saveMmFile', async (_event, defaultName, content, baseFilePath) => {
    if (typeof content !== 'string') {
      return { canceled: true, error: tr('error.invalidSaveContent') };
    }
    const defaultPath = resolveSaveDefaultPath(
      typeof defaultName === 'string' ? defaultName : '',
      typeof baseFilePath === 'string' ? baseFilePath : undefined,
      settingsStore?.getLastUsedDir()
    );
    const res = await dialog.showSaveDialog(mainWindow, {
      title: tr('dialog.saveMapTitle'),
      defaultPath,
      filters: [
        { name: tr('filter.freemind'), extensions: ['mm'] },
        { name: tr('filter.allFiles'), extensions: ['*'] },
      ],
    });
    if (res.canceled || !res.filePath) return { canceled: true };
    try {
      fs.writeFileSync(res.filePath, content, 'utf8');
    } catch (err) {
      return { canceled: true, error: err instanceof Error ? err.message : String(err) };
    }
    allowWrite(res.filePath);
    settingsStore?.saveLastUsedDir(path.dirname(res.filePath));
    settingsStore?.addRecentFile(res.filePath);
    let modifiedTimeMs = Date.now();
    try {
      modifiedTimeMs = Math.round(fs.statSync(res.filePath).mtimeMs);
    } catch {
      // Fallback to Date.now()
    }
    return {
      canceled: false,
      filePath: res.filePath,
      fileName: path.basename(res.filePath),
      contentHash: computeContentHash(content),
      modifiedTimeMs,
    };
  });

  ipcMain.handle('dialog:pickTargetMmFile', async (_event, baseFilePath) => {
    try {
      const res = await dialog.showOpenDialog(mainWindow, {
        title: tr('dialog.pickTargetMmTitle'),
        properties: ['openFile'],
        defaultPath:
          (baseFilePath ? path.dirname(baseFilePath) : undefined) ||
          settingsStore?.getLastUsedDir(),
        filters: [
          { name: tr('filter.freemind'), extensions: ['mm'] },
          { name: tr('filter.allFiles'), extensions: ['*'] },
        ],
      });
      if (res.canceled || res.filePaths.length === 0) return null;
      const pickedPath = res.filePaths[0];
      let linkValue = pickedPath;
      if (baseFilePath) {
        const rel = path.relative(path.dirname(baseFilePath), pickedPath);
        // Use relative path if on the same drive/root
        if (rel && !path.isAbsolute(rel)) {
          linkValue = rel.replace(/\\/g, '/');
          if (!linkValue.startsWith('.')) {
            linkValue = `./${linkValue}`;
          }
        }
      }
      return {
        filePath: pickedPath,
        linkValue,
      };
    } catch (err) {
      console.error('Failed to pick target .mm file:', err);
      return null;
    }
  });

  ipcMain.handle('dialog:scanMmFolder', async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return null;
    const res = await dialog.showOpenDialog(mainWindow, {
      title: tr('dialog.scanFolderTitle'),
      defaultPath: settingsStore?.getLastUsedDir(),
      properties: ['openDirectory'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    const rootDir = res.filePaths[0];
    settingsStore?.saveLastScannedFolder(rootDir);
    return await scanMmDirectory(rootDir);
  });

  ipcMain.handle('workspace:getState', () => {
    return settingsStore?.getWorkspaceState() || { recentFiles: [], forestFolders: [] };
  });

  ipcMain.handle('workspace:removeRecentFile', (_event, filePath) => {
    return settingsStore?.removeRecentFile(filePath) || { recentFiles: [], forestFolders: [] };
  });

  ipcMain.handle('workspace:clearRecentFiles', () => {
    return settingsStore?.clearRecentFiles() || { recentFiles: [], forestFolders: [] };
  });

  ipcMain.handle('workspace:pickForestFolder', async () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      return {
        state: settingsStore?.getWorkspaceState() || { recentFiles: [], forestFolders: [] },
        addedFolder: null,
      };
    }
    const res = await dialog.showOpenDialog(mainWindow, {
      title: tr('dialog.pickForestFolderTitle'),
      defaultPath: settingsStore?.getLastUsedDir(),
      properties: ['openDirectory'],
    });
    if (res.canceled || res.filePaths.length === 0) {
      return {
        state: settingsStore?.getWorkspaceState() || { recentFiles: [], forestFolders: [] },
        addedFolder: null,
      };
    }
    const folderPath = path.normalize(res.filePaths[0]);
    settingsStore?.saveLastUsedDir(folderPath);
    const state = settingsStore?.addForestFolder(folderPath) || {
      recentFiles: [],
      forestFolders: [],
    };
    const targetKey = pathKey(folderPath);
    const addedFolder =
      state.forestFolders.find(f => pathKey(f.folderPath) === targetKey) || null;
    return { state, addedFolder };
  });

  ipcMain.handle('workspace:addForestFolder', (_event, folderPath) => {
    const currentState = settingsStore?.getWorkspaceState() || {
      recentFiles: [],
      forestFolders: [],
    };
    if (typeof folderPath !== 'string' || !folderPath.trim()) {
      return currentState;
    }
    const targetKey = pathKey(folderPath);
    const lastUsed = settingsStore?.getLastUsedDir();
    const isAuthorized =
      (currentState.lastScannedFolder && pathKey(currentState.lastScannedFolder) === targetKey) ||
      currentState.forestFolders.some(f => pathKey(f.folderPath) === targetKey) ||
      (lastUsed && pathKey(lastUsed) === targetKey);
    if (!isAuthorized) {
      return currentState;
    }
    return settingsStore?.addForestFolder(folderPath) || currentState;
  });

  ipcMain.handle('workspace:removeForestFolder', (_event, folderPath) => {
    return settingsStore?.removeForestFolder(folderPath) || { recentFiles: [], forestFolders: [] };
  });

  ipcMain.handle('workspace:scanFolderByPath', async (_event, folderPath, options) => {
    if (typeof folderPath !== 'string' || !folderPath.trim()) {
      return { ok: false, code: 'NOT_ALLOWED', error: tr('error.invalidFolderPath') };
    }
    const resolved = path.resolve(folderPath);
    const targetKey = pathKey(resolved);
    const currentState = settingsStore?.getWorkspaceState() || {
      recentFiles: [],
      forestFolders: [],
    };
    const isAuthorized =
      currentState.forestFolders.some(f => pathKey(f.folderPath) === targetKey) ||
      (currentState.lastScannedFolder && pathKey(currentState.lastScannedFolder) === targetKey);
    if (!isAuthorized) {
      return {
        ok: false,
        code: 'NOT_ALLOWED',
        error: tr('error.folderScanNotAllowed'),
      };
    }
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
      return {
        ok: false,
        code: 'NOT_FOUND',
        error: tr('error.folderNotFound'),
      };
    }
    try {
      const result = await scanMmDirectory(resolved);
      for (const file of result.files) {
        allowWriteIfMm(file.filePath);
      }
      const skipLastScannedUpdate = Boolean(options?.skipLastScannedUpdate);
      const state = skipLastScannedUpdate
        ? currentState
        : settingsStore?.saveLastScannedFolder(resolved) || currentState;
      return { ok: true, result, state };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  });

  ipcMain.handle('dialog:confirmUnsaved', async (_event, title) => {
    if (!mainWindow || mainWindow.isDestroyed()) return 'discard';
    const res = await dialog.showMessageBox(mainWindow, {
      type: 'warning',
      title: tr('dialog.unsavedTitle'),
      message: tr('dialog.unsavedMessage', { title: title || tr('dialog.defaultUntitled') }),
      detail: tr('dialog.unsavedDetail'),
      buttons: [tr('dialog.unsavedSave'), tr('dialog.unsavedDiscard'), tr('dialog.unsavedCancel')],
      defaultId: 0,
      cancelId: 2,
      noLink: true,
    });
    if (res.response === 0) return 'save';
    if (res.response === 1) return 'discard';
    return 'cancel';
  });

  ipcMain.handle('dialog:confirmTrashMmFile', async (_event, payload) => {
    if (!mainWindow || mainWindow.isDestroyed()) return false;
    const { title, filePath, backlinkCount, hasUnsavedChanges } = payload || {};
    const displayTitle =
      (typeof title === 'string' && title.trim()) ||
      (typeof filePath === 'string' && filePath ? path.basename(filePath) : '') ||
      tr('dialog.defaultMap');
    const detailLines = [];
    if (typeof filePath === 'string' && filePath.trim()) {
      detailLines.push(tr('dialog.trashDetailFile', { filePath }));
    }
    if (hasUnsavedChanges) {
      detailLines.push(tr('dialog.trashDetailUnsaved'));
    }
    if (typeof backlinkCount === 'number' && backlinkCount > 0) {
      detailLines.push(tr('dialog.trashDetailBacklinks', { count: backlinkCount }));
    }
    detailLines.push(tr('dialog.trashDetailRecover'));

    const res = await dialog.showMessageBox(mainWindow, {
      type: 'warning',
      title: tr('dialog.trashTitle'),
      message: tr('dialog.trashMessage', { title: displayTitle }),
      detail: detailLines.join('\n'),
      buttons: [tr('dialog.trashConfirm'), tr('dialog.cancel')],
      defaultId: 1,
      cancelId: 1,
      noLink: true,
    });
    return res.response === 0;
  });

  ipcMain.handle('file:trashMmFile', async (_event, filePath) => {
    if (typeof filePath !== 'string' || !filePath.trim()) {
      return { ok: false, code: 'NOT_ALLOWED', error: tr('error.invalidFilePath') };
    }
    const resolved = path.resolve(filePath.trim());
    const currentState = settingsStore?.getWorkspaceState() || {
      recentFiles: [],
      forestFolders: [],
    };
    const allowed = isMmTrashAllowed(resolved, {
      writableFileKeys: writableFilePaths,
      forestFolders: currentState.forestFolders.map(f => f.folderPath),
      lastScannedFolder: currentState.lastScannedFolder,
    });
    if (!allowed) {
      return {
        ok: false,
        code: 'NOT_ALLOWED',
        error: tr('error.trashNotAllowed'),
      };
    }
    if (!fs.existsSync(resolved)) {
      writableFilePaths.delete(pathKey(resolved));
      const state = settingsStore?.removeRecentFile(resolved) || currentState;
      return {
        ok: false,
        code: 'NOT_FOUND',
        error: tr('error.fileNotFoundShort'),
        state,
      };
    }
    if (!fs.statSync(resolved).isFile()) {
      return {
        ok: false,
        code: 'NOT_ALLOWED',
        error: tr('error.trashNonFile'),
      };
    }
    try {
      await shell.trashItem(resolved);
      writableFilePaths.delete(pathKey(resolved));
      const state = settingsStore?.removeRecentFile(resolved) || currentState;
      return { ok: true, filePath: resolved, state };
    } catch (err) {
      return {
        ok: false,
        code: 'TRASH_FAILED',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  });

  ipcMain.on('app:confirmClose', () => {
    isForceClosing = true;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.close();
    }
  });

  ipcMain.handle('templates:list', () => settingsStore?.getCustomTemplates() || []);

  ipcMain.handle('templates:save', (_event, record) => {
    return settingsStore?.saveCustomTemplate(record) || [];
  });

  ipcMain.handle('templates:delete', (_event, templateId) => {
    return settingsStore?.deleteCustomTemplate(templateId) || [];
  });

  ipcMain.handle('templates:getUsage', () => settingsStore?.getTemplateUsage() || {});

  ipcMain.handle('templates:recordUsage', (_event, templateId) => {
    return settingsStore?.recordTemplateUsage(templateId) || {};
  });

  ipcMain.handle('templates:listFolder', async (_event, forestFolderPath) => {
    if (typeof forestFolderPath !== 'string' || !forestFolderPath.trim()) {
      return { ok: false, code: 'NOT_ALLOWED', error: tr('error.invalidTemplatePath') };
    }
    const resolved = path.resolve(forestFolderPath);
    if (!isAuthorizedForestFolder(resolved)) {
      return { ok: false, code: 'NOT_ALLOWED', error: tr('error.forestFolderNotAllowed') };
    }
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
      return { ok: false, code: 'NOT_FOUND', error: tr('error.forestFolderNotFound') };
    }
    try {
      const scanRes = await scanForestTemplatesDirectory(resolved);
      return { ok: true, ...scanRes };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  });

  ipcMain.handle('templates:saveToFolder', async (_event, payload) => {
    const forestFolderPath = payload?.forestFolderPath;
    const fileName = payload?.fileName;
    const xmlContent = payload?.xmlContent;

    if (
      typeof forestFolderPath !== 'string' ||
      !forestFolderPath.trim() ||
      typeof xmlContent !== 'string' ||
      !xmlContent.trim() ||
      xmlContent.length > MAX_TEMPLATE_FILE_BYTES
    ) {
      return { ok: false, code: 'INVALID_INPUT', error: tr('error.invalidTemplateContent') };
    }

    const resolvedForest = path.resolve(forestFolderPath);
    if (!isAuthorizedForestFolder(resolvedForest)) {
      return { ok: false, code: 'NOT_ALLOWED', error: tr('error.forestFolderNotAllowed') };
    }
    if (!fs.existsSync(resolvedForest) || !fs.statSync(resolvedForest).isDirectory()) {
      return { ok: false, code: 'NOT_FOUND', error: tr('error.forestFolderNotFound') };
    }

    const templatesDir = path.join(resolvedForest, TEMPLATES_DIR_NAME);
    const rawBase = String(fileName || '').replace(/\.mm$/i, '');
    const safeBase = sanitizeFileName(rawBase || 'template');
    const safeFileName = `${safeBase}.mm`;
    const targetPath = path.join(templatesDir, safeFileName);

    if (!isPathInsideDir(targetPath, templatesDir)) {
      return { ok: false, code: 'NOT_ALLOWED', error: tr('error.templatePathOutside') };
    }

    try {
      fs.mkdirSync(templatesDir, { recursive: true });
      fs.writeFileSync(targetPath, xmlContent, 'utf8');
      allowWriteIfMm(targetPath);
      const scanRes = await scanForestTemplatesDirectory(resolvedForest);
      return {
        ok: true,
        filePath: targetPath,
        fileName: safeFileName,
        templatesDir: scanRes.templatesDir,
        files: scanRes.files,
      };
    } catch (err) {
      return {
        ok: false,
        code: 'WRITE_FAILED',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
