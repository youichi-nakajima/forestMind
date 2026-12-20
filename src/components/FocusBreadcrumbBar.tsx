import React from 'react';
import { ChevronRight, Focus, GitFork, X } from 'lucide-react';
import { useI18n } from '../i18n/context';
import type { FocusBreadcrumb } from '../utils/focusMode';

interface FocusBreadcrumbBarProps {
  breadcrumbs: FocusBreadcrumb[];
  onSelectBreadcrumb: (nodeId: string) => void;
  onExitFocus: () => void;
  onSplitFocusedBranch?: () => void;
}

export const FocusBreadcrumbBar: React.FC<FocusBreadcrumbBarProps> = ({
  breadcrumbs,
  onSelectBreadcrumb,
  onExitFocus,
  onSplitFocusedBranch,
}) => {
  const { t } = useI18n();
  if (breadcrumbs.length === 0) return null;

  return (
    <nav
      className="focus-breadcrumb-bar"
      aria-label={t('focusBar.ariaLabel')}
      onMouseDown={e => e.stopPropagation()}
      onWheel={e => e.stopPropagation()}
      onClick={e => e.stopPropagation()}
    >
      <span className="focus-breadcrumb-badge">
        <Focus size={13} />
        <span>{t('focusBar.badge')}</span>
      </span>

      <div className="focus-breadcrumb-trail">
        {breadcrumbs.map((crumb, idx) => {
          const isLast = idx === breadcrumbs.length - 1;
          return (
            <React.Fragment key={crumb.id}>
              {idx > 0 && <ChevronRight size={12} className="focus-crumb-sep" />}
              {isLast ? (
                <span className="focus-crumb-current" aria-current="location" title={crumb.text}>
                  {crumb.text}
                </span>
              ) : (
                <button
                  type="button"
                  className="focus-crumb-btn"
                  title={
                    idx === 0
                      ? t('focusBar.returnAllTitle')
                      : t('focusBar.moveFocusTitle', { text: crumb.text })
                  }
                  onClick={() => {
                    if (idx === 0) {
                      onExitFocus();
                    } else {
                      onSelectBreadcrumb(crumb.id);
                    }
                  }}
                >
                  {crumb.text}
                </button>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {onSplitFocusedBranch && (
        <button
          type="button"
          className="focus-split-btn"
          title={t('focusBar.splitTitle')}
          onClick={onSplitFocusedBranch}
        >
          <GitFork size={13} />
          <span>{t('focusBar.splitBtn')}</span>
        </button>
      )}

      <button
        type="button"
        className="focus-exit-btn"
        title={t('focusBar.exitTitle')}
        onClick={onExitFocus}
      >
        <X size={13} />
        <span>{t('focusBar.exitBtn')}</span>
      </button>
    </nav>
  );
};
