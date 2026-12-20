import { useCallback, useEffect, useMemo, useState } from 'react';
import { getBuiltinTemplates } from '../data/builtinTemplates';
import { translate, type Locale } from '../i18n';
import { serializeFreeMindXml } from '../parser/freemindSerializer';
import type { FreeMindMap } from '../types/freemind';
import type {
  CustomTemplateRecord,
  MapTemplate,
  TemplateCategory,
  TemplateUsageMap,
} from '../types/template';
import type { ForestFolderEntry } from '../types/workspace';
import {
  attachTemplateMetadataHook,
  extractCustomGroupNames,
  resolveDefaultTemplateForestFolder,
  resolveTemplateGroupInput,
  scannedFileToForestTemplate,
  sortTemplatesByRecentUsage,
} from '../utils/mapTemplates';
import {
  customRecordToMapTemplate,
  loadCustomTemplatesFromStorage,
  loadTemplateUsageFromStorage,
  persistCustomTemplatesToStorage,
  persistTemplateUsageToStorage,
  recordTemplateUsageInMap,
  removeCustomTemplateFromList,
  upsertCustomTemplateInList,
} from '../utils/templateStorage';
import { normalizeWorkspacePathKey } from '../utils/workspaceStorage';

export interface SaveTemplateInput {
  name: string;
  description: string;
  icon: string;
  category?: TemplateCategory;
  group?: string;
  map: FreeMindMap;
  existingId?: string;
}

export interface SaveForestTemplateInput {
  forestFolder: ForestFolderEntry;
  name: string;
  description: string;
  icon: string;
  category?: TemplateCategory;
  group?: string;
  map: FreeMindMap;
}

export interface UseTemplatesOptions {
  forestFolders?: ForestFolderEntry[];
  activeForestFolderPath?: string | null;
  activeFilePath?: string;
  locale?: Locale;
}

const EMPTY_FOREST_FOLDERS: ForestFolderEntry[] = [];

