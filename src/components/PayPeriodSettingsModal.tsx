import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { useAndroidBackClose } from '../utils/useAndroidBackClose';
import { APP_VERSION } from '../config/appConfig';
import {
  checkForGithubUpdate,
  getConfiguredGithubRepo,
  setConfiguredGithubRepo,
} from '../services/githubUpdater';
import { DeviceMode, GitHubReleaseInfo } from '../types';
import {
  X,
  Settings,
  RefreshCw,
  Check,
  Users,
  Cloud,
  LogOut,
  Download,
  Upload,
  Smartphone,
  Tablet,
  MonitorSmartphone,
  GitBranch,
  Sparkles,
} from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableUpdate?: GitHubReleaseInfo | null;
  onUpdateFound?: (info: GitHubReleaseInfo) => void;
}

export const PayPeriodSettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  availableUpdate,
  onUpdateFound,
}) => {
  const {
    payPeriod,
    updatePayPeriod,
    clearMealPlan,
    deviceMode,
    setDeviceMode,
    googleConnected,
    syncStatus,
    syncMessage,
    connectGoogleDrive,
    disconnectGoogleDrive,
    manualCloudSync,
    exportBackupJson,
    importBackupJson,
  } = useApp();

  const [startDate, setStartDate] = useState(payPeriod.startDate);
  const [periodDays, setPeriodDays] = useState(payPeriod.periodDays);
  const [targetBudget, setTargetBudget] = useState(payPeriod.targetBudget || 350);
  const [householdSize, setHouseholdSize] = useState<number | ''>(payPeriod.householdSize || 4);
  const [paydayNotes, setPaydayNotes] = useState(payPeriod.paydayNotes || '');
  const [savedToast, setSavedToast] = useState(false);
  const [confirmingClear, setConfirmingClear] = useState(false);

  // Google Drive Sync UI feedback
  const [authFeedback, setAuthFeedback] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);

  // GitHub Auto-Update state
  const [githubRepo, setGithubRepo] = useState(getConfiguredGithubRepo);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateCheckMsg, setUpdateCheckMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useAndroidBackClose(isOpen, onClose);

  useEffect(() => {
    if (isOpen) {
      setStartDate(payPeriod.startDate);
      setPeriodDays(payPeriod.periodDays);
      setTargetBudget(payPeriod.targetBudget || 350);
      setHouseholdSize(payPeriod.householdSize || 4);
      setPaydayNotes(payPeriod.paydayNotes || '');
      setConfirmingClear(false);
      setAuthFeedback(null);
      setUpdateCheckMsg(null);
      setGithubRepo(getConfiguredGithubRepo());
    }
  }, [isOpen, payPeriod]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updatePayPeriod({
      startDate,
      periodDays,
      targetBudget,
      householdSize: typeof householdSize === 'number' && householdSize > 0 ? householdSize : 4,
      paydayNotes,
    });
    setConfiguredGithubRepo(githubRepo);
    setSavedToast(true);
    setTimeout(() => {
      setSavedToast(false);
      onClose();
    }, 900);
  };

  const handleResetAll = () => {
    if (!confirmingClear) {
      setConfirmingClear(true);
      return;
    }
    clearMealPlan();
    setConfirmingClear(false);
    onClose();
  };

  const handleGoogleConnect = async () => {
    setIsConnecting(true);
    setAuthFeedback(null);
    const res = await connectGoogleDrive();
    setIsConnecting(false);
    if (res.success) {
      setAuthFeedback('Connected to Google Drive AppData & synced!');
    } else {
      setAuthFeedback(res.error || 'Could not connect Google Drive.');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const ok = importBackupJson(text);
    setAuthFeedback(ok ? 'Backup imported successfully!' : 'Invalid backup JSON file.');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCheckUpdates = async () => {
    setConfiguredGithubRepo(githubRepo);
    setCheckingUpdate(true);
    setUpdateCheckMsg(null);
    const info = await checkForGithubUpdate(true);
    setCheckingUpdate(false);
    if (!info) {
      setUpdateCheckMsg('Could not reach GitHub Releases. Check your connection or repository name.');
      return;
    }
    if (info.hasUpdate) {
      setUpdateCheckMsg(`Version ${info.latestVersion} is available!`);
      onUpdateFound?.(info);
    } else {
      setUpdateCheckMsg(`You are up to date (v${APP_VERSION}).`);
    }
  };

  const deviceOptions: { mode: DeviceMode; label: string; desc: string; icon: React.ReactNode }[] = [
    { mode: 'auto', label: 'Auto', desc: 'Tablet=Plan, Phone=Shop', icon: <MonitorSmartphone className="w-4 h-4" /> },
    { mode: 'tablet', label: 'Tablet Planner', desc: 'Opens Planner', icon: <Tablet className="w-4 h-4" /> },
    { mode: 'phone', label: 'Phone Shopper', desc: 'Opens Shopping', icon: <Smartphone className="w-4 h-4" /> },
  ];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <h3 className="text-lg font-bold text-white flex items-center gap-2 font-wonderland">
            <Settings className="w-5 h-5 text-amber-400" />
            Wonderland Settings
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 1. Shared Google Account Drive Sync */}
        <div className="bg-slate-850 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cloud className={`w-4 h-4 ${googleConnected ? 'text-teal-400' : 'text-violet-400'}`} />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                Google Account Sync (Drive AppData)
              </span>
            </div>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                syncStatus === 'synced'
                  ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                  : syncStatus === 'syncing'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  : 'bg-slate-800 text-slate-400 border border-slate-700'
              }`}
            >
              {syncStatus === 'synced' ? 'Connected' : syncStatus === 'syncing' ? 'Syncing...' : 'Local Only'}
            </span>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            Syncs your meal plan, larder, and shopping list directly through your shared Google account across your tablet and phone — no Supabase or Firebase needed.
          </p>

          <div className="flex flex-wrap gap-2">
            {!googleConnected ? (
              <button
                type="button"
                disabled={isConnecting}
                onClick={handleGoogleConnect}
                className="wl-btn-primary min-h-[40px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Cloud className="w-3.5 h-3.5" />
                {isConnecting ? 'Connecting...' : 'Sign In with Google'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => manualCloudSync(true)}
                  className="wl-btn-primary min-h-[40px] px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Sync Now
                </button>
                <button
                  type="button"
                  onClick={disconnectGoogleDrive}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 text-xs font-semibold flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Disconnect
                </button>
              </>
            )}

            <button
              type="button"
              onClick={exportBackupJson}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5"
              title="Export JSON backup file"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              Export JSON
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5"
              title="Import JSON backup file"
            >
              <Upload className="w-3.5 h-3.5 text-violet-400" />
              Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          {(authFeedback || syncMessage) && (
            <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2">
              {authFeedback || syncMessage}
            </p>
          )}
        </div>

        {/* 2. Per-Device Role (Tablet Planner vs Phone Shopper) */}
        <div className="bg-slate-850 border border-slate-800 rounded-2xl p-4 space-y-2.5">
          <label className="block text-xs font-bold text-slate-200 uppercase tracking-wider">
            This Device&apos;s Role
          </label>
          <div className="grid grid-cols-3 gap-2">
            {deviceOptions.map((opt) => (
              <button
                key={opt.mode}
                type="button"
                onClick={() => setDeviceMode(opt.mode)}
                className={`p-2.5 rounded-xl border text-left transition-all flex flex-col gap-1 ${
                  deviceMode === opt.mode
                    ? 'bg-violet-600/20 border-violet-400 text-white'
                    : 'bg-slate-800/70 border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  {opt.icon}
                  <span>{opt.label}</span>
                </div>
                <span className="text-[10px] text-slate-400 leading-tight">{opt.desc}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 3. Pay Period & Family Form */}
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-400" />
                Household Size
              </label>
              <input
                type="number"
                min="1"
                max="20"
                required
                value={householdSize}
                onChange={(e) => {
                  const val = e.target.value;
                  setHouseholdSize(val === '' ? '' : parseInt(val, 10));
                }}
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
                placeholder="4"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Target Budget ({payPeriod.currencySymbol})
              </label>
              <input
                type="number"
                min="50"
                step="10"
                required
                value={targetBudget}
                onChange={(e) => setTargetBudget(parseFloat(e.target.value) || 350)}
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Pay Period Start Date
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Pay Period Length
              </label>
              <select
                value={periodDays}
                onChange={(e) => setPeriodDays(parseInt(e.target.value, 10))}
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
              >
                <option value={14}>14 Days (Bi-Weekly)</option>
                <option value={15}>15 Days (Semi-Monthly)</option>
                <option value={7}>7 Days (Weekly)</option>
                <option value={28}>28 Days (4-Week)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
              Payday Notes (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Bi-weekly direct deposit Fridays"
              value={paydayNotes}
              onChange={(e) => setPaydayNotes(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 focus:outline-none focus:border-violet-500 text-sm"
            />
          </div>

          {/* 4. GitHub Releases Automated APK Updates */}
          <div className="bg-slate-850 border border-slate-800 rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5 text-amber-400" />
                App Updates (GitHub Releases)
              </span>
              <span className="text-[11px] font-mono text-violet-300">v{APP_VERSION}</span>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={githubRepo}
                onChange={(e) => setGithubRepo(e.target.value)}
                placeholder="owner/repo"
                className="flex-1 min-h-[40px] px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs font-mono focus:outline-none focus:border-violet-500"
              />
              <button
                type="button"
                disabled={checkingUpdate}
                onClick={handleCheckUpdates}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Sparkles className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
                {checkingUpdate ? 'Checking...' : 'Check Updates'}
              </button>
            </div>

            {(updateCheckMsg || availableUpdate?.hasUpdate) && (
              <p className="text-[11px] text-teal-300">
                {updateCheckMsg || `Update v${availableUpdate?.latestVersion} available!`}
              </p>
            )}
          </div>

          {savedToast && (
            <div className="p-2.5 rounded-xl bg-teal-500/20 text-teal-300 font-bold text-xs text-center border border-teal-500/30 flex items-center justify-center gap-1.5">
              <Check className="w-4 h-4" /> Saved Wonderland Settings!
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-slate-800 gap-2">
            <button
              type="button"
              onClick={handleResetAll}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 font-semibold transition-colors ${
                confirmingClear
                  ? 'bg-rose-600 text-white font-bold shadow-md'
                  : 'text-rose-400 hover:bg-rose-500/10'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {confirmingClear ? 'Tap Again to Confirm Clear' : 'Clear This Period'}
            </button>

            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="wl-btn-primary min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-bold shadow-md"
              >
                Save Changes
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
