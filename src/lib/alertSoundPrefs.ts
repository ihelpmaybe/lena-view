const STORAGE_KEY = "lena-view.alert-sound.v1";
const DEFAULT_ALERT_SOUND_URL = "/sounds/alert.wav";

export type AlertSoundPrefs = {
  mode: "bundled" | "custom";
  customUrl: string | null;
  customName: string | null;
};

function isSafeAudioUrl(url: string): boolean {
  return (
    url.startsWith("/") ||
    url.startsWith("blob:") ||
    url.startsWith("data:audio/") ||
    url.startsWith("https://") ||
    url.startsWith("http://")
  );
}

export function loadAlertSoundPrefs(): AlertSoundPrefs {
  if (typeof localStorage === "undefined") {
    return { mode: "bundled", customUrl: null, customName: null };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { mode: "bundled", customUrl: null, customName: null };
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { mode: "bundled", customUrl: null, customName: null };
    }
    const obj = parsed as Record<string, unknown>;
    if (
      obj.mode === "custom" &&
      typeof obj.customUrl === "string" &&
      obj.customUrl.length > 0 &&
      isSafeAudioUrl(obj.customUrl)
    ) {
      return {
        mode: "custom",
        customUrl: obj.customUrl,
        customName: typeof obj.customName === "string" && obj.customName ? obj.customName : "Local audio",
      };
    }
  } catch {
    /* */
  }
  return { mode: "bundled", customUrl: null, customName: null };
}

export function saveAlertSoundPrefs(prefs: AlertSoundPrefs): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    /* quota */
  }
}

let cachedRevoke: string | null = null;

function revokeCachedBlob(): void {
  if (cachedRevoke?.startsWith("blob:")) {
    try {
      URL.revokeObjectURL(cachedRevoke);
    } catch {
      /* */
    }
  }
  cachedRevoke = null;
}

export function resolveAlertSoundUrl(): string {
  const prefs = loadAlertSoundPrefs();
  if (prefs.mode === "custom" && prefs.customUrl) return prefs.customUrl;
  return DEFAULT_ALERT_SOUND_URL;
}

export function setBundledAlertSound(): AlertSoundPrefs {
  revokeCachedBlob();
  const next: AlertSoundPrefs = { mode: "bundled", customUrl: null, customName: null };
  saveAlertSoundPrefs(next);
  persistAudio(null);
  return next;
}

export function setCustomAlertSound(file: File): AlertSoundPrefs | null {
  if (typeof URL === "undefined") return null;
  if (!file.type.startsWith("audio/") && !/\.(wav|mp3|ogg|m4a|aac)$/i.test(file.name)) {
    return null;
  }
  revokeCachedBlob();
  const url = URL.createObjectURL(file);
  cachedRevoke = url;
  const next: AlertSoundPrefs = {
    mode: "custom",
    customUrl: url,
    customName: file.name,
  };
  saveAlertSoundPrefs(next);
  persistAudio(file);
  return next;
}

export function clearCustomAlertSound(): void {
  setBundledAlertSound();
}
let audioRevision = 0;
let audioStorageQueue: Promise<void> = Promise.resolve();

function audioDb<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is unavailable"));
      return;
    }
    const open = indexedDB.open("lena-view-alert-audio", 1);
    open.onupgradeneeded = () => {
      if (!open.result.objectStoreNames.contains("audio")) open.result.createObjectStore("audio");
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction("audio", mode);
        const req = action(tx.objectStore("audio"));
        tx.oncomplete = () => { db.close(); resolve(req.result); };
        tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
      } catch (error) {
        db.close();
        reject(error);
      }
    };
  });
}

function persistAudio(file: File | null): void {
  audioRevision++;
  audioStorageQueue = audioStorageQueue
    .catch(() => {})
    .then(async () => {
      if (file) await audioDb("readwrite", (store) => store.put(file, "custom"));
      else await audioDb("readwrite", (store) => store.delete("custom"));
    })
    .catch(() => {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("lena-alert-sound-error"));
      }
    });
}

export const alertSoundRestored: Promise<void> = (async () => {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") return;
  const revision = audioRevision;
  try {
    const prefs = loadAlertSoundPrefs();
    if (prefs.mode !== "custom") return;
    const file = await audioDb<File | undefined>("readonly", (store) => store.get("custom"));
    if (revision !== audioRevision) return;
    if (file instanceof Blob) {
      revokeCachedBlob();
      const url = URL.createObjectURL(file);
      cachedRevoke = url;
      saveAlertSoundPrefs({ ...prefs, customUrl: url });
    } else if (prefs.customUrl?.startsWith("blob:")) {
      saveAlertSoundPrefs({ mode: "bundled", customUrl: null, customName: null });
    }
  } catch {
    /* Keep the current session preference if persistent storage is unavailable. */
  }
})();
