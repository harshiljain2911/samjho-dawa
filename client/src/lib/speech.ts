// Thin wrappers around the browser Web Speech APIs (recognition + synthesis).
// Nothing here sends audio to our server; Chrome's recognition runs in the browser.

/* eslint-disable @typescript-eslint/no-explicit-any */
export type RecognitionCtor = new () => any;

export function getRecognitionCtor(): RecognitionCtor | null {
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export const recognitionSupported = () => getRecognitionCtor() !== null;
export const synthesisSupported = () => typeof window !== "undefined" && "speechSynthesis" in window;

export const MIN_CONFIDENCE = 0.5;

let voicesCache: SpeechSynthesisVoice[] = [];

/** Voices load asynchronously in Chrome; resolve once they are available (or after a timeout). */
export function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!synthesisSupported()) return Promise.resolve([]);
  const now = window.speechSynthesis.getVoices();
  if (now.length) {
    voicesCache = now;
    return Promise.resolve(now);
  }
  return new Promise((resolve) => {
    const done = () => {
      voicesCache = window.speechSynthesis.getVoices();
      resolve(voicesCache);
    };
    window.speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1500);
  });
}

/** Picks the best voice for a BCP-47 tag like "hi-IN": exact match, then same language. */
export function voiceFor(tag: string): SpeechSynthesisVoice | null {
  const voices = voicesCache.length ? voicesCache : synthesisSupported() ? window.speechSynthesis.getVoices() : [];
  const lower = tag.toLowerCase();
  const base = lower.split("-")[0];
  return (
    voices.find((v) => v.lang.toLowerCase().replace("_", "-") === lower) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(base + "-") || v.lang.toLowerCase() === base) ||
    null
  );
}

export interface SpeakOptions {
  rate?: number;
}

/** Speaks a list of sentences in order. Resolves when finished (or immediately if unsupported). */
export function speak(texts: string | string[], tag: string, opts: SpeakOptions = {}): Promise<boolean> {
  if (!synthesisSupported()) return Promise.resolve(false);
  const list = (Array.isArray(texts) ? texts : [texts]).filter(Boolean);
  const voice = voiceFor(tag);
  window.speechSynthesis.cancel();
  return new Promise((resolve) => {
    if (!list.length) return resolve(true);
    let i = 0;
    const next = () => {
      if (i >= list.length) return resolve(true);
      const u = new SpeechSynthesisUtterance(list[i++]);
      u.lang = voice?.lang || tag;
      if (voice) u.voice = voice;
      u.rate = opts.rate ?? 1;
      u.onend = next;
      u.onerror = () => resolve(false);
      window.speechSynthesis.speak(u);
    };
    next();
  });
}

export function stopSpeaking() {
  if (synthesisSupported()) window.speechSynthesis.cancel();
}

export interface HeardResult {
  text: string;
  confidence: number;
}

/**
 * One-shot listening (used for teach-back). Resolves with the best final result, or with
 * empty text on silence/error. Callers must treat low confidence as "not heard".
 */
export function listenOnce(tag: string, timeoutMs = 8000): Promise<HeardResult> {
  const Ctor = getRecognitionCtor();
  if (!Ctor) return Promise.resolve({ text: "", confidence: 0 });
  return new Promise((resolve) => {
    const rec = new Ctor();
    rec.lang = tag;
    rec.interimResults = false;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    let settled = false;
    const finish = (r: HeardResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        rec.stop();
      } catch {
        /* already stopped */
      }
      resolve(r);
    };
    rec.onresult = (e: any) => {
      const alt = e.results?.[0]?.[0];
      finish({ text: alt?.transcript?.trim() ?? "", confidence: typeof alt?.confidence === "number" ? alt.confidence : 0 });
    };
    rec.onerror = () => finish({ text: "", confidence: 0 });
    rec.onend = () => finish({ text: "", confidence: 0 });
    const timer = setTimeout(() => finish({ text: "", confidence: 0 }), timeoutMs);
    try {
      rec.start();
    } catch {
      finish({ text: "", confidence: 0 });
    }
  });
}
