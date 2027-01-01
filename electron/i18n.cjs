const VALID_LANGUAGE_SETTINGS = ['auto', 'ja', 'en'];
const VALID_LANGUAGE_SET = new Set(VALID_LANGUAGE_SETTINGS);

const MESSAGES = {
  ja: {
    'dialog.openFailedTitle': 'ファイルを開けませんでした',
    'dialog.openMapTitle': 'マインドマップを開く',
    'dialog.saveMapTitle': '名前を付けて保存',
    'dialog.pickTargetMmTitle': 'リンク先のマインドマップ (.mm) を選択',
    'dialog.scanFolderTitle': '検索対象のフォルダを選択',
    'dialog.pickForestFolderTitle': '森フォルダ（ワークスペース）を登録',
    'dialog.unsavedTitle': '未保存の変更',
    'dialog.unsavedMessage': '「{title}」には未保存の変更があります。',
    'dialog.unsavedDetail': '閉じる前に変更を保存しますか？',
    'dialog.unsavedSave': '保存する',
    'dialog.unsavedDiscard': '保存しない',
    'dialog.unsavedCancel': 'キャンセル',
    'dialog.trashTitle': 'マインドマップをゴミ箱へ移動',
    'dialog.trashMessage': '「{title}」をゴミ箱へ移動しますか？',
    'dialog.trashDetailFile': '対象ファイル: {filePath}',
    'dialog.trashDetailUnsaved': '※ このマップには未保存の変更があります。',
    'dialog.trashDetailBacklinks':
      '※ 他の {count} 件のマップからリンクされています（削除するとリンク切れになります）。',
    'dialog.trashDetailRecover': 'OS のゴミ箱へ移動されるため、必要に応じて後から復元できます。',
    'dialog.trashConfirm': 'ゴミ箱へ移動',
    'dialog.cancel': 'キャンセル',
    'dialog.defaultUntitled': '無題マップ',
    'dialog.defaultMap': 'マインドマップ',
    'filter.mindmapMarkdown': 'MindMap / Markdown / iThoughts',
    'filter.freemind': 'FreeMind (.mm)',
    'filter.ithoughts': 'iThoughts (.itmz)',
    'filter.markdown': 'Markdown (.md)',
    'filter.allFiles': 'すべてのファイル',
    'error.unsupportedFormat': '対応していないファイル形式です (.mm / .md / .txt / .itmz のみ)',
    'error.fileTooLarge': 'ファイルサイズが大きすぎるため開けませんでした',
    'error.fileNotFound': 'ファイルが見つかりません',
    'error.fileNotFoundShort': 'ファイルが見つかりませんでした',
    'error.saveNotAllowed': 'このファイルへの上書き保存は許可されていません',
    'error.invalidSaveContent': '保存内容が不正です',
    'error.invalidFolderPath': 'フォルダパスが不正です',
    'error.folderScanNotAllowed': 'このフォルダのスキャンは許可されていません',
    'error.folderNotFound': 'フォルダが見つかりません',
    'error.invalidFilePath': 'ファイルパスが不正です',
    'error.trashNotAllowed':
      'このファイルの削除は許可されていません（開いている .mm または森フォルダ配下の .mm のみ対象です）',
    'error.trashNonFile': 'ファイル以外はゴミ箱へ移動できません',
    'error.invalidTemplatePath': '森フォルダのパスが不正です',
    'error.forestFolderNotAllowed': '許可されていない森フォルダです',
    'error.forestFolderNotFound': '森フォルダが見つかりません',
    'error.invalidTemplateContent': 'テンプレートの保存内容が不正です',
    'error.templatePathOutside': '保存先パスが許可範囲外です',
    'error.mmOnly': '.mm ファイルのみ読み込めます',
    'error.fileTooLargeGraph': 'ファイルサイズが大きすぎるため自動読み込みをスキップしました',
    'error.invalidAnchorPath': '基準ファイルパスが不正です',
    'error.mmAnchorOnly': '.mm ファイルのみ対象です',
    'error.contextScanNotAllowed': 'このファイルの周辺フォルダ参照は許可されていません',
    'error.parentDirNotFound': '親フォルダが見つかりません',
    'error.externalConflict': 'このファイルは外部で変更されているため上書き保存を中止しました',
  },
  en: {
    'dialog.openFailedTitle': 'Failed to Open File',
    'dialog.openMapTitle': 'Open Mind Map',
    'dialog.saveMapTitle': 'Save As',
    'dialog.pickTargetMmTitle': 'Select Target Mind Map (.mm)',
    'dialog.scanFolderTitle': 'Select Folder to Search',
    'dialog.pickForestFolderTitle': 'Register Forest Folder (Workspace)',
    'dialog.unsavedTitle': 'Unsaved Changes',
    'dialog.unsavedMessage': '"{title}" has unsaved changes.',
    'dialog.unsavedDetail': 'Do you want to save your changes before closing?',
    'dialog.unsavedSave': 'Save',
    'dialog.unsavedDiscard': "Don't Save",
    'dialog.unsavedCancel': 'Cancel',
    'dialog.trashTitle': 'Move Mind Map to Trash',
    'dialog.trashMessage': 'Move "{title}" to Trash?',
    'dialog.trashDetailFile': 'File: {filePath}',
    'dialog.trashDetailUnsaved': 'Note: This map has unsaved changes.',
    'dialog.trashDetailBacklinks':
      'Note: Linked from {count} other map(s) (deleting will break those links).',
    'dialog.trashDetailRecover': 'The file will be moved to the OS Trash and can be restored later.',
    'dialog.trashConfirm': 'Move to Trash',
    'dialog.cancel': 'Cancel',
    'dialog.defaultUntitled': 'Untitled Map',
    'dialog.defaultMap': 'Mind Map',
    'filter.mindmapMarkdown': 'MindMap / Markdown / iThoughts',
    'filter.freemind': 'FreeMind (.mm)',
    'filter.ithoughts': 'iThoughts (.itmz)',
    'filter.markdown': 'Markdown (.md)',
    'filter.allFiles': 'All Files',
    'error.unsupportedFormat': 'Unsupported file format (.mm / .md / .txt / .itmz only)',
    'error.fileTooLarge': 'File is too large to open',
    'error.fileNotFound': 'File not found',
    'error.fileNotFoundShort': 'File not found',
    'error.saveNotAllowed': 'Overwriting this file is not allowed',
    'error.invalidSaveContent': 'Invalid save content',
    'error.invalidFolderPath': 'Invalid folder path',
    'error.folderScanNotAllowed': 'Scanning this folder is not allowed',
    'error.folderNotFound': 'Folder not found',
    'error.invalidFilePath': 'Invalid file path',
    'error.trashNotAllowed':
      'Deleting this file is not allowed (only opened .mm files or .mm files inside Forest Folders).',
    'error.trashNonFile': 'Only files can be moved to Trash',
    'error.invalidTemplatePath': 'Invalid Forest Folder path',
    'error.forestFolderNotAllowed': 'Forest Folder is not authorized',
    'error.forestFolderNotFound': 'Forest Folder not found',
    'error.invalidTemplateContent': 'Invalid template content',
    'error.templatePathOutside': 'Destination path is outside the allowed folder',
    'error.mmOnly': 'Only .mm files can be loaded',
    'error.fileTooLargeGraph': 'Skipped automatic loading because the file is too large',
    'error.invalidAnchorPath': 'Invalid anchor file path',
    'error.mmAnchorOnly': 'Only .mm files are supported',
    'error.contextScanNotAllowed': 'Scanning the surrounding folder is not allowed for this file',
    'error.parentDirNotFound': 'Parent folder not found',
    'error.externalConflict': 'Save halted because the file was modified externally',
  },
};

function sanitizeLanguageSetting(raw) {
  if (typeof raw !== 'string') return 'auto';
  const normalized = raw.trim().toLowerCase();
  return VALID_LANGUAGE_SET.has(normalized) ? normalized : 'auto';
}

function resolveLocale(setting, systemLocale) {
  const safeSetting = sanitizeLanguageSetting(setting);
  if (safeSetting === 'ja' || safeSetting === 'en') {
    return safeSetting;
  }
  return /^ja(?:[-_]|$)/i.test(String(systemLocale || '').trim()) ? 'ja' : 'en';
}

function t(locale, key, params) {
  const lang = locale === 'en' ? 'en' : 'ja';
  const table = MESSAGES[lang] || MESSAGES.ja;
  const fallback = MESSAGES.ja[key] ?? key;
  let template = table[key] ?? fallback;
  if (params && typeof params === 'object') {
    template = template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) =>
      Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match
    );
  }
  return template;
}

module.exports = {
  VALID_LANGUAGE_SETTINGS,
  MESSAGES,
  sanitizeLanguageSetting,
  resolveLocale,
  t,
};
