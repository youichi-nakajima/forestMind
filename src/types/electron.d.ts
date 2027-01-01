import type { ForestFolderEntry, WorkspaceState } from './workspace';
import type { CustomTemplateRecord, TemplateUsageMap } from './template';

export interface ElectronFilePayload {
  filePath: string;
  fileName: string;
  content: string;
  binaryData?: Uint8Array;
  contentHash?: string;
  modifiedTimeMs?: number;
}

export interface ElectronReadPathResult {
  ok: boolean;
  filePath?: string;
  fileName?: string;
  content?: string;
  binaryData?: Uint8Array;
  contentHash?: string;
  modifiedTimeMs?: number;
  error?: string;
  resolvedPath?: string | null;
}

export interface ElectronSaveDialogResult {
  canceled: boolean;
  filePath?: string;
  fileName?: string;
  contentHash?: string;
  modifiedTimeMs?: number;
  error?: string;
}

export interface ElectronSaveOptions {
  skipWorkspaceTracking?: boolean;
  expectedContentHash?: string;
  forceOverwrite?: boolean;
}

export interface ElectronSaveResult {
  ok: boolean;
  filePath?: string;
  modifiedTimeMs?: number;
  contentHash?: string;
  error?: string;
  /** 'NOT_ALLOWED' when the path was not opened/chosen by the user in this session. */
  code?: 'NOT_ALLOWED' | 'WRITE_FAILED' | 'CONFLICT';
  diskContent?: string;
  diskContentHash?: string;
  diskModifiedTimeMs?: number;
}

export interface ElectronPickLinkResult {
  filePath: string;
  linkValue: string;
}

export interface ElectronAppInfo {
  version: string;
  electron: string;
  chrome: string;
  node: string;
  platform: string;
  arch: string;
}

export type ElectronLanguageSetting = 'auto' | 'ja' | 'en';

export interface ElectronLanguageSettingPayload {
  setting: ElectronLanguageSetting;
  systemLocale: string;
}

export interface ElectronScannedMmFile {
  filePath: string;
  fileName: string;
  relativePath: string;
  xmlContent: string;
  fileSize: number;
  modifiedTimeMs?: number;
}

export interface ElectronScanFolderResult {
  rootDir: string;
  dirName: string;
  files: ElectronScannedMmFile[];
}

export interface ElectronScanFolderByPathOptions {
  skipLastScannedUpdate?: boolean;
}

export type ElectronScanFolderByPathResult =
  | {
      ok: true;
      result: ElectronScanFolderResult;
      state: WorkspaceState;
    }
  | {
      ok: false;
      code?: 'NOT_FOUND' | 'NOT_ALLOWED';
      error: string;
    };

export interface ElectronConfirmTrashPayload {
  title: string;
  filePath: string;
  backlinkCount?: number;
  hasUnsavedChanges?: boolean;
}

export type ElectronTrashMmResult =
  | {
      ok: true;
      filePath: string;
      state: WorkspaceState;
    }
  | {
      ok: false;
      code?: 'NOT_ALLOWED' | 'NOT_FOUND' | 'TRASH_FAILED';
      error: string;
      state?: WorkspaceState;
    };

export type ElectronListForestTemplatesResult =
  | {
      ok: true;
      forestFolderPath: string;
      templatesDir: string;
      files: ElectronScannedMmFile[];
    }
  | {
      ok: false;
      code?: 'NOT_ALLOWED' | 'NOT_FOUND';
      error: string;
    };

export interface ElectronSaveForestTemplatePayload {
  forestFolderPath: string;
  fileName: string;
  xmlContent: string;
}

export type ElectronSaveForestTemplateResult =
  | {
      ok: true;
      filePath: string;
      fileName: string;
      templatesDir: string;
      files: ElectronScannedMmFile[];
    }
  | {
      ok: false;
      code?: 'NOT_ALLOWED' | 'NOT_FOUND' | 'INVALID_INPUT' | 'WRITE_FAILED';
      error: string;
    };

