import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BUILTIN_TEMPLATES } from '../../data/builtinTemplates';
import { serializeFreeMindXml } from '../../parser/freemindSerializer';
import type { MapTemplate } from '../../types/template';
import { SaveTemplateModal } from '../SaveTemplateModal';
import { TemplateGalleryModal } from '../TemplateGalleryModal';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function setInputValue(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto =
    input instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('TemplateGalleryModal & SaveTemplateModal', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
      root = null;
    }
    container.remove();
    vi.restoreAllMocks();
  });

  it('TemplateGalleryModal filters, previews title override, deletes custom template, and applies template in new-map mode', async () => {
    const customTemplate: MapTemplate = {
      id: 'custom_1',
      name: 'マイ定例テンプレート',
      description: '週次MTG用',
      category: 'custom',
      icon: '⭐',
      isBuiltin: false,
      xml: serializeFreeMindXml(BUILTIN_TEMPLATES[1].map!),
    };
    const templates = [...BUILTIN_TEMPLATES, customTemplate];
    const onApplyTemplate = vi.fn();
    const onDeleteCustomTemplate = vi.fn();
    const onOpenSaveTemplate = vi.fn();
    const onClose = vi.fn();
    const originalConfirm = window.confirm;
    window.confirm = vi.fn().mockReturnValue(true);

    try {
      root = createRoot(container);
    await act(async () => {
      root!.render(
        <TemplateGalleryModal
          isOpen={true}
          mode="new-map"
          templates={templates}
          onApplyTemplate={onApplyTemplate}
          onDeleteCustomTemplate={onDeleteCustomTemplate}
          onOpenSaveTemplate={onOpenSaveTemplate}
          onClose={onClose}
        />
      );
    });

    // Switch to custom category tab
    const customTab = Array.from(
      container.querySelectorAll<HTMLButtonElement>('.template-category-tab')
    ).find(btn => btn.textContent?.includes('マイテンプレート'));
    expect(customTab).toBeDefined();

    await act(async () => {
      customTab!.click();
    });
    expect(container.querySelectorAll('.template-card')).toHaveLength(1);

    // Delete custom template
    const deleteBtn = container.querySelector<HTMLButtonElement>('.template-delete-btn');
    expect(deleteBtn).not.toBeNull();
    await act(async () => {
      deleteBtn!.click();
    });
    expect(onDeleteCustomTemplate).toHaveBeenCalledWith('custom_1');

    // Switch back to all and select WBS template
    const allTab = container.querySelector<HTMLButtonElement>('.template-category-tab');
    await act(async () => {
      allTab!.click();
    });

    const wbsCard = Array.from(container.querySelectorAll<HTMLDivElement>('.template-card')).find(
      c => c.textContent?.includes('プロジェクト計画 / WBS')
    );
    expect(wbsCard).toBeDefined();
    await act(async () => {
      wbsCard!.click();
    });

    const titleInput = container.querySelector<HTMLInputElement>('#template-title-override')!;
    await act(async () => {
      setInputValue(titleInput, '次期リリース');
    });

    const createBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      b => b.textContent?.includes('このテンプレートで作成')
    );
    await act(async () => {
      createBtn!.click();
    });

    expect(onApplyTemplate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'builtin_project_wbs' }),
      { titleOverride: '次期リリース', includeRoot: true }
    );

    // Escape closes modal
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('TemplateGalleryModal excludes blank template and toggles includeRoot in insert-branch mode', async () => {
    const onApplyTemplate = vi.fn();

    root = createRoot(container);
    await act(async () => {
      root!.render(
        <TemplateGalleryModal
          isOpen={true}
          mode="insert-branch"
          templates={[...BUILTIN_TEMPLATES]}
          targetNodeText="開発タスク"
          onApplyTemplate={onApplyTemplate}
          onClose={vi.fn()}
        />
      );
    });

    expect(container.textContent).toContain('開発タスク');
    expect(container.textContent).not.toContain('白紙マップ');

    const checkbox = container.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    expect(checkbox.checked).toBe(true);
    await act(async () => {
      checkbox.click();
    });
    expect(checkbox.checked).toBe(false);

    const insertBtn = Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(
      b => b.textContent?.includes('ここへ枝を差し込む')
    );
    await act(async () => {
      insertBtn!.click();
    });

    expect(onApplyTemplate).toHaveBeenCalledWith(
      expect.objectContaining({ id: BUILTIN_TEMPLATES[1].id }),
      { titleOverride: undefined, includeRoot: false }
    );
  });

  it('SaveTemplateModal handles scope toggle, emoji selection, validation, and submit', async () => {
    const onConfirmSave = vi.fn();

    root = createRoot(container);
    await act(async () => {
      root!.render(
        <SaveTemplateModal
          isOpen={true}
          mapTitle="プロダクト全体"
          mapNodeCount={12}
          selectedBranchTitle="リリース計画"
          selectedBranchNodeCount={4}
          defaultScope="branch"
          onConfirmSave={onConfirmSave}
          onClose={vi.fn()}
        />
      );
    });

    const nameInput = container.querySelector<HTMLInputElement>('#save-template-name')!;
    expect(nameInput.value).toBe('リリース計画');

    // Empty name disables submit
    await act(async () => {
      setInputValue(nameInput, '   ');
    });
    const submitBtn = container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(submitBtn.disabled).toBe(true);

    await act(async () => {
      setInputValue(nameInput, '定型リリース計画');
    });
    const descArea = container.querySelector<HTMLTextAreaElement>('#save-template-desc')!;
    await act(async () => {
      setInputValue(descArea, 'リリース毎のチェック用');
    });

    const rocketBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>('.template-emoji-btn')
    ).find(b => b.textContent === '🚀');
    await act(async () => {
      rocketBtn!.click();
    });

    await act(async () => {
      submitBtn.click();
    });

    expect(onConfirmSave).toHaveBeenCalledWith({
      name: '定型リリース計画',
      description: 'リリース毎のチェック用',
      icon: '🚀',
      scope: 'branch',
      category: 'custom',
      destination: 'local',
    });
  });

  it('TemplateGalleryModal shows forest folder selector, edit button, and creates selected template on Enter', async () => {
    const forestTemplate: MapTemplate = {
      id: 'forest_tpl:c:/work/_templates/議事録.mm',
      name: '議事録',
      description: '森フォルダ同期テンプレート',
      category: 'custom',
      icon: '📝',
      isBuiltin: false,
      source: 'forest-folder',
      filePath: 'C:\\Work\\_templates\\議事録.mm',
      fileName: '議事録.mm',
      forestFolderPath: 'C:\\Work',
      forestFolderName: 'Work',
      xml: serializeFreeMindXml(BUILTIN_TEMPLATES[2].map!),
    };
    const forestFolders = [
      { folderPath: 'C:\\Work', name: 'Work', addedAt: 1 },
      { folderPath: 'C:\\Study', name: 'Study', addedAt: 2 },
    ];
    const onSelectForestFolder = vi.fn();
    const onEditTemplateFile = vi.fn();
    const onApplyTemplate = vi.fn();

    root = createRoot(container);
    await act(async () => {
      root!.render(
        <TemplateGalleryModal
          isOpen={true}
          mode="new-map"
          templates={[...BUILTIN_TEMPLATES, forestTemplate]}
          forestFolders={forestFolders}
          selectedForestFolderPath={'C:\\Work'}
          onSelectForestFolder={onSelectForestFolder}
          onEditTemplateFile={onEditTemplateFile}
          onApplyTemplate={onApplyTemplate}
          onClose={vi.fn()}
        />
      );
    });

    const select = container.querySelector<HTMLSelectElement>('.template-forest-select')!;
    expect(select).not.toBeNull();
    await act(async () => {
      select.value = 'C:\\Study';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(onSelectForestFolder).toHaveBeenCalledWith('C:\\Study');

    const editBtn = container.querySelector<HTMLButtonElement>('.template-edit-btn')!;
    expect(editBtn).not.toBeNull();
    await act(async () => {
      editBtn.click();
    });
    expect(onEditTemplateFile).toHaveBeenCalledWith(
      expect.objectContaining({ filePath: 'C:\\Work\\_templates\\議事録.mm' })
    );

    // Pressing Enter outside inputs immediately creates the default selected template (Blank)
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(onApplyTemplate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'builtin_blank' }),
      { titleOverride: undefined, includeRoot: true }
    );
  });

  it('SaveTemplateModal supports saving to forest folder _templates and warns on overwrite', async () => {
    const onConfirmSave = vi.fn();
    const forestFolders = [
      { folderPath: 'C:\\Work', name: 'Work', addedAt: 1 },
      { folderPath: 'C:\\Study', name: 'Study', addedAt: 2 },
    ];

    root = createRoot(container);
    await act(async () => {
      root!.render(
        <SaveTemplateModal
          isOpen={true}
          mapTitle="週次計画"
          mapNodeCount={5}
          forestFolders={forestFolders}
          defaultForestFolderPath={'C:\\Work'}
          existingFolderTemplateFileNames={['週次計画.mm']}
          onConfirmSave={onConfirmSave}
          onClose={vi.fn()}
        />
      );
    });

    const nameInput = container.querySelector<HTMLInputElement>('#save-template-name')!;
    expect(nameInput.value).toBe('週次計画');
    expect(container.textContent).toContain('Work/_templates/週次計画.mm');
    expect(container.textContent).toContain('上書き保存されます');

    const submitBtn = container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    await act(async () => {
      submitBtn.click();
    });

    expect(onConfirmSave).toHaveBeenCalledWith({
      name: '週次計画',
      description: '',
      icon: '⭐',
      scope: 'map',
      category: 'custom',
      destination: 'forest-folder',
      forestFolderPath: 'C:\\Work',
    });
  });

  it('SaveTemplateModal allows selecting preset or custom group and TemplateGalleryModal filters custom groups and shows recent usage badge', async () => {
    const onConfirmSave = vi.fn();

    root = createRoot(container);
    await act(async () => {
      root!.render(
        <SaveTemplateModal
          isOpen={true}
          mapTitle="週次レポート"
          mapNodeCount={4}
          existingCustomGroups={['日報・週次']}
          onConfirmSave={onConfirmSave}
          onClose={vi.fn()}
        />
      );
    });

    const groupInput = container.querySelector<HTMLInputElement>('#save-template-group')!;
    await act(async () => {
      setInputValue(groupInput, 'チーム定例');
    });

    const submitBtn = container.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    await act(async () => {
      submitBtn.click();
    });

    expect(onConfirmSave).toHaveBeenCalledWith({
      name: '週次レポート',
      description: '',
      icon: '⭐',
      scope: 'map',
      category: 'custom',
      group: 'チーム定例',
      destination: 'local',
    });

    // Gallery shows custom group tab, includes preset-grouped custom template under マイテンプレート, and shows 最近使用 badge
    const customInPreset: MapTemplate = {
      id: 'local_preset_grp',
      name: 'プロジェクト雛形',
      description: '自作',
      category: 'project',
      icon: '🚀',
      isBuiltin: false,
      source: 'local',
      xml: serializeFreeMindXml(BUILTIN_TEMPLATES[0].map!),
    };
    const customNamedGroup: MapTemplate = {
      id: 'local_named_grp',
      name: '朝会メモ',
      description: '自作グループ',
      category: 'custom',
      group: 'チーム定例',
      icon: '📝',
      isBuiltin: false,
      source: 'local',
      xml: serializeFreeMindXml(BUILTIN_TEMPLATES[0].map!),
    };

    await act(async () => {
      root!.render(
        <TemplateGalleryModal
          isOpen={true}
          mode="new-map"
          templates={[customNamedGroup, customInPreset, ...BUILTIN_TEMPLATES]}
          templateUsage={{ local_named_grp: 5000 }}
          onApplyTemplate={vi.fn()}
          onClose={vi.fn()}
        />
      );
    });

    expect(container.textContent).toContain('最近使用');

    // Click custom group tab "チーム定例"
    const teamTab = Array.from(
      container.querySelectorAll<HTMLButtonElement>('.template-category-tab')
    ).find(btn => btn.textContent?.includes('チーム定例'));
    expect(teamTab).toBeDefined();
    await act(async () => {
      teamTab!.click();
    });
    expect(container.querySelectorAll('.template-card')).toHaveLength(1);
    expect(container.textContent).toContain('朝会メモ');

    // Click "マイテンプレート" tab -> includes BOTH custom templates even though one has category 'project'
    const myTab = Array.from(
      container.querySelectorAll<HTMLButtonElement>('.template-category-tab')
    ).find(btn => btn.textContent?.includes('マイテンプレート'));
    await act(async () => {
      myTab!.click();
    });
    expect(container.querySelectorAll('.template-card')).toHaveLength(2);
  });
});
