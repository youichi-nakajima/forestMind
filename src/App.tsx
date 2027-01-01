import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useI18n } from './i18n/context';
import { useMindMap } from './hooks/useMindMap';
import { usePresentationPlayback } from './hooks/usePresentationPlayback';
import { useWorkspace } from './hooks/useWorkspace';
import { useTemplates } from './hooks/useTemplates';
import { TabBar } from './components/TabBar';
import { Toolbar } from './components/Toolbar';
import { MindMapCanvas } from './components/MindMapCanvas';
import { RightSidePanel } from './components/RightSidePanel';
import { PresentationControls } from './components/PresentationControls';
import { PanelRightOpen } from 'lucide-react';
import { ForestOverview } from './components/ForestOverview';
import { HelpModal } from './components/HelpModal';
import { FileConflictModal, type FileConflictState } from './components/FileConflictModal';
import { AboutModal } from './components/AboutModal';
import { QuickStylePalette } from './components/QuickStylePalette';
import { FreeMindSearcherModal } from './components/FreeMindSearcherModal';
import { FocusBreadcrumbBar } from './components/FocusBreadcrumbBar';
import { MapFilterBar } from './components/MapFilterBar';
import { BranchSplitModal } from './components/BranchSplitModal';
import { BranchMergeModal } from './components/BranchMergeModal';
import { TemplateGalleryModal } from './components/TemplateGalleryModal';
import { SaveTemplateModal } from './components/SaveTemplateModal';
import { FreeMindNode, FreeMindMap } from './types/freemind';
import type { ElectronFilePayload } from './types/electron';
import type { MapTemplate, TemplateCategory } from './types/template';
import { parseFreeMindXml } from './parser/freemindParser';
import { serializeFreeMindXml } from './parser/freemindSerializer';
import { resumeAudioContext } from './utils/audio';
import { computeLayout } from './utils/layout';
import { computeMapBounds, exportMindMapAsSvg, exportMindMapAsPng } from './utils/exportImage';
import { persistTabsToStorage, prepareTabsForAppClose } from './utils/tabStorage';
import { buildNodeLinkText, parseForestMindLink } from './utils/nodeLinks';
import {
  normalizePathForCompare,
  resolveRelativeMmPath,
  type PortalOpenTarget,
  type ResolvedPortalPreview,
} from './utils/portalNodes';
import { cloneMindMap, getNodePlainText, sanitizeDownloadFileName } from './utils/treeUtils';
import {
  applyTaskPatchToNode,
  type ForestTaskItem,
  type TaskNodePatch,
} from './utils/forestTasks';
import { getLocalizedAttributeName } from './utils/bilingualAttributes';
import {
  buildSplitMapFromBranch,
  computeRelativeMmLink,
  countSubtreeNodes,
} from './utils/branchOperations';
import {
  buildTemplateSourceMapFromNode,
  instantiateTemplateMap,
} from './utils/mapTemplates';
import {
  countActiveFilterConditions,
  EMPTY_MAP_FILTER,
  evaluateMapFilter,
  toggleFilterAttribute,
  toggleFilterColor,
  toggleFilterIcon,
  type MapFilterCriteria,
} from './utils/mapFilter';
import { isNodeInsideSubtree, resolveFocusedSubtree } from './utils/focusMode';
import {
  applyQuickColorToNodes,
  clearColorOnNodes,
  clearIconsOnNodes,
  getQuickColorLabel,
  QUICK_COLOR_PRESETS,
  QUICK_ICON_PRESETS,
  setAttributeOnNodes,
  toggleAttributeOnNodes,
  toggleIconOnNodes,
  type QuickColorPreset,
} from './utils/quickStyle';
import { countIncomingMapLinks } from './utils/forestGraph';
import {
  buildSearchResultLink,
  loadSideSearchLinkMode,
  saveSideSearchLinkMode,
  type RightPanelTab,
  type SearchLinkApplyMode,
  type SideSearchHit,
} from './utils/sideSearchPanel';
import { normalizeWorkspacePathKey } from './utils/workspaceStorage';
import { loadAutoSaveFromStorage, saveAutoSaveToStorage } from './utils/autoSaveSettings';

