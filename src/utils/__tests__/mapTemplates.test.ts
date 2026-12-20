import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  BUILTIN_TEMPLATES,
  BUILTIN_TEMPLATES_EN,
  BUILTIN_TEMPLATES_JA,
  getBuiltinTemplates,
} from '../../data/builtinTemplates';
import { getInitialFreeMindMap } from '../../data/defaultMap';
import { serializeFreeMindXml } from '../../parser/freemindSerializer';
import type { FreeMindMap, FreeMindNode } from '../../types/freemind';
import type { CustomTemplateRecord, MapTemplate } from '../../types/template';
import {
  attachTemplateMetadataHook,
  buildTemplateSourceMapFromNode,
  expandTemplatePlaceholders,
  extractCustomGroupNames,
  extractTemplateMetadataFromMap,
  hasTemplatePlaceholders,
  instantiateTemplateMap,
  resolveDefaultTemplateForestFolder,
  resolveTemplateGroupInput,
  sanitizeTemplateFileBaseName,
  scannedFileToForestTemplate,
  sortTemplatesByRecentUsage,
  summarizeTemplatePreview,
} from '../mapTemplates';
import {
  STORAGE_KEY_CUSTOM_TEMPLATES,
  customRecordToMapTemplate,
  loadCustomTemplatesFromStorage,
  loadTemplateUsageFromStorage,
  persistCustomTemplatesToStorage,
  persistTemplateUsageToStorage,
  recordTemplateUsageInMap,
  removeCustomTemplateFromList,
  sanitizeCustomTemplates,
  sanitizeTemplateUsageMap,
  upsertCustomTemplateInList,
} from '../templateStorage';

function collectNodeIds(node: FreeMindNode, acc: string[] = []): string[] {
  acc.push(node.id);
  for (const child of node.children) {
    collectNodeIds(child, acc);
  }
  return acc;
}

