import type { MapTab } from '../hooks/useMindMap';
import type { FreeMindMap, FreeMindNode } from '../types/freemind';
import type { ActiveForestFolderData } from '../types/workspace';
import { computeRelativeMmLink } from './branchOperations';
import { getNodePlainText, nodeMatchesKeyword } from './treeUtils';
import { normalizeWorkspacePathKey } from './workspaceStorage';

export type RightPanelTab = 'properties' | 'search';
export type SearchLinkApplyMode = 'replace-selected' | 'add-child';
export type SideSearchScope = 'all' | 'open-tabs' | 'current-map';

export interface SideSearchSourceItem {
  sourceKey: string;
  sourceKind: 'open-tab' | 'forest-folder';
  tabId?: string;
  filePath?: string;
  fileName: string;
  relativePath: string;
  folderName?: string;
  map: FreeMindMap;
  modifiedTimeMs?: number;
}

export interface SideSearchHit {
  id: string;
  sourceKind: 'open-tab' | 'forest-folder';
  tabId?: string;
  filePath?: string;
  fileName: string;
  relativePath: string;
  folderName?: string;
  mapTitle: string;
  rootNodeId: string;
  nodeId: string;
  nodeText: string;
  breadcrumbPath: string;
  isRootNode: boolean;
  isCurrentMap: boolean;
  icons: string[];
  modifiedTime?: number;
  map: FreeMindMap;
}

export interface SideSearchExecutionResult {
  hits: SideSearchHit[];
  totalCount: number;
  truncated: boolean;
  isMapListMode: boolean;
}

export const STORAGE_KEY_SIDE_SEARCH_LINK_MODE = 'forestmind_side_search_link_mode';

export function loadSideSearchLinkMode(): SearchLinkApplyMode {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_SIDE_SEARCH_LINK_MODE);
    if (raw === 'add-child' || raw === 'replace-selected') {
      return raw;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'replace-selected';
}

export function saveSideSearchLinkMode(mode: SearchLinkApplyMode): void {
  try {
    window.localStorage.setItem(STORAGE_KEY_SIDE_SEARCH_LINK_MODE, mode);
  } catch {
    // Ignore storage access errors
  }
}

function getFileNameFromPathOrTitle(filePath: string | undefined, title: string): string {
  if (filePath && filePath.trim()) {
    const base = filePath.split(/[\\/]/).pop();
    if (base) return base;
  }
  const safeTitle = title.trim() || 'Untitled';
  return /\.mm$/i.test(safeTitle) ? safeTitle : `${safeTitle}.mm`;
}

function getMaxNodeModified(node: FreeMindNode): number | undefined {
  let maxTs = node.modified;
  for (const child of node.children) {
    const childMax = getMaxNodeModified(child);
    if (childMax !== undefined && (maxTs === undefined || childMax > maxTs)) {
      maxTs = childMax;
    }
  }
  return maxTs;
}

/**
 * Collects searchable map sources across open tabs and scanned forest folders.
 * Open tabs always take precedence over disk copies when normalized file paths match.
 */
