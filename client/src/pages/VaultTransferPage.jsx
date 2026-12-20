import React, { useState, useEffect, useRef } from 'react';
import {
  HardDrive,
  FolderOpen,
  FolderSync,
  Download,
  Upload,
  Database,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  RefreshCw,
  ArrowRightLeft,
  Info,
  ShieldCheck
} from 'lucide-react';
import { vaultService } from '../services/api';

const formatBytes = (bytes = 0) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const VaultTransferPage = () => {
  const [vaultInfo, setVaultInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState('');
  const [statusMsg, setStatusMsg] = useState(null); // { type: 'success' | 'error', text: string }
  const [copiedPath, setCopiedPath] = useState(false);

  // Manual folder path inputs (for web fallback or direct editing)
  const [folderInput, setFolderInput] = useState('');
  const [importMode, setImportMode] = useState('merge'); // 'merge' | 'replace'
  const [mongoUri, setMongoUri] = useState('mongodb://localhost:27017/dsa_vault');
  const fileInputRef = useRef(null);

  const isElectron = Boolean(window.electronAPI?.isDesktop);

  const fetchVaultInfo = async () => {
    try {
      setLoading(true);
      const res = await vaultService.getInfo();
      if (res.success) {
        setVaultInfo(res);
      }
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to load disk storage status.'
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVaultInfo();
  }, []);

  const handleCopyPath = async () => {
    if (!vaultInfo?.vaultDir) return;
    try {
      await navigator.clipboard.writeText(vaultInfo.vaultDir);
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleOpenFolder = async () => {
    if (!isElectron || !vaultInfo?.vaultDir) return;
    const res = await window.electronAPI.openFolder(vaultInfo.vaultDir);
    if (!res.success && res.error) {
      setStatusMsg({ type: 'error', text: `Could not open folder: ${res.error}` });
    }
  };

  const pickFolder = async (title) => {
    if (isElectron) {
      const picked = await window.electronAPI.selectFolder({
        title,
        defaultPath: vaultInfo?.vaultDir
      });
      if (picked.canceled || !picked.filePath) return null;
      return picked.filePath;
    }
    if (!folderInput.trim()) {
      setStatusMsg({
        type: 'error',
        text: 'Enter a folder path in the box below (or run the Electron desktop app for native folder picker).'
      });
      return null;
    }
    return folderInput.trim();
  };

  const handleSwitchFolder = async (mode) => {
    const title =
      mode === 'use-target'
        ? 'Select Shifted Vault Folder to Load'
        : 'Select Destination Folder to Copy & Move Vault';
    const targetDir = await pickFolder(title);
    if (!targetDir) return;

    try {
      setBusyAction(mode === 'use-target' ? 'load-folder' : 'copy-folder');
      setStatusMsg(null);
      const res = await vaultService.switchVaultDir(targetDir, mode);
      if (res.success) {
        setVaultInfo(res.info);
        setFolderInput('');
        setStatusMsg({
          type: 'success',
          text:
            mode === 'use-target'
              ? `Loaded vault folder: ${res.vaultDir} (${res.counts?.problems ?? 0} problems, ${res.counts?.tricks ?? 0} tricks).`
              : `Copied all data and switched active vault folder to: ${res.vaultDir}`
        });
      }
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to switch vault folder.'
      });
    } finally {
      setBusyAction('');
    }
  };

  const handleImportFromFolder = async () => {
    const sourceDir = await pickFolder('Select Another Device’s Vault Folder to Merge/Import');
    if (!sourceDir) return;

    try {
      setBusyAction('import-folder');
      setStatusMsg(null);
      const res = await vaultService.importFromFolder(sourceDir, importMode);
      if (res.success) {
        await fetchVaultInfo();
        const s = res.summary;
        setStatusMsg({
          type: 'success',
          text: `Imported from ${res.resolvedDir}: +${s.importedProblems} problems (${s.skippedProblems} skipped), +${s.importedTricks} tricks, +${s.importedTags} tags.`
        });
      }
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to import from folder.'
      });
    } finally {
      setBusyAction('');
    }
  };

  const handleExportBundle = async () => {
    try {
      setBusyAction('export');
      setStatusMsg(null);
      const res = await vaultService.exportBundle();
      if (!res.success) return;

      const jsonText = JSON.stringify(res.bundle, null, 2);
      const defaultName = `goat-vault-backup-${new Date().toISOString().slice(0, 10)}.json`;

      if (isElectron) {
        const saved = await window.electronAPI.saveBackupFile({
          defaultFileName: defaultName,
          content: jsonText
        });
        if (!saved.canceled) {
          setStatusMsg({
            type: 'success',
            text: `Portable backup exported to ${saved.filePath}`
          });
        }
      } else {
        const blob = new Blob([jsonText], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = defaultName;
        a.click();
        URL.revokeObjectURL(url);
        setStatusMsg({
          type: 'success',
          text: `Downloaded portable backup: ${defaultName}`
        });
      }
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err.response?.data?.message || 'Failed to export portable backup.'
      });
    } finally {
      setBusyAction('');
    }
  };

  const processImportedJsonText = async (jsonText) => {
    try {
      setBusyAction('import-file');
      setStatusMsg(null);
      const parsed = JSON.parse(jsonText);
      const bundle = parsed.bundle ? parsed.bundle : parsed;
      const res = await vaultService.importBundle(bundle, importMode);
      if (res.success) {
        await fetchVaultInfo();
        const s = res.summary;
        setStatusMsg({
          type: 'success',
          text: `Import (${s.mode}) complete: +${s.importedProblems} problems (${s.skippedProblems} skipped), +${s.importedTricks} tricks, +${s.importedTags} tags.`
        });
      }
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err.response?.data?.message || err.message || 'Invalid backup JSON file.'
      });
    } finally {
      setBusyAction('');
    }
  };

  const handleImportBundleClick = async () => {
    if (isElectron) {
      const opened = await window.electronAPI.openBackupFile();
      if (!opened.canceled && opened.content) {
        await processImportedJsonText(opened.content);
      }
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleBrowserFileSelected = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    e.target.value = '';
    await processImportedJsonText(text);
  };

  const handleMongoImport = async () => {
    try {
      setBusyAction('mongo');
      setStatusMsg(null);
      const res = await vaultService.importFromMongoDB(mongoUri);
      if (res.success) {
        await fetchVaultInfo();
        const s = res.summary;
        setStatusMsg({
          type: 'success',
          text: `MongoDB migration complete: +${s.importedProblems} problems (${s.skippedProblems} already present), +${s.importedTricks} tricks, +${s.importedTags} tags.`
        });
      }
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err.response?.data?.message || 'Could not import from local MongoDB.'
      });
    } finally {
      setBusyAction('');
    }
  };

  if (loading && !vaultInfo) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-32 bg-white rounded-2xl border border-slate-200" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-64 bg-white rounded-2xl border border-slate-200" />
          <div className="h-64 bg-white rounded-2xl border border-slate-200" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100 mb-2">
              <HardDrive className="w-3.5 h-3.5" />
              <span>Local Disk Storage</span>
              {vaultInfo?.isPortable && (
                <span className="px-2 py-0.5 bg-[#1a1410] text-[#fb923c] border border-[#f25c19]/30 rounded-full text-[10px] font-mono">
                  Portable Mode
                </span>
              )}
            </div>
            <h1 className="text-2xl font-bold text-slate-900">Data & Device Transfer</h1>
            <p className="text-sm text-slate-500 mt-1">
              Everything is saved directly to disk as portable JSON files. Shift your vault folder or export a backup to transfer to any device.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchVaultInfo}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors self-start"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        {/* Status Alert */}
        {statusMsg && (
          <div
            className={`mt-4 flex items-start gap-2.5 p-3.5 rounded-xl border text-xs sm:text-sm ${
              statusMsg.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {statusMsg.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
            )}
            <span className="break-all">{statusMsg.text}</span>
          </div>
        )}

        {/* Current Vault Path & Stats */}
        <div className="mt-5 p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Active Vault Disk Folder
              </div>
              <div className="font-mono text-xs sm:text-sm text-slate-800 break-all mt-0.5">
                {vaultInfo?.vaultDir}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={handleCopyPath}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
              >
                {copiedPath ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-600">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-500" />
                    <span>Copy Path</span>
                  </>
                )}
              </button>

              {isElectron && (
                <button
                  type="button"
                  onClick={handleOpenFolder}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>Open Folder</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200/80">
            <div className="bg-white rounded-lg p-2.5 border border-slate-200/70">
              <div className="text-[11px] text-slate-500">Problems</div>
              <div className="text-lg font-bold text-slate-900">{vaultInfo?.counts?.problems ?? 0}</div>
            </div>
            <div className="bg-white rounded-lg p-2.5 border border-slate-200/70">
              <div className="text-[11px] text-slate-500">Known Tricks</div>
              <div className="text-lg font-bold text-slate-900">{vaultInfo?.counts?.tricks ?? 0}</div>
            </div>
            <div className="bg-white rounded-lg p-2.5 border border-slate-200/70">
              <div className="text-[11px] text-slate-500">Custom Tags</div>
              <div className="text-lg font-bold text-slate-900">{vaultInfo?.counts?.customTags ?? 0}</div>
            </div>
            <div className="bg-white rounded-lg p-2.5 border border-slate-200/70">
              <div className="text-[11px] text-slate-500">Disk Usage</div>
              <div className="text-lg font-bold text-slate-900">
                {formatBytes(vaultInfo?.storage?.totalBytes ?? 0)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Actions Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: Folder-Based Transfer */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <FolderSync className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Shift or Switch Vault Folder</h2>
                <p className="text-xs text-slate-500">
                  Copy your <code className="text-blue-700">vault-data</code> folder to another device, USB, or cloud drive
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-600 space-y-1.5 bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
              <p className="font-semibold text-slate-800 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-blue-600" />
                Two effortless ways to transfer by folder:
              </p>
              <p>
                1. <strong>Shift whole app folder:</strong> Copy the entire app directory (containing{' '}
                <code>vault-data/</code>) to another PC and launch it—everything loads automatically.
              </p>
              <p>
                2. <strong>Shift only <code>vault-data/</code>:</strong> Copy <code>vault-data</code> to the new PC and click{' '}
                <strong>Load Shifted Folder</strong> or <strong>Merge from Folder</strong> below.
              </p>
            </div>

            {!isElectron && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Target Folder Path (Browser Mode)
                </label>
                <input
                  type="text"
                  value={folderInput}
                  onChange={(e) => setFolderInput(e.target.value)}
                  placeholder="/path/to/shifted/vault-data"
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => handleSwitchFolder('use-target')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl transition-colors"
            >
              <FolderOpen className="w-4 h-4" />
              <span>
                {busyAction === 'load-folder' ? 'Loading Folder...' : 'Load Shifted Folder (Switch Vault)'}
              </span>
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => handleSwitchFolder('copy-current')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 disabled:opacity-50 rounded-xl transition-colors"
              >
                <ArrowRightLeft className="w-3.5 h-3.5 text-blue-600" />
                <span>
                  {busyAction === 'copy-folder' ? 'Copying...' : 'Copy & Move to Folder'}
                </span>
              </button>

              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={handleImportFromFolder}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 disabled:opacity-50 rounded-xl transition-colors"
              >
                <Upload className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  {busyAction === 'import-folder' ? 'Importing...' : 'Merge from Folder'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Card 2: Portable Single-File Backup & Import */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Portable Snapshot (.json)</h2>
                <p className="text-xs text-slate-500">
                  Export or import a single portable bundle containing all problems, approaches, revisions, tricks, and tags
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl space-y-2">
              <div className="text-xs font-semibold text-slate-700">Import Conflict Mode</div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setImportMode('merge')}
                  className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    importMode === 'merge'
                      ? 'bg-blue-50 border-blue-300 text-blue-700'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Merge (Keep Existing)
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    importMode === 'replace'
                      ? 'bg-amber-50 border-amber-300 text-amber-800'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Replace All (Auto-Backups First)
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={handleExportBundle}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>{busyAction === 'export' ? 'Exporting...' : 'Export Backup'}</span>
            </button>

            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={handleImportBundleClick}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 disabled:opacity-50 rounded-xl transition-colors"
            >
              <Upload className="w-4 h-4 text-blue-600" />
              <span>{busyAction === 'import-file' ? 'Importing...' : 'Import Backup'}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleBrowserFileSelected}
            />
          </div>
        </div>
      </div>

      {/* Legacy MongoDB Migration Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center flex-shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Import Existing MongoDB Data (Optional)</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                If you previously used the web version with local MongoDB, pull your old problems and tricks into disk storage with one click.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              value={mongoUri}
              onChange={(e) => setMongoUri(e.target.value)}
              className="px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 min-w-[240px]"
              placeholder="mongodb://localhost:27017/dsa_vault"
            />
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={handleMongoImport}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{busyAction === 'mongo' ? 'Migrating...' : 'Migrate MongoDB'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
