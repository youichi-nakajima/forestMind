import React from 'react';
import { Calendar, Eraser, Palette, Smile, Tag, X } from 'lucide-react';
import { useI18n } from '../i18n/context';
import type { FreeMindNode } from '../types/freemind';
import {
  areEquivalentAttributes,
  classifyAttributeKey,
} from '../utils/bilingualAttributes';
import {
  addDaysToLocalDate,
  formatLocalDateYmd,
  parseDueDateYmd,
} from '../utils/forestTasks';
import {
  findMatchingColorPreset,
  getNodeIconLabel,
  getQuickAttributeGroups,
  getQuickColorLabel,
  QUICK_COLOR_PRESETS,
  QUICK_ICON_PRESETS,
  type QuickColorPreset,
} from '../utils/quickStyle';

interface QuickStylePaletteProps {
  isOpen: boolean;
  selectedNodes: FreeMindNode[];
  isDarkMode: boolean;
  onSelectColor: (preset: QuickColorPreset) => void;
  onClearColor: () => void;
  onToggleIcon: (builtin: string) => void;
  onClearIcons: () => void;
  onToggleAttribute: (name: string, value: string) => void;
  onSetDueDate?: (dueDate: string | null) => void;
  onClose: () => void;
}

export const QuickStylePalette: React.FC<QuickStylePaletteProps> = ({
  isOpen,
  selectedNodes,
  isDarkMode,
  onSelectColor,
  onClearColor,
  onToggleIcon,
  onClearIcons,
  onToggleAttribute,
  onSetDueDate,
  onClose,
}) => {
  const { locale, t } = useI18n();
  if (!isOpen) return null;

  const attributeGroups = getQuickAttributeGroups(locale);
  const hasSelection = selectedNodes.length > 0;
  const targetLabel =
    selectedNodes.length === 0
      ? t('quickPalette.selectPrompt')
      : selectedNodes.length === 1
        ? selectedNodes[0].text || t('common.untitledNode')
        : t('quickPalette.multiSelected', { count: selectedNodes.length });

  return (
    <div
      className="quick-style-palette"
      role="region"
      aria-label={t('quickPalette.ariaLabel')}
      onMouseDown={e => e.stopPropagation()}
      onWheel={e => e.stopPropagation()}
      onClick={e => e.stopPropagation()}
    >
      <div className="quick-palette-header">
        <div className="quick-palette-title">
          <Palette size={14} className="quick-palette-icon" />
          <span className="quick-palette-target" title={targetLabel}>
            {targetLabel}
          </span>
        </div>
        <span className="quick-palette-hint">
          {t('quickPalette.hint')}
        </span>
        <button
          type="button"
          className="quick-palette-close"
          aria-label={t('common.close')}
          title={t('quickPalette.closeTitle')}
          onClick={onClose}
        >
          <X size={14} />
        </button>
      </div>

      {/* Colors Row */}
      <div className="quick-palette-row">
        <span className="quick-palette-row-label">
          <Palette size={12} />
          <span>{t('quickPalette.colors')}</span>
        </span>
        <div className="quick-palette-items">
          {QUICK_COLOR_PRESETS.map(preset => {
            const label = getQuickColorLabel(preset.id, locale);
            const isActive =
              hasSelection &&
              selectedNodes.every(n => findMatchingColorPreset(n)?.id === preset.id);
            return (
              <button
                key={preset.id}
                type="button"
                disabled={!hasSelection}
                className={`quick-color-btn ${isActive ? 'active' : ''}`}
                style={{
                  backgroundColor: isDarkMode ? preset.darkBg : preset.bg,
                  color: isDarkMode ? preset.darkColor : preset.color,
                  borderColor: isDarkMode ? preset.darkBorder : preset.color,
                }}
                title={t('quickPalette.colorTitle', { label, key: preset.key })}
                onClick={() => onSelectColor(preset)}
              >
                <kbd className="quick-key-badge">{preset.key}</kbd>
                <span>{label}</span>
              </button>
            );
          })}
          <button
            type="button"
            disabled={!hasSelection}
            className="quick-clear-btn"
            aria-label={t('quickPalette.clearColorAria')}
            title={t('quickPalette.clearColorTitle')}
            onClick={onClearColor}
          >
            <Eraser size={12} />
            <span>{t('quickPalette.clearColorBtn')}</span>
          </button>
        </div>
      </div>

      {/* Icons Row */}
      <div className="quick-palette-row">
        <span className="quick-palette-row-label">
          <Smile size={12} />
          <span>{t('quickPalette.icons')}</span>
        </span>
        <div className="quick-palette-items">
          {QUICK_ICON_PRESETS.map(ic => {
            const label = getNodeIconLabel(ic.builtin, locale);
            const hasAll =
              hasSelection &&
              selectedNodes.every(n => n.icons.some(item => item.builtin === ic.builtin));
            const hasSome =
              !hasAll &&
              hasSelection &&
              selectedNodes.some(n => n.icons.some(item => item.builtin === ic.builtin));
            return (
              <button
                key={ic.builtin}
                type="button"
                disabled={!hasSelection}
                className={`quick-icon-btn ${hasAll ? 'active' : hasSome ? 'partial' : ''}`}
                aria-label={`${label} (${ic.builtin})`}
                title={`${label} (Alt+${ic.key})`}
                onClick={() => onToggleIcon(ic.builtin)}
              >
                <span className="quick-icon-emoji">{ic.emoji}</span>
                <span className="quick-icon-key">{ic.key}</span>
              </button>
            );
          })}
          <button
            type="button"
            disabled={!hasSelection}
            className="quick-clear-btn"
            aria-label={t('quickPalette.clearIconsAria')}
            title={t('quickPalette.clearIconsTitle')}
            onClick={onClearIcons}
          >
            <Eraser size={12} />
            <span>Alt+0</span>
          </button>
        </div>
      </div>

      {/* Attributes Row */}
      <div className="quick-palette-row">
        <span className="quick-palette-row-label">
          <Tag size={12} />
          <span>{t('quickPalette.attributes')}</span>
        </span>
        <div className="quick-palette-items quick-attr-groups">
          {attributeGroups.map(group => (
            <div key={group.name} className="quick-attr-group">
              <span className="quick-attr-group-name">{group.name}:</span>
              {group.options.map(option => {
                const targetAttr = { name: group.name, value: option.value };
                const hasAll =
                  hasSelection &&
                  selectedNodes.every(n =>
                    n.attributes.some(a => areEquivalentAttributes(a, targetAttr))
                  );
                const hasSome =
                  !hasAll &&
                  hasSelection &&
                  selectedNodes.some(n =>
                    n.attributes.some(a => areEquivalentAttributes(a, targetAttr))
                  );
                return (
                  <button
                    key={`${group.name}:${option.value}`}
                    type="button"
                    disabled={!hasSelection}
                    className={`quick-attr-btn tone-${option.tone} ${
                      hasAll ? 'active' : hasSome ? 'partial' : ''
                    }`}
                    title={`${group.name}: ${option.value}`}
                    onClick={() => onToggleAttribute(group.name, option.value)}
                  >
                    {option.value}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Due Date Row */}
      {onSetDueDate && (() => {
        const now = new Date();
        const todayYmd = formatLocalDateYmd(now);
        const tomorrowYmd = addDaysToLocalDate(now, 1);
        const nextWeekYmd = addDaysToLocalDate(now, 7);

        const selectedDueDates = selectedNodes.map(n => {
          const raw = n.attributes.find(a => classifyAttributeKey(a.name) === 'dueDate')?.value ?? '';
          return parseDueDateYmd(raw)?.normalized ?? '';
        });
        const sharedDueDate =
          hasSelection &&
          selectedDueDates.every(d => d !== '' && d === selectedDueDates[0])
            ? selectedDueDates[0]
            : '';

        const quickDueChoices = [
          { label: t('common.today'), value: todayYmd },
          { label: t('common.tomorrow'), value: tomorrowYmd },
          { label: t('common.plus7Days'), value: nextWeekYmd },
        ];

        return (
          <div className="quick-palette-row">
            <span className="quick-palette-row-label">
              <Calendar size={12} />
              <span>{t('quickPalette.dueDate')}</span>
            </span>
            <div className="quick-palette-items quick-due-items">
              {quickDueChoices.map(choice => (
                <button
                  key={choice.value}
                  type="button"
                  disabled={!hasSelection}
                  className={`quick-due-btn ${sharedDueDate === choice.value ? 'active' : ''}`}
                  title={t('quickPalette.setDueTitle', { date: choice.value })}
                  onClick={() => onSetDueDate(choice.value)}
                >
                  {choice.label}
                </button>
              ))}
              <input
                type="date"
                className="quick-due-input"
                aria-label={t('quickPalette.dueDateAria')}
                disabled={!hasSelection}
                value={sharedDueDate}
                onChange={e => onSetDueDate(e.target.value || null)}
              />
              <button
                type="button"
                disabled={!hasSelection || selectedDueDates.every(d => d === '')}
                className="quick-clear-btn"
                aria-label={t('quickPalette.clearDueAria')}
                title={t('quickPalette.clearDueTitle')}
                onClick={() => onSetDueDate(null)}
              >
                <Eraser size={12} />
                <span>{t('common.clear')}</span>
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