export function collectSideSearchSources(params: {
  tabs: MapTab[];
  activeTabId: string;
  scannedForestFolders: ActiveForestFolderData[];
  scope: SideSearchScope;
}): SideSearchSourceItem[] {
  const { tabs, activeTabId, scannedForestFolders, scope } = params;
  const sources: SideSearchSourceItem[] = [];
  const seenFileKeys = new Set<string>();

  const targetTabs =
    scope === 'current-map' ? tabs.filter(t => t.id === activeTabId) : tabs;

  for (const tab of targetTabs) {
    const fileKey = tab.filePath ? normalizeWorkspacePathKey(tab.filePath) : undefined;
    if (fileKey) {
      seenFileKeys.add(fileKey);
    }
    const rootText = getNodePlainText(tab.map.root);
    const title = rootText || tab.title || 'Untitled';
    sources.push({
      sourceKey: fileKey ? `file:${fileKey}` : `tab:${tab.id}`,
      sourceKind: 'open-tab',
      tabId: tab.id,
      filePath: tab.filePath,
      fileName: getFileNameFromPathOrTitle(tab.filePath, title),
      relativePath: '.',
      map: tab.map,
      modifiedTimeMs: getMaxNodeModified(tab.map.root),
    });
  }

  if (scope !== 'all') {
    return sources;
  }

  for (const folder of scannedForestFolders) {
    for (const file of folder.files) {
      const fileKey = file.filePath ? normalizeWorkspacePathKey(file.filePath) : undefined;
      if (fileKey) {
        if (seenFileKeys.has(fileKey)) continue;
        seenFileKeys.add(fileKey);
      }
      sources.push({
        sourceKey: fileKey
          ? `file:${fileKey}`
          : `folder:${folder.folderPath}/${file.relativePath}/${file.fileName}`,
        sourceKind: 'forest-folder',
        filePath: file.filePath,
        fileName: file.fileName,
        relativePath: file.relativePath || '.',
        folderName: folder.name,
        map: file.map,
        modifiedTimeMs: file.modifiedTimeMs ?? getMaxNodeModified(file.map.root),
      });
    }
  }

  return sources;
}

function isSourceCurrentMap(
  source: SideSearchSourceItem,
  activeTabId: string,
  activeFilePath?: string
): boolean {
  if (source.tabId && source.tabId === activeTabId) return true;
  if (activeFilePath && source.filePath) {
    return (
      normalizeWorkspacePathKey(activeFilePath) === normalizeWorkspacePathKey(source.filePath)
    );
  }
  return false;
}

/**
 * Executes a compact search across collected map sources.
 * When both keyword and icon filter are empty, returns 1 root hit per map (map list mode).
 */
