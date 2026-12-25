// Local Folder Backup Sync (File System Access API + IndexedDB handle storage) & Daily Notification Helper

export interface BackupFolderState {
  supported: boolean;
  linked: boolean;
  folderLabel: string;
  permission: 'granted' | 'prompt' | 'denied' | 'unsupported';
  syncing: boolean;
  lastError: string;
}

export interface BackupFileEntry {
  name: string;
  content: string;
}

const DB_NAME = 'invoicemafia_fs_db';
const DB_STORE = 'handles';
const HANDLE_KEY = 'backup_root_dir';
const TARGET_SUBFOLDER = 'InvoiceMafia';

export const BACKUP_FILES = {
  ALL: 'invoice-mafia-backup.json',
  INR: 'invoice-mafia-backup-inr.json',
  USD: 'invoice-mafia-backup-usd.json',
} as const;

// Minimal File System Access API typings
interface FsPermissionDescriptor {
  mode?: 'read' | 'readwrite';
}

interface FsWritableStream {
  write: (data: string) => Promise<void>;
  close: () => Promise<void>;
}

interface FsFileHandle {
  kind: 'file';
  name: string;
  createWritable: () => Promise<FsWritableStream>;
}

interface FsDirectoryHandle {
  kind: 'directory';
  name: string;
  getDirectoryHandle: (name: string, options?: { create?: boolean }) => Promise<FsDirectoryHandle>;
  getFileHandle: (name: string, options?: { create?: boolean }) => Promise<FsFileHandle>;
  queryPermission?: (descriptor?: FsPermissionDescriptor) => Promise<'granted' | 'prompt' | 'denied'>;
  requestPermission?: (descriptor?: FsPermissionDescriptor) => Promise<'granted' | 'prompt' | 'denied'>;
}

type ShowDirectoryPickerFn = (options?: {
  id?: string;
  mode?: 'read' | 'readwrite';
  startIn?: 'desktop' | 'documents' | 'downloads' | 'music' | 'pictures' | 'videos';
}) => Promise<FsDirectoryHandle>;

type StateListener = (state: BackupFolderState) => void;

const listeners = new Set<StateListener>();
let cachedRootHandle: FsDirectoryHandle | null = null;
let currentState: BackupFolderState = {
  supported: isDirectoryPickerSupported(),
  linked: false,
  folderLabel: '',
  permission: isDirectoryPickerSupported() ? 'prompt' : 'unsupported',
  syncing: false,
  lastError: '',
};

function isDirectoryPickerSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
}

function emitState(patch: Partial<BackupFolderState>): BackupFolderState {
  currentState = { ...currentState, ...patch };
  listeners.forEach((fn) => {
    try {
      fn(currentState);
    } catch {
      // Ignore subscriber errors
    }
  });
  return currentState;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DB_STORE)) {
        db.createObjectStore(DB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open handle database'));
  });
}

async function saveStoredHandle(handle: FsDirectoryHandle | null): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      const store = tx.objectStore(DB_STORE);
      if (handle) {
        store.put(handle, HANDLE_KEY);
      } else {
        store.delete(HANDLE_KEY);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore IDB storage failures
  }
}

