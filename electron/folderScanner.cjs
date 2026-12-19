const fs = require('node:fs');
const path = require('node:path');

const TEMPLATES_DIR_NAME = '_templates';
const LIMITED_SCAN_SKIP_DIRS = new Set([
  'node_modules',
  'appdata',
  'program files',
  'program files (x86)',
  'windows',
  'dist',
  'build',
  'release',
]);

/**
 * Recursively collects `.mm` files under `rootDir`.
 */
async function collectMmFiles(rootDir, { skipTemplatesDir = false } = {}) {
  const files = [];

  async function traverse(currentDir, currentRelPath) {
    let entries;
    try {
      entries = await fs.promises.readdir(currentDir, { withFileTypes: true });
    } catch (err) {
      console.warn(`Failed to read directory ${currentDir}:`, err);
      return;
    }

    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.name.startsWith('$')) {
        continue;
      }
      if (entry.isSymbolicLink()) {
        continue;
      }

      const fullPath = path.join(currentDir, entry.name);

      if (entry.isDirectory()) {
        if (skipTemplatesDir && entry.name.toLowerCase() === TEMPLATES_DIR_NAME) {
          continue;
        }
        const nextRelPath = currentRelPath ? `${currentRelPath}/${entry.name}` : entry.name;
        await traverse(fullPath, nextRelPath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.mm')) {
        try {
          const [xmlContent, fileStat] = await Promise.all([
            fs.promises.readFile(fullPath, 'utf8'),
            fs.promises.stat(fullPath),
          ]);
          files.push({
            filePath: fullPath,
            fileName: entry.name,
            relativePath: currentRelPath || '.',
            xmlContent,
            fileSize: fileStat.size,
            modifiedTimeMs: Math.round(fileStat.mtimeMs),
          });
        } catch (err) {
          console.warn(`Failed to read ${fullPath}:`, err);
        }
      }
    }
  }

  await traverse(rootDir, '');
  return files;
}

/**
 * Recursively scans a directory for FreeMind (.mm) files while skipping hidden entries, symlinks,
 * and `_templates/` subdirectories.
 */
async function scanMmDirectory(rootDir) {
  if (typeof rootDir !== 'string' || !rootDir.trim()) {
    throw new Error('Target directory path must be a non-empty string.');
  }

  const normalizedRoot = path.resolve(rootDir);
  let rootStat;
  try {
    rootStat = await fs.promises.stat(normalizedRoot);
  } catch (err) {
    throw new Error(`Directory not found: ${normalizedRoot}`, { cause: err });
  }
  if (!rootStat.isDirectory()) {
    throw new Error(`Path is not a directory: ${normalizedRoot}`);
  }

  const files = await collectMmFiles(normalizedRoot, { skipTemplatesDir: true });

  return {
    rootDir: normalizedRoot,
    dirName: path.basename(normalizedRoot) || normalizedRoot,
    files,
  };
}

/**
 * Scans `<forestFolderPath>/_templates` for `.mm` template files.
 * Returns an empty `files` list when `_templates` does not exist.
 */
async function scanForestTemplatesDirectory(forestFolderPath) {
  if (typeof forestFolderPath !== 'string' || !forestFolderPath.trim()) {
    throw new Error('Forest folder path must be a non-empty string.');
  }

  const normalizedForest = path.resolve(forestFolderPath);
  const templatesDir = path.join(normalizedForest, TEMPLATES_DIR_NAME);

  let dirStat;
  try {
    dirStat = await fs.promises.stat(templatesDir);
  } catch {
    return {
      forestFolderPath: normalizedForest,
      templatesDir,
      files: [],
    };
  }
  if (!dirStat.isDirectory()) {
    return {
      forestFolderPath: normalizedForest,
      templatesDir,
      files: [],
    };
  }

  const files = await collectMmFiles(templatesDir, { skipTemplatesDir: false });
  files.sort((a, b) => a.fileName.localeCompare(b.fileName, 'ja'));

  return {
    forestFolderPath: normalizedForest,
    templatesDir,
    files,
  };
}

