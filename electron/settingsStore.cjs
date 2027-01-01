const fs = require('node:fs');
const path = require('node:path');
const { sanitizeLanguageSetting } = require('./i18n.cjs');

const MAX_RECENT_FILES = 15;
const MAX_FOREST_FOLDERS = 12;
const MAX_CUSTOM_TEMPLATES = 50;
const MAX_TEMPLATE_USAGE_ENTRIES = 200;
const MAX_TEMPLATE_XML_LENGTH = 2 * 1024 * 1024;
const VALID_TEMPLATE_CATEGORIES = new Set([
  'general',
  'project',
  'meeting',
  'thinking',
  'study',
  'custom',
]);

function sanitizeFileName(name) {
  const cleaned = String(name || '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .trim()
    .replace(/[. ]+$/, '');
  return cleaned || 'mindmap';
}

function resolveSaveDefaultPath(defaultName, baseFilePath, lastUsedDir) {
  if (baseFilePath) {
    return baseFilePath;
  }
  const baseName = sanitizeFileName(defaultName);
  const fileName = baseName.toLowerCase().endsWith('.mm') ? baseName : `${baseName}.mm`;
  if (lastUsedDir) {
    return path.join(lastUsedDir, fileName);
  }
  return fileName;
}

function isExistingDirectory(dirPath) {
  if (typeof dirPath !== 'string' || !dirPath.trim()) {
    return false;
  }
  try {
    return fs.existsSync(dirPath) && fs.statSync(dirPath).isDirectory();
  } catch {
    return false;
  }
}

function normalizePathKey(targetPath) {
  const normalized = path.normalize(targetPath);
  return process.platform === 'win32' ? normalized.toLowerCase() : normalized;
}

function sanitizeRecentFiles(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const result = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    if (typeof item.filePath !== 'string' || !item.filePath.trim()) continue;
    const normalized = path.normalize(item.filePath.trim());
    const key = normalizePathKey(normalized);
    if (seen.has(key)) continue;
    seen.add(key);
    const fileName =
      typeof item.fileName === 'string' && item.fileName.trim()
        ? item.fileName.trim()
        : path.basename(normalized) || normalized;
    const lastOpenedAt =
      typeof item.lastOpenedAt === 'number' && Number.isFinite(item.lastOpenedAt)
        ? item.lastOpenedAt
        : 0;
    result.push({ filePath: normalized, fileName, lastOpenedAt });
    if (result.length >= MAX_RECENT_FILES) break;
  }
  return result;
}

function sanitizeForestFolders(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const result = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    if (typeof item.folderPath !== 'string' || !item.folderPath.trim()) continue;
    const normalized = path.normalize(item.folderPath.trim());
    const key = normalizePathKey(normalized);
    if (seen.has(key)) continue;
    seen.add(key);
    const name =
      typeof item.name === 'string' && item.name.trim()
        ? item.name.trim()
        : path.basename(normalized) || normalized;
    const addedAt =
      typeof item.addedAt === 'number' && Number.isFinite(item.addedAt) ? item.addedAt : 0;
    result.push({ folderPath: normalized, name, addedAt });
    if (result.length >= MAX_FOREST_FOLDERS) break;
  }
  return result;
}

function sanitizeCustomTemplates(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const result = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    if (typeof item.id !== 'string' || !item.id.trim()) continue;
    if (typeof item.name !== 'string' || !item.name.trim()) continue;
    if (
      typeof item.xml !== 'string' ||
      !item.xml.trim() ||
      item.xml.length > MAX_TEMPLATE_XML_LENGTH
    ) {
      continue;
    }
    const id = item.id.trim();
    if (seen.has(id)) continue;
    seen.add(id);
    const createdAt =
      typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
        ? item.createdAt
        : Date.now();
    const updatedAt =
      typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt)
        ? item.updatedAt
        : createdAt;
    const category =
      typeof item.category === 'string' && VALID_TEMPLATE_CATEGORIES.has(item.category)
        ? item.category
        : undefined;
    const group =
      typeof item.group === 'string' && item.group.trim() ? item.group.trim() : undefined;
    result.push({
      id,
      name: item.name.trim(),
      description: typeof item.description === 'string' ? item.description.trim() : '',
      icon: typeof item.icon === 'string' && item.icon.trim() ? item.icon.trim() : '⭐',
      ...(category && category !== 'custom' ? { category } : {}),
      ...(group ? { group } : {}),
      xml: item.xml,
      createdAt,
      updatedAt,
    });
    if (result.length >= MAX_CUSTOM_TEMPLATES) break;
  }
  return result;
}

