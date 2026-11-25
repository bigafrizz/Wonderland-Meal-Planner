import { Capacitor, registerPlugin } from '@capacitor/core';
import { APP_VERSION, DEFAULT_GITHUB_REPO, STORAGE_PREFIX } from '../config/appConfig';
import { GitHubReleaseInfo } from '../types';

interface ApkInstallerNative {
  downloadAndInstall(options: { url: string; fileName: string }): Promise<{ started: boolean }>;
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (data: { progress: number; status: string }) => void
  ): Promise<{ remove: () => Promise<void> }>;
}

const ApkInstaller = registerPlugin<ApkInstallerNative>('ApkInstaller');

const REPO_STORAGE_KEY = `${STORAGE_PREFIX}github_repo`;
const LAST_CHECK_KEY = `${STORAGE_PREFIX}github_last_check`;
const DISMISSED_VERSION_KEY = `${STORAGE_PREFIX}github_dismissed_version`;
const CHECK_THROTTLE_MS = 1000 * 60 * 60 * 4; // 4 hours

export const getConfiguredGithubRepo = (): string => {
  const saved = localStorage.getItem(REPO_STORAGE_KEY);
  return saved && saved.trim() ? saved.trim() : DEFAULT_GITHUB_REPO;
};

export const setConfiguredGithubRepo = (repo: string): void => {
  const cleaned = repo
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  if (cleaned) {
    localStorage.setItem(REPO_STORAGE_KEY, cleaned);
  } else {
    localStorage.removeItem(REPO_STORAGE_KEY);
  }
};

export const dismissUpdateVersion = (version: string): void => {
  localStorage.setItem(DISMISSED_VERSION_KEY, version);
};

export const isVersionDismissed = (version: string): boolean => {
  return localStorage.getItem(DISMISSED_VERSION_KEY) === version;
};

const parseSemver = (v: string): [number, number, number] => {
  const cleaned = String(v || '0.0.0').replace(/^v/i, '').split('-')[0];
  const parts = cleaned.split('.').map((n) => parseInt(n, 10) || 0);
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
};

export const isNewerVersion = (latest: string, current: string): boolean => {
  const [lMaj, lMin, lPat] = parseSemver(latest);
  const [cMaj, cMin, cPat] = parseSemver(current);
  if (lMaj !== cMaj) return lMaj > cMaj;
  if (lMin !== cMin) return lMin > cMin;
  return lPat > cPat;
};

export const checkForGithubUpdate = async (force: boolean = false): Promise<GitHubReleaseInfo | null> => {
  const repo = getConfiguredGithubRepo();
  if (!repo || !repo.includes('/')) return null;

  if (!force) {
    const lastCheck = parseInt(localStorage.getItem(LAST_CHECK_KEY) || '0', 10);
    if (Date.now() - lastCheck < CHECK_THROTTLE_MS) {
      return null;
    }
  }

  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
    });

    localStorage.setItem(LAST_CHECK_KEY, String(Date.now()));

    if (res.status === 404) {
      // No releases published yet
      return {
        hasUpdate: false,
        currentVersion: APP_VERSION,
        latestVersion: APP_VERSION,
        releaseName: 'No releases published yet',
        releaseNotes: '',
        htmlUrl: `https://github.com/${repo}/releases`,
      };
    }

    if (!res.ok) {
      throw new Error(`GitHub API returned ${res.status}`);
    }

    const data = await res.json();
    const tagName = String(data.tag_name || APP_VERSION);
    const cleanLatest = tagName.replace(/^v/i, '');
    const apkAsset = Array.isArray(data.assets)
      ? data.assets.find((a: any) => typeof a?.name === 'string' && a.name.toLowerCase().endsWith('.apk'))
      : undefined;

    return {
      hasUpdate: isNewerVersion(cleanLatest, APP_VERSION),
      currentVersion: APP_VERSION,
      latestVersion: cleanLatest,
      releaseName: data.name || `Version ${cleanLatest}`,
      releaseNotes: data.body || 'New Wonderland Meal Planner update is ready to install!',
      publishedAt: data.published_at,
      apkUrl: apkAsset?.browser_download_url,
      apkFileName: apkAsset?.name || `Wonderland-Meal-Planner-v${cleanLatest}.apk`,
      htmlUrl: data.html_url || `https://github.com/${repo}/releases/latest`,
    };
  } catch (err) {
    console.warn('[GitHubUpdater] Update check failed:', err);
    return null;
  }
};

export const downloadAndInstallUpdate = async (
  release: GitHubReleaseInfo,
  onProgress?: (progress: number, status: string) => void
): Promise<{ ok: boolean; message?: string }> => {
  const targetUrl = release.apkUrl || release.htmlUrl;
  const fileName = release.apkFileName || `Wonderland-Meal-Planner-v${release.latestVersion}.apk`;

  if (!Capacitor.isNativePlatform() || !release.apkUrl) {
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
    return { ok: true, message: 'Opened GitHub release download page.' };
  }

  let listenerHandle: { remove: () => Promise<void> } | null = null;
  try {
    if (onProgress) {
      listenerHandle = await ApkInstaller.addListener('downloadProgress', (data) => {
        onProgress(data.progress, data.status);
      });
    }

    await ApkInstaller.downloadAndInstall({ url: release.apkUrl, fileName });
    return { ok: true };
  } catch (err: any) {
    console.warn('[GitHubUpdater] Native APK installer fallback:', err);
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
    return {
      ok: false,
      message: err?.message || 'Opened APK download in browser as fallback.',
    };
  } finally {
    if (listenerHandle) {
      await listenerHandle.remove().catch(() => {});
    }
  }
};
