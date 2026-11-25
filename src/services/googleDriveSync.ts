import { Capacitor, registerPlugin } from '@capacitor/core';
import { GOOGLE_DRIVE_STATE_FILENAME, GOOGLE_DRIVE_SCOPE, STORAGE_PREFIX } from '../config/appConfig';

export interface SharedAppState {
  payPeriod: any;
  dayPlans: any[];
  mealHistoryByDate?: Record<string, any>;
  pantry: any[];
  shoppingList: any[];
  customStores: string[];
  manualMerges: Record<string, any>;
  itemStoreMap: Record<string, string>;
  customRecipes?: any[];
  deviceId?: string;
  updatedAt: string;
}

export interface SaveCloudResult {
  success: boolean;
  conflict?: boolean;
  updatedAt?: string;
  needsAuth?: boolean;
  error?: string;
}

export interface FetchCloudResult {
  state: SharedAppState | null;
  authorized: boolean;
  error?: string;
}

interface GoogleDriveAuthNative {
  authorize(options?: { interactive?: boolean; scope?: string }): Promise<{
    accessToken?: string;
    granted: boolean;
    error?: string;
  }>;
  signOut(): Promise<{ signedOut: boolean }>;
  getStatus(): Promise<{ signedIn: boolean }>;
}

const GoogleDriveAuth = registerPlugin<GoogleDriveAuthNative>('GoogleDriveAuth');

const CONNECTED_FLAG_KEY = `${STORAGE_PREFIX}google_drive_connected`;
const CACHED_FILE_ID_KEY = `${STORAGE_PREFIX}google_drive_file_id`;

// In-memory short-lived access token cache
let cachedAccessToken: string | null = null;
let cachedTokenFetchedAt = 0;
const TOKEN_SOFT_TTL_MS = 45 * 60 * 1000; // 45 minutes

export const isGoogleDriveSupported = (): boolean => {
  return Capacitor.isNativePlatform();
};

export const isGoogleDriveConnected = (): boolean => {
  return localStorage.getItem(CONNECTED_FLAG_KEY) === 'true';
};

export const getAccessToken = async (interactive: boolean = false): Promise<string | null> => {
  // Reuse fresh in-memory token for non-interactive calls
  if (!interactive && cachedAccessToken && Date.now() - cachedTokenFetchedAt < TOKEN_SOFT_TTL_MS) {
    return cachedAccessToken;
  }

  if (!Capacitor.isNativePlatform()) {
    return null;
  }

  try {
    const result = await GoogleDriveAuth.authorize({
      interactive,
      scope: GOOGLE_DRIVE_SCOPE,
    });

    if (result?.granted && result.accessToken) {
      cachedAccessToken = result.accessToken;
      cachedTokenFetchedAt = Date.now();
      localStorage.setItem(CONNECTED_FLAG_KEY, 'true');
      return result.accessToken;
    }

    if (interactive) {
      cachedAccessToken = null;
      cachedTokenFetchedAt = 0;
    }
    return null;
  } catch (err) {
    console.warn('[GoogleDriveSync] authorize failed:', err);
    return null;
  }
};

export const signInGoogleDrive = async (): Promise<{ success: boolean; error?: string }> => {
  if (!Capacitor.isNativePlatform()) {
    return {
      success: false,
      error: 'Google Drive native sign-in runs inside the Android APK. On desktop browser, use Export / Import JSON Backup.',
    };
  }

  try {
    const result = await GoogleDriveAuth.authorize({
      interactive: true,
      scope: GOOGLE_DRIVE_SCOPE,
    });
    if (result?.granted && result.accessToken) {
      cachedAccessToken = result.accessToken;
      cachedTokenFetchedAt = Date.now();
      localStorage.setItem(CONNECTED_FLAG_KEY, 'true');
      return { success: true };
    }
    return {
      success: false,
      error: result?.error || 'Google Drive permission was not granted.',
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Could not sign in with Google. Check that your Android OAuth Client ID is configured.',
    };
  }
};

export const signOutGoogleDrive = async (): Promise<void> => {
  cachedAccessToken = null;
  cachedTokenFetchedAt = 0;
  localStorage.removeItem(CONNECTED_FLAG_KEY);
  localStorage.removeItem(CACHED_FILE_ID_KEY);
  if (Capacitor.isNativePlatform()) {
    try {
      await GoogleDriveAuth.signOut();
    } catch (err) {
      console.warn('[GoogleDriveSync] signOut warning:', err);
    }
  }
};