export function useTemplates(options: UseTemplatesOptions = {}) {
  const forestFolders = options.forestFolders ?? EMPTY_FOREST_FOLDERS;
  const { activeForestFolderPath, activeFilePath } = options;
  const locale: Locale = options.locale ?? 'ja';

  const [localTemplates, setLocalTemplates] = useState<CustomTemplateRecord[]>(() =>
    typeof window !== 'undefined' && window.electronAPI?.getCustomTemplates
      ? []
      : loadCustomTemplatesFromStorage()
  );

  const [templateUsage, setTemplateUsage] = useState<TemplateUsageMap>(() =>
    typeof window !== 'undefined' && window.electronAPI?.getTemplateUsage
      ? {}
      : loadTemplateUsageFromStorage()
  );

  const [manualForestFolderPath, setManualForestFolderPath] = useState<string | null>(null);
  const [folderTemplates, setFolderTemplates] = useState<MapTemplate[]>([]);
  const [isLoadingFolderTemplates, setIsLoadingFolderTemplates] = useState(false);

  const selectedForestFolder = useMemo<ForestFolderEntry | null>(() => {
    if (manualForestFolderPath) {
      const manualKey = normalizeWorkspacePathKey(manualForestFolderPath);
      const matched = forestFolders.find(
        f => normalizeWorkspacePathKey(f.folderPath) === manualKey
      );
      if (matched) return matched;
    }
    return resolveDefaultTemplateForestFolder({
      activeFilePath,
      activeForestFolderPath,
      forestFolders,
    });
  }, [manualForestFolderPath, forestFolders, activeFilePath, activeForestFolderPath]);

  const selectTemplateForestFolder = useCallback((folderPath: string) => {
    setManualForestFolderPath(folderPath);
  }, []);

  const refreshLocalTemplates = useCallback(async () => {
    const apiGet = window.electronAPI?.getCustomTemplates;
    if (!apiGet) return;
    try {
      const list = await apiGet();
      if (Array.isArray(list)) {
        setLocalTemplates(list);
      }
    } catch (err) {
      console.warn('Failed to load local custom templates:', err);
    }
  }, []);

  const refreshTemplateUsage = useCallback(async () => {
    const apiGetUsage = window.electronAPI?.getTemplateUsage;
    if (!apiGetUsage) return;
    try {
      const usage = await apiGetUsage();
      if (usage && typeof usage === 'object') {
        setTemplateUsage(usage);
      }
    } catch (err) {
      console.warn('Failed to load template usage:', err);
    }
  }, []);

  useEffect(() => {
    void refreshLocalTemplates();
    void refreshTemplateUsage();
  }, [refreshLocalTemplates, refreshTemplateUsage]);

  const refreshFolderTemplates = useCallback(
    async (folderOverride?: ForestFolderEntry | null) => {
      const targetFolder = folderOverride ?? selectedForestFolder;
      const apiList = window.electronAPI?.listForestTemplates;
      if (!targetFolder || !apiList) {
        setFolderTemplates([]);
        return;
      }
      setIsLoadingFolderTemplates(true);
      try {
        const res = await apiList(targetFolder.folderPath);
        if (res.ok) {
          const converted = res.files
            .map(file => scannedFileToForestTemplate(file, targetFolder, locale))
            .filter((t): t is MapTemplate => t !== null);
          setFolderTemplates(converted);
        } else {
          setFolderTemplates([]);
        }
      } catch (err) {
        console.warn('Failed to load forest folder templates:', err);
        setFolderTemplates([]);
      } finally {
        setIsLoadingFolderTemplates(false);
      }
    },
    [selectedForestFolder, locale]
  );

  useEffect(() => {
    void refreshFolderTemplates(selectedForestFolder);
  }, [selectedForestFolder, refreshFolderTemplates]);

  const recordTemplateUsage = useCallback(async (templateId: string): Promise<void> => {
    const trimmed = templateId.trim();
    if (!trimmed) return;
    const now = Date.now();

    const apiRecord = window.electronAPI?.recordTemplateUsage;
    if (apiRecord) {
      try {
        const next = await apiRecord(trimmed);
        if (next && typeof next === 'object') {
          setTemplateUsage(next);
          return;
        }
      } catch (err) {
        console.warn('Failed to record template usage:', err);
      }
    }

    setTemplateUsage(prev => {
      const next = recordTemplateUsageInMap(prev, trimmed, now);
      if (!window.electronAPI) {
        persistTemplateUsageToStorage(next);
      }
      return next;
    });
  }, []);

  const saveLocalTemplate = useCallback(
    async (input: SaveTemplateInput): Promise<CustomTemplateRecord | null> => {
      const trimmedName = input.name.trim();
      if (!trimmedName) return null;

      const resolvedGroup = resolveTemplateGroupInput({
        category: input.category,
        group: input.group,
      });
      const now = Date.now();
      const mapWithMeta = attachTemplateMetadataHook(input.map, {
        icon: input.icon,
        description: input.description,
        category: resolvedGroup.category,
        group: resolvedGroup.group,
      });
      const record: CustomTemplateRecord = {
        id:
          input.existingId ||
          `tpl_${now}_${Math.floor(Math.random() * 100000)}`,
        name: trimmedName,
        description: input.description.trim(),
        icon: input.icon.trim() || '⭐',
        ...(resolvedGroup.category !== 'custom' ? { category: resolvedGroup.category } : {}),
        ...(resolvedGroup.group ? { group: resolvedGroup.group } : {}),
        xml: serializeFreeMindXml(mapWithMeta),
        createdAt: now,
        updatedAt: now,
      };

      const apiSave = window.electronAPI?.saveCustomTemplate;
      if (apiSave) {
        try {
          const next = await apiSave(record);
          if (Array.isArray(next)) {
            setLocalTemplates(next);
          }
          return record;
        } catch (err) {
          console.warn('Failed to save local custom template:', err);
          return null;
        }
      }

      setLocalTemplates(prev => {
        const next = upsertCustomTemplateInList(prev, record);
        persistCustomTemplatesToStorage(next);
        return next;
      });
      return record;
    },
    []
  );

  const saveTemplateToForestFolder = useCallback(
    async (
      input: SaveForestTemplateInput
    ): Promise<{ ok: true; filePath: string; fileName: string } | { ok: false; error: string }> => {
      const apiSave = window.electronAPI?.saveForestTemplate;
      if (!apiSave) {
        return { ok: false, error: translate(locale, 'templates.desktopOnly') };
      }

      const resolvedGroup = resolveTemplateGroupInput({
        category: input.category,
        group: input.group,
      });
      const mapWithMeta = attachTemplateMetadataHook(input.map, {
        icon: input.icon,
        description: input.description,
        category: resolvedGroup.category,
        group: resolvedGroup.group,
      });
      const xmlContent = serializeFreeMindXml(mapWithMeta);

      try {
        const res = await apiSave({
          forestFolderPath: input.forestFolder.folderPath,
          fileName: input.name.trim(),
          xmlContent,
        });
        if (!res.ok) {
          return { ok: false, error: res.error || translate(locale, 'templates.saveFailed') };
        }
        if (
          selectedForestFolder &&
          normalizeWorkspacePathKey(selectedForestFolder.folderPath) ===
            normalizeWorkspacePathKey(input.forestFolder.folderPath)
        ) {
          const converted = res.files
            .map(file => scannedFileToForestTemplate(file, input.forestFolder, locale))
            .filter((t): t is MapTemplate => t !== null);
          setFolderTemplates(converted);
        }
        return { ok: true, filePath: res.filePath, fileName: res.fileName };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    },
    [selectedForestFolder, locale]
  );

  const deleteLocalTemplate = useCallback(async (templateId: string): Promise<void> => {
    const apiDelete = window.electronAPI?.deleteCustomTemplate;
    if (apiDelete) {
      try {
        const next = await apiDelete(templateId);
        if (Array.isArray(next)) {
          setLocalTemplates(next);
        }
      } catch (err) {
        console.warn('Failed to delete local custom template:', err);
      }
      return;
    }

    setLocalTemplates(prev => {
      const next = removeCustomTemplateFromList(prev, templateId);
      persistCustomTemplatesToStorage(next);
      return next;
    });
  }, []);

  const allTemplates = useMemo<MapTemplate[]>(
    () =>
      sortTemplatesByRecentUsage(
        [
          ...getBuiltinTemplates(locale),
          ...folderTemplates,
          ...localTemplates.map(rec => customRecordToMapTemplate(rec, locale)),
        ],
        templateUsage
      ),
    [folderTemplates, localTemplates, templateUsage, locale]
  );

  const existingCustomGroups = useMemo(
    () => extractCustomGroupNames(allTemplates),
    [allTemplates]
  );

  return {
    customTemplates: localTemplates,
    folderTemplates,
    allTemplates,
    templateUsage,
    existingCustomGroups,
    selectedForestFolder,
    isLoadingFolderTemplates,
    selectTemplateForestFolder,
    refreshTemplates: refreshLocalTemplates,
    refreshFolderTemplates,
    recordTemplateUsage,
    saveTemplate: saveLocalTemplate,
    saveTemplateToForestFolder,
    deleteTemplate: deleteLocalTemplate,
  };
}
