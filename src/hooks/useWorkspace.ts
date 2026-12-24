import { useCallback, useEffect, useRef, useState } from 'react';
import { translate, type Locale } from '../i18n';
import { parseScannedRawFiles } from '../services/freeMindSearchEngine';
import type { FreeMindMap } from '../types/freemind';
import type {
  ActiveForestFolderData,
  ForestFolderEntry,
  WorkspaceState,
} from '../types/workspace';
import {
  EMPTY_WORKSPACE_STATE,
  addForestFolderToState,
  addRecentFileToState,
  clearRecentFilesInState,
  loadWorkspaceFromStorage,
  normalizeWorkspacePathKey,
  persistWorkspaceToStorage,
  removeForestFolderFromState,
  removeRecentFileFromState,
} from '../utils/workspaceStorage';

export interface ScanForestFolderResult {
  ok: boolean;
  data?: ActiveForestFolderData;
  code?: string;
  error?: string;
}

export interface ScanAllForestFoldersOptions {
  force?: boolean;
  silent?: boolean;
  maxAgeMs?: number;
  fallbackTabFilePaths?: string[];
}

export interface ScanAllForestFoldersResult {
  ok: boolean;
  scannedCount: number;
}

const MAX_FALLBACK_SAME_FOLDERS = 5;

function getParentDirectory(filePath: string): string | null {
  const trimmed = filePath.trim();
  const lastSlash = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'));
  if (lastSlash <= 0) return null;
  return trimmed.slice(0, lastSlash);
}

function upsertForestFolderData(
  list: ActiveForestFolderData[],
  entry: ActiveForestFolderData
): ActiveForestFolderData[] {
  const key = normalizeWorkspacePathKey(entry.folderPath);
  const idx = list.findIndex(item => normalizeWorkspacePathKey(item.folderPath) === key);
  if (idx === -1) {
    return [...list, entry];
  }
  const next = [...list];
  next[idx] = entry;
  return next;
}

