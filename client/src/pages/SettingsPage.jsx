import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Settings as SettingsIcon,
  User,
  RefreshCw,
  Download,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  HardDrive,
  Monitor,
  Save
} from 'lucide-react';
import { updateService } from '../services/api';

const USER_NAME_KEY = 'goat_vault_user_name';

export const SettingsPage = () => {
  const [userName, setUserName] = useState(() => {
    try {
      return localStorage.getItem(USER_NAME_KEY) || '';
    } catch {
      return '';
    }
  });
  const [savedNotice, setSavedNotice] = useState(false);

  const [updateInfo, setUpdateInfo] = useState(null);
  const [checking, setChecking] = useState(false);
  const [applying, setApplying] = useState(false);
  const [updateMessage, setUpdateMessage] = useState(null);
  const [desktopInfo, setDesktopInfo] = useState(null);

  const checkForUpdates = useCallback(async () => {
    setChecking(true);
    setUpdateMessage(null);
    try {
      const res = await updateService.checkUpdates();
      setUpdateInfo(res);
    } catch (err) {
      setUpdateMessage({
        type: 'error',
        text: err?.response?.data?.message || 'Unable to check GitHub for updates.'
      });
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    checkForUpdates();
    if (window.electronAPI?.getDesktopInfo) {
      window.electronAPI.getDesktopInfo().then(setDesktopInfo).catch(() => {});
    }
  }, [checkForUpdates]);

  const handleSaveName = (e) => {
    e.preventDefault();
    try {
      localStorage.setItem(USER_NAME_KEY, userName.trim());
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleApplyUpdate = async () => {
    setApplying(true);
    setUpdateMessage(null);
    try {
      const res = await updateService.applyUpdate();
      if (res.mode === 'release') {
        const targetUrl = res.downloadUrl || res.releaseUrl;
        if (targetUrl) {
          window.open(targetUrl, '_blank', 'noopener,noreferrer');
        }
        setUpdateMessage({
          type: 'info',
          text: res.message || 'Opened latest GitHub release download.'
        });
      } else if (res.success) {
        setUpdateMessage({
          type: 'success',
          text: res.message || 'Update installed. Reloading application...'
        });
        setTimeout(() => window.location.reload(), 1200);
      } else {
        setUpdateMessage({
          type: 'error',
          text: res.message || 'Update failed.'
        });
      }
    } catch (err) {
      setUpdateMessage({
        type: 'error',
        text: err?.response?.data?.message || 'Failed to apply update.'
      });
    } finally {
      setApplying(false);
    }
  };

  const hasUpdate = Boolean(updateInfo?.updateAvailable);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <SettingsIcon className="w-6 h-6 text-slate-700" />
            <span>Settings</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage your profile name, check GitHub updates, and inspect desktop status.
          </p>
        </div>
        <Link
          to="/desktop"
          className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
        >
          Back to Desktop
        </Link>
      </div>

      {/* Software Updates (GitHub) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                hasUpdate ? 'bg-[#f97316]/15 text-[#ea580c]' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <Download className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  GitHub Updates
                </h2>
                {hasUpdate && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#f97316] text-white text-[11px] font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    Update available
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Tracks <span className="font-mono">{updateInfo?.repo || 'anshcodes22/goat-vault'}</span> ({updateInfo?.branch || 'main'})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={checkForUpdates}
            disabled={checking || applying}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            <span>{checking ? 'Checking...' : 'Check for Updates'}</span>
          </button>
        </div>

        {/* Version / Commit Info Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Current Version
            </p>
            <p className="text-sm font-mono font-semibold text-slate-900 mt-1">
              v{updateInfo?.currentVersion || '1.0.0'}
              {updateInfo?.currentCommit && (
                <span className="text-xs text-slate-500 ml-1.5">
                  ({updateInfo.currentCommit})
                </span>
              )}
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Latest on GitHub
            </p>
            <p className="text-sm font-mono font-semibold text-slate-900 mt-1">
              {updateInfo?.latestVersion ? `v${updateInfo.latestVersion}` : '—'}
              {updateInfo?.latestCommit && (
                <span className="text-xs text-slate-500 ml-1.5">
                  ({updateInfo.latestCommit})
                </span>
              )}
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Status
            </p>
            <p className="text-sm font-semibold mt-1 flex items-center gap-1.5">
              {hasUpdate ? (
                <span className="text-[#ea580c]">Update ready</span>
              ) : updateInfo?.aheadOfRemote ? (
                <span className="text-blue-600">Ahead of GitHub</span>
              ) : updateInfo?.success ? (
                <span className="text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Up to date
                </span>
              ) : (
                <span className="text-slate-400">Unknown</span>
              )}
            </p>
          </div>
        </div>

        {/* Latest Commit Message */}
        {updateInfo?.latestCommitMessage && (
          <div className="text-xs text-slate-600 bg-slate-50/70 border border-slate-200/70 rounded-lg px-3.5 py-2.5 font-mono">
            <span className="text-slate-400 mr-2">latest:</span>
            {updateInfo.latestCommitMessage}
          </div>
        )}

        {/* Action Banner when Update Available */}
        {hasUpdate && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#f97316]/10 border border-[#f97316]/30 rounded-xl p-4">
            <div className="text-xs text-slate-800">
              <p className="font-semibold text-[#c2410c]">
                A new update is available on GitHub.
              </p>
              <p className="text-slate-600 mt-0.5">
                {updateInfo.mode === 'git'
                  ? 'Click Update Now to pull the latest commits, rebuild, and reload automatically.'
                  : 'Click Update Now to download the latest desktop release.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleApplyUpdate}
              disabled={applying}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-semibold transition-colors disabled:opacity-60"
            >
              <Download className={`w-3.5 h-3.5 ${applying ? 'animate-pulse' : ''}`} />
              <span>{applying ? 'Updating...' : 'Update Now'}</span>
            </button>
          </div>
        )}

        {/* Feedback Message */}
        {updateMessage && (
          <div
            className={`flex items-start gap-2 text-xs rounded-lg px-3.5 py-2.5 border ${
              updateMessage.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-700'
                : updateMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-blue-50 border-blue-200 text-blue-700'
            }`}
          >
            {updateMessage.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{updateMessage.text}</span>
          </div>
        )}

        {updateInfo?.releaseUrl && (
          <div className="pt-1">
            <a
              href={updateInfo.releaseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
            >
              <span>View releases on GitHub</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}
      </section>

      {/* Profile Name */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
        <div className="flex items-start gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Display Name</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Shown in the bottom-left corner of the Desktop view.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveName} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            placeholder="Enter your name"
            className="flex-1 px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#f97316]/40 focus:border-[#f97316]"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savedNotice ? 'Saved!' : 'Save Name'}</span>
          </button>
        </form>
      </section>

      {/* Environment & Storage Shortcut */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
            <Monitor className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              {desktopInfo ? `Electron Desktop (${desktopInfo.platform})` : 'Local Web Mode'}
            </h2>
            <p className="text-xs text-slate-500">
              {desktopInfo
                ? `Electron ${desktopInfo.electronVersion} • Node ${desktopInfo.nodeVersion}`
                : 'Connected to local Express disk storage API'}
            </p>
          </div>
        </div>

        <Link
          to="/storage"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
        >
          <HardDrive className="w-3.5 h-3.5" />
          <span>Data Transfer</span>
        </Link>
      </section>
    </div>
  );
};
