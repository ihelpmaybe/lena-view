const STORAGE_KEY = "lena-view.alert-sound.v1";
const DEFAULT_ALERT_SOUND_URL = "/sounds/alert.wav";

export type AlertSoundPrefs = {
  mode: "bundled" | "custom";
  customUrl: string | null;
  customName: string | null;
};

export function loadAlertSoundPrefs(): AlertSoundPrefs {
  if (typeof localStorage === "undefined") {
    return { mode: "bundled", customUrl: null, customName: null };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { mode: "bundled", customUrl: null, customName: null };
    const parsed = JSON.parse(raw) as AlertSoundPrefs;
    if (!parsed || typeof parsed !== "object") {
      return { mode: "bundled", customUrl: null, customName: null };
    }
    if (parsed.mode === "custom" && parsed.customUrl) {
      return {
        mode: "custom",
        customUrl: String(parsed.customUrl),
        customName: parsed.customName ? String(parsed.customName) : "Local audio",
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
  return next;
}

export function clearCustomAlertSound(): void {
  setBundledAlertSound();
}