/**
 * Scans a directory for `.mm` files using BFS by directory depth with safety caps
 * (depth, total file count, max file size, and system/build directory exclusions).
 */
async function scanMmDirectoryLimited(rootDir, options = {}) {
  if (typeof rootDir !== 'string' || !rootDir.trim()) {
    throw new Error('Target directory path must be a non-empty string.');
  }

  const maxDepthOption =
    typeof options.maxDepth === 'number' && Number.isFinite(options.maxDepth)
      ? Math.max(0, Math.floor(options.maxDepth))
      : 2;
  const maxFiles =
    typeof options.maxFiles === 'number' && Number.isFinite(options.maxFiles)
      ? Math.max(1, Math.floor(options.maxFiles))
      : 150;
  const maxFileBytes =
    typeof options.maxFileBytes === 'number' && Number.isFinite(options.maxFileBytes)
      ? Math.max(1, Math.floor(options.maxFileBytes))
      : 5 * 1024 * 1024;
  const skipTemplatesDir = options.skipTemplatesDir !== false;

  const normalizedRoot = path.resolve(rootDir);
  let rootStat;
  try {
    rootStat = await fs.promises.stat(normalizedRoot);
  } catch (err) {
    throw new Error(`Directory not found: ${normalizedRoot}`, { cause: err });
  }
  if (!rootStat.isDirectory()) {
    throw new Error(`Path is not a directory: ${normalizedRoot}`);
  }

  const isFsRoot = path.dirname(normalizedRoot) === normalizedRoot;
  const effectiveMaxDepth = isFsRoot ? 0 : maxDepthOption;

  const files = [];
  let truncated = false;
  const queue = [{ dir: normalizedRoot, relPath: '', depth: 0 }];

  while (queue.length > 0) {
    const current = queue.shift();
    let entries;
    try {
      entries = await fs.promises.readdir(current.dir, { withFileTypes: true });
    } catch (err) {
      console.warn(`Failed to read directory ${current.dir}:`, err);
      continue;
    }

    const subdirs = [];

    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.name.startsWith('$')) {
        continue;
      }
      if (entry.isSymbolicLink()) {
        continue;
      }

      const fullPath = path.join(current.dir, entry.name);

      if (entry.isDirectory()) {
        if (current.depth >= effectiveMaxDepth) {
          continue;
        }
        const lowerName = entry.name.toLowerCase();
        if (skipTemplatesDir && lowerName === TEMPLATES_DIR_NAME) {
          continue;
        }
        if (LIMITED_SCAN_SKIP_DIRS.has(lowerName)) {
          continue;
        }
        const nextRelPath = current.relPath ? `${current.relPath}/${entry.name}` : entry.name;
        subdirs.push({ dir: fullPath, relPath: nextRelPath, depth: current.depth + 1 });
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.mm')) {
        if (files.length >= maxFiles) {
          truncated = true;
          break;
        }
        try {
          const fileStat = await fs.promises.stat(fullPath);
          if (fileStat.size > maxFileBytes) {
            continue;
          }
          const xmlContent = await fs.promises.readFile(fullPath, 'utf8');
          files.push({
            filePath: fullPath,
            fileName: entry.name,
            relativePath: current.relPath || '.',
            xmlContent,
            fileSize: fileStat.size,
            modifiedTimeMs: Math.round(fileStat.mtimeMs),
          });
        } catch (err) {
          console.warn(`Failed to read ${fullPath}:`, err);
        }
      }
    }

    if (truncated) {
      break;
    }
    for (const sub of subdirs) {
      queue.push(sub);
    }
  }

  return {
    rootDir: normalizedRoot,
    dirName: path.basename(normalizedRoot) || normalizedRoot,
    files,
    truncated,
  };
}

module.exports = {
  TEMPLATES_DIR_NAME,
  scanMmDirectory,
  scanMmDirectoryLimited,
  scanForestTemplatesDirectory,
};