const findStateFile = async (
  accessToken: string
): Promise<{ id: string; modifiedTime?: string } | null> => {
  const query = encodeURIComponent(`name='${GOOGLE_DRIVE_STATE_FILENAME}' and trashed=false`);
  const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}&fields=files(id,modifiedTime)&orderBy=modifiedTime%20desc&pageSize=1`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    cachedTokenFetchedAt = 0;
    throw new Error('UNAUTHORIZED');
  }

  if (!res.ok) {
    throw new Error(`Drive search failed (${res.status})`);
  }

  const data = await res.json();
  if (Array.isArray(data.files) && data.files.length > 0) {
    const file = data.files[0];
    localStorage.setItem(CACHED_FILE_ID_KEY, file.id);
    return { id: file.id, modifiedTime: file.modifiedTime };
  }
  return null;
};

const downloadFileJson = async (accessToken: string, fileId: string): Promise<SharedAppState | null> => {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    cachedTokenFetchedAt = 0;
    throw new Error('UNAUTHORIZED');
  }

  if (res.status === 404) {
    localStorage.removeItem(CACHED_FILE_ID_KEY);
    return null;
  }

  if (!res.ok) {
    throw new Error(`Drive download failed (${res.status})`);
  }

  const json = await res.json();
  if (json && typeof json === 'object') {
    return json as SharedAppState;
  }
  return null;
};

export const fetchCloudState = async (interactive: boolean = false): Promise<FetchCloudResult> => {
  const token = await getAccessToken(interactive);
  if (!token) {
    return { state: null, authorized: false };
  }

  try {
    const file = await findStateFile(token);
    if (!file) {
      return { state: null, authorized: true };
    }
    const appState = await downloadFileJson(token, file.id);
    if (appState && !appState.updatedAt && file.modifiedTime) {
      appState.updatedAt = file.modifiedTime;
    }
    return { state: appState, authorized: true };
  } catch (err: any) {
    if (err?.message === 'UNAUTHORIZED') {
      return { state: null, authorized: false, error: 'Session expired. Tap Sync to reconnect Google Drive.' };
    }
    console.warn('[GoogleDriveSync] fetchCloudState error:', err);
    return { state: null, authorized: true, error: err?.message || 'Sync fetch failed' };
  }
};

export const saveCloudState = async (
  state: SharedAppState,
  baseUpdatedAt?: string
): Promise<SaveCloudResult> => {
  const token = await getAccessToken(false);
  if (!token) {
    return { success: false, needsAuth: true };
  }

  try {
    const nowIso = state.updatedAt || new Date().toISOString();
    const localTime = new Date(nowIso).getTime();

    // Check existing file for conflict protection before overwriting
    const existingFile = await findStateFile(token);
    if (existingFile) {
      const currentRemote = await downloadFileJson(token, existingFile.id);
      const remoteUpdatedAt = currentRemote?.updatedAt || existingFile.modifiedTime;
      if (remoteUpdatedAt) {
        const remoteTime = new Date(remoteUpdatedAt).getTime();
        const remoteDeviceId = currentRemote?.deviceId;
        const isDifferentDevice = !state.deviceId || !remoteDeviceId || remoteDeviceId !== state.deviceId;

        if (isDifferentDevice) {
          const referenceTime = baseUpdatedAt ? new Date(baseUpdatedAt).getTime() : localTime;
          if (remoteTime > referenceTime + 500) {
            console.warn('[GoogleDriveSync Conflict] Newer edit found from another device. Pulling before saving.');
            return { success: false, conflict: true, updatedAt: remoteUpdatedAt };
          }
        }
      }
    }

    const payloadBody = JSON.stringify({ ...state, updatedAt: nowIso });
    const boundary = `wonderland_boundary_${Date.now()}`;

    const metadata = existingFile
      ? { name: GOOGLE_DRIVE_STATE_FILENAME, mimeType: 'application/json' }
      : { name: GOOGLE_DRIVE_STATE_FILENAME, parents: ['appDataFolder'], mimeType: 'application/json' };

    const multipartBody = [
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      JSON.stringify(metadata),
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      payloadBody,
      `--${boundary}--`,
    ].join('\r\n');

    const uploadUrl = existingFile
      ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingFile.id)}?uploadType=multipart`
      : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';

    const res = await fetch(uploadUrl, {
      method: existingFile ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    });

    if (res.status === 401) {
      cachedAccessToken = null;
      cachedTokenFetchedAt = 0;
      return { success: false, needsAuth: true };
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn('[GoogleDriveSync] Upload failed:', res.status, errText);
      return { success: false, error: `Upload failed (${res.status})` };
    }

    const savedMeta = await res.json().catch(() => null);
    if (savedMeta?.id) {
      localStorage.setItem(CACHED_FILE_ID_KEY, savedMeta.id);
    }

    return { success: true, updatedAt: nowIso };
  } catch (err: any) {
    console.error('[GoogleDriveSync] saveCloudState exception:', err);
    return { success: false, error: err?.message || 'Save failed' };
  }
};

export const exportStateToJsonFile = (state: SharedAppState): void => {
  const json = JSON.stringify(state, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateTag = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `wonderland-meal-planner-backup-${dateTag}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const parseImportedState = (rawJson: string): SharedAppState | null => {
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.payPeriod && !Array.isArray(parsed.dayPlans) && !Array.isArray(parsed.pantry)) {
      return null;
    }
    return {
      ...parsed,
      updatedAt: new Date().toISOString(),
    } as SharedAppState;
  } catch {
    return null;
  }
};
