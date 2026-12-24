import React, { useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useI18n } from '../i18n/context';
import type { MapTab } from '../hooks/useMindMap';
import type { FreeMindMap, FreeMindNode } from '../types/freemind';
import type { ActiveForestFolderData } from '../types/workspace';
import type {
  RightPanelTab,
  SearchLinkApplyMode,
  SideSearchHit,
  SideSearchScope,
} from '../utils/sideSearchPanel';
import { NodePropertiesPanel } from './NodePropertiesPanel';
import { SideSearchPanel } from './SideSearchPanel';

interface RightSidePanelProps {
  activeTab: RightPanelTab;
  onChangeTab: (tab: RightPanelTab) => void;
  onClose: () => void;
  selectedNode: FreeMindNode | null;
  map: FreeMindMap;
  activeTabId: string;
  currentFilePath?: string;
  onUpdateNode: (patch: Partial<FreeMindNode>) => void;
  tabs: MapTab[];
  scannedForestFolders: ActiveForestFolderData[];
  isScanningForestFolders: boolean;
  linkApplyMode: SearchLinkApplyMode;
  onChangeLinkApplyMode: (mode: SearchLinkApplyMode) => void;
  onApplyLink: (hit: SideSearchHit, linkKind: 'root' | 'node') => void;
  onOpenHit: (hit: SideSearchHit) => void;
  onRescanForestFolders?: () => void;
  onOpenDetailedModal: () => void;
}

export const RightSidePanel: React.FC<RightSidePanelProps> = ({
  activeTab,
  onChangeTab,
  onClose,
  selectedNode,
  map,
  activeTabId,
  currentFilePath,
  onUpdateNode,
  tabs,
  scannedForestFolders,
  isScanningForestFolders,
  linkApplyMode,
  onChangeLinkApplyMode,
  onApplyLink,
  onOpenHit,
  onRescanForestFolders,
  onOpenDetailedModal,
}) => {
  const { t } = useI18n();
  // Keep search filter state lifted here so switching between tabs preserves it.
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchScope, setSearchScope] = useState<SideSearchScope>('all');
  const [searchIconBuiltin, setSearchIconBuiltin] = useState('');

  return (
    <aside className="properties-panel right-side-panel">
      <div className="panel-header right-panel-header">
        <div className="right-panel-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'properties'}
            className={`right-panel-tab-btn ${activeTab === 'properties' ? 'active' : ''}`}
            onClick={() => onChangeTab('properties')}
          >
            <SlidersHorizontal size={13} />
            <span>{t('sidePanel.tabProperties')}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'search'}
            className={`right-panel-tab-btn ${activeTab === 'search' ? 'active' : ''}`}
            onClick={() => onChangeTab('search')}
          >
            <Search size={13} />
            <span>{t('sidePanel.tabSearch')}</span>
          </button>
        </div>

        <button
          type="button"
          className="panel-close-btn"
          onClick={onClose}
          title={t('common.close')}
          aria-label={t('common.close')}
        >
          <X size={16} />
        </button>
      </div>

      {activeTab === 'properties' ? (
        selectedNode ? (
          <NodePropertiesPanel
            embedded
            node={selectedNode}
            map={map}
            currentFilePath={currentFilePath}
            onUpdate={onUpdateNode}
            onClose={onClose}
          />
        ) : (
          <div className="side-panel-empty">{t('sidePanel.noNodeSelected')}</div>
        )
      ) : (
        <SideSearchPanel
          tabs={tabs}
          activeTabId={activeTabId}
          activeFilePath={currentFilePath}
          selectedNode={selectedNode}
          scannedForestFolders={scannedForestFolders}
          isScanningForestFolders={isScanningForestFolders}
          linkApplyMode={linkApplyMode}
          keyword={searchKeyword}
          scope={searchScope}
          iconBuiltin={searchIconBuiltin}
          onKeywordChange={setSearchKeyword}
          onScopeChange={setSearchScope}
          onIconBuiltinChange={setSearchIconBuiltin}
          onChangeLinkApplyMode={onChangeLinkApplyMode}
          onApplyLink={onApplyLink}
          onOpenHit={onOpenHit}
          onRescanForestFolders={onRescanForestFolders}
          onOpenDetailedModal={onOpenDetailedModal}
          isActiveTab={activeTab === 'search'}
        />
      )}
    </aside>
  );
};
