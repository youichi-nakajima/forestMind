import type { MapTab } from '../hooks/useMindMap';
import { parseFreeMindXml } from '../parser/freemindParser';
import { parseScannedRawFiles } from '../services/freeMindSearchEngine';
import type {
  ElectronGraphContextScanResult,
  ElectronGraphReadMmResult,
} from '../types/electron';
import type { FreeMindMap } from '../types/freemind';
import type { ActiveForestFolderData } from '../types/workspace';
import { collectMapLinks, type DiscoveredForestMap } from './forestGraph';
import { parseForestMindLink } from './nodeLinks';
import { normalizePathForCompare, resolveRelativeMmPath } from './portalNodes';

export interface RelatedGraphDiscoveryResult {
  discoveredMaps: DiscoveredForestMap[];
  contextSource: 'forest-folder' | 'same-folder' | null;
  contextFolderPath?: string;
  contextFolderName?: string;
  contextTruncated?: boolean;
  linkedFileCount: number;
}

export const EMPTY_RELATED_DISCOVERY: RelatedGraphDiscoveryResult = {
  discoveredMaps: [],
  contextSource: null,
  linkedFileCount: 0,
};

export interface DiscoverRelatedForestMapsParams {
  tabs: MapTab[];
  activeTabId?: string;
  activeForestFolder?: ActiveForestFolderData | null;
  forestFolders?: readonly ActiveForestFolderData[];
  scope: 'all' | 'related';
  anchorNodeId?: string | null;
  readMmFile?: (
    targetPath: string,
    baseFilePath?: string
  ) => Promise<ElectronGraphReadMmResult>;
  scanContextFolder?: (anchorFilePath: string) => Promise<ElectronGraphContextScanResult>;
  maxLinkedFiles?: number;
  maxLinkDepth?: number;
  signal?: AbortSignal;
}

interface GraphEntry {
  nodeKey: string;
  tabId?: string;
  filePath?: string;
  map: FreeMindMap;
}

interface PendingFetch {
  rawTarget: string;
  baseFilePath?: string;
  normalizedKey: string;
  nextDepth: number;
}

const DEFAULT_MAX_LINKED_FILES = 40;
const DEFAULT_MAX_LINK_DEPTH = 4;
const FETCH_CONCURRENCY = 6;

/**
 * Returns true if `filePath` is strictly inside `folderPath` (respecting directory boundaries).
 */
export function isPathWithinFolder(filePath: string, folderPath: string): boolean {
  const normFile = normalizePathForCompare(filePath);
  const normFolder = normalizePathForCompare(folderPath).replace(/\/+$/, '');
  if (!normFile || !normFolder) return false;
  return normFile.startsWith(`${normFolder}/`);
}

function getFileNameFromPath(filePath: string): string {
  const parts = filePath.split(/[\\/]/);
  return parts[parts.length - 1] || filePath;
}

function buildUndirectedSeedComponent(
  anchor: GraphEntry,
  entries: GraphEntry[],
  entryByTabId: Map<string, GraphEntry>,
  entryByPath: Map<string, GraphEntry>
): GraphEntry[] {
  const adjacency = new Map<string, Set<string>>();
  const entryByKey = new Map<string, GraphEntry>();

  for (const e of entries) {
    entryByKey.set(e.nodeKey, e);
    if (!adjacency.has(e.nodeKey)) {
      adjacency.set(e.nodeKey, new Set());
    }
  }

  for (const src of entries) {
    const links = collectMapLinks(src.map.root);
    for (const rawLink of links) {
      const parsed = parseForestMindLink(rawLink);
      let dst: GraphEntry | undefined;
      if (parsed.kind === 'forest' && parsed.tabId) {
        dst = entryByTabId.get(parsed.tabId);
      } else if (parsed.kind === 'file' && /\.mm$/i.test(parsed.filePath)) {
        const resolved = resolveRelativeMmPath(src.filePath, parsed.filePath);
        dst = entryByPath.get(normalizePathForCompare(resolved));
      }
      if (!dst || dst.nodeKey === src.nodeKey) continue;
      adjacency.get(src.nodeKey)!.add(dst.nodeKey);
      adjacency.get(dst.nodeKey)!.add(src.nodeKey);
    }
  }

  const visited = new Set<string>([anchor.nodeKey]);
  const queue: string[] = [anchor.nodeKey];
  const component: GraphEntry[] = [anchor];

  while (queue.length > 0) {
    const curKey = queue.shift()!;
    const neighbors = adjacency.get(curKey);
    if (!neighbors) continue;
    for (const nextKey of neighbors) {
      if (visited.has(nextKey)) continue;
      const nextEntry = entryByKey.get(nextKey);
      if (!nextEntry) continue;
      visited.add(nextKey);
      queue.push(nextKey);
      component.push(nextEntry);
    }
  }

  return component;
}