export type ElectronGraphReadMmResult =
  | {
      ok: true;
      filePath: string;
      fileName: string;
      xmlContent: string;
      fileSize: number;
      modifiedTimeMs?: number;
    }
  | {
      ok: false;
      code?: 'INVALID_TYPE' | 'NOT_FOUND' | 'TOO_LARGE' | 'READ_FAILED';
      error: string;
      resolvedPath?: string | null;
    };

export type ElectronGraphContextScanResult =
  | {
      ok: true;
      source: 'forest-folder' | 'same-folder';
      folderPath: string;
      folderName: string;
      files: ElectronScannedMmFile[];
      truncated: boolean;
    }
  | {
      ok: false;
      code?: 'NOT_ALLOWED' | 'NOT_FOUND' | 'SCAN_FAILED';
      error: string;
    };

export interface ElectronAPI {
  isElectron: boolean;
  getAppInfo?: () => Promise<ElectronAppInfo>;
  getLanguageSetting?: () => Promise<ElectronLanguageSettingPayload>;
  setLanguageSetting?: (setting: ElectronLanguageSetting) => Promise<ElectronLanguageSettingPayload>;
  getAutoSaveSetting?: () => Promise<boolean>;
  setAutoSaveSetting?: (enabled: boolean) => Promise<boolean>;
  getInitialFile: () => Promise<ElectronFilePayload | null>;
  onOpenFile: (callback: (payload: ElectronFilePayload) => void) => () => void;
  getPathForFile?: (file: File) => string;
  openMmFile: () => Promise<ElectronFilePayload | null>;
  readFileByPath: (targetPath: string, baseFilePath?: string) => Promise<ElectronReadPathResult>;
  readMmFileForGraph?: (
    targetPath: string,
    baseFilePath?: string
  ) => Promise<ElectronGraphReadMmResult>;
  scanContextFolderForGraph?: (anchorFilePath: string) => Promise<ElectronGraphContextScanResult>;
  saveFile: (
    filePath: string,
    content: string,
    options?: ElectronSaveOptions
  ) => Promise<ElectronSaveResult>;
  saveMmFileDialog: (
    defaultName: string,
    content: string,
    baseFilePath?: string
  ) => Promise<ElectronSaveDialogResult>;
  pickTargetMmFile: (baseFilePath?: string) => Promise<ElectronPickLinkResult | null>;
  scanMmFolder?: () => Promise<ElectronScanFolderResult | null>;
  getWorkspaceState?: () => Promise<WorkspaceState>;
  removeRecentFile?: (filePath: string) => Promise<WorkspaceState>;
  clearRecentFiles?: () => Promise<WorkspaceState>;
  pickForestFolder?: () => Promise<{
    state: WorkspaceState;
    addedFolder: ForestFolderEntry | null;
  }>;
  addForestFolder?: (folderPath: string) => Promise<WorkspaceState>;
  removeForestFolder?: (folderPath: string) => Promise<WorkspaceState>;
  scanMmFolderByPath?: (
    folderPath: string,
    options?: ElectronScanFolderByPathOptions
  ) => Promise<ElectronScanFolderByPathResult>;
  confirmUnsaved: (title: string) => Promise<'save' | 'discard' | 'cancel'>;
  confirmTrashMmFile?: (payload: ElectronConfirmTrashPayload) => Promise<boolean>;
  trashMmFile?: (filePath: string) => Promise<ElectronTrashMmResult>;
  getCustomTemplates?: () => Promise<CustomTemplateRecord[]>;
  saveCustomTemplate?: (record: CustomTemplateRecord) => Promise<CustomTemplateRecord[]>;
  deleteCustomTemplate?: (templateId: string) => Promise<CustomTemplateRecord[]>;
  getTemplateUsage?: () => Promise<TemplateUsageMap>;
  recordTemplateUsage?: (templateId: string) => Promise<TemplateUsageMap>;
  listForestTemplates?: (
    forestFolderPath: string
  ) => Promise<ElectronListForestTemplatesResult>;
  saveForestTemplate?: (
    payload: ElectronSaveForestTemplatePayload
  ) => Promise<ElectronSaveForestTemplateResult>;
  onRequestClose: (callback: () => void) => () => void;
  confirmAppClose: () => void;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
