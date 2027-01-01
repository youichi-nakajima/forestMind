const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  getAppInfo: () => ipcRenderer.invoke('app:getInfo'),
  getLanguageSetting: () => ipcRenderer.invoke('settings:getLanguage'),
  setLanguageSetting: setting => ipcRenderer.invoke('settings:setLanguage', setting),
  getAutoSaveSetting: () => ipcRenderer.invoke('settings:getAutoSave'),
  setAutoSaveSetting: enabled => ipcRenderer.invoke('settings:setAutoSave', enabled),
  getInitialFile: () => ipcRenderer.invoke('app:getInitialFile'),
  onOpenFile: callback => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('app:openFile', listener);
    return () => ipcRenderer.removeListener('app:openFile', listener);
  },
  getPathForFile: file =>
    webUtils && typeof webUtils.getPathForFile === 'function'
      ? webUtils.getPathForFile(file)
      : '',
  openMmFile: () => ipcRenderer.invoke('dialog:openMmFile'),
  readFileByPath: (targetPath, baseFilePath) =>
    ipcRenderer.invoke('file:readByPath', targetPath, baseFilePath),
  readMmFileForGraph: (targetPath, baseFilePath) =>
    ipcRenderer.invoke('graph:readMmFile', targetPath, baseFilePath),
  scanContextFolderForGraph: anchorFilePath =>
    ipcRenderer.invoke('graph:scanContextFolder', anchorFilePath),
  saveFile: (filePath, content, options) =>
    ipcRenderer.invoke('file:save', filePath, content, options),
  saveMmFileDialog: (defaultName, content, baseFilePath) =>
    ipcRenderer.invoke('dialog:saveMmFile', defaultName, content, baseFilePath),
  pickTargetMmFile: baseFilePath => ipcRenderer.invoke('dialog:pickTargetMmFile', baseFilePath),
  scanMmFolder: () => ipcRenderer.invoke('dialog:scanMmFolder'),
  getWorkspaceState: () => ipcRenderer.invoke('workspace:getState'),
  removeRecentFile: filePath => ipcRenderer.invoke('workspace:removeRecentFile', filePath),
  clearRecentFiles: () => ipcRenderer.invoke('workspace:clearRecentFiles'),
  pickForestFolder: () => ipcRenderer.invoke('workspace:pickForestFolder'),
  addForestFolder: folderPath => ipcRenderer.invoke('workspace:addForestFolder', folderPath),
  removeForestFolder: folderPath => ipcRenderer.invoke('workspace:removeForestFolder', folderPath),
  scanMmFolderByPath: (folderPath, options) =>
    ipcRenderer.invoke('workspace:scanFolderByPath', folderPath, options),
  confirmUnsaved: title => ipcRenderer.invoke('dialog:confirmUnsaved', title),
  confirmTrashMmFile: payload => ipcRenderer.invoke('dialog:confirmTrashMmFile', payload),
  trashMmFile: filePath => ipcRenderer.invoke('file:trashMmFile', filePath),
  getCustomTemplates: () => ipcRenderer.invoke('templates:list'),
  saveCustomTemplate: record => ipcRenderer.invoke('templates:save', record),
  deleteCustomTemplate: templateId => ipcRenderer.invoke('templates:delete', templateId),
  getTemplateUsage: () => ipcRenderer.invoke('templates:getUsage'),
  recordTemplateUsage: templateId => ipcRenderer.invoke('templates:recordUsage', templateId),
  listForestTemplates: forestFolderPath =>
    ipcRenderer.invoke('templates:listFolder', forestFolderPath),
  saveForestTemplate: payload => ipcRenderer.invoke('templates:saveToFolder', payload),
  onRequestClose: callback => {
    const listener = () => callback();
    ipcRenderer.on('app:requestClose', listener);
    return () => ipcRenderer.removeListener('app:requestClose', listener);
  },
  confirmAppClose: () => ipcRenderer.send('app:confirmClose'),
});
