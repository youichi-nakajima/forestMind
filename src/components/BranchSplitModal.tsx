import React, { useEffect, useState } from 'react';
import { GitFork, Link2, Save, Layers, X } from 'lucide-react';
import { useI18n } from '../i18n/context';
import type { FreeMindNode } from '../types/freemind';
import { countSubtreeNodes } from '../utils/branchOperations';
import { getNodePlainText } from '../utils/treeUtils';

interface BranchSplitModalProps {
  isOpen: boolean;
  branchNode: FreeMindNode | null;
  isElectron: boolean;
  hasSourceFilePath: boolean;
  onConfirmSplit: (options: {
    collapseToLinkNode: boolean;
    saveToDisk: boolean;
  }) => Promise<void> | void;
  onClose: () => void;
}

export const BranchSplitModal: React.FC<BranchSplitModalProps> = ({
  isOpen,
  branchNode,
  isElectron,
  hasSourceFilePath,
  onConfirmSplit,
  onClose,
}) => {
  const { t } = useI18n();
  const [collapseToLinkNode, setCollapseToLinkNode] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCollapseToLinkNode(true);
      setIsSubmitting(false);
    }
  }, [isOpen, branchNode?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen || !branchNode) return null;

  const branchTitle = getNodePlainText(branchNode) || t('common.untitledNode');
  const totalNodes = countSubtreeNodes(branchNode);

  const handleRun = async (saveToDisk: boolean) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onConfirmSplit({ collapseToLinkNode, saveToDisk });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => !isSubmitting && onClose()}>
      <div
        className="modal-dialog branch-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="branch-split-title"
        onClick={e => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-group">
            <GitFork size={19} className="modal-icon" />
            <h3 id="branch-split-title">{t('branchSplit.title')}</h3>
          </div>
          <button
            type="button"
            className="panel-close-btn"
            aria-label={t('common.close')}
            title={t('common.close')}
            disabled={isSubmitting}
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div className="modal-body branch-modal-body">
          <div className="branch-summary-card">
            <div className="branch-summary-label">{t('branchSplit.summaryLabel')}</div>
            <div className="branch-summary-title">{branchTitle}</div>
            <div className="branch-summary-meta">
              {t('branchSplit.summaryMetaPrefix')}
              <strong>{totalNodes}</strong>
              {t('branchSplit.summaryMetaMid')}
              {branchNode.children.length}
              {t('branchSplit.summaryMetaSuffix')}
            </div>
          </div>

          <div className="branch-option-list">
            <label className={`branch-option-item ${collapseToLinkNode ? 'selected' : ''}`}>
              <input
                type="radio"
                name="split-collapse-mode"
                checked={collapseToLinkNode}
                onChange={() => setCollapseToLinkNode(true)}
              />
              <div>
                <strong>{t('branchSplit.collapseTitle')}</strong>
                <p>{t('branchSplit.collapseDesc')}</p>
              </div>
            </label>

            <label className={`branch-option-item ${!collapseToLinkNode ? 'selected' : ''}`}>
              <input
                type="radio"
                name="split-collapse-mode"
                checked={!collapseToLinkNode}
                onChange={() => setCollapseToLinkNode(false)}
              />
              <div>
                <strong>{t('branchSplit.keepTitle')}</strong>
                <p>{t('branchSplit.keepDesc')}</p>
              </div>
            </label>
          </div>

          <div className="branch-modal-note">
            <Link2 size={14} />
            <span>
              {isElectron
                ? hasSourceFilePath
                  ? t('branchSplit.noteElectronRel')
                  : t('branchSplit.noteElectronAbs')
                : t('branchSplit.noteWeb')}
            </span>
          </div>
        </div>

        <div className="branch-modal-footer">
          <button
            type="button"
            className="toolbar-btn secondary"
            disabled={isSubmitting}
            onClick={onClose}
          >
            {t('common.cancel')}
          </button>

          {isElectron ? (
            <>
              <button
                type="button"
                className="toolbar-btn secondary"
                disabled={isSubmitting}
                onClick={() => void handleRun(false)}
              >
                <Layers size={14} />
                <span>{t('branchSplit.splitToTab')}</span>
              </button>
              <button
                type="button"
                className="toolbar-btn primary-action-btn"
                disabled={isSubmitting}
                onClick={() => void handleRun(true)}
              >
                <Save size={14} />
                <span>{t('branchSplit.splitToFile')}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              className="toolbar-btn primary-action-btn"
              disabled={isSubmitting}
              onClick={() => void handleRun(false)}
            >
              <GitFork size={14} />
              <span>{t('branchSplit.splitToNewTabWeb')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
