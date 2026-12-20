import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eraser,
  Filter,
  Palette,
  Smile,
  Tag,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/context';
import { areEquivalentAttributes } from '../utils/bilingualAttributes';
import {
  getNodeIconLabel,
  getQuickAttributeGroups,
  getQuickColorLabel,
  NODE_ICONS,
  QUICK_COLOR_PRESETS,
} from '../utils/quickStyle';
import {
  isMapFilterActive,
  type MapFilterCriteria,
} from '../utils/mapFilter';

interface MapFilterBarProps {
  isOpen: boolean;
  criteria: MapFilterCriteria;
  matchedCount: number;
  currentMatchIndex: number;
  isDarkMode: boolean;
  onToggleColor: (presetId: string) => void;
  onToggleIcon: (builtin: string) => void;
  onToggleAttribute: (name: string, value: string) => void;
  onPrevMatch: () => void;
  onNextMatch: () => void;
  onClear: () => void;
  onClose: () => void;
}

export const MapFilterBar: React.FC<MapFilterBarProps> = ({
  isOpen,
  criteria,
  matchedCount,
  currentMatchIndex,
  isDarkMode,
  onToggleColor,
  onToggleIcon,
  onToggleAttribute,
  onPrevMatch,
  onNextMatch,
  onClear,
  onClose,
}) => {
  const { locale, t } = useI18n();
  if (!isOpen) return null;

  const attributeGroups = getQuickAttributeGroups(locale);
  const active = isMapFilterActive(criteria);
  const summaryLabel = !active
    ? t('mapFilter.selectCondition')
    : matchedCount === 0
      ? t('mapFilter.zeroMatches')
      : t('mapFilter.matchSummary', {
          current: Math.min(currentMatchIndex, matchedCount - 1) + 1,
          total: matchedCount,
        });

  return (
    <div
      className="map-filter-bar"
      role="region"
      aria-label={t('mapFilter.ariaLabel')}
      onMouseDown={e => e.stopPropagation()}
      onWheel={e => e.stopPropagation()}
      onClick={e => e.stopPropagation()}
    >
      <div className="map-filter-header">
        <div className="map-filter-title">
          <Filter size={14} className="map-filter-icon" />
          <span>{t('mapFilter.title')}</span>
          <span className={`map-filter-count ${active ? 'active' : ''}`}>
            {summaryLabel}
          </span>
        </div>

        <div className="map-filter-actions">
          <button
            type="button"
            className="map-filter-nav-btn"
            disabled={!active || matchedCount === 0}
            title={t('mapFilter.prevMatch')}
            aria-label={t('mapFilter.prevMatch')}
            onClick={onPrevMatch}
          >
            <ChevronUp size={13} />
          </button>
          <button
            type="button"
            className="map-filter-nav-btn"
            disabled={!active || matchedCount === 0}
            title={t('mapFilter.nextMatch')}
            aria-label={t('mapFilter.nextMatch')}
            onClick={onNextMatch}
          >
            <ChevronDown size={13} />
          </button>
          <button
            type="button"
            className="quick-clear-btn"
            disabled={!active}
            title={t('mapFilter.clearTitle')}
            onClick={onClear}
          >
            <Eraser size={12} />
            <span>{t('common.clear')}</span>
          </button>
          <button
            type="button"
            className="quick-palette-close"
            aria-label={t('mapFilter.closeAria')}
            title={t('mapFilter.closeTitle')}
            onClick={onClose}
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Colors Row */}
      <div className="map-filter-row">
        <span className="quick-palette-row-label">
          <Palette size={12} />
          <span>{t('mapFilter.colors')}</span>
        </span>
        <div className="quick-palette-items">
          {QUICK_COLOR_PRESETS.map(preset => {
            const label = getQuickColorLabel(preset.id, locale);
            const isSelected = criteria.colorPresetIds.includes(preset.id);
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isSelected}
                className={`quick-color-btn map-filter-chip ${isSelected ? 'active' : ''}`}
                style={{
                  backgroundColor: isDarkMode ? preset.darkBg : preset.bg,
                  color: isDarkMode ? preset.darkColor : preset.color,
                  borderColor: isDarkMode ? preset.darkBorder : preset.color,
                }}
                title={t('mapFilter.filterByColor', { label })}
                onClick={() => onToggleColor(preset.id)}
              >
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Icons Row */}
      <div className="map-filter-row">
        <span className="quick-palette-row-label">
          <Smile size={12} />
          <span>{t('mapFilter.icons')}</span>
        </span>
        <div className="quick-palette-items">
          {NODE_ICONS.map(ic => {
            const label = getNodeIconLabel(ic.builtin, locale);
            const isSelected = criteria.iconBuiltins.includes(ic.builtin);
            return (
              <button
                key={ic.builtin}
                type="button"
                aria-label={`${label} (${ic.builtin})`}
                aria-pressed={isSelected}
                className={`quick-icon-btn map-filter-chip ${isSelected ? 'active' : ''}`}
                title={t('mapFilter.filterByIcon', { label })}
                onClick={() => onToggleIcon(ic.builtin)}
              >
                <span className="quick-icon-emoji">{ic.emoji}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Attributes Row */}
      <div className="map-filter-row">
        <span className="quick-palette-row-label">
          <Tag size={12} />
          <span>{t('mapFilter.attributes')}</span>
        </span>
        <div className="quick-palette-items quick-attr-groups">
          {attributeGroups.map(group => (
            <div key={group.name} className="quick-attr-group">
              <span className="quick-attr-group-name">{group.name}:</span>
              {group.options.map(option => {
                const targetAttr = { name: group.name, value: option.value };
                const isSelected = criteria.attributes.some(a =>
                  areEquivalentAttributes(a, targetAttr)
                );
                return (
                  <button
                    key={`${group.name}:${option.value}`}
                    type="button"
                    aria-pressed={isSelected}
                    className={`quick-attr-btn tone-${option.tone} map-filter-chip ${
                      isSelected ? 'active' : ''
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
    </div>
  );
};