/**
 * Discovers unopened `.mm` maps relevant to the Forest Knowledge Graph:
 * - ② (when `scope === 'related'`): automatically scans the anchor's registered Forest Folder
 *   or lightweight same-folder context to capture backlinks from unopened files.
 * - ① (both scopes when `readMmFile` is provided): recursively loads unopened outgoing `.mm`
 *   links with cycle protection, depth cap, and file count cap.
 */
export async function discoverRelatedForestMaps(
  params: DiscoverRelatedForestMapsParams
): Promise<RelatedGraphDiscoveryResult> {
  const {
    tabs,
    activeTabId,
    activeForestFolder = null,
    forestFolders,
    scope,
    anchorNodeId = null,
    readMmFile,
    scanContextFolder,
    maxLinkedFiles = DEFAULT_MAX_LINKED_FILES,
    maxLinkDepth = DEFAULT_MAX_LINK_DEPTH,
    signal,
  } = params;
  const effectiveFolders: readonly ActiveForestFolderData[] =
    forestFolders && forestFolders.length > 0
      ? forestFolders
      : activeForestFolder
        ? [activeForestFolder]
        : [];

  if (signal?.aborted) {
    return EMPTY_RELATED_DISCOVERY;
  }

  const discoveredMaps: DiscoveredForestMap[] = [];
  let contextSource: 'forest-folder' | 'same-folder' | null = null;
  let contextFolderPath: string | undefined;
  let contextFolderName: string | undefined;
  let contextTruncated: boolean | undefined;
  let linkedFileCount = 0;

  // Step A: Index all open tabs and activeForestFolder files
  const allEntries: GraphEntry[] = [];
  const entryByTabId = new Map<string, GraphEntry>();
  const knownByPath = new Map<string, GraphEntry>();

  for (const tab of tabs) {
    const entry: GraphEntry = {
      nodeKey: `tab:${tab.id}`,
      tabId: tab.id,
      filePath: tab.filePath,
      map: tab.map,
    };
    allEntries.push(entry);
    entryByTabId.set(tab.id, entry);
    if (tab.filePath) {
      const pathKey = normalizePathForCompare(tab.filePath);
      if (pathKey) {
        knownByPath.set(pathKey, entry);
      }
    }
  }

  for (const folder of effectiveFolders) {
    for (const fileItem of folder.files) {
      if (!fileItem.filePath) continue;
      const pathKey = normalizePathForCompare(fileItem.filePath);
      if (!pathKey || knownByPath.has(pathKey)) continue;
      const entry: GraphEntry = {
        nodeKey: `file:${pathKey}`,
        filePath: fileItem.filePath,
        map: fileItem.map,
      };
      allEntries.push(entry);
      knownByPath.set(pathKey, entry);
    }
  }

  // Resolve anchor entry (for scope === 'related')
  let anchorEntry: GraphEntry | undefined;
  if (anchorNodeId) {
    if (anchorNodeId.startsWith('tab:')) {
      anchorEntry = entryByTabId.get(anchorNodeId.slice('tab:'.length));
    } else if (anchorNodeId.startsWith('file:')) {
      const rawKey = anchorNodeId.slice('file:'.length);
      anchorEntry = knownByPath.get(rawKey) || knownByPath.get(normalizePathForCompare(rawKey));
    }
  }
  if (!anchorEntry && activeTabId) {
    anchorEntry = entryByTabId.get(activeTabId);
  }
  if (!anchorEntry) {
    anchorEntry = allEntries[0];
  }

  // Step B: ② Context folder auto-scan (only in 'related' scope)
  if (
    scope === 'related' &&
    anchorEntry?.filePath &&
    scanContextFolder &&
    !effectiveFolders.some(folder => isPathWithinFolder(anchorEntry!.filePath!, folder.folderPath))
  ) {
    try {
      const res = await scanContextFolder(anchorEntry.filePath);
      if (signal?.aborted) {
        return EMPTY_RELATED_DISCOVERY;
      }
      if (res.ok) {
        contextSource = res.source;
        contextFolderPath = res.folderPath;
        contextFolderName = res.folderName;
        contextTruncated = res.truncated;

        const parsedItems = parseScannedRawFiles(res.files);
        for (const item of parsedItems) {
          if (!item.filePath) continue;
          const pathKey = normalizePathForCompare(item.filePath);
          if (!pathKey || knownByPath.has(pathKey)) continue;

          discoveredMaps.push({
            filePath: item.filePath,
            fileName: item.fileName,
            map: item.map,
            modifiedTimeMs: item.modifiedTimeMs,
            sourceKind: res.source,
          });

          const entry: GraphEntry = {
            nodeKey: `file:${pathKey}`,
            filePath: item.filePath,
            map: item.map,
          };
          allEntries.push(entry);
          knownByPath.set(pathKey, entry);
        }
      }
    } catch {
      // Ignore context scan errors so outgoing link traversal can still run
    }
  }

  if (signal?.aborted) {
    return EMPTY_RELATED_DISCOVERY;
  }

  // Step C: ① Recursive outgoing `.mm` link traversal
  if (readMmFile && maxLinkedFiles > 0 && maxLinkDepth > 0) {
    const seedEntries: GraphEntry[] =
      scope === 'related' && anchorEntry
        ? buildUndirectedSeedComponent(anchorEntry, allEntries, entryByTabId, knownByPath)
        : tabs
            .map(t => entryByTabId.get(t.id))
            .filter((e): e is GraphEntry => Boolean(e));

    const visitedKeys = new Set<string>();
    const attemptedPaths = new Set<string>();
    const frontier: Array<{ entry: GraphEntry; depth: number }> = [];

    for (const seed of seedEntries) {
      if (visitedKeys.has(seed.nodeKey)) continue;
      visitedKeys.add(seed.nodeKey);
      frontier.push({ entry: seed, depth: 0 });
    }

    while (frontier.length > 0 && !signal?.aborted) {
      const pendingFetches: PendingFetch[] = [];
      const currentBatch = frontier.splice(0, frontier.length);

      for (const { entry, depth } of currentBatch) {
        const links = collectMapLinks(entry.map.root);
        for (const rawLink of links) {
          const parsed = parseForestMindLink(rawLink);

          if (parsed.kind === 'forest' && parsed.tabId) {
            const tabEntry = entryByTabId.get(parsed.tabId);
            if (tabEntry && !visitedKeys.has(tabEntry.nodeKey)) {
              visitedKeys.add(tabEntry.nodeKey);
              frontier.push({ entry: tabEntry, depth });
            }
            continue;
          }

          if (parsed.kind === 'file' && /\.mm$/i.test(parsed.filePath)) {
            const resolved = resolveRelativeMmPath(entry.filePath, parsed.filePath);
            const pathKey = normalizePathForCompare(resolved);
            if (!pathKey) continue;

            const existing = knownByPath.get(pathKey);
            if (existing) {
              if (!visitedKeys.has(existing.nodeKey)) {
                visitedKeys.add(existing.nodeKey);
                frontier.push({ entry: existing, depth: depth + 1 });
              }
              continue;
            }

            if (depth < maxLinkDepth && !attemptedPaths.has(pathKey)) {
              attemptedPaths.add(pathKey);
              pendingFetches.push({
                rawTarget: parsed.filePath,
                baseFilePath: entry.filePath,
                normalizedKey: pathKey,
                nextDepth: depth + 1,
              });
            }
          }
        }
      }

      if (pendingFetches.length === 0 || linkedFileCount >= maxLinkedFiles) {
        continue;
      }

      const remainingBudget = maxLinkedFiles - linkedFileCount;
      const toFetch = pendingFetches.slice(0, remainingBudget);

      for (let i = 0; i < toFetch.length; i += FETCH_CONCURRENCY) {
        if (signal?.aborted || linkedFileCount >= maxLinkedFiles) {
          break;
        }
        const chunk = toFetch.slice(i, i + FETCH_CONCURRENCY);
        const results = await Promise.all(
          chunk.map(async req => {
            try {
              const res = await readMmFile(req.rawTarget, req.baseFilePath);
              return { req, res };
            } catch {
              return { req, res: null };
            }
          })
        );

        if (signal?.aborted) {
          return EMPTY_RELATED_DISCOVERY;
        }

        for (const { req, res } of results) {
          if (!res || !res.ok || !res.xmlContent || !res.filePath) continue;
          if (linkedFileCount >= maxLinkedFiles) break;

          const resolvedKey = normalizePathForCompare(res.filePath);
          if (knownByPath.has(req.normalizedKey) || knownByPath.has(resolvedKey)) {
            const existing = knownByPath.get(resolvedKey) || knownByPath.get(req.normalizedKey);
            if (existing && !visitedKeys.has(existing.nodeKey)) {
              visitedKeys.add(existing.nodeKey);
              frontier.push({ entry: existing, depth: req.nextDepth });
            }
            continue;
          }

          let parsedMap: FreeMindMap;
          try {
            parsedMap = parseFreeMindXml(res.xmlContent);
          } catch {
            continue;
          }

          const fileName = res.fileName || getFileNameFromPath(res.filePath);
          discoveredMaps.push({
            filePath: res.filePath,
            fileName,
            map: parsedMap,
            modifiedTimeMs: res.modifiedTimeMs,
            sourceKind: 'linked-file',
          });

          const newEntry: GraphEntry = {
            nodeKey: `file:${resolvedKey}`,
            filePath: res.filePath,
            map: parsedMap,
          };
          allEntries.push(newEntry);
          knownByPath.set(req.normalizedKey, newEntry);
          knownByPath.set(resolvedKey, newEntry);
          linkedFileCount += 1;

          if (!visitedKeys.has(newEntry.nodeKey)) {
            visitedKeys.add(newEntry.nodeKey);
            frontier.push({ entry: newEntry, depth: req.nextDepth });
          }
        }
      }
    }
  }

  if (signal?.aborted) {
    return EMPTY_RELATED_DISCOVERY;
  }

  return {
    discoveredMaps,
    contextSource,
    contextFolderPath,
    contextFolderName,
    contextTruncated,
    linkedFileCount,
  };
}
