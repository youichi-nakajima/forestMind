import React, { useState } from 'react';
import { useI18n } from '../i18n/context';
import { FreeMindNode, NodeStyle, FreeMindMap } from '../types/freemind';
import {
  classifyAttributeKey,
  getLocalizedAttributeName,
} from '../utils/bilingualAttributes';
import { CLOUD_PALETTE } from '../utils/layout';
import { noteHtmlToPlainText, plainTextToNoteHtml } from '../utils/noteRenderer';
import { getNodeIconLabel, NODE_ICONS } from '../utils/quickStyle';
import { formatLocalDateYmd, parseDueDateYmd } from '../utils/forestTasks';
import {
  Palette,
  Type,
  Link as LinkIcon,
  FileText,
  Tag,
  Smile,
  X,
  Plus,
  Trash2,
  Cloud,
  MoveRight,
  Calendar,
} from 'lucide-react';

interface NodePropertiesPanelProps {
  node: FreeMindNode | null;
  map: FreeMindMap;
  currentFilePath?: string;
  embedded?: boolean;
  onUpdate: (patch: Partial<FreeMindNode>) => void;
  onClose: () => void;
}

export const NodePropertiesPanel: React.FC<NodePropertiesPanelProps> = ({
  node,
  map,
  currentFilePath,
  embedded = false,
  onUpdate,
  onClose,
}) => {
  const { locale, t } = useI18n();
  const [newAttrName, setNewAttrName] = useState('');
  const [newAttrValue, setNewAttrValue] = useState('');
  const [selectedDestId, setSelectedDestId] = useState('');

  if (!node) return null;

  // Flatten all nodes for ArrowLink destination picker
  const allOtherNodes: { id: string; text: string }[] = [];
  function collectNodes(n: FreeMindNode) {
    if (n.id !== node?.id) {
      allOtherNodes.push({ id: n.id, text: n.text || t('common.untitledNode') });
    }
    for (const c of n.children) collectNodes(c);
  }
  collectNodes(map.root);

  const ancestorCloudCount = Math.max(0, countAncestorClouds(map.root, node.id));

  const handleToggleIcon = (iconId: string) => {
    const existing = node.icons.some(i => i.builtin === iconId);
    let newIcons = [...node.icons];
    if (existing) {
      newIcons = newIcons.filter(i => i.builtin !== iconId);
    } else {
      newIcons.push({ builtin: iconId });
    }
    onUpdate({ icons: newIcons });
  };

  const handleAddAttribute = () => {
    if (!newAttrName.trim()) return;
    const newAttrs = [...node.attributes, { name: newAttrName.trim(), value: newAttrValue.trim() }];
    onUpdate({ attributes: newAttrs });
    setNewAttrName('');
    setNewAttrValue('');
  };

  const handleDeleteAttribute = (index: number) => {
    const newAttrs = node.attributes.filter((_, i) => i !== index);
    onUpdate({ attributes: newAttrs });
  };

  const existingDueAttr = node.attributes.find(a => classifyAttributeKey(a.name) === 'dueDate');
  const rawDueDateAttr = existingDueAttr?.value ?? '';
  const normalizedDueDate = parseDueDateYmd(rawDueDateAttr)?.normalized ?? '';

  const handleSetDueDate = (nextDue: string) => {
    const trimmed = nextDue.trim();
    const withoutDue = node.attributes.filter(a => classifyAttributeKey(a.name) !== 'dueDate');
    if (!trimmed) {
      if (withoutDue.length !== node.attributes.length) {
        onUpdate({ attributes: withoutDue });
      }
      return;
    }
    const normalized = parseDueDateYmd(trimmed)?.normalized ?? trimmed;
    const targetName = existingDueAttr?.name ?? getLocalizedAttributeName('dueDate', locale);
    if (existingDueAttr) {
      const updated = [];
      let replaced = false;
      for (const attr of node.attributes) {
        if (classifyAttributeKey(attr.name) !== 'dueDate') {
          updated.push(attr);
        } else if (!replaced) {
          updated.push({ name: targetName, value: normalized });
          replaced = true;
        }
      }
      onUpdate({ attributes: updated });
    } else {
      onUpdate({ attributes: [...node.attributes, { name: targetName, value: normalized }] });
    }
  };

  const panelBody = (
    <div className="panel-content">
        {/* Text */}
        <div className="form-group">
          <label className="form-label">
            <Type size={14} />
            <span>{t('properties.text')}</span>
          </label>
          <input
            type="text"
            className="form-input"
            value={node.text}
            onChange={e => onUpdate({ text: e.target.value })}
          />
        </div>

        {/* Style */}
        <div className="form-group">
          <label className="form-label">
            <Palette size={14} />
            <span>{t('properties.nodeStyle')}</span>
          </label>
          <div className="style-segmented-control">
            <button
              className={`segment-btn ${node.style !== 'bubble' ? 'active' : ''}`}
              onClick={() => onUpdate({ style: 'fork' as NodeStyle })}
            >
              {t('properties.styleFork')}
            </button>
            <button
              className={`segment-btn ${node.style === 'bubble' ? 'active' : ''}`}
              onClick={() => onUpdate({ style: 'bubble' as NodeStyle })}
            >
              {t('properties.styleBubble')}
            </button>
          </div>
        </div>

        {/* Colors */}
        <div className="form-row">
          <div className="form-group half">
            <label className="form-label">{t('properties.textColor')}</label>
            <div className="color-picker-row">
              <input
                type="color"
                className="color-picker-input"
                value={node.color || '#2d3748'}
                onChange={e => onUpdate({ color: e.target.value })}
              />
              <span className="color-value">{node.color || '#2d3748'}</span>
            </div>
          </div>
          <div className="form-group half">
            <label className="form-label">{t('properties.bgColor')}</label>
            <div className="color-picker-row">
              <input
                type="color"
                className="color-picker-input"
                value={node.backgroundColor || '#ffffff'}
                onChange={e => onUpdate({ backgroundColor: e.target.value })}
              />
              {node.backgroundColor && (
                <button
                  className="color-clear-btn"
                  onClick={() => onUpdate({ backgroundColor: undefined })}
                  title={t('properties.clearBgTitle')}
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Font */}
        <div className="form-row">
          <div className="form-group half">
            <label className="form-label">{t('properties.fontSize')}</label>
            <input
              type="number"
              className="form-input"
              min={10}
              max={36}
              value={node.font?.size || 14}
              onChange={e =>
                onUpdate({
                  font: { ...node.font, size: Number(e.target.value) },
                })
              }
            />
          </div>
          <div className="form-group half">
            <label className="form-label">{t('properties.decoration')}</label>
            <div className="font-style-toggles">
              <button
                className={`toggle-btn ${node.font?.bold ? 'active' : ''}`}
                onClick={() =>
                  onUpdate({
                    font: { ...node.font, bold: !node.font?.bold },
                  })
                }
              >
                <b>B</b>
              </button>
              <button
                className={`toggle-btn ${node.font?.italic ? 'active' : ''}`}
                onClick={() =>
                  onUpdate({
                    font: { ...node.font, italic: !node.font?.italic },
                  })
                }
              >
                <i>I</i>
              </button>
            </div>
          </div>
        </div>

        {/* Link */}
        <div className="form-group">
          <label className="form-label">
            <LinkIcon size={14} />
            <span>{t('properties.link')}</span>
          </label>
          <div className="add-attribute-row">
            <input
              type="text"
              className="form-input attr-input"
              placeholder={t('properties.linkPlaceholder')}
              value={node.link || ''}
              onChange={e => onUpdate({ link: e.target.value || undefined })}
            />
            {window.electronAPI && (
              <button
                type="button"
                className="add-attr-btn"
                title={t('properties.pickMmTitle')}
                onClick={async () => {
                  const res = await window.electronAPI?.pickTargetMmFile(currentFilePath);
                  if (res?.linkValue) {
                    onUpdate({ link: res.linkValue });
                  }
                }}
              >
                {t('properties.pickMm')}
              </button>
            )}
          </div>
        </div>

        {/* Note (HTML / text) */}
        <div className="form-group">
          <label className="form-label">
            <FileText size={14} />
            <span>{t('properties.note')}</span>
          </label>
          <textarea
            className="form-textarea"
            rows={3}
            placeholder={t('properties.notePlaceholder')}
            value={noteHtmlToPlainText(node.noteHtml)}
            onChange={e =>
              onUpdate({
                noteHtml: plainTextToNoteHtml(e.target.value),
              })
            }
          />
        </div>

        {/* Cloud (囲み枠) */}
        <div className="form-group">
          <label className="form-label">
            <Cloud size={14} />
            <span>{t('properties.cloud')}</span>
          </label>
          <div className="color-picker-row">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={Boolean(node.cloud)}
                onChange={e => {
                  if (e.target.checked) {
                    const defaultColor = CLOUD_PALETTE[ancestorCloudCount % CLOUD_PALETTE.length];
                    onUpdate({ cloud: { color: defaultColor } });
                  } else {
                    onUpdate({ cloud: undefined });
                  }
                }}
              />
              <span>{t('properties.enabled')}</span>
            </label>
            {node.cloud && (
              <input
                type="color"
                className="color-picker-input"
                value={node.cloud.color || CLOUD_PALETTE[0]}
                onChange={e => onUpdate({ cloud: { color: e.target.value } })}
              />
            )}
          </div>
          {node.cloud && (
            <div className="cloud-color-swatches">
              {CLOUD_PALETTE.map(swatchColor => {
                const isActive =
                  (node.cloud?.color || CLOUD_PALETTE[0]).toLowerCase() === swatchColor.toLowerCase();
                return (
                  <button
                    key={swatchColor}
                    type="button"
                    className={`cloud-swatch-btn ${isActive ? 'active' : ''}`}
                    style={{ backgroundColor: swatchColor }}
                    title={swatchColor}
                    onClick={() => onUpdate({ cloud: { color: swatchColor } })}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Arrow Links (関連矢印) */}
        <div className="form-group">
          <label className="form-label">
            <MoveRight size={14} />
            <span>{t('properties.arrowLinks')}</span>
          </label>
          {node.arrowLinks.length > 0 && (
            <div className="attributes-table">
              {node.arrowLinks.map((al, idx) => {
                const targetText = allOtherNodes.find(n => n.id === al.destination)?.text || al.destination;
                return (
                  <div key={idx} className="attribute-row">
                    <span className="attr-name">➔ {targetText}</span>
                    <button
                      className="attr-delete-btn"
                      onClick={() => {
                        const newLinks = node.arrowLinks.filter((_, i) => i !== idx);
                        onUpdate({ arrowLinks: newLinks });
                      }}
                      title={t('properties.deleteArrowTitle')}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          <div className="add-attribute-row">
            <select
              className="form-input attr-input"
              value={selectedDestId}
              onChange={e => setSelectedDestId(e.target.value)}
            >
              <option value="">{t('properties.selectDest')}</option>
              {allOtherNodes.map(n => (
                <option key={n.id} value={n.id}>
                  {n.text}
                </option>
              ))}
            </select>
            <button
              className="add-attr-btn"
              disabled={!selectedDestId}
              onClick={() => {
                if (!selectedDestId) return;
                const newLinks = [
                  ...node.arrowLinks,
                  { destination: selectedDestId, color: '#e11d48' },
                ];
                onUpdate({ arrowLinks: newLinks });
                setSelectedDestId('');
              }}
              title={t('properties.addArrowTitle')}
            >
              <Plus size={14} />
            </button>
          </div>
        </div>

        {/* Icons Picker */}
        <div className="form-group">
          <label className="form-label">
            <Smile size={14} />
            <span>{t('properties.icons')}</span>
          </label>
          <div className="icons-palette">
            {NODE_ICONS.map(ic => {
              const label = getNodeIconLabel(ic.builtin, locale);
              const active = node.icons.some(i => i.builtin === ic.builtin);
              return (
                <button
                  key={ic.builtin}
                  type="button"
                  className={`icon-palette-btn ${active ? 'active' : ''}`}
                  title={`${label}${ic.key ? ` (Alt+${ic.key})` : ''}`}
                  onClick={() => handleToggleIcon(ic.builtin)}
                >
                  <span>{ic.emoji}</span>
                  {ic.key && <span className="icon-palette-key">{ic.key}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Due Date (FreeMind standard attribute: 期限 / Due) */}
        <div className="form-group">
          <label className="form-label" htmlFor="node-prop-due-date">
            <Calendar size={14} />
            <span>{t('properties.dueDate')}</span>
          </label>
          <div className="prop-due-row">
            <input
              id="node-prop-due-date"
              type="date"
              className="form-input prop-due-input"
              aria-label={t('properties.dueDate')}
              value={normalizedDueDate}
              onChange={e => handleSetDueDate(e.target.value)}
            />
            <button
              type="button"
              className="prop-due-btn"
              onClick={() => handleSetDueDate(formatLocalDateYmd(new Date()))}
              title={t('properties.setTodayTitle')}
            >
              {t('common.today')}
            </button>
            <button
              type="button"
              className="prop-due-btn"
              disabled={!rawDueDateAttr}
              onClick={() => handleSetDueDate('')}
              title={t('properties.clearDueTitle')}
            >
              {t('common.clear')}
            </button>
          </div>
        </div>

        {/* Attributes Table */}
        <div className="form-group">
          <label className="form-label">
            <Tag size={14} />
            <span>{t('properties.attributes')}</span>
          </label>
          {node.attributes.length > 0 && (
            <div className="attributes-table">
              {node.attributes.map((attr, idx) => (
                <div key={idx} className="attribute-row">
                  <span className="attr-name">{attr.name}</span>
                  <span className="attr-sep">:</span>
                  <span className="attr-value">{attr.value}</span>
                  <button
                    className="attr-delete-btn"
                    onClick={() => handleDeleteAttribute(idx)}
                    title={t('properties.deleteAttrTitle')}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="add-attribute-row">
            <input
              type="text"
              placeholder={t('properties.attrNamePlaceholder')}
              className="form-input attr-input"
              value={newAttrName}
              onChange={e => setNewAttrName(e.target.value)}
            />
            <input
              type="text"
              placeholder={t('properties.attrValuePlaceholder')}
              className="form-input attr-input"
              value={newAttrValue}
              onChange={e => setNewAttrValue(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') handleAddAttribute();
              }}
            />
            <button
              className="add-attr-btn"
              onClick={handleAddAttribute}
              title={t('properties.addAttrTitle')}
            >
              <Plus size={14} />
            </button>
          </div>
        </div>
      </div>
  );

  if (embedded) {
    return panelBody;
  }

  return (
    <aside className="properties-panel">
      <div className="panel-header">
        <h3>{t('properties.title')}</h3>
        <button className="panel-close-btn" onClick={onClose} title={t('common.close')}>
          <X size={16} />
        </button>
      </div>
      {panelBody}
    </aside>
  );
};

function countAncestorClouds(curr: FreeMindNode, targetId: string, cloudCount = 0): number {
  if (curr.id === targetId) return cloudCount;
  const nextCount = curr.cloud ? cloudCount + 1 : cloudCount;
  for (const child of curr.children) {
    const found = countAncestorClouds(child, targetId, nextCount);
    if (found !== -1) return found;
  }
  return -1;
}

