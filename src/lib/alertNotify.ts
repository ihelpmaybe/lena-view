/** Browser-only alert feedback — tab notification + optional sound file + beep fallback. */

import { alertSoundRestored, resolveAlertSoundUrl } from "./alertSoundPrefs";

let audioCtx: AudioContext | null = null;
let alertSound: HTMLAudioElement | null = null;
let alertSoundSrc: string | null = null;

let soundRestored = false;
void alertSoundRestored.then(() => { soundRestored = true; });

function playAlertSoundFile(): void {
  if (typeof window === "undefined") return;
  if (!soundRestored) {
    void alertSoundRestored.then(() => {
      soundRestored = true;
      playAlertSoundFile();
    });
    return;
  }
  try {
    const url = resolveAlertSoundUrl();
    if (!alertSound || alertSoundSrc !== url) {
      alertSoundSrc = url;
      alertSound = new Audio(url);
    }
    alertSound.volume = 0.35;
    alertSound.currentTime = 0;
    void alertSound.play().catch(() => beep());
  } catch {
    beep();
  }
}

/** Play current sound prefs once (settings preview). */
export function previewAlertSound(): void {
  playAlertSoundFile();
}

export function resetAlertSoundElement(): void {
  alertSound = null;
  alertSoundSrc = null;
}

function beep() {
  if (typeof window === "undefined") return;
  try {
    audioCtx ??= new AudioContext();
    const ctx = audioCtx;
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  } catch {
    /* autoplay policy or no audio */
  }
}

export function notifyLocalAlert(title: string, body: string): void {
  if (typeof window === "undefined") return;
  playAlertSoundFile();
  if (typeof Notification !== "undefined" && Notification.permission === "granted") {
    try {
      new Notification(title, { body, tag: "lena-view-alert" });
      return;
    } catch {
      /* */
    }
  }
}

export function requestAlertNotificationPermission(): void {
  if (typeof Notification === "undefined") return;
  if (Notification.permission === "default") {
    void Notification.requestPermission();
  }
}