async function loadStoredHandle(): Promise<FsDirectoryHandle | null> {
  try {
    const db = await openDb();
    const result = await new Promise<FsDirectoryHandle | null>((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readonly');
      const store = tx.objectStore(DB_STORE);
      const req = store.get(HANDLE_KEY);
      req.onsuccess = () => resolve((req.result as FsDirectoryHandle) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

function formatFolderLabel(handle: FsDirectoryHandle): string {
  if (!handle?.name) return TARGET_SUBFOLDER;
  return handle.name === TARGET_SUBFOLDER ? TARGET_SUBFOLDER : `${handle.name}/${TARGET_SUBFOLDER}`;
}

async function queryHandlePermission(handle: FsDirectoryHandle): Promise<'granted' | 'prompt' | 'denied'> {
  try {
    if (typeof handle.queryPermission === 'function') {
      return await handle.queryPermission({ mode: 'readwrite' });
    }
    return 'granted';
  } catch {
    return 'prompt';
  }
}

async function requestHandlePermission(handle: FsDirectoryHandle): Promise<'granted' | 'prompt' | 'denied'> {
  try {
    if (typeof handle.requestPermission === 'function') {
      return await handle.requestPermission({ mode: 'readwrite' });
    }
    return 'granted';
  } catch {
    return 'denied';
  }
}

async function resolveInvoiceMafiaDir(rootHandle: FsDirectoryHandle): Promise<FsDirectoryHandle> {
  if (rootHandle.name === TARGET_SUBFOLDER) {
    return rootHandle;
  }
  return rootHandle.getDirectoryHandle(TARGET_SUBFOLDER, { create: true });
}

async function writeFilesToHandle(rootHandle: FsDirectoryHandle, files: BackupFileEntry[]): Promise<void> {
  const targetDir = await resolveInvoiceMafiaDir(rootHandle);
  for (const file of files) {
    const fileHandle = await targetDir.getFileHandle(file.name, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(file.content);
    await writable.close();
  }
}

export async function initFolderBackup(listener?: StateListener): Promise<BackupFolderState> {
  if (listener) {
    listeners.add(listener);
    listener(currentState);
  }
  const supported = isDirectoryPickerSupported();
  if (!supported) {
    return emitState({
      supported: false,
      linked: false,
      folderLabel: '',
      permission: 'unsupported',
    });
  }

  const stored = await loadStoredHandle();
  if (!stored) {
    cachedRootHandle = null;
    return emitState({
      supported: true,
      linked: false,
      folderLabel: '',
      permission: 'prompt',
      lastError: '',
    });
  }

  cachedRootHandle = stored;
  const perm = await queryHandlePermission(stored);
  return emitState({
    supported: true,
    linked: true,
    folderLabel: formatFolderLabel(stored),
    permission: perm,
    lastError: '',
  });
}

export async function pickBackupFolder(filesToWrite?: BackupFileEntry[]): Promise<BackupFolderState> {
  if (!isDirectoryPickerSupported()) {
    const err = new Error('Direct folder writing is not supported in this browser. Use Chrome or Edge, or download the 3 JSON files.');
    emitState({ supported: false, lastError: err.message });
    throw err;
  }

  const picker = (window as unknown as { showDirectoryPicker: ShowDirectoryPickerFn }).showDirectoryPicker;
  let picked: FsDirectoryHandle;
  try {
    picked = await picker({
      id: 'invoicemafia-backup-dir',
      mode: 'readwrite',
      startIn: 'documents',
    });
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'AbortError') {
      throw new Error('Folder selection was cancelled.');
    }
    if (name === 'SecurityError') {
      const msg = 'Browser blocked folder access inside this embedded frame. Open the app in a full browser tab to link a local folder, or use Download All 3 JSONs.';
      emitState({ lastError: msg });
      throw new Error(msg);
    }
    const msg = err instanceof Error ? err.message : 'Could not open folder picker.';
    emitState({ lastError: msg });
    throw new Error(msg);
  }

  const perm = await requestHandlePermission(picked);
  if (perm !== 'granted') {
    const msg = 'Write permission is needed to create and overwrite the InvoiceMafia folder.';
    emitState({ lastError: msg });
    throw new Error(msg);
  }

  cachedRootHandle = picked;
  await saveStoredHandle(picked);
  const label = formatFolderLabel(picked);

  if (filesToWrite && filesToWrite.length > 0) {
    emitState({
      supported: true,
      linked: true,
      folderLabel: label,
      permission: 'granted',
      syncing: true,
      lastError: '',
    });
    try {
      await writeFilesToHandle(picked, filesToWrite);
      return emitState({ syncing: false, lastError: '' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to write backup files into InvoiceMafia folder.';
      emitState({ syncing: false, lastError: msg });
      throw new Error(msg);
    }
  }

  return emitState({
    supported: true,
    linked: true,
    folderLabel: label,
    permission: 'granted',
    syncing: false,
    lastError: '',
  });
}

export async function syncFilesToLinkedFolder(
  files: BackupFileEntry[],
  options: { requestPermission?: boolean } = {}
): Promise<{ synced: boolean; permission: BackupFolderState['permission'] }> {
  if (!cachedRootHandle) {
    const stored = await loadStoredHandle();
    if (!stored) {
      emitState({ linked: false, folderLabel: '', permission: isDirectoryPickerSupported() ? 'prompt' : 'unsupported' });
      return { synced: false, permission: currentState.permission };
    }
    cachedRootHandle = stored;
  }

  let perm = await queryHandlePermission(cachedRootHandle);
  if (perm !== 'granted' && options.requestPermission) {
    perm = await requestHandlePermission(cachedRootHandle);
  }

  if (perm !== 'granted') {
    emitState({
      linked: true,
      folderLabel: formatFolderLabel(cachedRootHandle),
      permission: perm,
    });
    return { synced: false, permission: perm };
  }

  emitState({
    linked: true,
    folderLabel: formatFolderLabel(cachedRootHandle),
    permission: 'granted',
    syncing: true,
    lastError: '',
  });

  try {
    await writeFilesToHandle(cachedRootHandle, files);
    emitState({ syncing: false, lastError: '' });
    return { synced: true, permission: 'granted' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not overwrite files in InvoiceMafia folder.';
    emitState({ syncing: false, lastError: msg });
    throw new Error(msg);
  }
}

export async function unlinkBackupFolder(): Promise<BackupFolderState> {
  cachedRootHandle = null;
  await saveStoredHandle(null);
  return emitState({
    linked: false,
    folderLabel: '',
    permission: isDirectoryPickerSupported() ? 'prompt' : 'unsupported',
    syncing: false,
    lastError: '',
  });
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestDesktopNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendDesktopNotification(title: string, body: string, onClick?: () => void): boolean {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }
  try {
    const n = new Notification(title, {
      body,
      icon: '/icon-192.png',
      tag: 'invoicemafia-daily-backup',
      renotify: false,
    } as NotificationOptions);
    if (onClick) {
      n.onclick = () => {
        try {
          window.focus();
        } catch {
          // Ignore focus errors
        }
        onClick();
        n.close();
      };
    }
    return true;
  } catch {
    return false;
  }
}

const mintLocalBackupApi = {
  FILES: BACKUP_FILES,
  init: initFolderBackup,
  getState: () => currentState,
  pickFolder: pickBackupFolder,
  syncFolder: syncFilesToLinkedFolder,
  unlinkFolder: unlinkBackupFolder,
  getNotificationPermission,
  requestNotificationPermission: requestDesktopNotificationPermission,
  sendNotification: sendDesktopNotification,
};

declare global {
  interface Window {
    __MintLocalBackup?: typeof mintLocalBackupApi;
  }
}

window.__MintLocalBackup = mintLocalBackupApi;
void initFolderBackup();
window.dispatchEvent(new CustomEvent('mint:local-backup-ready'));
