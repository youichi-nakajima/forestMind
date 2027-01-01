import React, { useEffect } from 'react';
import { AlertTriangle, RefreshCw, Save, SaveAll, X } from 'lucide-react';
import { useI18n } from '../i18n/context';

export interface FileConflictState {
  tabId: string;
  tabTitle: string;
  filePath: string;
  diskContent: string;
  diskContentHash?: string;
  diskModifiedTimeMs?: number;
}

interface FileConflictModalProps {
  conflict: FileConflictState | null;
  onReloadFromDisk: () => void;
  onOverwriteLocal: () => void;
  onSaveAsNew: () => void;
  onClose: () => void;
}

export const FileConflictModal: React.FC<FileConflictModalProps> = ({
  conflict,
  onReloadFromDisk,
  onOverwriteLocal,
  onSaveAsNew,
  onClose,
}) => {
  const { locale, t } = useI18n();

  useEffect(() => {
    if (!conflict) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [conflict, onClose]);

  if (!conflict) return null;

  const formattedTime = conflict.diskModifiedTimeMs
    ? new Date(conflict.diskModifiedTimeMs).toLocaleString(locale === 'ja' ? 'ja-JP' : 'en-US')
    : null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-dialog conflict-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="conflict-modal-title"
        onClick={e => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-group">
            <AlertTriangle size={18} className="modal-icon conflict-modal-icon" />
            <h3 id="conflict-modal-title">{t('conflict.title')}</h3>
          </div>
          <button
            type="button"
            className="panel-close-btn"
            aria-label={t('common.close')}
            title={t('common.close')}
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div className="modal-body conflict-modal-body">
          <p className="conflict-description">
            {t('conflict.description', { title: conflict.tabTitle })}
          </p>

          <div className="conflict-file-info">
            <div className="conflict-meta-row">
              <span className="conflict-meta-label">{t('conflict.fileLabel')}</span>
              <span className="conflict-meta-value" title={conflict.filePath}>
                {conflict.filePath}
              </span>
            </div>
            {formattedTime && (
              <div className="conflict-meta-row">
                <span className="conflict-meta-label">{t('conflict.diskModifiedLabel')}</span>
                <span className="conflict-meta-value">{formattedTime}</span>
              </div>
            )}
          </div>

          <div className="conflict-actions">
            <button
              type="button"
              className="conflict-action-btn primary"
              onClick={onReloadFromDisk}
            >
              <RefreshCw size={16} />
              <div className="conflict-action-text">
                <strong>{t('conflict.reloadBtn')}</strong>
                <span>{t('conflict.reloadDesc')}</span>
              </div>
            </button>

            <button
              type="button"
              className="conflict-action-btn"
              onClick={onSaveAsNew}
            >
              <SaveAll size={16} />
              <div className="conflict-action-text">
                <strong>{t('conflict.saveAsBtn')}</strong>
                <span>{t('conflict.saveAsDesc')}</span>
              </div>
            </button>

            <button
              type="button"
              className="conflict-action-btn danger"
              onClick={onOverwriteLocal}
            >
              <Save size={16} />
              <div className="conflict-action-text">
                <strong>{t('conflict.overwriteBtn')}</strong>
                <span>{t('conflict.overwriteDesc')}</span>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