describe('mapTemplates & templateStorage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('expands date, time, weekday, and title placeholders case-insensitively', () => {
    const fixedNow = new Date(2026, 11, 17, 9, 5, 0); // 2026-12-17 09:05 (Thu)
    const result = expandTemplatePlaceholders(
      '{{TITLE}} - {{date}} ({{WEEKDAY}}) {{ time }} / {{year}}-{{month}}-{{day}} / {{datetime}}',
      { now: fixedNow, title: '定例MTG' }
    );
    expect(result).toBe(
      '定例MTG - 2026-12-17 (木) 09:05 / 2026-12-17 / 2026-12-17 09:05'
    );
  });

  it('instantiates all built-in templates with fresh unique IDs', () => {
    const fixedNow = new Date(2026, 11, 17, 17, 30, 0);
    for (const tpl of BUILTIN_TEMPLATES) {
      const mapA = instantiateTemplateMap(tpl, { now: fixedNow });
      const mapB = instantiateTemplateMap(tpl, { now: fixedNow });

      const idsA = collectNodeIds(mapA.root);
      const idsB = collectNodeIds(mapB.root);

      expect(new Set(idsA).size).toBe(idsA.length);
      expect(new Set(idsB).size).toBe(idsB.length);
      expect(idsA.some(id => idsB.includes(id))).toBe(false);
    }
  });

  it('applies titleOverride properly whether or not root contains {{title}}', () => {
    const fixedNow = new Date(2026, 11, 17, 10, 0, 0);
    const wbs = BUILTIN_TEMPLATES.find(t => t.id === 'builtin_project_wbs')!;
    const instantiatedWbs = instantiateTemplateMap(wbs, {
      titleOverride: '新機能ローンチ',
      now: fixedNow,
    });
    expect(instantiatedWbs.root.text).toBe('新機能ローンチ (2026-12-17)');

    const customWithoutPlaceholder: MapTemplate = {
      id: 'custom_plain',
      name: '固定ルート',
      description: '',
      category: 'custom',
      icon: '⭐',
      isBuiltin: false,
      map: {
        version: '1.0.1',
        root: {
          id: 'R1',
          text: '元のルート',
          noteHtml: '<p>メモ: {{date}}</p>',
          icons: [],
          attributes: [{ name: '記録日', value: '{{date}}' }],
          arrowLinks: [{ destination: 'C1' }],
          hooks: [],
          children: [
            {
              id: 'C1',
              text: 'リンク先',
              link: '#R1',
              icons: [],
              attributes: [],
              arrowLinks: [],
              hooks: [],
              children: [],
            },
          ],
        },
      },
    };

    const instantiatedCustom = instantiateTemplateMap(customWithoutPlaceholder, {
      titleOverride: '差し替えタイトル',
      now: fixedNow,
    });

    expect(instantiatedCustom.root.text).toBe('差し替えタイトル');
    expect(instantiatedCustom.root.noteHtml).toBe('<p>メモ: 2026-12-17</p>');
    expect(instantiatedCustom.root.attributes[0].value).toBe('2026-12-17');

    // Internal arrowLinks and #NODE_ID links are remapped to the new IDs
    const newRootId = instantiatedCustom.root.id;
    const newChildId = instantiatedCustom.root.children[0].id;
    expect(newRootId).not.toBe('R1');
    expect(newChildId).not.toBe('C1');
    expect(instantiatedCustom.root.arrowLinks[0].destination).toBe(newChildId);
    expect(instantiatedCustom.root.children[0].link).toBe(`#${newRootId}`);
  });

  it('summarizes template preview and builds branch source maps', () => {
    const meeting = BUILTIN_TEMPLATES.find(t => t.id === 'builtin_meeting')!;
    const fixedNow = new Date(2026, 11, 17, 14, 15, 0);
    const preview = summarizeTemplatePreview(meeting, fixedNow);

    expect(preview.hasPlaceholders).toBe(true);
    expect(preview.rootText).toBe('ミーティング議事録 2026-12-17 (木)');
    expect(preview.nodeCount).toBeGreaterThan(5);
    expect(preview.branches.length).toBeGreaterThan(2);

    const sourceMap: FreeMindMap = {
      version: '1.0.1',
      root: {
        id: 'ROOT',
        text: '全体マップ',
        icons: [],
        attributes: [],
        arrowLinks: [],
        hooks: [],
        children: [
          {
            id: 'BR',
            text: 'サブシステム {{date}}',
            position: 'left',
            icons: [],
            attributes: [],
            arrowLinks: [],
            hooks: [],
            children: [
              {
                id: 'CH1',
                text: 'API',
                position: 'left',
                icons: [],
                attributes: [],
                arrowLinks: [],
                hooks: [],
                children: [],
              },
            ],
          },
        ],
      },
    };

    const branchMap = buildTemplateSourceMapFromNode(sourceMap, sourceMap.root.children[0]);
    expect(branchMap.root.id).toBe('BR');
    expect(branchMap.root.position).toBeUndefined();
    expect(branchMap.root.children[0].position).toBe('right');
    expect(hasTemplatePlaceholders(branchMap)).toBe(true);
  });

  it('persists, upserts, removes, caps at 50, and recovers from corrupted template storage', () => {
    const sampleXml = serializeFreeMindXml(BUILTIN_TEMPLATES[0].map!);

    localStorage.setItem(STORAGE_KEY_CUSTOM_TEMPLATES, '{invalid json');
    expect(loadCustomTemplatesFromStorage()).toEqual([]);

    const rec1: CustomTemplateRecord = {
      id: 'tpl_1',
      name: 'テンプレート1',
      description: 'テスト用',
      icon: '🌲',
      xml: sampleXml,
      createdAt: 1000,
      updatedAt: 1000,
    };
    let list = upsertCustomTemplateInList([], rec1);
    expect(persistCustomTemplatesToStorage(list)).toBe(true);
    expect(loadCustomTemplatesFromStorage()).toHaveLength(1);

    const mapped = customRecordToMapTemplate(rec1);
    expect(mapped.category).toBe('custom');
    expect(mapped.isBuiltin).toBe(false);

    // Cap at 50
    const many: CustomTemplateRecord[] = Array.from({ length: 60 }, (_, idx) => ({
      id: `tpl_${idx}`,
      name: `Template ${idx}`,
      description: '',
      icon: '⭐',
      xml: sampleXml,
      createdAt: idx,
      updatedAt: idx,
    }));
    expect(sanitizeCustomTemplates(many)).toHaveLength(50);

    list = removeCustomTemplateFromList(list, 'tpl_1');
    expect(list).toEqual([]);
  });

  it('attaches/extracts forestMindTemplate metadata hook, strips it on instantiate, and resolves default forest folder', () => {
    const baseMap: FreeMindMap = {
      version: '1.0.1',
      root: {
        id: 'R1',
        text: '週次MTG {{date}}',
        icons: [{ builtin: 'pencil' }],
        attributes: [],
        arrowLinks: [],
        hooks: [],
        children: [],
      },
    };

    const withHook = attachTemplateMetadataHook(baseMap, {
      icon: '📝',
      description: '毎週の定例用',
    });
    const meta = extractTemplateMetadataFromMap(withHook);
    expect(meta).toEqual({
      icon: '📝',
      description: '毎週の定例用',
      category: 'custom',
    });

    const xml = serializeFreeMindXml(withHook);
    const tpl = scannedFileToForestTemplate(
      {
        filePath: 'C:\\ForestA\\_templates\\週次MTG.mm',
        fileName: '週次MTG.mm',
        relativePath: '.',
        xmlContent: xml,
        modifiedTimeMs: 123456,
      },
      { folderPath: 'C:\\ForestA', name: 'ForestA' }
    );
    expect(tpl).not.toBeNull();
    expect(tpl?.source).toBe('forest-folder');
    expect(tpl?.name).toBe('週次MTG');
    expect(tpl?.icon).toBe('📝');
    expect(tpl?.description).toBe('毎週の定例用');

    // Instantiated map should strip template metadata hook
    const instantiated = instantiateTemplateMap(tpl!);
    expect(instantiated.root.hooks.some(h => h.name === 'forestMindTemplate')).toBe(false);

    // Resolve deepest matching forest folder for activeFilePath
    const folders = [
      { folderPath: 'C:\\Work', name: 'Work', addedAt: 1 },
      { folderPath: 'C:\\Work\\ProjectX', name: 'ProjectX', addedAt: 2 },
    ];
    expect(
      resolveDefaultTemplateForestFolder({
        activeFilePath: 'C:\\Work\\ProjectX\\notes\\plan.mm',
        activeForestFolderPath: 'C:\\Work',
        forestFolders: folders,
      })?.name
    ).toBe('ProjectX');
    expect(
      resolveDefaultTemplateForestFolder({
        activeFilePath: undefined,
        activeForestFolderPath: 'C:\\Work',
        forestFolders: folders,
      })?.name
    ).toBe('Work');

    expect(sanitizeTemplateFileBaseName('企画:2026/案.mm')).toBe('企画_2026_案');
  });

  it('resolves template group inputs, round-trips group metadata in XML/localStorage, and sorts by recent usage', () => {
    expect(resolveTemplateGroupInput({ group: 'プロジェクト' })).toEqual({
      category: 'project',
      group: undefined,
    });
    expect(resolveTemplateGroupInput({ category: 'meeting' })).toEqual({
      category: 'meeting',
      group: undefined,
    });
    expect(resolveTemplateGroupInput({ group: '  日報・週次  ' })).toEqual({
      category: 'custom',
      group: '日報・週次',
    });
    expect(resolveTemplateGroupInput({})).toEqual({
      category: 'custom',
      group: undefined,
    });

    const baseMap = BUILTIN_TEMPLATES[0].map!;
    const withGroupHook = attachTemplateMetadataHook(baseMap, {
      icon: '🗓️',
      description: '朝会用',
      category: 'custom',
      group: '日報・週次',
    });
    const extracted = extractTemplateMetadataFromMap(withGroupHook);
    expect(extracted).toEqual({
      icon: '🗓️',
      description: '朝会用',
      category: 'custom',
      group: '日報・週次',
    });

    const forestTpl = scannedFileToForestTemplate(
      {
        filePath: 'C:\\Forest\\_templates\\朝会.mm',
        fileName: '朝会.mm',
        relativePath: '.',
        xmlContent: serializeFreeMindXml(withGroupHook),
      },
      { folderPath: 'C:\\Forest', name: 'Forest' }
    )!;
    expect(forestTpl.group).toBe('日報・週次');
    expect(extractCustomGroupNames([...BUILTIN_TEMPLATES, forestTpl])).toEqual(['日報・週次']);

    // Local record group persistence
    const localRec: CustomTemplateRecord = {
      id: 'local_grp',
      name: '設計メモ',
      description: '',
      icon: '📐',
      category: 'project',
      xml: serializeFreeMindXml(baseMap),
      createdAt: 100,
      updatedAt: 100,
    };
    persistCustomTemplatesToStorage([localRec]);
    const loadedLocal = loadCustomTemplatesFromStorage();
    expect(loadedLocal[0].category).toBe('project');
    expect(customRecordToMapTemplate(loadedLocal[0]).category).toBe('project');

    // Usage sorting & cap at 200
    let usage = recordTemplateUsageInMap({}, 'builtin_kpt', 1000);
    usage = recordTemplateUsageInMap(usage, 'builtin_meeting', 2000);
    persistTemplateUsageToStorage(usage);
    const loadedUsage = loadTemplateUsageFromStorage();

    const sorted = sortTemplatesByRecentUsage(BUILTIN_TEMPLATES, loadedUsage);
    expect(sorted[0].id).toBe('builtin_meeting');
    expect(sorted[1].id).toBe('builtin_kpt');
    expect(sorted[2].id).toBe('builtin_blank');

    const bulkUsage: Record<string, number> = {};
    for (let i = 1; i <= 250; i++) {
      bulkUsage[`tpl_${i}`] = i;
    }
    const trimmed = sanitizeTemplateUsageMap(bulkUsage);
    expect(Object.keys(trimmed)).toHaveLength(200);
    expect(trimmed.tpl_250).toBe(250);
    expect(trimmed.tpl_1).toBeUndefined();
  });

  it('keeps JA and EN built-in templates in parity, expands English weekday, and provides English default map', () => {
    expect(getBuiltinTemplates('ja')).toBe(BUILTIN_TEMPLATES_JA);
    expect(getBuiltinTemplates('en')).toBe(BUILTIN_TEMPLATES_EN);
    expect(BUILTIN_TEMPLATES_EN).toHaveLength(BUILTIN_TEMPLATES_JA.length);

    const jpRe = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/;

    for (let i = 0; i < BUILTIN_TEMPLATES_JA.length; i++) {
      const ja = BUILTIN_TEMPLATES_JA[i];
      const en = BUILTIN_TEMPLATES_EN[i];
      expect(en.id).toBe(ja.id);
      expect(en.category).toBe(ja.category);
      expect(en.icon).toBe(ja.icon);
      expect(en.isBuiltin).toBe(true);
      expect(jpRe.test(en.name)).toBe(false);
      expect(jpRe.test(en.description)).toBe(false);
      expect(jpRe.test(en.defaultTitle || '')).toBe(false);
    }

    // Verify English templates use English Status/Priority attributes
    const wbsEn = BUILTIN_TEMPLATES_EN.find(t => t.id === 'builtin_project_wbs')!;
    const attrs: Array<{ name: string; value: string }> = [];
    const walk = (node: FreeMindNode) => {
      attrs.push(...node.attributes);
      node.children.forEach(walk);
    };
    walk(wbsEn.map!.root);
    expect(attrs.some(a => a.name === 'Status' && a.value === 'Todo')).toBe(true);
    expect(attrs.some(a => a.name === 'Priority' && a.value === 'High')).toBe(true);
    expect(attrs.some(a => jpRe.test(a.name) || jpRe.test(a.value))).toBe(false);

    // 2026-12-20 is Sunday
    const sunday = new Date(2026, 11, 20, 9, 30);
    expect(expandTemplatePlaceholders('{{date}} ({{weekday}})', { now: sunday, locale: 'en' })).toBe(
      '2026-12-20 (Sun)'
    );
    expect(expandTemplatePlaceholders('{{date}} ({{weekday}})', { now: sunday, locale: 'ja' })).toBe(
      '2026-12-20 (日)'
    );

    // Preset category label lookup works in both English and Japanese
    expect(resolveTemplateGroupInput({ group: 'Project' })).toEqual({
      category: 'project',
      group: undefined,
    });
    expect(resolveTemplateGroupInput({ group: 'Meeting' })).toEqual({
      category: 'meeting',
      group: undefined,
    });

    // English default welcome map has 5 branches and no Japanese text
    const defaultEn = getInitialFreeMindMap('en');
    expect(defaultEn.root.children).toHaveLength(5);
    expect(jpRe.test(defaultEn.root.noteHtml || '')).toBe(false);
    const defaultTexts: string[] = [];
    const collect = (node: FreeMindNode) => {
      defaultTexts.push(node.text);
      if (node.noteHtml) defaultTexts.push(node.noteHtml);
      node.children.forEach(collect);
    };
    collect(defaultEn.root);
    expect(defaultTexts.some(txt => jpRe.test(txt))).toBe(false);
  });
});