export function useWorkspace(locale: Locale = 'ja') {
  const [workspace, setWorkspace] = useState<WorkspaceState>(() =>
    typeof window !== 'undefined' && window.electronAPI
      ? EMPTY_WORKSPACE_STATE
      : loadWorkspaceFromStorage()
  );
  const [activeForestFolder, setActiveForestFolder] = useState<ActiveForestFolderData | null>(null);
  const [isScanningForestFolder, setIsScanningForestFolder] = useState(false);
  const [scannedForestFolders, setScannedForestFolders] = useState<ActiveForestFolderData[]>([]);
  const [isScanningAllForestFolders, setIsScanningAllForestFolders] = useState(false);

  const workspaceRef = useRef(workspace);
  const scannedForestFoldersRef = useRef(scannedForestFolders);
  const inFlightFolderKeysRef = useRef<Set<string>>(new Set());
  const activeAllScanCountRef = useRef(0);

  useEffect(() => {
    workspaceRef.current = workspace;
  }, [workspace]);

  useEffect(() => {
    scannedForestFoldersRef.current = scannedForestFolders;
  }, [scannedForestFolders]);

  const refreshWorkspace = useCallback(async () => {
    const getWorkspaceState = window.electronAPI?.getWorkspaceState;
    if (!getWorkspaceState) return;
    try {
      const state = await getWorkspaceState();
      if (state) {
        setWorkspace(state);
      }
    } catch (err) {
      console.warn('Failed to load workspace state:', err);
    }
  }, []);

  useEffect(() => {
    refreshWorkspace();
  }, [refreshWorkspace]);

  const recordRecentFile = useCallback(
    (filePath: string, fileName?: string) => {
      if (window.electronAPI?.getWorkspaceState) {
        refreshWorkspace();
        return;
      }
      setWorkspace(prev => {
        const next = addRecentFileToState(prev, filePath, fileName);
        persistWorkspaceToStorage(next);
        return next;
      });
    },
    [refreshWorkspace]
  );

  const removeRecentFile = useCallback(async (filePath: string) => {
    const apiRemove = window.electronAPI?.removeRecentFile;
    if (apiRemove) {
      try {
        const state = await apiRemove(filePath);
        setWorkspace(state);
      } catch (err) {
        console.warn('Failed to remove recent file:', err);
      }
      return;
    }
    setWorkspace(prev => {
      const next = removeRecentFileFromState(prev, filePath);
      persistWorkspaceToStorage(next);
      return next;
    });
  }, []);

  const clearRecentFiles = useCallback(async () => {
    const apiClear = window.electronAPI?.clearRecentFiles;
    if (apiClear) {
      try {
        const state = await apiClear();
        setWorkspace(state);
      } catch (err) {
        console.warn('Failed to clear recent files:', err);
      }
      return;
    }
    setWorkspace(prev => {
      const next = clearRecentFilesInState(prev);
      persistWorkspaceToStorage(next);
      return next;
    });
  }, []);

  const pickAndAddForestFolder = useCallback(async (): Promise<ForestFolderEntry | null> => {
    const apiPick = window.electronAPI?.pickForestFolder;
    if (!apiPick) return null;
    try {
      const res = await apiPick();
      if (res?.state) {
        setWorkspace(res.state);
      }
      return res?.addedFolder ?? null;
    } catch (err) {
      console.warn('Failed to pick forest folder:', err);
      return null;
    }
  }, []);

  const addForestFolder = useCallback(async (folderPath: string, name?: string) => {
    const apiAdd = window.electronAPI?.addForestFolder;
    if (apiAdd) {
      try {
        const state = await apiAdd(folderPath);
        setWorkspace(state);
      } catch (err) {
        console.warn('Failed to add forest folder:', err);
      }
      return;
    }
    setWorkspace(prev => {
      const next = addForestFolderToState(prev, folderPath, name);
      persistWorkspaceToStorage(next);
      return next;
    });
  }, []);

  const removeForestFolder = useCallback(async (folderPath: string) => {
    const targetKey = normalizeWorkspacePathKey(folderPath);
    const apiRemove = window.electronAPI?.removeForestFolder;
    if (apiRemove) {
      try {
        const state = await apiRemove(folderPath);
        setWorkspace(state);
      } catch (err) {
        console.warn('Failed to remove forest folder:', err);
      }
    } else {
      setWorkspace(prev => {
        const next = removeForestFolderFromState(prev, folderPath);
        persistWorkspaceToStorage(next);
        return next;
      });
    }

    setActiveForestFolder(prev =>
      prev && normalizeWorkspacePathKey(prev.folderPath) === targetKey ? null : prev
    );
    setScannedForestFolders(prev => {
      const next = prev.filter(item => normalizeWorkspacePathKey(item.folderPath) !== targetKey);
      return next.length === prev.length ? prev : next;
    });
  }, []);

  const applyWorkspaceState = useCallback((state: WorkspaceState) => {
    setWorkspace(state);
  }, []);

  const removeFileFromActiveForestFolder = useCallback((filePath: string) => {
    const targetKey = normalizeWorkspacePathKey(filePath);
    const filterFiles = (folder: ActiveForestFolderData): ActiveForestFolderData => ({
      ...folder,
      files: folder.files.filter(
        f => !f.filePath || normalizeWorkspacePathKey(f.filePath) !== targetKey
      ),
    });
    setActiveForestFolder(prev => (prev ? filterFiles(prev) : prev));
    setScannedForestFolders(prev => {
      let changed = false;
      const next = prev.map(folder => {
        const filtered = filterFiles(folder);
        if (filtered.files.length !== folder.files.length) {
          changed = true;
          return filtered;
        }
        return folder;
      });
      return changed ? next : prev;
    });
  }, []);

  const updateFileInActiveForestFolder = useCallback(
    (
      filePath: string,
      nextMap: FreeMindMap,
      nextXmlContent: string,
      modifiedTimeMs: number = Date.now()
    ) => {
      const targetKey = normalizeWorkspacePathKey(filePath);
      const nextFileSize = new TextEncoder().encode(nextXmlContent).length;
      const updateFolder = (
        folder: ActiveForestFolderData
      ): { folder: ActiveForestFolderData; changed: boolean } => {
        let changed = false;
        const files = folder.files.map(f => {
          if (f.filePath && normalizeWorkspacePathKey(f.filePath) === targetKey) {
            changed = true;
            return {
              ...f,
              map: nextMap,
              xmlContent: nextXmlContent,
              fileSize: nextFileSize,
              modifiedTimeMs,
            };
          }
          return f;
        });
        return changed ? { folder: { ...folder, files }, changed: true } : { folder, changed: false };
      };

      setActiveForestFolder(prev => (prev ? updateFolder(prev).folder : prev));
      setScannedForestFolders(prev => {
        let anyChanged = false;
        const next = prev.map(item => {
          const res = updateFolder(item);
          if (res.changed) anyChanged = true;
          return res.folder;
        });
        return anyChanged ? next : prev;
      });
    },
    []
  );

  const scanForestFolder = useCallback(
    async (
      folderPath: string,
      options?: { silent?: boolean }
    ): Promise<ScanForestFolderResult> => {
      const apiScan = window.electronAPI?.scanMmFolderByPath;
      if (!apiScan) {
        return {
          ok: false,
          error: translate(locale, 'workspace.rescanDesktopOnly'),
        };
      }
      if (!options?.silent) {
        setIsScanningForestFolder(true);
      }
      try {
        const res = await apiScan(folderPath);
        if (!res.ok) {
          return { ok: false, code: res.code, error: res.error };
        }
        const files = parseScannedRawFiles(res.result.files);
        const data: ActiveForestFolderData = {
          folderPath: res.result.rootDir,
          name: res.result.dirName,
          files,
          scannedAt: Date.now(),
          source: 'forest-folder',
        };
        setWorkspace(res.state);
        setActiveForestFolder(data);
        setScannedForestFolders(prev => upsertForestFolderData(prev, data));
        return { ok: true, data };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        };
      } finally {
        if (!options?.silent) {
          setIsScanningForestFolder(false);
        }
      }
    },
    [locale]
  );

  const scanAllForestFolders = useCallback(
    async (options?: ScanAllForestFoldersOptions): Promise<ScanAllForestFoldersResult> => {
      const currentWorkspace = workspaceRef.current;
      const registeredPaths =
        currentWorkspace.forestFolders.length > 0
          ? currentWorkspace.forestFolders.map(f => f.folderPath)
          : currentWorkspace.lastScannedFolder
            ? [currentWorkspace.lastScannedFolder]
            : [];

      // Case A: Registered Forest Folders (or lastScannedFolder fallback)
      if (registeredPaths.length > 0) {
        const apiScan = window.electronAPI?.scanMmFolderByPath;
        if (!apiScan) {
          return { ok: false, scannedCount: 0 };
        }

        const allowedKeys = new Set(registeredPaths.map(p => normalizeWorkspacePathKey(p)));
        setScannedForestFolders(prev => {
          const filtered = prev.filter(
            item =>
              item.source !== 'same-folder' &&
              allowedKeys.has(normalizeWorkspacePathKey(item.folderPath))
          );
          return filtered.length === prev.length ? prev : filtered;
        });

        const cachedByKey = new Map<string, ActiveForestFolderData>();
        for (const entry of scannedForestFoldersRef.current) {
          if (entry.source !== 'same-folder') {
            cachedByKey.set(normalizeWorkspacePathKey(entry.folderPath), entry);
          }
        }

        const targets: Array<{ folderPath: string; key: string }> = [];
        const seenTargetKeys = new Set<string>();
        for (const folderPath of registeredPaths) {
          const key = normalizeWorkspacePathKey(folderPath);
          if (seenTargetKeys.has(key)) continue;
          seenTargetKeys.add(key);
          if (inFlightFolderKeysRef.current.has(key)) continue;
          const cached = cachedByKey.get(key);
          if (!options?.force && cached) {
            if (options?.maxAgeMs === undefined || Date.now() - cached.scannedAt < options.maxAgeMs) {
              continue;
            }
          }
          targets.push({ folderPath, key });
        }

        if (targets.length === 0) {
          return { ok: true, scannedCount: 0 };
        }

        for (const t of targets) {
          inFlightFolderKeysRef.current.add(t.key);
        }
        const trackLoading = !options?.silent;
        if (trackLoading) {
          activeAllScanCountRef.current += 1;
          setIsScanningAllForestFolders(true);
        }

        try {
          const settled = await Promise.allSettled(
            targets.map(async t => {
              const res = await apiScan(t.folderPath, { skipLastScannedUpdate: true });
              if (!res.ok) return null;
              const files = parseScannedRawFiles(res.result.files);
              const data: ActiveForestFolderData = {
                folderPath: res.result.rootDir,
                name: res.result.dirName,
                files,
                scannedAt: Date.now(),
                source: 'forest-folder',
              };
              return data;
            })
          );

          const succeeded: ActiveForestFolderData[] = [];
          for (const item of settled) {
            if (item.status === 'fulfilled' && item.value) {
              succeeded.push(item.value);
            }
          }

          if (succeeded.length > 0) {
            const activeWorkspaceKeys = new Set(
              workspaceRef.current.forestFolders.length > 0
                ? workspaceRef.current.forestFolders.map(f => normalizeWorkspacePathKey(f.folderPath))
                : workspaceRef.current.lastScannedFolder
                  ? [normalizeWorkspacePathKey(workspaceRef.current.lastScannedFolder)]
                  : []
            );
            const validSucceeded = succeeded.filter(d =>
              activeWorkspaceKeys.has(normalizeWorkspacePathKey(d.folderPath))
            );
            if (validSucceeded.length > 0) {
              setScannedForestFolders(prev => {
                let next = prev.filter(
                  item =>
                    item.source !== 'same-folder' &&
                    activeWorkspaceKeys.has(normalizeWorkspacePathKey(item.folderPath))
                );
                for (const data of validSucceeded) {
                  next = upsertForestFolderData(next, data);
                }
                return next;
              });

              const succeededByKey = new Map(
                validSucceeded.map(d => [normalizeWorkspacePathKey(d.folderPath), d])
              );
              setActiveForestFolder(prev => {
                if (!prev) return prev;
                const match = succeededByKey.get(normalizeWorkspacePathKey(prev.folderPath));
                return match ?? prev;
              });
            }
          }

          return { ok: true, scannedCount: succeeded.length };
        } finally {
          for (const t of targets) {
            inFlightFolderKeysRef.current.delete(t.key);
          }
          if (trackLoading) {
            activeAllScanCountRef.current = Math.max(0, activeAllScanCountRef.current - 1);
            if (activeAllScanCountRef.current === 0) {
              setIsScanningAllForestFolders(false);
            }
          }
        }
      }

      // Case B: No registered folder or lastScannedFolder — fallback to same-folder context scan
      const apiContextScan = window.electronAPI?.scanContextFolderForGraph;
      const fallbackPaths = options?.fallbackTabFilePaths ?? [];
      if (!apiContextScan || fallbackPaths.length === 0) {
        return { ok: false, scannedCount: 0 };
      }

      const cachedByDirKey = new Map<string, ActiveForestFolderData>();
      for (const entry of scannedForestFoldersRef.current) {
        cachedByDirKey.set(normalizeWorkspacePathKey(entry.folderPath), entry);
      }
      const targets: Array<{ anchorFilePath: string; dirKey: string }> = [];
      const seenDirKeys = new Set<string>();

      for (const filePath of fallbackPaths) {
        if (!filePath || !/\.mm$/i.test(filePath)) continue;
        const parentDir = getParentDirectory(filePath);
        if (!parentDir) continue;
        const dirKey = normalizeWorkspacePathKey(parentDir);
        if (seenDirKeys.has(dirKey)) continue;
        seenDirKeys.add(dirKey);
        if (inFlightFolderKeysRef.current.has(dirKey)) continue;
        const cached = cachedByDirKey.get(dirKey);
        if (!options?.force && cached) {
          if (options?.maxAgeMs === undefined || Date.now() - cached.scannedAt < options.maxAgeMs) {
            continue;
          }
        }
        targets.push({ anchorFilePath: filePath, dirKey });
        if (targets.length >= MAX_FALLBACK_SAME_FOLDERS) break;
      }

      if (targets.length === 0) {
        return { ok: true, scannedCount: 0 };
      }

      for (const t of targets) {
        inFlightFolderKeysRef.current.add(t.dirKey);
      }
      const trackLoading = !options?.silent;
      if (trackLoading) {
        activeAllScanCountRef.current += 1;
        setIsScanningAllForestFolders(true);
      }

      try {
        const settled = await Promise.allSettled(
          targets.map(async t => {
            const res = await apiContextScan(t.anchorFilePath);
            if (!res.ok) return null;
            const files = parseScannedRawFiles(res.files);
            const data: ActiveForestFolderData = {
              folderPath: res.folderPath,
              name: res.folderName,
              files,
              scannedAt: Date.now(),
              source: res.source,
            };
            return data;
          })
        );

        const succeeded: ActiveForestFolderData[] = [];
        for (const item of settled) {
          if (item.status === 'fulfilled' && item.value) {
            succeeded.push(item.value);
          }
        }

        if (succeeded.length > 0) {
          setScannedForestFolders(prev => {
            let next = prev;
            for (const data of succeeded) {
              next = upsertForestFolderData(next, data);
            }
            return next;
          });
        }

        return { ok: true, scannedCount: succeeded.length };
      } finally {
        for (const t of targets) {
          inFlightFolderKeysRef.current.delete(t.dirKey);
        }
        if (trackLoading) {
          activeAllScanCountRef.current = Math.max(0, activeAllScanCountRef.current - 1);
          if (activeAllScanCountRef.current === 0) {
            setIsScanningAllForestFolders(false);
          }
        }
      }
    },
    []
  );

  const clearActiveForestFolder = useCallback(() => {
    setActiveForestFolder(null);
  }, []);

  return {
    workspace,
    activeForestFolder,
    isScanningForestFolder,
    scannedForestFolders,
    isScanningAllForestFolders,
    refreshWorkspace,
    applyWorkspaceState,
    recordRecentFile,
    removeRecentFile,
    clearRecentFiles,
    pickAndAddForestFolder,
    addForestFolder,
    removeForestFolder,
    removeFileFromActiveForestFolder,
    updateFileInActiveForestFolder,
    scanForestFolder,
    scanAllForestFolders,
    clearActiveForestFolder,
  };
}