export function executeSideSearch(
  sources: SideSearchSourceItem[],
  query: { keyword: string; iconBuiltin?: string },
  options: { activeTabId: string; activeFilePath?: string; maxResults?: number }
): SideSearchExecutionResult {
  const keywordLower = (query.keyword || '').trim().toLowerCase();
  const iconBuiltin = query.iconBuiltin || '';
  const maxResults = options.maxResults ?? 150;
  const isMapListMode = keywordLower === '' && iconBuiltin === '';

  if (isMapListMode) {
    const mapHits: SideSearchHit[] = sources.map((source, idx) => {
      const root = source.map.root;
      const rootText = getNodePlainText(root);
      const mapTitle = rootText || source.fileName.replace(/\.mm$/i, '');
      return {
        id: `${source.sourceKey}::${root.id}::${idx}`,
        sourceKind: source.sourceKind,
        tabId: source.tabId,
        filePath: source.filePath,
        fileName: source.fileName,
        relativePath: source.relativePath,
        folderName: source.folderName,
        mapTitle,
        rootNodeId: root.id,
        nodeId: root.id,
        nodeText: mapTitle,
        breadcrumbPath: mapTitle,
        isRootNode: true,
        isCurrentMap: isSourceCurrentMap(source, options.activeTabId, options.activeFilePath),
        icons: root.icons.map(i => i.builtin),
        modifiedTime: root.modified ?? source.modifiedTimeMs,
        map: source.map,
      };
    });

    mapHits.sort((a, b) => {
      if (a.isCurrentMap !== b.isCurrentMap) return a.isCurrentMap ? -1 : 1;
      if (a.sourceKind !== b.sourceKind) return a.sourceKind === 'open-tab' ? -1 : 1;
      return (b.modifiedTime ?? 0) - (a.modifiedTime ?? 0);
    });

    const totalCount = mapHits.length;
    return {
      hits: mapHits.slice(0, maxResults),
      totalCount,
      truncated: totalCount > maxResults,
      isMapListMode: true,
    };
  }

  const matched: Array<{ hit: SideSearchHit; textRank: number }> = [];

  for (const source of sources) {
    const root = source.map.root;
    const rootText = getNodePlainText(root);
    const mapTitle = rootText || source.fileName.replace(/\.mm$/i, '');
    const isCurrentMap = isSourceCurrentMap(source, options.activeTabId, options.activeFilePath);

    const traverse = (node: FreeMindNode, ancestors: string[]) => {
      const nodePlainText = getNodePlainText(node);
      const ancestorLabel = nodePlainText || mapTitle;

      const matchesIcon = !iconBuiltin || node.icons.some(i => i.builtin === iconBuiltin);
      const matchesKeyword = !keywordLower || nodeMatchesKeyword(node, keywordLower);

      if (matchesIcon && matchesKeyword) {
        const cleanAncestors = ancestors.filter(a => a.trim() !== '');
        const displayText = nodePlainText || mapTitle;
        const breadcrumbPath = [...cleanAncestors, displayText].join(' > ');

        let textRank = 2;
        if (!keywordLower) {
          textRank = 0;
        } else {
          const textLower = nodePlainText.toLowerCase();
          if (textLower === keywordLower) {
            textRank = 0;
          } else if (textLower.includes(keywordLower)) {
            textRank = 1;
          }
        }

        matched.push({
          textRank,
          hit: {
            id: `${source.sourceKey}::${node.id}::${matched.length}`,
            sourceKind: source.sourceKind,
            tabId: source.tabId,
            filePath: source.filePath,
            fileName: source.fileName,
            relativePath: source.relativePath,
            folderName: source.folderName,
            mapTitle,
            rootNodeId: root.id,
            nodeId: node.id,
            nodeText: displayText,
            breadcrumbPath,
            isRootNode: node.id === root.id,
            isCurrentMap,
            icons: node.icons.map(i => i.builtin),
            modifiedTime: node.modified ?? source.modifiedTimeMs,
            map: source.map,
          },
        });
      }

      for (const child of node.children) {
        traverse(child, [...ancestors, ancestorLabel]);
      }
    };

    traverse(root, []);
  }

  matched.sort((a, b) => {
    if (a.textRank !== b.textRank) return a.textRank - b.textRank;
    if (a.hit.isCurrentMap !== b.hit.isCurrentMap) return a.hit.isCurrentMap ? -1 : 1;
    if (a.hit.sourceKind !== b.hit.sourceKind) return a.hit.sourceKind === 'open-tab' ? -1 : 1;
    return (b.hit.modifiedTime ?? 0) - (a.hit.modifiedTime ?? 0);
  });

  const totalCount = matched.length;
  return {
    hits: matched.slice(0, maxResults).map(entry => entry.hit),
    totalCount,
    truncated: totalCount > maxResults,
    isMapListMode: false,
  };
}

/**
 * Builds the FreeMind link target and display label for a search result hit.
 * Returns null if the hit has neither a filePath nor a tabId and is not the active map.
 */
export function buildSearchResultLink(params: {
  hit: SideSearchHit;
  linkKind: 'root' | 'node';
  activeTabId: string;
  activeFilePath?: string;
}): { link: string; label: string } | null {
  const { hit, linkKind, activeTabId, activeFilePath } = params;
  const fallbackTitle = hit.fileName.replace(/\.mm$/i, '');
  const label =
    linkKind === 'root'
      ? hit.mapTitle || fallbackTitle
      : hit.nodeText || hit.mapTitle || fallbackTitle;

  const isSameMap = Boolean(
    (hit.tabId && hit.tabId === activeTabId) ||
      (activeFilePath &&
        hit.filePath &&
        normalizeWorkspacePathKey(activeFilePath) === normalizeWorkspacePathKey(hit.filePath))
  );

  if (isSameMap) {
    const targetId = linkKind === 'root' ? hit.rootNodeId : hit.nodeId;
    return { link: `#${targetId}`, label };
  }

  if (hit.filePath && hit.filePath.trim()) {
    const basePath = computeRelativeMmLink(activeFilePath, hit.filePath);
    const link = linkKind === 'root' ? basePath : `${basePath}#${hit.nodeId}`;
    return { link, label };
  }

  if (hit.tabId && hit.tabId.trim()) {
    const link =
      linkKind === 'root' ? `forest://${hit.tabId}` : `forest://${hit.tabId}#${hit.nodeId}`;
    return { link, label };
  }

  return null;
}
