import React, { useState } from 'react';
import { GitHubReleaseInfo } from '../types';
import { downloadAndInstallUpdate, dismissUpdateVersion } from '../services/githubUpdater';
import { useAndroidBackClose } from '../utils/useAndroidBackClose';
import { X, Download, Sparkles, ExternalLink, CheckCircle2 } from 'lucide-react';

interface UpdateBannerModalProps {
  isOpen: boolean;
  release: GitHubReleaseInfo | null;
  onClose: () => void;
}

export const UpdateBannerModal: React.FC<UpdateBannerModalProps> = ({ isOpen, release, onClose }) => {
  const [isDownloading, setIsDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [resultMessage, setResultMessage] = useState<string | null>(null);

  useAndroidBackClose(isOpen, onClose);

  if (!isOpen || !release) return null;

  const handleInstall = async () => {
    setIsDownloading(true);
    setProgress(5);
    setStatusText('Downloading Wonderland APK...');
    setResultMessage(null);

    const res = await downloadAndInstallUpdate(release, (pct, status) => {
      setProgress(pct);
      setStatusText(status || `Downloading... ${pct}%`);
    });

    setIsDownloading(false);
    if (res.ok) {
      setProgress(100);
      setResultMessage(res.message || 'Installer launched! Follow the Android prompt to finish updating.');
    } else {
      setResultMessage(res.message || 'Could not launch installer directly. Opened GitHub download page.');
    }
  };

  const handleLater = () => {
    dismissUpdateVersion(release.latestVersion);
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-slate-900 border border-violet-500/40 rounded-3xl p-6 max-w-md w-full shadow-2xl shadow-violet-950/50 space-y-5"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-600 to-amber-500 flex items-center justify-center shadow-lg">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white font-wonderland tracking-wide">
                Curioser &amp; Curioser!
              </h3>
              <p className="text-xs text-amber-300 font-medium">
                New Update Available: v{release.latestVersion} (Current: v{release.currentVersion})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-slate-850 border border-slate-800 rounded-2xl p-3.5 max-h-48 overflow-y-auto text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
          {release.releaseNotes || 'Bug fixes and Wonderland improvements.'}
        </div>

        {isDownloading && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-violet-300 font-semibold">
              <span>{statusText}</span>
              <span className="font-mono">{progress}%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-amber-400 transition-all duration-200"
                style={{ width: `${Math.max(5, progress)}%` }}
              />
            </div>
          </div>
        )}

        {resultMessage && (
          <div className="p-3 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-300 text-xs flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{resultMessage}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={handleLater}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
          >
            Remind Me Later
          </button>
          <div className="flex items-center gap-2">
            <a
              href={release.htmlUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1"
              title="View release on GitHub"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              GitHub
            </a>
            <button
              type="button"
              disabled={isDownloading}
              onClick={handleInstall}
              className="wl-btn-primary min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 disabled:opacity-50 text-white text-xs font-bold shadow-lg flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              {isDownloading ? 'Downloading...' : 'Download & Install'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