function sanitizeTemplateUsage(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const entries = [];
  for (const [key, val] of Object.entries(raw)) {
    const id = typeof key === 'string' ? key.trim() : '';
    if (!id) continue;
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      entries.push([id, val]);
    }
  }
  entries.sort((a, b) => b[1] - a[1]);
  return Object.fromEntries(entries.slice(0, MAX_TEMPLATE_USAGE_ENTRIES));
}

function createSettingsStore(settingsFilePath) {
  function readSettings() {
    try {
      if (!fs.existsSync(settingsFilePath)) {
        return {};
      }
      const raw = fs.readFileSync(settingsFilePath, 'utf8');
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function writeSettings(next) {
    try {
      fs.mkdirSync(path.dirname(settingsFilePath), { recursive: true });
      fs.writeFileSync(settingsFilePath, JSON.stringify(next, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to save settings:', err);
    }
  }

  function getLastUsedDir() {
    const settings = readSettings();
    return isExistingDirectory(settings.lastUsedDir) ? settings.lastUsedDir : undefined;
  }

  function saveLastUsedDir(dirPath) {
    if (!isExistingDirectory(dirPath)) {
      return;
    }
    const current = readSettings();
    writeSettings({
      ...current,
      lastUsedDir: path.normalize(dirPath),
    });
  }

  function buildWorkspaceState(settings) {
    const recentFiles = sanitizeRecentFiles(settings.recentFiles);
    const forestFolders = sanitizeForestFolders(settings.forestFolders);
    const lastScannedFolder = isExistingDirectory(settings.lastScannedFolder)
      ? path.normalize(settings.lastScannedFolder)
      : undefined;
    return {
      recentFiles,
      forestFolders,
      ...(lastScannedFolder ? { lastScannedFolder } : {}),
    };
  }

  function getWorkspaceState() {
    return buildWorkspaceState(readSettings());
  }

  function addRecentFile(filePath) {
    if (typeof filePath !== 'string' || !filePath.trim()) {
      return getWorkspaceState();
    }
    const normalized = path.normalize(filePath.trim());
    const key = normalizePathKey(normalized);
    const current = readSettings();
    const existing = sanitizeRecentFiles(current.recentFiles);
    const filtered = existing.filter(entry => normalizePathKey(entry.filePath) !== key);
    const nextRecent = [
      {
        filePath: normalized,
        fileName: path.basename(normalized) || normalized,
        lastOpenedAt: Date.now(),
      },
      ...filtered,
    ].slice(0, MAX_RECENT_FILES);

    const nextSettings = {
      ...current,
      recentFiles: nextRecent,
    };
    writeSettings(nextSettings);
    return buildWorkspaceState(nextSettings);
  }

  function removeRecentFile(filePath) {
    if (typeof filePath !== 'string' || !filePath.trim()) {
      return getWorkspaceState();
    }
    const key = normalizePathKey(filePath.trim());
    const current = readSettings();
    const existing = sanitizeRecentFiles(current.recentFiles);
    const nextRecent = existing.filter(entry => normalizePathKey(entry.filePath) !== key);
    if (nextRecent.length === existing.length) {
      return buildWorkspaceState(current);
    }
    const nextSettings = {
      ...current,
      recentFiles: nextRecent,
    };
    writeSettings(nextSettings);
    return buildWorkspaceState(nextSettings);
  }

  function clearRecentFiles() {
    const current = readSettings();
    const nextSettings = {
      ...current,
      recentFiles: [],
    };
    writeSettings(nextSettings);
    return buildWorkspaceState(nextSettings);
  }

  function addForestFolder(folderPath) {
    if (!isExistingDirectory(folderPath)) {
      return getWorkspaceState();
    }
    const normalized = path.normalize(folderPath.trim());
    const key = normalizePathKey(normalized);
    const current = readSettings();
    const existing = sanitizeForestFolders(current.forestFolders);
    const matched = existing.find(entry => normalizePathKey(entry.folderPath) === key);
    const filtered = existing.filter(entry => normalizePathKey(entry.folderPath) !== key);
    const nextFolders = [
      {
        folderPath: normalized,
        name: path.basename(normalized) || normalized,
        addedAt: matched ? matched.addedAt : Date.now(),
      },
      ...filtered,
    ].slice(0, MAX_FOREST_FOLDERS);

    const nextSettings = {
      ...current,
      forestFolders: nextFolders,
    };
    writeSettings(nextSettings);
    return buildWorkspaceState(nextSettings);
  }

  function removeForestFolder(folderPath) {
    if (typeof folderPath !== 'string' || !folderPath.trim()) {
      return getWorkspaceState();
    }
    const key = normalizePathKey(folderPath.trim());
    const current = readSettings();
    const existing = sanitizeForestFolders(current.forestFolders);
    const nextFolders = existing.filter(entry => normalizePathKey(entry.folderPath) !== key);
    if (nextFolders.length === existing.length) {
      return buildWorkspaceState(current);
    }
    const nextSettings = {
      ...current,
      forestFolders: nextFolders,
    };
    writeSettings(nextSettings);
    return buildWorkspaceState(nextSettings);
  }

  function saveLastScannedFolder(folderPath) {
    if (!isExistingDirectory(folderPath)) {
      return getWorkspaceState();
    }
    const normalized = path.normalize(folderPath.trim());
    const current = readSettings();
    const nextSettings = {
      ...current,
      lastUsedDir: normalized,
      lastScannedFolder: normalized,
    };
    writeSettings(nextSettings);
    return buildWorkspaceState(nextSettings);
  }

  function getCustomTemplates() {
    return sanitizeCustomTemplates(readSettings().customTemplates);
  }

  function saveCustomTemplate(record) {
    if (!record || typeof record !== 'object') {
      return getCustomTemplates();
    }
    const sanitizedIncoming = sanitizeCustomTemplates([record]);
    if (sanitizedIncoming.length === 0) {
      return getCustomTemplates();
    }
    const incoming = sanitizedIncoming[0];
    const current = readSettings();
    const existing = sanitizeCustomTemplates(current.customTemplates);
    const matched = existing.find(item => item.id === incoming.id);
    const filtered = existing.filter(item => item.id !== incoming.id);
    const nextTemplates = [
      {
        ...incoming,
        createdAt: matched ? matched.createdAt : incoming.createdAt,
      },
      ...filtered,
    ].slice(0, MAX_CUSTOM_TEMPLATES);

    writeSettings({
      ...current,
      customTemplates: nextTemplates,
    });
    return nextTemplates;
  }

  function deleteCustomTemplate(templateId) {
    if (typeof templateId !== 'string' || !templateId.trim()) {
      return getCustomTemplates();
    }
    const targetId = templateId.trim();
    const current = readSettings();
    const existing = sanitizeCustomTemplates(current.customTemplates);
    const nextTemplates = existing.filter(item => item.id !== targetId);
    if (nextTemplates.length === existing.length) {
      return existing;
    }
    writeSettings({
      ...current,
      customTemplates: nextTemplates,
    });
    return nextTemplates;
  }

  function getTemplateUsage() {
    return sanitizeTemplateUsage(readSettings().templateUsage);
  }

  function recordTemplateUsage(templateId, now = Date.now()) {
    if (typeof templateId !== 'string' || !templateId.trim()) {
      return getTemplateUsage();
    }
    const id = templateId.trim();
    const ts = typeof now === 'number' && Number.isFinite(now) && now > 0 ? now : Date.now();
    const current = readSettings();
    const existing = sanitizeTemplateUsage(current.templateUsage);
    const nextUsage = sanitizeTemplateUsage({
      ...existing,
      [id]: ts,
    });
    writeSettings({
      ...current,
      templateUsage: nextUsage,
    });
    return nextUsage;
  }

  function getLanguage() {
    return sanitizeLanguageSetting(readSettings().language);
  }

  function saveLanguage(setting) {
    const safe = sanitizeLanguageSetting(setting);
    const current = readSettings();
    writeSettings({
      ...current,
      language: safe,
    });
    return safe;
  }

  function getAutoSaveEnabled() {
    const raw = readSettings().autoSaveEnabled;
    return typeof raw === 'boolean' ? raw : true;
  }

  function saveAutoSaveEnabled(enabled) {
    const safe = typeof enabled === 'boolean' ? enabled : true;
    const current = readSettings();
    writeSettings({
      ...current,
      autoSaveEnabled: safe,
    });
    return safe;
  }

  return {
    getLastUsedDir,
    saveLastUsedDir,
    getWorkspaceState,
    addRecentFile,
    removeRecentFile,
    clearRecentFiles,
    addForestFolder,
    removeForestFolder,
    saveLastScannedFolder,
    getCustomTemplates,
    saveCustomTemplate,
    deleteCustomTemplate,
    getTemplateUsage,
    recordTemplateUsage,
    getLanguage,
    saveLanguage,
    getAutoSaveEnabled,
    saveAutoSaveEnabled,
  };
}

module.exports = {
  MAX_RECENT_FILES,
  MAX_FOREST_FOLDERS,
  MAX_CUSTOM_TEMPLATES,
  MAX_TEMPLATE_USAGE_ENTRIES,
  sanitizeFileName,
  resolveSaveDefaultPath,
  createSettingsStore,
};