export const App: React.FC = () => {
  const { locale, t } = useI18n();
  const {
    tabs,
    activeTabId,
    activeFilePath,
    initialReloadTabIds,
    storageLoadFailedTitles,
    storageSaveFailed,
    setActiveTabId,
    createNewTab,
    markTabSaved,
    updateTabDiskHash,
    openFileInTab,
    reconcileTabWithDisk,
    closeTab,
    removeTabsByFilePath,
    togglePinTab,
    reorderTabs,
    map,
    selectedNodeId,
    setSelectedNodeId,
    editingNodeId,
    setEditingNodeId,
    cancelEditing,
    addChildNode,
    addLinkedChildNode,
    addSiblingNode,
    deleteNode,
    deleteNodes,
    updateNodeText,
    toggleFold,
    unfoldAll,
    foldAll,
    updateNodeProperties,
    batchUpdateNodes,
    updateNodeInTab,
    moveNode,
    copyNode,
    cutNode,
    pasteNode,
    duplicateNode,
    reorderNode,
    setNodeSide,
    undo,
    redo,
    canUndo,
    canRedo,
    loadMapFromXml,
    importIthoughts,
    importMarkdown,
    exportXml,
    exportMarkdown,
    searchQuery,
    setSearchQuery,
    searchIndex,
    searchResults,
    handleNextSearch,
    handlePrevSearch,
    revealAndSelectNode,
    openMapAndSelectNode,
    applySplitLinkToNode,
    mergeMapIntoNode,
  } = useMindMap(locale);

  const [zoomScale, setZoomScale] = useState(1.0);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPropertiesOpen, setIsPropertiesOpen] = useState(true);
  const [rightPanelTab, setRightPanelTab] = useState<RightPanelTab>('properties');
  const [sideSearchLinkMode, setSideSearchLinkMode] = useState<SearchLinkApplyMode>(() =>
    loadSideSearchLinkMode()
  );
  const handleChangeSideSearchLinkMode = useCallback((mode: SearchLinkApplyMode) => {
    setSideSearchLinkMode(mode);
    saveSideSearchLinkMode(mode);
  }, []);
  const [isForestViewOpen, setIsForestViewOpen] = useState(false);
  const [forestViewMode, setForestViewMode] = useState<'cards' | 'graph' | 'tasks'>('cards');
  const [graphScope, setGraphScope] = useState<'all' | 'related'>('all');
  const [graphScopeRootTabId, setGraphScopeRootTabId] = useState<string | null>(null);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState<boolean>(() =>
    loadAutoSaveFromStorage()
  );
  const [fileConflict, setFileConflict] = useState<FileConflictState | null>(null);
  const [isSearcherOpen, setIsSearcherOpen] = useState(false);
  const [splitTargetNodeId, setSplitTargetNodeId] = useState<string | null>(null);
  const [mergeTargetNodeId, setMergeTargetNodeId] = useState<string | null>(null);
  const [templateGalleryState, setTemplateGalleryState] = useState<
    { mode: 'new-map' } | { mode: 'insert-branch'; targetNodeId: string } | null
  >(null);
  const [saveTemplateState, setSaveTemplateState] = useState<{
    defaultScope: 'map' | 'branch';
    branchNodeId?: string;
  } | null>(null);
  const [expandedPortalsByTab, setExpandedPortalsByTab] = useState<Record<string, string[]>>({});
  const [portalFileCache, setPortalFileCache] = useState<
    Record<
      string,
      {
        status: 'loading' | 'loaded' | 'error';
        filePath?: string;
        title?: string;
        map?: FreeMindMap;
        errorMessage?: string;
      }
    >
  >({});
  const [searcherInitialFolder, setSearcherInitialFolder] = useState<string | null>(null);
  const {
    workspace,
    activeForestFolder,
    isScanningForestFolder,
    scannedForestFolders,
    isScanningAllForestFolders,
    refreshWorkspace,
    applyWorkspaceState,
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
  } = useWorkspace(locale);
  const {
    allTemplates,
    folderTemplates,
    templateUsage,
    existingCustomGroups,
    selectedForestFolder,
    isLoadingFolderTemplates,
    selectTemplateForestFolder,
    refreshFolderTemplates,
    recordTemplateUsage,
    saveTemplate,
    saveTemplateToForestFolder,
    deleteTemplate,
  } = useTemplates({
    forestFolders: workspace.forestFolders,
    activeForestFolderPath: activeForestFolder?.folderPath,
    activeFilePath,
    locale,
  });
  const [extraSelectedNodeIds, setExtraSelectedNodeIds] = useState<string[]>([]);
  const [isQuickPaletteOpen, setIsQuickPaletteOpen] = useState(false);
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);
  const [filterCriteria, setFilterCriteria] = useState<MapFilterCriteria>(EMPTY_MAP_FILTER);
  const [isFilterBarOpen, setIsFilterBarOpen] = useState(false);
  const [filterMatchIndex, setFilterMatchIndex] = useState(0);
  const [isCinemaMode, setIsCinemaMode] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Dark mode state with persistence
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('forestmind_dark_mode');
    if (saved !== null) return saved === 'true';
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches || false;
  });

  const toggleDarkMode = useCallback(() => {
    setIsDarkMode(prev => {
      const next = !prev;
      localStorage.setItem('forestmind_dark_mode', String(next));
      return next;
    });
  }, []);

  // Toast feedback helper
  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 1800);
  }, []);

  // Warn once if some saved tabs could not be restored from localStorage
  const hasWarnedLoadFailureRef = useRef(false);
  useEffect(() => {
    if (hasWarnedLoadFailureRef.current || storageLoadFailedTitles.length === 0) return;
    hasWarnedLoadFailureRef.current = true;
    window.alert(
      t('app.restoreFailedAlert', { titles: storageLoadFailedTitles.join('\n') })
    );
  }, [storageLoadFailedTitles, t]);

  // Warn when auto-save to localStorage fails (e.g. quota exceeded)
  const hasWarnedSaveFailureRef = useRef(false);
  useEffect(() => {
    if (!storageSaveFailed) {
      hasWarnedSaveFailureRef.current = false;
      return;
    }
    if (hasWarnedSaveFailureRef.current) return;
    hasWarnedSaveFailureRef.current = true;
    window.alert(t('app.saveStorageFailedAlert'));
  }, [storageSaveFailed, t]);

  // Toggle cinema fullscreen mode
  const handleToggleCinemaMode = useCallback(() => {
    setIsCinemaMode(prev => {
      const next = !prev;
      if (next) {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => { });
        }
      } else {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => { });
        }
      }
      return next;
    });
  }, []);

  // Listen to fullscreen changes from Esc or browser chrome
  useEffect(() => {
    const handleFsChange = () => {
      if (!document.fullscreenElement) {
        setIsCinemaMode(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  // Presentation Playback Hook
  const {
    isActive: isPresentationActive,
    isPlaying: isPresentationPlaying,
    mode: presentationMode,
    setMode: setPresentationMode,
    speed: presentationSpeed,
    setSpeed: setPresentationSpeed,
    autoCenter,
    setAutoCenter,
    isSoundEnabled,
    setIsSoundEnabled,
    isSpotlightEnabled,
    setIsSpotlightEnabled,
    spotlightNodeIds,
    currentStepIndex,
    steps: presentationSteps,
    currentStep: activePresentationStep,
    visibleNodeIds: presentationVisibleNodeIds,
    activeNodeId: presentationActiveNodeId,
    startPresentation,
    stopPresentation,
    togglePlay: togglePresentationPlay,
    nextStep: nextPresentationStep,
    prevStep: prevPresentationStep,
    goToStep: goToPresentationStep,
  } = usePresentationPlayback({
    rootNode: map.root,
    onActiveNodeChange: nodeId => {
      setSelectedNodeId(nodeId);
    },
  });

  const handleStopPresentation = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => { });
    }
    setIsCinemaMode(false);
    stopPresentation();
  }, [stopPresentation]);

  // Ensure fullscreen / cinema mode always exits when leaving presentation mode
  useEffect(() => {
    if (!isPresentationActive) {
      setIsCinemaMode(false);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => { });
      }
    }
  }, [isPresentationActive]);

  // Toggle presentation via F5 or button
  const handleTogglePresentation = useCallback(() => {
    resumeAudioContext();
    if (isPresentationActive) {
      handleStopPresentation();
    } else {
      setIsForestViewOpen(false);
      setIsQuickPaletteOpen(false);
      setIsFilterBarOpen(false);
      setFocusedNodeId(null);
      setExtraSelectedNodeIds([]);
      startPresentation();
    }
  }, [isPresentationActive, handleStopPresentation, startPresentation]);

  // Global F5 key listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F5') {
        e.preventDefault();
        handleTogglePresentation();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleTogglePresentation]);

  // Stop presentation on tab switch (only when the active tab actually changes)
  const prevActiveTabIdRef = useRef(activeTabId);
  useEffect(() => {
    if (prevActiveTabIdRef.current !== activeTabId) {
      prevActiveTabIdRef.current = activeTabId;
      setExtraSelectedNodeIds([]);
      setIsQuickPaletteOpen(false);
      setFocusedNodeId(null);
      setFilterCriteria(EMPTY_MAP_FILTER);
      setFilterMatchIndex(0);
      stopPresentation();
    }
  }, [activeTabId, stopPresentation]);

  const focusState = useMemo(
    () => resolveFocusedSubtree(map.root, focusedNodeId, locale),
    [map.root, focusedNodeId, locale]
  );

  useEffect(() => {
    if (focusedNodeId && !focusState.isFocused) {
      setFocusedNodeId(null);
    }
  }, [focusedNodeId, focusState.isFocused]);

  const prevFocusedNodeIdRef = useRef<string | null>(null);
  useEffect(() => {
    const activeFocusId = focusState.isFocused ? focusState.activeRoot.id : null;
    if (prevFocusedNodeIdRef.current !== activeFocusId) {
      prevFocusedNodeIdRef.current = activeFocusId;
      const canvasEl = document.querySelector('.mindmap-canvas-container');
      const viewW = canvasEl ? canvasEl.clientWidth : window.innerWidth;
      const viewH = canvasEl ? canvasEl.clientHeight : window.innerHeight - 100;
      setZoomScale(1.0);
      setPanOffset({ x: viewW / 2, y: viewH / 2 });
    }
  }, [focusState.isFocused, focusState.activeRoot.id]);

  const filterResult = useMemo(
    () => evaluateMapFilter(focusState.activeRoot, filterCriteria),
    [focusState.activeRoot, filterCriteria]
  );

  const activeFilterCount = useMemo(
    () => countActiveFilterConditions(filterCriteria),
    [filterCriteria]
  );

  useEffect(() => {
    if (filterResult.matchedNodeIds.length === 0 || filterMatchIndex >= filterResult.matchedNodeIds.length) {
      setFilterMatchIndex(0);
    }
  }, [filterResult.matchedNodeIds.length, filterMatchIndex]);

  const revealNodeWithinScope = useCallback(
    (nodeId: string, targetTabId?: string) => {
      if (
        (!targetTabId || targetTabId === activeTabId) &&
        focusState.isFocused &&
        !isNodeInsideSubtree(focusState.activeRoot, nodeId)
      ) {
        setFocusedNodeId(null);
      }
      revealAndSelectNode(nodeId, targetTabId);
    },
    [activeTabId, focusState.isFocused, focusState.activeRoot, revealAndSelectNode]
  );

  const handleToggleFocusNode = useCallback(
    (targetId?: string) => {
      const resolvedId = targetId ?? selectedNodeId;
      if (!resolvedId || resolvedId === map.root.id) {
        setFocusedNodeId(null);
        return;
      }
      setFocusedNodeId(prev => (prev === resolvedId ? null : resolvedId));
      setSelectedNodeId(resolvedId);
      setExtraSelectedNodeIds([]);
    },
    [selectedNodeId, map.root.id, setSelectedNodeId]
  );

  const handleCopyNodeLink = useCallback(
    async (nodeId: string) => {
      const linkText = buildNodeLinkText({
        tabId: activeTabId,
        nodeId,
        filePath: activeFilePath,
      });
      let copied = false;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(linkText);
          copied = true;
        }
      } catch {
        copied = false;
      }
      if (!copied) {
        try {
          const textarea = document.createElement('textarea');
          textarea.value = linkText;
          textarea.style.position = 'fixed';
          textarea.style.opacity = '0';
          document.body.appendChild(textarea);
          textarea.select();
          copied = document.execCommand('copy');
          document.body.removeChild(textarea);
        } catch {
          copied = false;
        }
      }
      if (copied) {
        showToast(t('app.toastLinkCopied'));
      } else {
        showToast(t('app.toastLinkCopyFailed'));
      }
    },
    [activeTabId, activeFilePath, showToast, t]
  );

  const handleSelectLocalNode = useCallback(
    (nodeId: string) => {
      if (findNodeInTree(map.root, nodeId)) {
        revealNodeWithinScope(nodeId);
      } else {
        showToast(t('app.toastNodeNotFound'));
      }
    },
    [map.root, revealNodeWithinScope, showToast, t]
  );

  const handleNextFilterMatch = useCallback(() => {
    const ids = filterResult.matchedNodeIds;
    if (ids.length === 0) return;
    const nextIdx = (filterMatchIndex + 1) % ids.length;
    setFilterMatchIndex(nextIdx);
    revealNodeWithinScope(ids[nextIdx]);
  }, [filterResult.matchedNodeIds, filterMatchIndex, revealNodeWithinScope]);

  const handlePrevFilterMatch = useCallback(() => {
    const ids = filterResult.matchedNodeIds;
    if (ids.length === 0) return;
    const prevIdx = (filterMatchIndex - 1 + ids.length) % ids.length;
    setFilterMatchIndex(prevIdx);
    revealNodeWithinScope(ids[prevIdx]);
  }, [filterResult.matchedNodeIds, filterMatchIndex, revealNodeWithinScope]);

  // Handler for jumping from local folder search to map & node
  const handleOpenSearcherNode = useCallback(
    async (
      targetMap: FreeMindMap,
      title: string,
      nodeId: string,
      filePath?: string
    ) => {
      let mapToOpen = targetMap;
      let resolvedFilePath = filePath;

      if (filePath && window.electronAPI?.readFileByPath) {
        const normalizedPath = filePath.toLowerCase();
        const alreadyOpen = tabsRef.current.some(
          t => t.filePath?.toLowerCase() === normalizedPath
        );
        if (!alreadyOpen) {
          try {
            const res = await window.electronAPI.readFileByPath(filePath);
            if (res.ok && res.content !== undefined && res.filePath) {
              mapToOpen = parseFreeMindXml(res.content);
              resolvedFilePath = res.filePath;
            }
          } catch (err) {
            console.warn('Failed to authorize/read searched .mm file:', err);
          }
        }
      }

      openMapAndSelectNode(mapToOpen, title, nodeId, resolvedFilePath);
      setExtraSelectedNodeIds([]);
      setIsForestViewOpen(false);
      if (resolvedFilePath) {
        void refreshWorkspace();
      }
    },
    [openMapAndSelectNode, refreshWorkspace]
  );

  // Multi-selection & quick styling helpers (Issue #9)
  const handleSelectSingleNode = useCallback(
    (id: string | null) => {
      setExtraSelectedNodeIds([]);
      setSelectedNodeId(id);
    },
    [setSelectedNodeId]
  );

  const handleToggleNodeSelection = useCallback(
    (nodeId: string) => {
      if (!selectedNodeId) {
        setSelectedNodeId(nodeId);
        setExtraSelectedNodeIds([]);
        return;
      }
      if (nodeId === selectedNodeId) {
        if (extraSelectedNodeIds.length > 0) {
          const [nextPrimary, ...rest] = extraSelectedNodeIds;
          setSelectedNodeId(nextPrimary);
          setExtraSelectedNodeIds(rest);
        }
        return;
      }
      setExtraSelectedNodeIds(prev =>
        prev.includes(nodeId) ? prev.filter(id => id !== nodeId) : [...prev, nodeId]
      );
    },
    [selectedNodeId, extraSelectedNodeIds, setSelectedNodeId]
  );

  const effectiveSelectedNodeIds = useMemo(() => {
    if (!selectedNodeId) return [];
    const ids: string[] = [];
    const seen = new Set<string>();
    if (findNodeInTree(map.root, selectedNodeId)) {
      ids.push(selectedNodeId);
      seen.add(selectedNodeId);
    }
    for (const id of extraSelectedNodeIds) {
      if (!seen.has(id) && findNodeInTree(map.root, id)) {
        seen.add(id);
        ids.push(id);
      }
    }
    return ids;
  }, [map.root, selectedNodeId, extraSelectedNodeIds]);

  const selectedNodes = useMemo(
    () =>
      effectiveSelectedNodeIds
        .map(id => findNodeInTree(map.root, id))
        .filter((n): n is FreeMindNode => n !== null),
    [map.root, effectiveSelectedNodeIds]
  );

  const handleCopy = useCallback(async () => {
    const targets = effectiveSelectedNodeIds.length > 0 ? effectiveSelectedNodeIds : undefined;
    const ok = await copyNode(targets);
    if (ok) {
      const count = targets?.length ?? 1;
      showToast(count > 1 ? t('app.toastCopiedMany', { count }) : t('app.toastCopiedOne'));
    }
  }, [copyNode, effectiveSelectedNodeIds, showToast, t]);

  const handleCut = useCallback(async () => {
    const targets = effectiveSelectedNodeIds.length > 0 ? effectiveSelectedNodeIds : undefined;
    const ok = await cutNode(targets);
    if (ok) {
      const nonRootCount = targets ? targets.filter(id => id !== map.root.id).length : 1;
      setExtraSelectedNodeIds([]);
      showToast(
        nonRootCount > 1 ? t('app.toastCutMany', { count: nonRootCount }) : t('app.toastCutOne')
      );
    }
  }, [cutNode, effectiveSelectedNodeIds, map.root.id, showToast, t]);

  const handlePaste = useCallback(async () => {
    const ok = await pasteNode();
    if (ok) showToast(t('app.toastPasted'));
  }, [pasteNode, showToast, t]);

  const handleDuplicate = useCallback(() => {
    const targets = effectiveSelectedNodeIds.length > 0 ? effectiveSelectedNodeIds : undefined;
    const ok = duplicateNode(targets);
    if (ok) {
      const nonRootCount = targets ? targets.filter(id => id !== map.root.id).length : 1;
      setExtraSelectedNodeIds([]);
      showToast(
        nonRootCount > 1
          ? t('app.toastDuplicatedMany', { count: nonRootCount })
          : t('app.toastDuplicatedOne')
      );
    }
  }, [duplicateNode, effectiveSelectedNodeIds, map.root.id, showToast, t]);

  const handleQuickColorPreset = useCallback(
    (preset: QuickColorPreset) => {
      if (effectiveSelectedNodeIds.length === 0) return;
      const changed = batchUpdateNodes(effectiveSelectedNodeIds, nodes =>
        applyQuickColorToNodes(nodes, preset)
      );
      if (changed) {
        showToast(t('app.toastColorToggled', { label: getQuickColorLabel(preset.id, locale) }));
      }
    },
    [effectiveSelectedNodeIds, batchUpdateNodes, showToast, locale, t]
  );

  const handleQuickColorKey = useCallback(
    (key: string) => {
      const preset = QUICK_COLOR_PRESETS.find(p => p.key === key);
      if (preset) {
        handleQuickColorPreset(preset);
      }
    },
    [handleQuickColorPreset]
  );

  const handleQuickClearColor = useCallback(() => {
    if (effectiveSelectedNodeIds.length === 0) return;
    if (batchUpdateNodes(effectiveSelectedNodeIds, clearColorOnNodes)) {
      showToast(t('app.toastColorCleared'));
    }
  }, [effectiveSelectedNodeIds, batchUpdateNodes, showToast, t]);

  const handleQuickToggleIcon = useCallback(
    (builtin: string) => {
      if (effectiveSelectedNodeIds.length === 0) return;
      batchUpdateNodes(effectiveSelectedNodeIds, nodes => toggleIconOnNodes(nodes, builtin));
    },
    [effectiveSelectedNodeIds, batchUpdateNodes]
  );

  const handleQuickToggleIconKey = useCallback(
    (key: string) => {
      const preset = QUICK_ICON_PRESETS.find(p => p.key === key);
      if (preset) {
        handleQuickToggleIcon(preset.builtin);
      }
    },
    [handleQuickToggleIcon]
  );

  const handleQuickClearIcons = useCallback(() => {
    if (effectiveSelectedNodeIds.length === 0) return;
    if (batchUpdateNodes(effectiveSelectedNodeIds, clearIconsOnNodes)) {
      showToast(t('app.toastIconsCleared'));
    }
  }, [effectiveSelectedNodeIds, batchUpdateNodes, showToast, t]);

  const handleQuickToggleAttribute = useCallback(
    (name: string, value: string) => {
      if (effectiveSelectedNodeIds.length === 0) return;
      batchUpdateNodes(effectiveSelectedNodeIds, nodes =>
        toggleAttributeOnNodes(nodes, name, value)
      );
    },
    [effectiveSelectedNodeIds, batchUpdateNodes]
  );

  const handleQuickSetDueDate = useCallback(
    (dueDate: string | null) => {
      if (effectiveSelectedNodeIds.length === 0) return;
      const dueAttrName = getLocalizedAttributeName('dueDate', locale);
      const changed = batchUpdateNodes(effectiveSelectedNodeIds, nodes =>
        setAttributeOnNodes(nodes, dueAttrName, dueDate)
      );
      if (changed) {
        showToast(dueDate ? t('app.toastDueSet', { date: dueDate }) : t('app.toastDueCleared'));
      }
    },
    [effectiveSelectedNodeIds, batchUpdateNodes, showToast, locale, t]
  );

  // Find currently selected node object
  const selectedNode = useMemo(() => {
    if (!selectedNodeId) return null;
    return findNodeInTree(map.root, selectedNodeId);
  }, [map.root, selectedNodeId]);

  const handleApplySideSearchLink = useCallback(
    (hit: SideSearchHit, linkKind: 'root' | 'node') => {
      if (!selectedNode) return;
      const built = buildSearchResultLink({
        hit,
        linkKind,
        activeTabId,
        activeFilePath,
      });
      if (!built) return;

      if (
        sideSearchLinkMode === 'replace-selected' &&
        hit.isCurrentMap &&
        ((linkKind === 'node' && hit.nodeId === selectedNode.id) ||
          (linkKind === 'root' && hit.rootNodeId === selectedNode.id))
      ) {
        showToast(t('app.toastSideLinkSelfSkipped'));
        return;
      }

      if (sideSearchLinkMode === 'replace-selected') {
        updateNodeProperties(selectedNode.id, { link: built.link });
        showToast(t('app.toastSideLinkSet', { label: built.label }));
      } else {
        addLinkedChildNode(selectedNode.id, built.label, built.link);
        showToast(t('app.toastSideLinkChildAdded', { label: built.label }));
      }
    },
    [
      selectedNode,
      activeTabId,
      activeFilePath,
      sideSearchLinkMode,
      updateNodeProperties,
      addLinkedChildNode,
      showToast,
      t,
    ]
  );

  const handleOpenSideSearchHit = useCallback(
    (hit: SideSearchHit) => {
      const targetFileKey = hit.filePath ? normalizeWorkspacePathKey(hit.filePath) : undefined;
      const existingTab = tabsRef.current.find(
        tab =>
          (hit.tabId && tab.id === hit.tabId) ||
          (targetFileKey &&
            tab.filePath &&
            normalizeWorkspacePathKey(tab.filePath) === targetFileKey)
      );
      if (existingTab) {
        setFocusedNodeId(null);
        revealAndSelectNode(hit.nodeId, existingTab.id);
        setExtraSelectedNodeIds([]);
        setIsForestViewOpen(false);
        return;
      }
      void handleOpenSearcherNode(
        hit.map,
        hit.fileName.replace(/\.mm$/i, ''),
        hit.nodeId,
        hit.filePath
      );
    },
    [revealAndSelectNode, handleOpenSearcherNode]
  );

  // Zoom controls
  const handleZoomIn = () => setZoomScale(z => Math.min(z * 1.2, 3.0));
  const handleZoomOut = () => setZoomScale(z => Math.max(z / 1.2, 0.25));
  const handleResetZoom = () => {
    setZoomScale(1.0);
    const canvasEl = document.querySelector('.mindmap-canvas-container');
    if (canvasEl) {
      const rect = canvasEl.getBoundingClientRect();
      setPanOffset({ x: rect.width / 2, y: rect.height / 2 });
    } else {
      setPanOffset({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    }
  };

  const handleFitToScreen = useCallback(() => {
    const fitRoot = focusState.activeRoot.folded
      ? { ...focusState.activeRoot, folded: false }
      : focusState.activeRoot;
    const { layoutNodes, clouds } = computeLayout(fitRoot);
    const bounds = computeMapBounds(layoutNodes, clouds);
    const canvasEl = document.querySelector('.mindmap-canvas-container');
    const viewW = canvasEl ? canvasEl.clientWidth : window.innerWidth;
    const viewH = canvasEl ? canvasEl.clientHeight : window.innerHeight - 100;
    const pad = 48;
    const availW = Math.max(120, viewW - pad * 2);
    const availH = Math.max(120, viewH - pad * 2);
    const rawScale = Math.min(availW / bounds.width, availH / bounds.height);
    const nextScale = Math.max(0.25, Math.min(1.5, rawScale));
    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerY = (bounds.minY + bounds.maxY) / 2;

    setZoomScale(nextScale);
    setPanOffset({
      x: viewW / 2 - centerX * nextScale,
      y: viewH / 2 - centerY * nextScale,
    });
  }, [focusState.activeRoot]);

  // Global F5 & Ctrl+0 key listener
  useEffect(() => {
    const handleFitKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '0' && !isForestViewOpen) {
        e.preventDefault();
        handleFitToScreen();
      }
    };
    window.addEventListener('keydown', handleFitKey);
    return () => window.removeEventListener('keydown', handleFitKey);
  }, [handleFitToScreen, isForestViewOpen]);

  // Export .mm file download
  const handleExport = () => {
    const xml = exportXml();
    const blob = new Blob([xml], { type: 'application/x-freemind;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const suggestedBase = tabs
      .find(tab => tab.id === activeTabId)
      ?.suggestedFileName?.replace(/\.mm$/i, '');
    a.download = `${sanitizeDownloadFileName(suggestedBase || map.root.text)}.mm`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    markTabSaved(activeTabId);
  };

  // Export Markdown (.md) download
  const handleExportMarkdown = () => {
    const md = exportMarkdown();
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeDownloadFileName(map.root.text)}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportSvg = () => {
    const exportRoot = focusState.isFocused
      ? { ...focusState.activeRoot, folded: false }
      : map.root;
    const filenameBase = sanitizeDownloadFileName(
      focusState.isFocused ? focusState.activeRoot.text : map.root.text
    );
    exportMindMapAsSvg(exportRoot, filenameBase, isDarkMode);
    showToast(t('app.toastSvgExported'));
  };

  const handleExportPng = async () => {
    try {
      const exportRoot = focusState.isFocused
        ? { ...focusState.activeRoot, folded: false }
        : map.root;
      const filenameBase = sanitizeDownloadFileName(
        focusState.isFocused ? focusState.activeRoot.text : map.root.text
      );
      await exportMindMapAsPng(exportRoot, filenameBase, isDarkMode);
      showToast(t('app.toastPngExported'));
    } catch {
      showToast(t('app.toastPngFailed'));
    }
  };

  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;
  const activeTabIdRef = useRef(activeTabId);
  activeTabIdRef.current = activeTabId;
  const hasReconciledInitialTabsRef = useRef(false);
  const [isFileDragOver, setIsFileDragOver] = useState(false);
  const fileDragDepthRef = useRef(0);

  const handleImportItmzBytes = useCallback(
    (bytes: Uint8Array, fileName?: string) => {
      const res = importIthoughts(bytes, fileName);
      if (res.ok) {
        setIsForestViewOpen(false);
        setFocusedNodeId(null);
        showToast(t('app.toastItmzImported'));
      } else {
        showToast(t('app.toastItmzImportFailed', { error: res.error }));
      }
    },
    [importIthoughts, showToast, t]
  );

  const handleElectronFilePayload = useCallback(
    (
      payload: {
        filePath: string;
        fileName?: string;
        content?: string;
        binaryData?: Uint8Array;
        contentHash?: string;
      },
      targetNodeId?: string
    ): boolean => {
      const nameOrPath = payload.fileName || payload.filePath;
      if (payload.binaryData && /\.itmz$/i.test(nameOrPath)) {
        const raw = payload.binaryData;
        const bytes =
          raw instanceof Uint8Array
            ? raw
            : ArrayBuffer.isView(raw)
              ? new Uint8Array(
                  (raw as ArrayBufferView).buffer,
                  (raw as ArrayBufferView).byteOffset,
                  (raw as ArrayBufferView).byteLength
                )
              : new Uint8Array(raw as ArrayBufferLike);
        handleImportItmzBytes(bytes, nameOrPath);
        return true;
      }
      openFileInTab(
        payload.filePath,
        payload.content ?? '',
        payload.fileName,
        targetNodeId,
        payload.contentHash
      );
      return false;
    },
    [handleImportItmzBytes, openFileInTab]
  );

  const isExternalFileDrag = (e: React.DragEvent): boolean => {
    return Array.from(e.dataTransfer?.types || []).includes('Files');
  };

  const handleFileDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    if (!isExternalFileDrag(e)) return;
    e.preventDefault();
    fileDragDepthRef.current += 1;
    setIsFileDragOver(true);
  };

  const handleFileDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!isExternalFileDrag(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleFileDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!isExternalFileDrag(e)) return;
    fileDragDepthRef.current = Math.max(0, fileDragDepthRef.current - 1);
    if (fileDragDepthRef.current === 0) {
      setIsFileDragOver(false);
    }
  };

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    const files = e.dataTransfer?.files;
    if (!isExternalFileDrag(e) && (!files || files.length === 0)) {
      return;
    }
    e.preventDefault();
    fileDragDepthRef.current = 0;
    setIsFileDragOver(false);
    if (!files || files.length === 0) return;

    void (async () => {
      const api = window.electronAPI;
      for (const file of Array.from(files)) {
        const lowerName = file.name.toLowerCase();
        if (api?.getPathForFile && api.readFileByPath) {
          let droppedPath = '';
          try {
            droppedPath = api.getPathForFile(file) || '';
          } catch {
            droppedPath = '';
          }
          if (droppedPath && /\.(mm|md|txt|itmz)$/i.test(droppedPath)) {
            const res = await api.readFileByPath(droppedPath);
            if (res.ok && res.filePath && (res.content !== undefined || res.binaryData)) {
              const isItmz = handleElectronFilePayload({
                filePath: res.filePath,
                fileName: res.fileName,
                content: res.content,
                binaryData: res.binaryData,
                contentHash: res.contentHash,
              });
              setFocusedNodeId(null);
              if (!isItmz) {
                setIsForestViewOpen(false);
                showToast(t('app.toastOpenedMap', { name: res.fileName || res.filePath }));
              }
              void refreshWorkspace();
              continue;
            }
            if (!res.ok) {
              showToast(t('app.toastOpenLinkFailed', { path: res.resolvedPath || droppedPath }));
              continue;
            }
          }
        }
        if (lowerName.endsWith('.itmz')) {
          const buf = await file.arrayBuffer();
          handleImportItmzBytes(new Uint8Array(buf), file.name);
        } else if (lowerName.endsWith('.mm') || lowerName.endsWith('.xml')) {
          const text = await file.text();
          loadMapFromXml(text, true);
          setIsForestViewOpen(false);
        } else if (lowerName.endsWith('.md') || lowerName.endsWith('.txt')) {
          const text = await file.text();
          importMarkdown(text, true);
          setIsForestViewOpen(false);
        } else {
          showToast(t('app.toastUnsupportedDropFile'));
        }
      }
    })();
  };

  // Electron desktop integration: reconcile disk tabs, open initial/second-instance file, Ctrl+S save, file link navigation
  useEffect(() => {
    const api = window.electronAPI;
    if (!api) return;

    if (!hasReconciledInitialTabsRef.current) {
      hasReconciledInitialTabsRef.current = true;
      const reloadSet = new Set(initialReloadTabIds);
      const fileTabs = tabsRef.current.filter(t => Boolean(t.filePath));
      if (fileTabs.length > 0) {
        Promise.all(
          fileTabs.map(async tab => {
            if (!tab.filePath) return;
            const res = await api.readFileByPath(tab.filePath);
            if (res.ok && res.content !== undefined) {
              reconcileTabWithDisk(
                tab.id,
                res.content,
                res.fileName || tab.filePath,
                reloadSet.has(tab.id),
                res.contentHash
              );
            }
          })
        ).catch(() => { });
      }
    }

    api.getInitialFile().then((payload: ElectronFilePayload | null) => {
      if (payload) {
        handleElectronFilePayload(payload);
        void refreshWorkspace();
      }
    });

    return api.onOpenFile((payload: ElectronFilePayload) => {
      handleElectronFilePayload(payload);
      void refreshWorkspace();
    });
  }, [handleElectronFilePayload, initialReloadTabIds, reconcileTabWithDisk, refreshWorkspace]);

  const savingTabIdsRef = useRef<Set<string>>(new Set());
  const conflictedTabIdsRef = useRef<Set<string>>(new Set());
  const autoSaveTimerRef = useRef<number | null>(null);
  const prevActiveTabIdForAutoSaveRef = useRef<string>(activeTabId);

  // Sync auto-save preference from Electron settingsStore on startup
  useEffect(() => {
    const getAutoSave = window.electronAPI?.getAutoSaveSetting;
    if (!getAutoSave) return;
    let cancelled = false;
    getAutoSave()
      .then(enabled => {
        if (!cancelled && typeof enabled === 'boolean') {
          setAutoSaveEnabled(enabled);
          saveAutoSaveToStorage(enabled);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggleAutoSave = useCallback((next: boolean) => {
    setAutoSaveEnabled(next);
    saveAutoSaveToStorage(next);
    void window.electronAPI?.setAutoSaveSetting?.(next);
  }, []);

  // Open About modal (language & auto-save settings) with Ctrl+,
  useEffect(() => {
    const handleAboutShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === ',' && !e.altKey && !e.shiftKey) {
        const activeEl = document.activeElement as HTMLElement | null;
        if (
          activeEl &&
          (activeEl.tagName === 'INPUT' ||
            activeEl.tagName === 'TEXTAREA' ||
            activeEl.tagName === 'SELECT' ||
            activeEl.isContentEditable)
        ) {
          return;
        }
        if (document.querySelector('.modal-backdrop')) {
          return;
        }
        e.preventDefault();
        setIsAboutOpen(true);
      }
    };
    window.addEventListener('keydown', handleAboutShortcut);
    return () => window.removeEventListener('keydown', handleAboutShortcut);
  }, []);

  const isAutoSaveEligible = useCallback((tab: (typeof tabs)[number] | undefined): boolean => {
    return Boolean(
      tab &&
        tab.isDirty &&
        tab.filePath &&
        /\.mm$/i.test(tab.filePath) &&
        !conflictedTabIdsRef.current.has(tab.id)
    );
  }, []);

  const saveTabById = useCallback(
    async (
      tabId: string,
      options?: { mode?: 'manual' | 'auto'; forceOverwrite?: boolean }
    ): Promise<{ saved: boolean; filePath?: string; conflicted?: boolean }> => {
      const mode = options?.mode ?? 'manual';
      const targetTab = tabsRef.current.find(t => t.id === tabId);
      if (!targetTab) return { saved: false };

      if (savingTabIdsRef.current.has(tabId)) {
        return { saved: false };
      }

      const api = window.electronAPI;
      const savingMapRef = targetTab.map;
      const xml = serializeFreeMindXml(savingMapRef);
      const fallbackTitle = savingMapRef.root.text || targetTab.title || 'mindmap';
      const defaultSaveBase =
        targetTab.suggestedFileName?.replace(/\.mm$/i, '') || fallbackTitle;

      if (!api) {
        if (mode === 'auto') return { saved: false };
        const blob = new Blob([xml], { type: 'application/x-freemind;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${sanitizeDownloadFileName(defaultSaveBase)}.mm`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        markTabSaved(tabId);
        return { saved: true };
      }

      const isNonMmFile = Boolean(targetTab.filePath && !/\.mm$/i.test(targetTab.filePath));

      if (targetTab.filePath && !isNonMmFile) {
        savingTabIdsRef.current.add(tabId);
        try {
          const res = await api.saveFile(targetTab.filePath, xml, {
            expectedContentHash: options?.forceOverwrite ? undefined : targetTab.diskContentHash,
            forceOverwrite: options?.forceOverwrite,
          });
          if (res.ok) {
            conflictedTabIdsRef.current.delete(tabId);
            const latestTab = tabsRef.current.find(t => t.id === tabId);
            if (latestTab && latestTab.map === savingMapRef) {
              markTabSaved(tabId, targetTab.filePath, res.contentHash);
            } else if (res.contentHash) {
              updateTabDiskHash(tabId, res.contentHash);
            }
            void refreshWorkspace();
            if (/[\\/]_templates[\\/]/i.test(targetTab.filePath)) {
              void refreshFolderTemplates();
            }
            if (mode !== 'auto') {
              showToast(
                t('app.toastOverwritten', { name: targetTab.filePath.split(/[\\/]/).pop() || '' })
              );
            }
            return { saved: true, filePath: targetTab.filePath };
          }
          if (res.code === 'CONFLICT') {
            conflictedTabIdsRef.current.add(tabId);
            setFileConflict({
              tabId,
              tabTitle: fallbackTitle,
              filePath: targetTab.filePath,
              diskContent: res.diskContent ?? '',
              diskContentHash: res.diskContentHash,
              diskModifiedTimeMs: res.diskModifiedTimeMs,
            });
            return { saved: false, conflicted: true };
          }
          if (res.code !== 'NOT_ALLOWED') {
            showToast(t('app.toastSaveFailed', { error: res.error || '' }));
            return { saved: false };
          }
          // Path not authorized in this session: silent skip for auto-save, Save As fallback for manual
          if (mode === 'auto') {
            return { saved: false };
          }
        } finally {
          savingTabIdsRef.current.delete(tabId);
        }
      }

      if (mode === 'auto') {
        return { saved: false };
      }

      // Markdown / text files are never overwritten with FreeMind XML: suggest a sibling .mm file instead
      const suggestedPath = targetTab.filePath
        ? targetTab.filePath.replace(/\.[^.\\/]+$/, '') + '.mm'
        : undefined;
      if (isNonMmFile) {
        showToast(t('app.toastMarkdownSaveAsMm'));
      }
      const res = await api.saveMmFileDialog(defaultSaveBase, xml, suggestedPath);
      if (!res.canceled && res.filePath) {
        conflictedTabIdsRef.current.delete(tabId);
        markTabSaved(tabId, res.filePath, res.contentHash);
        void refreshWorkspace();
        if (/[\\/]_templates[\\/]/i.test(res.filePath)) {
          void refreshFolderTemplates();
        }
        showToast(t('app.toastSaved', { name: res.fileName || res.filePath }));
        return { saved: true, filePath: res.filePath };
      }
      if (res.error) {
        showToast(t('app.toastSaveFailed', { error: res.error }));
      }
      return { saved: false };
    },
    [markTabSaved, updateTabDiskHash, refreshWorkspace, refreshFolderTemplates, showToast, t]
  );

  const handleSaveCurrentFile = useCallback(async () => {
    await saveTabById(activeTabId, { mode: 'manual' });
  }, [saveTabById, activeTabId]);

  const flushAutoSaveTabs = useCallback(() => {
    if (!autoSaveEnabled || !window.electronAPI) return;
    for (const tab of tabsRef.current) {
      if (isAutoSaveEligible(tab)) {
        void saveTabById(tab.id, { mode: 'auto' });
      }
    }
  }, [autoSaveEnabled, isAutoSaveEligible, saveTabById]);

  // Debounced auto-save after edits stop (1500ms)
  useEffect(() => {
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    if (!autoSaveEnabled || !window.electronAPI) return;
    const hasEligible = tabs.some(tab => isAutoSaveEligible(tab));
    if (!hasEligible) return;

    autoSaveTimerRef.current = window.setTimeout(() => {
      autoSaveTimerRef.current = null;
      flushAutoSaveTabs();
    }, 1500);

    return () => {
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
    };
  }, [tabs, autoSaveEnabled, isAutoSaveEligible, flushAutoSaveTabs]);

  // Auto-save previous tab when switching tabs
  useEffect(() => {
    const prevId = prevActiveTabIdForAutoSaveRef.current;
    prevActiveTabIdForAutoSaveRef.current = activeTabId;
    if (!autoSaveEnabled || !window.electronAPI || prevId === activeTabId) return;
    const prevTab = tabsRef.current.find(tab => tab.id === prevId);
    if (isAutoSaveEligible(prevTab)) {
      void saveTabById(prevId, { mode: 'auto' });
    }
  }, [activeTabId, autoSaveEnabled, isAutoSaveEligible, saveTabById]);

  // Auto-save eligible tabs when window loses focus
  useEffect(() => {
    if (!autoSaveEnabled || !window.electronAPI) return;
    const handleWindowBlur = () => {
      flushAutoSaveTabs();
    };
    window.addEventListener('blur', handleWindowBlur);
    return () => window.removeEventListener('blur', handleWindowBlur);
  }, [autoSaveEnabled, flushAutoSaveTabs]);

  const handleCloseTab = useCallback(
    async (tabId: string) => {
      const targetTab = tabs.find(t => t.id === tabId);
      if (targetTab?.isPinned) {
        return;
      }
      if (tabs.length <= 1) {
        closeTab(tabId);
        return;
      }
      if (targetTab?.isDirty) {
        const api = window.electronAPI;
        if (autoSaveEnabled && api && isAutoSaveEligible(targetTab)) {
          const autoRes = await saveTabById(tabId, { mode: 'auto' });
          if (autoRes.saved) {
            closeTab(tabId);
            return;
          }
          if (autoRes.conflicted) {
            return;
          }
        }
        const tabTitle = targetTab.map.root.text || targetTab.title || t('common.untitledMap');
        if (api?.confirmUnsaved) {
          const choice = await api.confirmUnsaved(tabTitle);
          if (choice === 'cancel') return;
          if (choice === 'save') {
            const res = await saveTabById(tabId, { mode: 'manual' });
            if (!res.saved) return;
          }
        } else {
          const ok = window.confirm(t('app.confirmUnsavedClose', { title: tabTitle }));
          if (!ok) return;
        }
      }
      closeTab(tabId);
    },
    [tabs, closeTab, saveTabById, autoSaveEnabled, isAutoSaveEligible, t]
  );

  const saveTabByIdRef = useRef(saveTabById);
  saveTabByIdRef.current = saveTabById;
  const autoSaveEnabledRef = useRef(autoSaveEnabled);
  autoSaveEnabledRef.current = autoSaveEnabled;
  const isAutoSaveEligibleRef = useRef(isAutoSaveEligible);
  isAutoSaveEligibleRef.current = isAutoSaveEligible;
  const isClosingPromptRef = useRef(false);

  // Electron: auto-save eligible tabs or confirm unsaved tabs before closing window
  useEffect(() => {
    const api = window.electronAPI;
    if (!api?.onRequestClose) return;

    return api.onRequestClose(async () => {
      if (isClosingPromptRef.current) return;
      isClosingPromptRef.current = true;
      try {
        const dirtyTabs = tabsRef.current.filter(t => t.isDirty);
        const savedOverrides = new Map<string, string | undefined>();
        const discardedTabIds = new Set<string>();

        for (const tab of dirtyTabs) {
          if (autoSaveEnabledRef.current && isAutoSaveEligibleRef.current(tab)) {
            const autoRes = await saveTabByIdRef.current(tab.id, { mode: 'auto' });
            if (autoRes.saved) {
              savedOverrides.set(tab.id, autoRes.filePath);
              continue;
            }
            if (autoRes.conflicted) {
              return;
            }
          }
          const tabTitle = tab.map.root.text || tab.title || t('common.untitledMap');
          const choice = await api.confirmUnsaved(tabTitle);
          if (choice === 'cancel') {
            return;
          }
          if (choice === 'save') {
            setActiveTabId(tab.id);
            const res = await saveTabByIdRef.current(tab.id, { mode: 'manual' });
            if (!res.saved) {
              return;
            }
            savedOverrides.set(tab.id, res.filePath);
          } else if (choice === 'discard') {
            discardedTabIds.add(tab.id);
          }
        }

        const prepared = prepareTabsForAppClose(
          tabsRef.current,
          activeTabIdRef.current,
          savedOverrides,
          discardedTabIds,
          locale
        );
        persistTabsToStorage(
          prepared.tabs,
          prepared.activeTabId,
          prepared.reloadFromDiskIds
        );

        api.confirmAppClose();
      } finally {
        isClosingPromptRef.current = false;
      }
    });
  }, [setActiveTabId, t, locale]);

  const handleConflictReloadFromDisk = useCallback(() => {
    if (!fileConflict) return;
    conflictedTabIdsRef.current.delete(fileConflict.tabId);
    reconcileTabWithDisk(
      fileConflict.tabId,
      fileConflict.diskContent,
      fileConflict.filePath,
      true,
      fileConflict.diskContentHash
    );
    const fileName = fileConflict.filePath.split(/[\\/]/).pop() || fileConflict.filePath;
    setFileConflict(null);
    showToast(t('app.toastConflictReloaded', { name: fileName }));
  }, [fileConflict, reconcileTabWithDisk, showToast, t]);

  const handleConflictOverwriteLocal = useCallback(async () => {
    if (!fileConflict) return;
    const targetId = fileConflict.tabId;
    const res = await saveTabById(targetId, { mode: 'manual', forceOverwrite: true });
    if (res.saved) {
      conflictedTabIdsRef.current.delete(targetId);
      setFileConflict(null);
    }
  }, [fileConflict, saveTabById]);

  const handleConflictSaveAsNew = useCallback(async () => {
    if (!fileConflict) return;
    const api = window.electronAPI;
    const targetTab = tabsRef.current.find(tab => tab.id === fileConflict.tabId);
    if (!api || !targetTab) {
      setFileConflict(null);
      return;
    }
    const xml = serializeFreeMindXml(targetTab.map);
    const fallbackTitle = targetTab.map.root.text || targetTab.title || 'mindmap';
    const res = await api.saveMmFileDialog(fallbackTitle, xml, fileConflict.filePath);
    if (!res.canceled && res.filePath) {
      conflictedTabIdsRef.current.delete(fileConflict.tabId);
      markTabSaved(fileConflict.tabId, res.filePath, res.contentHash);
      void refreshWorkspace();
      if (/[\\/]_templates[\\/]/i.test(res.filePath)) {
        void refreshFolderTemplates();
      }
      setFileConflict(null);
      showToast(t('app.toastConflictSavedAs', { name: res.fileName || res.filePath }));
    } else if (res.error) {
      showToast(t('app.toastSaveFailed', { error: res.error }));
    }
  }, [fileConflict, markTabSaved, refreshWorkspace, refreshFolderTemplates, showToast, t]);

  // Web browser: warn before leaving with unsaved changes
  useEffect(() => {
    if (window.electronAPI) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (tabs.some(t => t.isDirty)) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [tabs]);

  useEffect(() => {
    const handleSaveKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && !isForestViewOpen) {
        e.preventDefault();
        handleSaveCurrentFile();
      }
    };
    window.addEventListener('keydown', handleSaveKey);
    return () => window.removeEventListener('keydown', handleSaveKey);
  }, [handleSaveCurrentFile, isForestViewOpen]);

  const handleOpenFileDialog = useCallback(async () => {
    const api = window.electronAPI;
    if (!api) return;
    const payload = await api.openMmFile();
    if (payload) {
      const isItmz = handleElectronFilePayload(payload);
      if (!isItmz) {
        setIsForestViewOpen(false);
      }
      void refreshWorkspace();
    }
  }, [handleElectronFilePayload, refreshWorkspace]);

  const handleOpenFileLink = useCallback(
    async (targetPath: string, targetNodeId?: string) => {
      const api = window.electronAPI;
      if (!api) return;
      const res = await api.readFileByPath(targetPath, activeFilePath);
      if (res.ok && res.filePath && (res.content !== undefined || res.binaryData)) {
        const isItmz = handleElectronFilePayload(
          {
            filePath: res.filePath,
            fileName: res.fileName,
            content: res.content,
            binaryData: res.binaryData,
            contentHash: res.contentHash,
          },
          targetNodeId
        );
        setFocusedNodeId(null);
        void refreshWorkspace();
        if (!isItmz) {
          showToast(t('app.toastOpenedMap', { name: res.fileName || res.filePath }));
        }
      } else {
        showToast(t('app.toastOpenLinkFailed', { path: res.resolvedPath || targetPath }));
      }
    },
    [activeFilePath, handleElectronFilePayload, refreshWorkspace, showToast, t]
  );

  const handleOpenRecentFile = useCallback(
    async (filePath: string) => {
      const api = window.electronAPI;
      if (!api?.readFileByPath) {
        const normalizedTarget = filePath.replace(/\\/g, '/').toLowerCase();
        const openTab = tabsRef.current.find(
          t => t.filePath?.replace(/\\/g, '/').toLowerCase() === normalizedTarget
        );
        if (openTab) {
          setActiveTabId(openTab.id);
          setIsForestViewOpen(false);
        } else {
          showToast(t('app.toastWebRecentUnsupported'));
        }
        return;
      }

      const res = await api.readFileByPath(filePath);
      if (res.ok && res.filePath && (res.content !== undefined || res.binaryData)) {
        const isItmz = handleElectronFilePayload({
          filePath: res.filePath,
          fileName: res.fileName,
          content: res.content,
          binaryData: res.binaryData,
          contentHash: res.contentHash,
        });
        setFocusedNodeId(null);
        if (!isItmz) {
          setIsForestViewOpen(false);
          showToast(t('app.toastOpenedMap', { name: res.fileName || res.filePath }));
        }
        void refreshWorkspace();
      } else {
        await removeRecentFile(filePath);
        const fileName = filePath.split(/[\\/]/).pop() || filePath;
        showToast(t('app.toastRecentMissing', { name: fileName }));
      }
    },
    [handleElectronFilePayload, refreshWorkspace, removeRecentFile, setActiveTabId, showToast, t]
  );

  const scannedForestFoldersLengthRef = useRef(scannedForestFolders.length);
  useEffect(() => {
    scannedForestFoldersLengthRef.current = scannedForestFolders.length;
  }, [scannedForestFolders.length]);

  const forestFolderPathsKey = useMemo(() => {
    const registered = workspace.forestFolders.map(f => f.folderPath).join('\n');
    const last = workspace.lastScannedFolder ?? '';
    return `${registered}::${last}`;
  }, [workspace.forestFolders, workspace.lastScannedFolder]);

  const openTabMmPathsKey = useMemo(() => {
    const paths = new Set<string>();
    for (const tab of tabs) {
      if (tab.filePath && /\.mm$/i.test(tab.filePath)) {
        paths.add(tab.filePath);
      }
    }
    return Array.from(paths).sort().join('\n');
  }, [tabs]);

  const FOREST_AUTO_RESCAN_INTERVAL_MS = 30_000;

  useEffect(() => {
    if (!isForestViewOpen) return;
    const fallbackTabFilePaths = openTabMmPathsKey ? openTabMmPathsKey.split('\n') : [];
    const hasCache = scannedForestFoldersLengthRef.current > 0;
    if ((forestViewMode === 'tasks' || forestViewMode === 'graph') && hasCache) {
      void scanAllForestFolders({
        force: false,
        silent: true,
        maxAgeMs: FOREST_AUTO_RESCAN_INTERVAL_MS,
        fallbackTabFilePaths,
      });
    } else {
      void scanAllForestFolders({
        force: false,
        silent: false,
        fallbackTabFilePaths,
      });
    }
  }, [
    isForestViewOpen,
    forestViewMode,
    forestFolderPathsKey,
    openTabMmPathsKey,
    scanAllForestFolders,
  ]);

  // Auto-scan registered forest folders when the right panel Search tab is opened
  useEffect(() => {
    if (isPresentationActive || isForestViewOpen || !isPropertiesOpen || rightPanelTab !== 'search') {
      return;
    }
    const fallbackTabFilePaths = openTabMmPathsKey ? openTabMmPathsKey.split('\n') : [];
    const hasCache = scannedForestFoldersLengthRef.current > 0;
    void scanAllForestFolders({
      force: false,
      silent: hasCache,
      maxAgeMs: FOREST_AUTO_RESCAN_INTERVAL_MS,
      fallbackTabFilePaths,
    });
  }, [
    isPresentationActive,
    isForestViewOpen,
    isPropertiesOpen,
    rightPanelTab,
    forestFolderPathsKey,
    openTabMmPathsKey,
    scanAllForestFolders,
  ]);

  const handleRescanAllForestFolders = useCallback(() => {
    const fallbackTabFilePaths = openTabMmPathsKey ? openTabMmPathsKey.split('\n') : [];
    void scanAllForestFolders({
      force: true,
      silent: false,
      fallbackTabFilePaths,
    });
  }, [openTabMmPathsKey, scanAllForestFolders]);

  const handleSelectForestFolder = useCallback(
    async (folderPath: string) => {
      const res = await scanForestFolder(folderPath);
      if (!res.ok) {
        showToast(res.error || t('app.toastFolderLoadFailed'));
      }
    },
    [scanForestFolder, showToast, t]
  );

  const handlePickAndAddForestFolder = useCallback(async () => {
    const added = await pickAndAddForestFolder();
    if (added) {
      showToast(t('app.toastFolderRegistered', { name: added.name }));
      await handleSelectForestFolder(added.folderPath);
    }
  }, [pickAndAddForestFolder, handleSelectForestFolder, showToast, t]);

  const handleTrashMapFile = useCallback(
    async (target: { filePath: string; title: string; backlinkCount?: number }) => {
      const api = window.electronAPI;
      if (!api?.trashMmFile || !target.filePath || !/\.mm$/i.test(target.filePath)) {
        return;
      }

      const targetKey = normalizePathForCompare(target.filePath);
      const hasUnsavedChanges = tabsRef.current.some(
        t => t.filePath && normalizePathForCompare(t.filePath) === targetKey && Boolean(t.isDirty)
      );
      const backlinkCount =
        target.backlinkCount ??
        countIncomingMapLinks(target.filePath, tabsRef.current, activeForestFolder);

      const confirmed = api.confirmTrashMmFile
        ? await api.confirmTrashMmFile({
            title: target.title,
            filePath: target.filePath,
            backlinkCount,
            hasUnsavedChanges,
          })
        : window.confirm(
            t('app.confirmTrash', { title: target.title, filePath: target.filePath })
          );
      if (!confirmed) {
        return;
      }

      const res = await api.trashMmFile(target.filePath);
      if (res.state) {
        applyWorkspaceState(res.state);
      }

      if (!res.ok) {
        if (res.code === 'NOT_FOUND') {
          removeFileFromActiveForestFolder(target.filePath);
          if (activeForestFolder) {
            void scanForestFolder(activeForestFolder.folderPath, { silent: true });
          }
          showToast(t('app.toastTrashMissing'));
        } else {
          showToast(t('app.toastTrashFailed', { error: res.error || '' }));
        }
        return;
      }

      const removedTabIds = removeTabsByFilePath(target.filePath);
      if (removedTabIds.length > 0) {
        setExpandedPortalsByTab(prev => {
          let changed = false;
          const next = { ...prev };
          for (const id of removedTabIds) {
            if (id in next) {
              delete next[id];
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      }

      const resolvedKey = normalizePathForCompare(res.filePath);
      setPortalFileCache(prev => {
        if (!(targetKey in prev) && !(resolvedKey in prev)) {
          return prev;
        }
        const next = { ...prev };
        delete next[targetKey];
        delete next[resolvedKey];
        return next;
      });

      removeFileFromActiveForestFolder(target.filePath);
      if (activeForestFolder) {
        void scanForestFolder(activeForestFolder.folderPath, { silent: true });
      }
      showToast(t('app.toastTrashed', { title: target.title }));
    },
    [
      activeForestFolder,
      applyWorkspaceState,
      removeFileFromActiveForestFolder,
      removeTabsByFilePath,
      scanForestFolder,
      showToast,
      t,
    ]
  );

  const handleDeleteNodeOrSelection = useCallback(
    (targetNodeId: string) => {
      if (effectiveSelectedNodeIds.length > 1 && effectiveSelectedNodeIds.includes(targetNodeId)) {
        deleteNodes(effectiveSelectedNodeIds);
      } else {
        deleteNode(targetNodeId);
      }
      setExtraSelectedNodeIds([]);
    },
    [effectiveSelectedNodeIds, deleteNodes, deleteNode]
  );

  const handleToggleFoldSelection = useCallback(
    (targetNodeId: string, singleOnly = false) => {
      if (
        !singleOnly &&
        effectiveSelectedNodeIds.length > 1 &&
        effectiveSelectedNodeIds.includes(targetNodeId)
      ) {
        toggleFold(effectiveSelectedNodeIds);
      } else {
        toggleFold(targetNodeId);
      }
    },
    [effectiveSelectedNodeIds, toggleFold]
  );

  const splitTargetNode = useMemo(() => {
    if (!splitTargetNodeId) return null;
    return findNodeInTree(map.root, splitTargetNodeId);
  }, [map, splitTargetNodeId]);

  const mergeTargetNode = useMemo(() => {
    if (!mergeTargetNodeId) return null;
    return findNodeInTree(map.root, mergeTargetNodeId);
  }, [map, mergeTargetNodeId]);

  const otherTabs = useMemo(
    () => tabs.filter(t => t.id !== activeTabId),
    [tabs, activeTabId]
  );

  const handleConfirmSplitBranch = useCallback(
    async (options: { collapseToLinkNode: boolean; saveToDisk: boolean }) => {
      if (!splitTargetNode) return;
      if (splitTargetNode.id === map.root.id) {
        showToast(t('app.toastSplitRootError'));
        return;
      }

      const branchTitle = getNodePlainText(splitTargetNode) || t('app.defaultSplitTitle');
      const splitMap = buildSplitMapFromBranch(splitTargetNode, map.version || '1.0.1');

      if (options.saveToDisk && window.electronAPI) {
        const xml = serializeFreeMindXml(splitMap);
        const dirPrefix = activeFilePath?.match(/^(.*[\\/])/)?.[1] || '';
        const suggestedPath = dirPrefix
          ? `${dirPrefix}${sanitizeDownloadFileName(branchTitle, 'branch')}.mm`
          : undefined;
        const result = await window.electronAPI.saveMmFileDialog(branchTitle, xml, suggestedPath);
        if (result.canceled || !result.filePath) {
          return;
        }
        const linkValue = computeRelativeMmLink(activeFilePath, result.filePath);
        applySplitLinkToNode(splitTargetNode.id, linkValue, options.collapseToLinkNode);
        const savedTitle =
          result.fileName?.replace(/\.(mm|xml)$/i, '') || branchTitle;
        createNewTab(splitMap, savedTitle, result.filePath, false);
        setFocusedNodeId(null);
        setSplitTargetNodeId(null);
        await refreshWorkspace();
        showToast(t('app.toastSplitSaved', { title: savedTitle }));
        return;
      }

      const newTabId = `tab_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      applySplitLinkToNode(
        splitTargetNode.id,
        `forest://${newTabId}`,
        options.collapseToLinkNode
      );
      createNewTab(splitMap, branchTitle, undefined, true, undefined, newTabId);
      setFocusedNodeId(null);
      setSplitTargetNodeId(null);
      showToast(t('app.toastSplitTab', { title: branchTitle }));
    },
    [
      splitTargetNode,
      map.root.id,
      map.version,
      activeFilePath,
      applySplitLinkToNode,
      createNewTab,
      refreshWorkspace,
      showToast,
      t,
    ]
  );

  const handleMergeFromTab = useCallback(
    (sourceTabId: string, includeSourceRoot: boolean) => {
      if (!mergeTargetNode) return;
      const sourceTab = tabs.find(t => t.id === sourceTabId);
      if (!sourceTab) {
        showToast(t('app.toastMergeTabMissing'));
        return;
      }
      const ok = mergeMapIntoNode(mergeTargetNode.id, sourceTab.map, includeSourceRoot);
      if (ok) {
        setMergeTargetNodeId(null);
        showToast(t('app.toastMerged', { title: sourceTab.title }));
      } else {
        showToast(t('app.toastMergeNodeMissing'));
      }
    },
    [mergeTargetNode, tabs, mergeMapIntoNode, showToast, t]
  );

  const handleMergeFromFile = useCallback(
    (sourceMap: FreeMindMap, sourceTitle: string, includeSourceRoot: boolean) => {
      if (!mergeTargetNode) return;
      const ok = mergeMapIntoNode(mergeTargetNode.id, sourceMap, includeSourceRoot);
      if (ok) {
        setMergeTargetNodeId(null);
        showToast(t('app.toastMerged', { title: sourceTitle }));
      } else {
        showToast(t('app.toastMergeNodeMissing'));
      }
    },
    [mergeTargetNode, mergeMapIntoNode, showToast, t]
  );

  const expandedPortalNodeIds = useMemo(
    () => expandedPortalsByTab[activeTabId] || [],
    [expandedPortalsByTab, activeTabId]
  );

  const resolvedPortals = useMemo(() => {
    const result = new Map<string, ResolvedPortalPreview>();
    if (expandedPortalNodeIds.length === 0) return result;

    const openTabByPath = new Map<string, (typeof tabs)[number]>();
    for (const t of tabs) {
      if (t.filePath) {
        openTabByPath.set(normalizePathForCompare(t.filePath), t);
      }
    }

    for (const nodeId of expandedPortalNodeIds) {
      const hostNode = findNodeInTree(map.root, nodeId);
      if (!hostNode?.link) continue;
      const parsed = parseForestMindLink(hostNode.link);

      if (parsed.kind === 'forest') {
        const targetTab = tabs.find(t => t.id === parsed.tabId);
        if (!targetTab) {
          result.set(nodeId, {
            sourceNodeId: nodeId,
            targetKind: 'forest',
            targetTabId: parsed.tabId,
            targetNodeId: parsed.nodeId,
            targetTitle: parsed.tabId,
            status: 'error',
            errorMessage: t('app.portalTabNotFound'),
          });
          continue;
        }
        if (targetTab.id === activeTabId && (!parsed.nodeId || parsed.nodeId === nodeId)) {
          result.set(nodeId, {
            sourceNodeId: nodeId,
            targetKind: 'forest',
            targetTabId: parsed.tabId,
            targetNodeId: parsed.nodeId,
            targetTitle: targetTab.title,
            status: 'error',
            errorMessage: t('app.portalSelfCycle'),
          });
          continue;
        }
        result.set(nodeId, {
          sourceNodeId: nodeId,
          targetKind: 'forest',
          targetTabId: targetTab.id,
          targetNodeId: parsed.nodeId,
          targetTitle: targetTab.title,
          status: 'loaded',
          map: targetTab.map,
        });
        continue;
      }

      if (parsed.kind === 'file' && /\.mm$/i.test(parsed.filePath)) {
        const resolvedPath = resolveRelativeMmPath(activeFilePath, parsed.filePath);
        const pathKey = normalizePathForCompare(resolvedPath);
        const fallbackTitle =
          parsed.filePath.split(/[\\/]/).pop()?.replace(/\.mm$/i, '') || parsed.filePath;

        const openTabMatch = openTabByPath.get(pathKey);
        if (openTabMatch) {
          if (openTabMatch.id === activeTabId && (!parsed.nodeId || parsed.nodeId === nodeId)) {
            result.set(nodeId, {
              sourceNodeId: nodeId,
              targetKind: 'file',
              targetFilePath: openTabMatch.filePath || resolvedPath,
              targetNodeId: parsed.nodeId,
              targetTitle: openTabMatch.title || fallbackTitle,
              status: 'error',
              errorMessage: t('app.portalSelfCycle'),
            });
            continue;
          }
          result.set(nodeId, {
            sourceNodeId: nodeId,
            targetKind: 'file',
            targetFilePath: openTabMatch.filePath || resolvedPath,
            targetNodeId: parsed.nodeId,
            targetTitle: openTabMatch.title || fallbackTitle,
            status: 'loaded',
            map: openTabMatch.map,
          });
          continue;
        }

        const cached = portalFileCache[pathKey];
        if (!cached) {
          result.set(nodeId, {
            sourceNodeId: nodeId,
            targetKind: 'file',
            targetFilePath: resolvedPath,
            targetNodeId: parsed.nodeId,
            targetTitle: fallbackTitle,
            status: 'loading',
          });
          continue;
        }

        result.set(nodeId, {
          sourceNodeId: nodeId,
          targetKind: 'file',
          targetFilePath: cached.filePath || resolvedPath,
          targetNodeId: parsed.nodeId,
          targetTitle: cached.title || fallbackTitle,
          status: cached.status,
          errorMessage: cached.errorMessage,
          map: cached.map,
        });
      }
    }

    return result;
  }, [expandedPortalNodeIds, map, tabs, activeTabId, activeFilePath, portalFileCache, t]);

  const handleTogglePortal = useCallback(
    async (nodeId: string) => {
      const currentExpanded = expandedPortalsByTab[activeTabId] || [];
      const isAlreadyExpanded = currentExpanded.includes(nodeId);
      if (isAlreadyExpanded) {
        setExpandedPortalsByTab(prev => ({
          ...prev,
          [activeTabId]: (prev[activeTabId] || []).filter(id => id !== nodeId),
        }));
        return;
      }

      const hostNode = findNodeInTree(map.root, nodeId);
      if (!hostNode?.link) return;
      const parsed = parseForestMindLink(hostNode.link);

      setExpandedPortalsByTab(prev => ({
        ...prev,
        [activeTabId]: [...(prev[activeTabId] || []), nodeId],
      }));

      if (parsed.kind !== 'file' || !/\.mm$/i.test(parsed.filePath)) {
        return;
      }

      const resolvedPath = resolveRelativeMmPath(activeFilePath, parsed.filePath);
      const pathKey = normalizePathForCompare(resolvedPath);
      const openTabMatch = tabsRef.current.find(
        t => t.filePath && normalizePathForCompare(t.filePath) === pathKey
      );
      if (openTabMatch) {
        return;
      }

      const api = window.electronAPI;
      if (!api?.readFileByPath) {
        setPortalFileCache(prev => ({
          ...prev,
          [pathKey]: {
            status: 'error',
            filePath: resolvedPath,
            errorMessage: t('app.portalWebHint'),
          },
        }));
        return;
      }

      setPortalFileCache(prev => ({
        ...prev,
        [pathKey]: { status: 'loading', filePath: resolvedPath },
      }));

      try {
        const res = await api.readFileByPath(parsed.filePath, activeFilePath);
        if (!res.ok || res.content === undefined) {
          setPortalFileCache(prev => ({
            ...prev,
            [pathKey]: {
              status: 'error',
              filePath: res.resolvedPath || resolvedPath,
              errorMessage: t('app.portalLoadFailed', { path: res.resolvedPath || parsed.filePath }),
            },
          }));
          return;
        }
        const parsedMap = parseFreeMindXml(res.content);
        const title =
          getNodePlainText(parsedMap.root) ||
          res.fileName?.replace(/\.mm$/i, '') ||
          parsed.filePath;
        setPortalFileCache(prev => ({
          ...prev,
          [pathKey]: {
            status: 'loaded',
            filePath: res.filePath || resolvedPath,
            title,
            map: parsedMap,
          },
        }));
      } catch (err) {
        setPortalFileCache(prev => ({
          ...prev,
          [pathKey]: {
            status: 'error',
            filePath: resolvedPath,
            errorMessage: t('app.portalXmlError', {
              error: err instanceof Error ? err.message : String(err),
            }),
          },
        }));
      }
    },
    [expandedPortalsByTab, activeTabId, map.root, activeFilePath, t]
  );

  const handleToggleForestView = useCallback(() => {
    setIsForestViewOpen(prev => {
      if (prev) return false;
      setGraphScope('all');
      setGraphScopeRootTabId(null);
      return true;
    });
  }, []);

  const handleToggleForestGraph = useCallback(() => {
    setIsForestViewOpen(prev => {
      if (prev && forestViewMode === 'graph') return false;
      setGraphScope('all');
      setGraphScopeRootTabId(null);
      setForestViewMode('graph');
      return true;
    });
  }, [forestViewMode]);

  const handleToggleForestTasks = useCallback(() => {
    setIsForestViewOpen(prev => {
      if (prev && forestViewMode === 'tasks') return false;
      setGraphScope('all');
      setGraphScopeRootTabId(null);
      setForestViewMode('tasks');
      return true;
    });
  }, [forestViewMode]);

  const handleUpdateForestTask = useCallback(
    async (task: ForestTaskItem, patch: TaskNodePatch): Promise<boolean> => {
      const openTab =
        (task.tabId ? tabsRef.current.find(t => t.id === task.tabId) : undefined) ||
        (task.filePath
          ? tabsRef.current.find(
              t =>
                t.filePath &&
                normalizePathForCompare(t.filePath) === normalizePathForCompare(task.filePath!)
            )
          : undefined);

      if (openTab) {
        const updated = updateNodeInTab(openTab.id, task.nodeId, node =>
          applyTaskPatchToNode(node, patch, locale)
        );
        if (updated) {
          showToast(t('app.toastTaskUpdated', { title: task.nodeText }));
        }
        return updated;
      }

      if (task.filePath && window.electronAPI?.saveFile) {
        const clonedMap = cloneMindMap(task.mapRef);
        const targetNode = findNodeInTree(clonedMap.root, task.nodeId);
        if (!targetNode) return false;
        const changed = applyTaskPatchToNode(targetNode, patch, locale);
        if (!changed) return false;

        const xml = serializeFreeMindXml(clonedMap);
        const res = await window.electronAPI.saveFile(task.filePath, xml, {
          skipWorkspaceTracking: true,
        });
        if (res.ok) {
          updateFileInActiveForestFolder(task.filePath, clonedMap, xml, res.modifiedTimeMs);
          showToast(t('app.toastTaskSavedDisk', { title: task.nodeText }));
          return true;
        }
        if (res.code !== 'NOT_ALLOWED') {
          showToast(t('app.toastTaskSaveFailed', { error: res.error || '' }));
          return false;
        }
        // Fall through to open-in-tab fallback for read-only auto-discovered files (e.g. same-folder scan)
      }

      // Web fallback when direct .mm write is unavailable
      const clonedMap = cloneMindMap(task.mapRef);
      const targetNode = findNodeInTree(clonedMap.root, task.nodeId);
      if (!targetNode) return false;
      const changed = applyTaskPatchToNode(targetNode, patch, locale);
      if (!changed) return false;
      openMapAndSelectNode(clonedMap, task.mapTitle, task.nodeId, task.filePath);
      setIsForestViewOpen(false);
      showToast(t('app.toastTaskOpenedTab', { title: task.nodeText }));
      return true;
    },
    [locale, t, updateNodeInTab, updateFileInActiveForestFolder, openMapAndSelectNode, showToast]
  );

  const handleOpenRelatedOverview = useCallback(
    (targetTabId?: string) => {
      const tid = targetTabId || activeTabId;
      setGraphScopeRootTabId(tid);
      setGraphScope('related');
      setForestViewMode('graph');
      setIsForestViewOpen(true);
    },
    [activeTabId]
  );

  useEffect(() => {
    const handleGlobalGraphShortcut = (e: KeyboardEvent) => {
      if (e.isComposing || isPresentationActive) return;
      if (document.querySelector('.modal-backdrop')) return;
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey) {
        const lower = e.key.toLowerCase();
        if (lower === 'g') {
          e.preventDefault();
          handleToggleForestGraph();
        } else if (lower === 't') {
          e.preventDefault();
          handleToggleForestTasks();
        } else if (lower === 'n') {
          e.preventDefault();
          setTemplateGalleryState({ mode: 'new-map' });
        }
      }
    };
    window.addEventListener('keydown', handleGlobalGraphShortcut);
    return () => window.removeEventListener('keydown', handleGlobalGraphShortcut);
  }, [handleToggleForestGraph, handleToggleForestTasks, isPresentationActive]);

  const templateInsertTargetNode = useMemo(() => {
    if (!templateGalleryState || templateGalleryState.mode !== 'insert-branch') {
      return null;
    }
    return findNodeInTree(map.root, templateGalleryState.targetNodeId);
  }, [map, templateGalleryState]);

  const saveTemplateBranchNode = useMemo(() => {
    const branchId = saveTemplateState?.branchNodeId;
    if (!branchId || branchId === map.root.id) return null;
    return findNodeInTree(map.root, branchId);
  }, [map, saveTemplateState]);

  const mapNodeCount = useMemo(() => countSubtreeNodes(map.root), [map.root]);

  const saveTemplateBranchNodeCount = useMemo(
    () => (saveTemplateBranchNode ? countSubtreeNodes(saveTemplateBranchNode) : 0),
    [saveTemplateBranchNode]
  );

  const handleOpenSaveTemplateFromNode = useCallback(
    (nodeId?: string) => {
      const targetId = nodeId ?? selectedNodeId ?? undefined;
      const isBranch = Boolean(targetId && targetId !== map.root.id);
      setSaveTemplateState({
        defaultScope: isBranch ? 'branch' : 'map',
        branchNodeId: isBranch ? targetId : undefined,
      });
    },
    [selectedNodeId, map.root.id]
  );

  const handleApplyTemplate = useCallback(
    (
      template: MapTemplate,
      options: { titleOverride?: string; includeRoot: boolean }
    ) => {
      if (!templateGalleryState) return;
      try {
        const instantiated = instantiateTemplateMap(template, {
          titleOverride: options.titleOverride,
          locale,
        });
        if (templateGalleryState.mode === 'new-map') {
          const isBlank = template.id === 'builtin_blank';
          createNewTab(instantiated, instantiated.root.text, undefined, !isBlank);
          setIsForestViewOpen(false);
          setTemplateGalleryState(null);
          void recordTemplateUsage(template.id);
          showToast(t('app.toastTemplateCreated', { name: template.name }));
          return;
        }

        const ok = mergeMapIntoNode(
          templateGalleryState.targetNodeId,
          instantiated,
          options.includeRoot
        );
        if (ok) {
          setTemplateGalleryState(null);
          void recordTemplateUsage(template.id);
          showToast(t('app.toastTemplateInserted', { name: template.name }));
        } else {
          showToast(t('app.toastTemplateTargetMissing'));
        }
      } catch (err) {
        showToast(
          t('app.toastTemplateApplyFailed', {
            error: err instanceof Error ? err.message : String(err),
          })
        );
      }
    },
    [templateGalleryState, createNewTab, mergeMapIntoNode, recordTemplateUsage, showToast, t, locale]
  );

  const handleConfirmSaveTemplate = useCallback(
    async (payload: {
      name: string;
      description: string;
      icon: string;
      scope: 'map' | 'branch';
      category?: TemplateCategory;
      group?: string;
      destination?: 'forest-folder' | 'local';
      forestFolderPath?: string;
    }) => {
      const branchNode =
        payload.scope === 'branch' && saveTemplateBranchNode
          ? saveTemplateBranchNode
          : null;
      const sourceMap = buildTemplateSourceMapFromNode(map, branchNode);

      if (payload.destination === 'forest-folder' && payload.forestFolderPath) {
        const targetFolder =
          workspace.forestFolders.find(f => f.folderPath === payload.forestFolderPath) ||
          selectedForestFolder;
        if (targetFolder) {
          const res = await saveTemplateToForestFolder({
            forestFolder: targetFolder,
            name: payload.name,
            description: payload.description,
            icon: payload.icon,
            category: payload.category,
            group: payload.group,
            map: sourceMap,
          });
          if (res.ok) {
            setSaveTemplateState(null);
            showToast(
              t('app.toastTemplateSavedFolder', {
                folder: targetFolder.name,
                file: res.fileName || '',
              })
            );
          } else {
            showToast(t('app.toastTemplateSaveFailed', { error: res.error || '' }));
          }
          return;
        }
      }

      const saved = await saveTemplate({
        name: payload.name,
        description: payload.description,
        icon: payload.icon,
        category: payload.category,
        group: payload.group,
        map: sourceMap,
      });
      if (saved) {
        setSaveTemplateState(null);
        showToast(t('app.toastTemplateSavedLocal', { name: payload.name }));
      } else {
        showToast(t('app.toastTemplateSaveFailedGeneric'));
      }
    },
    [
      map,
      saveTemplateBranchNode,
      workspace.forestFolders,
      selectedForestFolder,
      saveTemplateToForestFolder,
      saveTemplate,
      showToast,
      t,
    ]
  );

  const handleDeleteCustomTemplate = useCallback(
    async (templateId: string) => {
      const target = allTemplates.find(t => t.id === templateId);
      if (target?.source === 'forest-folder' && target.filePath) {
        const apiTrash = window.electronAPI?.trashMmFile;
        if (!apiTrash) return;
        const res = await apiTrash(target.filePath);
        if (res.state) {
          applyWorkspaceState(res.state);
        }
        if (res.ok || res.code === 'NOT_FOUND') {
          removeTabsByFilePath(target.filePath);
          await refreshFolderTemplates();
          showToast(t('app.toastTemplateTrashed', { name: target.fileName || target.name }));
        } else {
          showToast(t('app.toastTemplateDeleteFailed', { error: res.error || '' }));
        }
        return;
      }

      await deleteTemplate(templateId);
      showToast(t('app.toastTemplateDeleted'));
    },
    [
      allTemplates,
      applyWorkspaceState,
      removeTabsByFilePath,
      refreshFolderTemplates,
      deleteTemplate,
      showToast,
      t,
    ]
  );

  const handleEditTemplateFile = useCallback(
    async (template: MapTemplate) => {
      if (!template.filePath || !window.electronAPI?.readFileByPath) return;
      const targetKey = normalizePathForCompare(template.filePath);
      const existingTab = tabsRef.current.find(
        t => t.filePath && normalizePathForCompare(t.filePath) === targetKey
      );
      if (existingTab) {
        setActiveTabId(existingTab.id);
        setTemplateGalleryState(null);
        setIsForestViewOpen(false);
        return;
      }

      const res = await window.electronAPI.readFileByPath(template.filePath);
      if (res.ok && res.filePath && res.content !== undefined) {
        openFileInTab(res.filePath, res.content, res.fileName, undefined, res.contentHash);
        setFocusedNodeId(null);
        setTemplateGalleryState(null);
        setIsForestViewOpen(false);
        void refreshWorkspace();
        showToast(t('app.toastTemplateOpened', { name: res.fileName || template.name }));
      } else {
        showToast(t('app.toastTemplateOpenFailed', { error: res.error || '' }));
      }
    },
    [openFileInTab, refreshWorkspace, setActiveTabId, showToast, t]
  );

  useEffect(() => {
    if (templateGalleryState) {
      void refreshFolderTemplates();
    }
  }, [templateGalleryState, refreshFolderTemplates]);

  const handleOpenPortalTarget = useCallback(
    (target: PortalOpenTarget) => {
      if (target.kind === 'forest' && target.tabId) {
        if (tabs.some(t => t.id === target.tabId)) {
          setFocusedNodeId(null);
          if (target.nodeId) {
            revealAndSelectNode(target.nodeId, target.tabId);
          } else {
            setActiveTabId(target.tabId);
          }
        } else {
          showToast(t('app.portalTabNotFound'));
        }
        return;
      }

      if (target.kind === 'file' && target.filePath) {
        const pathKey = normalizePathForCompare(target.filePath);
        const existingTab = tabs.find(
          t => t.filePath && normalizePathForCompare(t.filePath) === pathKey
        );
        if (existingTab) {
          setFocusedNodeId(null);
          if (target.nodeId) {
            revealAndSelectNode(target.nodeId, existingTab.id);
          } else {
            setActiveTabId(existingTab.id);
          }
          return;
        }

        if (window.electronAPI) {
          void handleOpenFileLink(target.filePath, target.nodeId);
        } else {
          showToast(t('app.portalTabNotFound'));
        }
      }
    },
    [tabs, revealAndSelectNode, setActiveTabId, handleOpenFileLink, showToast, t]
  );

  return (
    <div
      className={`app-container ${isDarkMode ? 'theme-dark' : ''} ${isPresentationActive && isCinemaMode ? 'presentation-cinema' : ''
        }`}
      onDragEnter={handleFileDragEnter}
      onDragOver={handleFileDragOver}
      onDragLeave={handleFileDragLeave}
      onDrop={handleFileDrop}
    >
      {isFileDragOver && (
        <div className="file-drop-overlay" aria-hidden="true">
          <div className="file-drop-overlay-card">{t('app.dropFileOverlay')}</div>
        </div>
      )}
      {/* Top Toolbar */}
      <Toolbar
        isForestViewOpen={isForestViewOpen}
        onCloseForestView={() => setIsForestViewOpen(false)}
        onOpenRelatedOverview={() => handleOpenRelatedOverview(activeTabId)}
        onNewTab={() => setTemplateGalleryState({ mode: 'new-map' })}
        onSaveAsTemplate={() => handleOpenSaveTemplateFromNode()}
        isDarkMode={isDarkMode}
        onToggleTheme={toggleDarkMode}
        onUndo={undo}
        onRedo={redo}
        canUndo={canUndo}
        canRedo={canRedo}
        onImportXml={loadMapFromXml}
        onImportMarkdown={importMarkdown}
        onImportItmz={handleImportItmzBytes}
        onOpenFileDialog={window.electronAPI ? handleOpenFileDialog : undefined}
        onSaveDirect={window.electronAPI ? handleSaveCurrentFile : undefined}
        activeFilePath={activeFilePath}
        onExportXml={handleExport}
        onExportMarkdown={handleExportMarkdown}
        onExportSvg={handleExportSvg}
        onExportPng={handleExportPng}
        onUnfoldAll={unfoldAll}
        onFoldAll={foldAll}
        onOpenHelp={() => setIsHelpOpen(true)}
        onOpenAbout={() => setIsAboutOpen(true)}
        onOpenSearcher={() => setIsSearcherOpen(true)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchResultCount={searchResults.length}
        currentSearchIndex={searchIndex}
        onNextSearch={() => {
          if (searchResults.length > 0 && focusState.isFocused) {
            const nextIdx = (searchIndex + 1) % searchResults.length;
            if (!isNodeInsideSubtree(focusState.activeRoot, searchResults[nextIdx])) {
              setFocusedNodeId(null);
            }
          }
          handleNextSearch();
        }}
        onPrevSearch={() => {
          if (searchResults.length > 0 && focusState.isFocused) {
            const prevIdx = (searchIndex - 1 + searchResults.length) % searchResults.length;
            if (!isNodeInsideSubtree(focusState.activeRoot, searchResults[prevIdx])) {
              setFocusedNodeId(null);
            }
          }
          handlePrevSearch();
        }}
        isPresentationActive={isPresentationActive}
        onTogglePresentation={handleTogglePresentation}
        isQuickPaletteOpen={isQuickPaletteOpen}
        onToggleQuickPalette={() => {
          setIsQuickPaletteOpen(prev => {
            const next = !prev;
            if (next) setIsFilterBarOpen(false);
            return next;
          });
        }}
        isFocused={focusState.isFocused}
        canFocusSelected={Boolean(selectedNodeId && selectedNodeId !== map.root.id)}
        onToggleFocus={() => {
          if (focusState.isFocused) {
            setFocusedNodeId(null);
          } else {
            handleToggleFocusNode();
          }
        }}
        isFilterBarOpen={isFilterBarOpen}
        activeFilterCount={activeFilterCount}
        onToggleFilterBar={() => {
          setIsFilterBarOpen(prev => {
            const next = !prev;
            if (next) setIsQuickPaletteOpen(false);
            return next;
          });
        }}
        recentFiles={workspace.recentFiles}
        onOpenRecentFile={handleOpenRecentFile}
        onRemoveRecentFile={removeRecentFile}
        onClearRecentFiles={clearRecentFiles}
      />

      {/* Multi-Map Tab Bar (forestMind Forest View feature) */}
      <TabBar
        tabs={tabs}
        activeTabId={activeTabId}
        onSelectTab={id => {
          setActiveTabId(id);
          setIsForestViewOpen(false);
        }}
        onCloseTab={handleCloseTab}
        onNewTab={() => setTemplateGalleryState({ mode: 'new-map' })}
        onTogglePinTab={togglePinTab}
        onReorderTabs={reorderTabs}
        isForestViewOpen={isForestViewOpen}
        onToggleForestView={handleToggleForestView}
        onOpenTabRelatedOverview={handleOpenRelatedOverview}
        onTrashMapFile={window.electronAPI?.trashMmFile ? handleTrashMapFile : undefined}
      />

      {/* Main Canvas & Inspector Area */}
      <div className="main-body">
        {isForestViewOpen ? (
          <ForestOverview
            tabs={tabs}
            activeTabId={activeTabId}
            viewMode={forestViewMode}
            onViewModeChange={mode => {
              setForestViewMode(mode);
              if (mode !== 'graph') {
                setGraphScope('all');
                setGraphScopeRootTabId(null);
              }
            }}
            graphScope={graphScope}
            onGraphScopeChange={nextScope => {
              setGraphScope(nextScope);
              if (nextScope === 'all') {
                setGraphScopeRootTabId(null);
              }
            }}
            graphScopeFocusNodeId={graphScopeRootTabId ? `tab:${graphScopeRootTabId}` : null}
            onSelectTabAndNode={(tabId, nodeId) => {
              setFocusedNodeId(null);
              if (nodeId) {
                revealAndSelectNode(nodeId, tabId);
              } else {
                setActiveTabId(tabId);
              }
            }}
            onNewTab={() => setTemplateGalleryState({ mode: 'new-map' })}
            onCloseOverview={() => setIsForestViewOpen(false)}
            recentFiles={workspace.recentFiles}
            forestFolders={workspace.forestFolders}
            activeForestFolder={activeForestFolder}
            scannedForestFolders={scannedForestFolders}
            isScanningForestFolder={isScanningForestFolder}
            isScanningAllForestFolders={isScanningAllForestFolders}
            onOpenRecentFile={handleOpenRecentFile}
            onRemoveRecentFile={removeRecentFile}
            onClearRecentFiles={clearRecentFiles}
            onPickAndAddForestFolder={
              window.electronAPI?.pickForestFolder ? handlePickAndAddForestFolder : undefined
            }
            onSelectForestFolder={handleSelectForestFolder}
            onRescanAllForestFolders={handleRescanAllForestFolders}
            onRemoveForestFolder={removeForestFolder}
            onSearchInForestFolder={
              window.electronAPI?.scanMmFolderByPath
                ? folderPath => {
                    setSearcherInitialFolder(folderPath);
                    setIsSearcherOpen(true);
                  }
                : undefined
            }
            onClearActiveForestFolder={clearActiveForestFolder}
            onOpenScannedMap={handleOpenSearcherNode}
            onTrashMapFile={window.electronAPI?.trashMmFile ? handleTrashMapFile : undefined}
            onUpdateTask={handleUpdateForestTask}
          />
        ) : (
          <>
            <MindMapCanvas
              map={map}
              selectedNodeId={selectedNodeId}
              selectedNodeIds={effectiveSelectedNodeIds}
              setSelectedNodeId={id => {
                handleSelectSingleNode(id);
                if (id && !isPropertiesOpen && !isPresentationActive) {
                  setIsPropertiesOpen(true);
                }
              }}
              onToggleNodeSelection={nodeId => {
                handleToggleNodeSelection(nodeId);
                if (!isPropertiesOpen && !isPresentationActive) {
                  setIsPropertiesOpen(true);
                }
              }}
              isDarkMode={isDarkMode}
              editingNodeId={editingNodeId}
              setEditingNodeId={setEditingNodeId}
              onCancelEditing={cancelEditing}
              onAddChild={addChildNode}
              onAddSibling={addSiblingNode}
              onDeleteNode={handleDeleteNodeOrSelection}
              onUpdateText={updateNodeText}
              onClearNote={nodeId => {
                updateNodeProperties(nodeId, { noteHtml: undefined });
                showToast(t('app.toastNoteDeleted'));
              }}
              onToggleFold={handleToggleFoldSelection}
              onMoveNode={moveNode}
              onCopyNode={handleCopy}
              onCutNode={handleCut}
              onPasteNode={handlePaste}
              onDuplicateNode={handleDuplicate}
              onReorderNode={reorderNode}
              onSetNodeSide={setNodeSide}
              onUndo={undo}
              onRedo={redo}
              zoomScale={zoomScale}
              setZoomScale={setZoomScale}
              panOffset={panOffset}
              setPanOffset={setPanOffset}
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              onResetZoom={handleResetZoom}
              onFitToScreen={handleFitToScreen}
              searchMatchedIds={searchResults}
              onNavigateTab={(targetTabId, targetNodeId) => {
                if (tabs.some(t => t.id === targetTabId)) {
                  setFocusedNodeId(null);
                  if (targetNodeId) {
                    revealAndSelectNode(targetNodeId, targetTabId);
                  } else {
                    setActiveTabId(targetTabId);
                  }
                } else {
                  showToast(t('app.portalTabNotFound'));
                }
              }}
              onOpenFileLink={window.electronAPI ? handleOpenFileLink : undefined}
              onSelectLocalNode={handleSelectLocalNode}
              isPresentationActive={isPresentationActive}
              visibleNodeIds={presentationVisibleNodeIds}
              activeNodeId={presentationActiveNodeId}
              autoCenter={autoCenter}
              isSpotlightEnabled={isSpotlightEnabled}
              spotlightNodeIds={spotlightNodeIds}
              onQuickColor={handleQuickColorKey}
              onQuickClearColor={handleQuickClearColor}
              onQuickToggleIcon={handleQuickToggleIconKey}
              onQuickClearIcons={handleQuickClearIcons}
              onToggleQuickPalette={() => {
                setIsQuickPaletteOpen(prev => {
                  const next = !prev;
                  if (next) setIsFilterBarOpen(false);
                  return next;
                });
              }}
              isQuickPaletteOpen={isQuickPaletteOpen}
              onCloseQuickPalette={() => setIsQuickPaletteOpen(false)}
              focusedRoot={focusState.isFocused ? focusState.activeRoot : null}
              isFocused={focusState.isFocused}
              focusOverlay={
                focusState.isFocused ? (
                  <FocusBreadcrumbBar
                    breadcrumbs={focusState.breadcrumbs}
                    onSelectBreadcrumb={nodeId => setFocusedNodeId(nodeId)}
                    onExitFocus={() => setFocusedNodeId(null)}
                    onSplitFocusedBranch={() => setSplitTargetNodeId(focusState.activeRoot.id)}
                  />
                ) : null
              }
              filterResult={filterResult}
              isFilterBarOpen={isFilterBarOpen}
              onToggleFilterBar={() => {
                setIsFilterBarOpen(prev => {
                  const next = !prev;
                  if (next) setIsQuickPaletteOpen(false);
                  return next;
                });
              }}
              onCloseFilterBar={() => setIsFilterBarOpen(false)}
              onClearFilter={() => {
                setFilterCriteria(EMPTY_MAP_FILTER);
                setFilterMatchIndex(0);
              }}
              onToggleFocusNode={handleToggleFocusNode}
              onExitFocus={() => setFocusedNodeId(null)}
              onCopyNodeLink={handleCopyNodeLink}
              onOpenPropertiesPanel={() => {
                setRightPanelTab('properties');
                setIsPropertiesOpen(true);
              }}
              onSplitBranch={nodeId => setSplitTargetNodeId(nodeId)}
              onMergeMap={nodeId => setMergeTargetNodeId(nodeId)}
              onInsertTemplate={nodeId =>
                setTemplateGalleryState({ mode: 'insert-branch', targetNodeId: nodeId })
              }
              onSaveNodeAsTemplate={nodeId => handleOpenSaveTemplateFromNode(nodeId)}
              expandedPortalNodeIds={expandedPortalNodeIds}
              resolvedPortals={resolvedPortals}
              onTogglePortal={handleTogglePortal}
              onOpenPortalTarget={handleOpenPortalTarget}
              filterOverlay={
                <MapFilterBar
                  isOpen={isFilterBarOpen}
                  criteria={filterCriteria}
                  matchedCount={filterResult.matchedNodeIds.length}
                  currentMatchIndex={filterMatchIndex}
                  isDarkMode={isDarkMode}
                  onToggleColor={presetId => {
                    setFilterCriteria(prev => toggleFilterColor(prev, presetId));
                    setFilterMatchIndex(0);
                  }}
                  onToggleIcon={builtin => {
                    setFilterCriteria(prev => toggleFilterIcon(prev, builtin));
                    setFilterMatchIndex(0);
                  }}
                  onToggleAttribute={(name, value) => {
                    setFilterCriteria(prev => toggleFilterAttribute(prev, name, value));
                    setFilterMatchIndex(0);
                  }}
                  onPrevMatch={handlePrevFilterMatch}
                  onNextMatch={handleNextFilterMatch}
                  onClear={() => {
                    setFilterCriteria(EMPTY_MAP_FILTER);
                    setFilterMatchIndex(0);
                  }}
                  onClose={() => setIsFilterBarOpen(false)}
                />
              }
              quickPaletteOverlay={
                <QuickStylePalette
                  isOpen={isQuickPaletteOpen}
                  selectedNodes={selectedNodes}
                  isDarkMode={isDarkMode}
                  onSelectColor={handleQuickColorPreset}
                  onClearColor={handleQuickClearColor}
                  onToggleIcon={handleQuickToggleIcon}
                  onClearIcons={handleQuickClearIcons}
                  onToggleAttribute={handleQuickToggleAttribute}
                  onSetDueDate={handleQuickSetDueDate}
                  onClose={() => setIsQuickPaletteOpen(false)}
                />
              }
            />

            {/* Presentation Floating Controls */}
            {isPresentationActive && (
              <PresentationControls
                isPlaying={isPresentationPlaying}
                onTogglePlay={togglePresentationPlay}
                onNext={nextPresentationStep}
                onPrev={prevPresentationStep}
                onReset={() => goToPresentationStep(0)}
                onClose={handleStopPresentation}
                currentStepIndex={currentStepIndex}
                totalSteps={presentationSteps.length}
                currentStep={activePresentationStep}
                mode={presentationMode}
                onChangeMode={setPresentationMode}
                speed={presentationSpeed}
                onChangeSpeed={setPresentationSpeed}
                autoCenter={autoCenter}
                onToggleAutoCenter={() => setAutoCenter(c => !c)}
                isSoundEnabled={isSoundEnabled}
                onToggleSound={() => setIsSoundEnabled(s => !s)}
                isSpotlightEnabled={isSpotlightEnabled}
                onToggleSpotlight={() => setIsSpotlightEnabled(s => !s)}
                isFullscreen={isCinemaMode}
                onToggleFullscreen={handleToggleCinemaMode}
                onSeek={goToPresentationStep}
              />
            )}

            {/* Right Side Panel (Properties / Search) */}
            {!isPresentationActive && isPropertiesOpen && (
              <RightSidePanel
                activeTab={rightPanelTab}
                onChangeTab={setRightPanelTab}
                onClose={() => setIsPropertiesOpen(false)}
                selectedNode={selectedNode}
                map={map}
                activeTabId={activeTabId}
                currentFilePath={activeFilePath}
                onUpdateNode={patch => selectedNodeId && updateNodeProperties(selectedNodeId, patch)}
                tabs={tabs}
                scannedForestFolders={scannedForestFolders}
                isScanningForestFolders={isScanningAllForestFolders}
                linkApplyMode={sideSearchLinkMode}
                onChangeLinkApplyMode={handleChangeSideSearchLinkMode}
                onApplyLink={handleApplySideSearchLink}
                onOpenHit={handleOpenSideSearchHit}
                onRescanForestFolders={
                  window.electronAPI?.scanMmFolderByPath
                    ? handleRescanAllForestFolders
                    : undefined
                }
                onOpenDetailedModal={() => setIsSearcherOpen(true)}
              />
            )}

            {!isPresentationActive && !isPropertiesOpen && (
              <button
                type="button"
                className="right-panel-reopen-btn"
                onClick={() => setIsPropertiesOpen(true)}
                title={t('sidePanel.openPanelTitle')}
                aria-label={t('sidePanel.openPanelTitle')}
              >
                <PanelRightOpen size={15} />
              </button>
            )}
          </>
        )}
      </div>

      {/* Shortcut & Status Footer */}
      <footer className="status-bar">
        <div className="status-hints">
          <span className="shortcut-chip"><kbd>Tab</kbd>{t('app.chipChild')}</span>
          <span className="shortcut-chip"><kbd>Enter</kbd>{t('app.chipSibling')}</span>
          <span className="shortcut-chip"><kbd>Alt+↑↓</kbd>{t('app.chipReorder')}</span>
          <span className="shortcut-chip"><kbd>Alt+←→</kbd>{t('app.chipSwitchSide')}</span>
          <span className="shortcut-chip"><kbd>Ctrl+C/V/X</kbd>{t('app.chipCopyPasteCut')}</span>
          <span className="shortcut-chip"><kbd>Ctrl+D</kbd>{t('app.chipDuplicate')}</span>
          <span className="shortcut-chip"><kbd>F2</kbd>{t('app.chipEdit')}</span>
          <span className="shortcut-chip"><kbd>Space</kbd>{t('app.chipFold')}</span>
          <span className="shortcut-chip"><kbd>Del</kbd>{t('app.chipDelete')}</span>
          <span className="shortcut-chip highlight"><kbd>F5</kbd>{t('app.chipPresentation')}</span>
        </div>
      </footer>

      {/* Floating Toast Feedback */}
      {toastMessage && <div className="forest-toast">{toastMessage}</div>}

      {/* Help Modal */}
      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />

      {/* File Conflict Resolution Modal */}
      <FileConflictModal
        conflict={fileConflict}
        onReloadFromDisk={handleConflictReloadFromDisk}
        onOverwriteLocal={handleConflictOverwriteLocal}
        onSaveAsNew={handleConflictSaveAsNew}
        onClose={() => setFileConflict(null)}
      />

      {/* About Modal */}
      <AboutModal
        isOpen={isAboutOpen}
        onClose={() => setIsAboutOpen(false)}
        onOpenHelp={() => setIsHelpOpen(true)}
        autoSaveEnabled={autoSaveEnabled}
        onToggleAutoSave={handleToggleAutoSave}
        isElectron={Boolean(window.electronAPI)}
      />

      {/* Local Folder Search Modal */}
      <FreeMindSearcherModal
        isOpen={isSearcherOpen}
        onClose={() => {
          setIsSearcherOpen(false);
          setSearcherInitialFolder(null);
        }}
        onOpenMapNode={handleOpenSearcherNode}
        forestFolders={workspace.forestFolders}
        lastScannedFolder={workspace.lastScannedFolder}
        initialFolderToScan={searcherInitialFolder}
        onConsumedInitialFolder={() => setSearcherInitialFolder(null)}
        onFolderScanned={refreshWorkspace}
        onRegisterForestFolder={async (folderPath, name) => {
          await addForestFolder(folderPath, name);
          showToast(t('app.toastFolderRegistered', { name }));
        }}
      />

      {/* Branch Split Modal (#7) */}
      <BranchSplitModal
        isOpen={Boolean(splitTargetNode)}
        branchNode={splitTargetNode}
        isElectron={Boolean(window.electronAPI)}
        hasSourceFilePath={Boolean(activeFilePath)}
        onConfirmSplit={handleConfirmSplitBranch}
        onClose={() => setSplitTargetNodeId(null)}
      />

      {/* Branch Merge Modal (#7) */}
      <BranchMergeModal
        isOpen={Boolean(mergeTargetNode)}
        targetNode={mergeTargetNode}
        otherTabs={otherTabs}
        isElectron={Boolean(window.electronAPI)}
        onMergeFromTab={handleMergeFromTab}
        onMergeFromFile={handleMergeFromFile}
        onClose={() => setMergeTargetNodeId(null)}
      />

      {/* Template Gallery Modal */}
      <TemplateGalleryModal
        isOpen={Boolean(templateGalleryState)}
        mode={templateGalleryState?.mode ?? 'new-map'}
        templates={allTemplates}
        templateUsage={templateUsage}
        targetNodeText={
          templateInsertTargetNode
            ? getNodePlainText(templateInsertTargetNode) || t('common.untitledNode')
            : undefined
        }
        forestFolders={workspace.forestFolders}
        selectedForestFolderPath={selectedForestFolder?.folderPath ?? null}
        isLoadingFolderTemplates={isLoadingFolderTemplates}
        onSelectForestFolder={selectTemplateForestFolder}
        onRefreshFolderTemplates={() => void refreshFolderTemplates()}
        onEditTemplateFile={handleEditTemplateFile}
        onApplyTemplate={handleApplyTemplate}
        onDeleteCustomTemplate={handleDeleteCustomTemplate}
        onOpenSaveTemplate={() => {
          setTemplateGalleryState(null);
          handleOpenSaveTemplateFromNode();
        }}
        onClose={() => setTemplateGalleryState(null)}
      />

      {/* Save As Custom Template Modal */}
      <SaveTemplateModal
        isOpen={Boolean(saveTemplateState)}
        mapTitle={getNodePlainText(map.root) || t('common.untitledMap')}
        mapNodeCount={mapNodeCount}
        selectedBranchTitle={
          saveTemplateBranchNode
            ? getNodePlainText(saveTemplateBranchNode) || t('common.untitledBranch')
            : null
        }
        selectedBranchNodeCount={saveTemplateBranchNodeCount}
        defaultScope={saveTemplateState?.defaultScope ?? 'map'}
        forestFolders={workspace.forestFolders}
        defaultForestFolderPath={selectedForestFolder?.folderPath ?? null}
        existingFolderTemplateFileNames={folderTemplates
          .map(t => t.fileName)
          .filter((name): name is string => Boolean(name))}
        existingCustomGroups={existingCustomGroups}
        onConfirmSave={handleConfirmSaveTemplate}
        onClose={() => setSaveTemplateState(null)}
      />
    </div>
  );
};

function findNodeInTree(node: FreeMindNode, targetId: string): FreeMindNode | null {
  if (node.id === targetId) return node;
  for (const child of node.children) {
    const found = findNodeInTree(child, targetId);
    if (found) return found;
  }
  return null;
}

export default App;
