// Teach-back answer understanding: patient-language keyword lists.
// Tamil and Bengali keyword lists must be checked by a native speaker.
// Every language also accepts English and Roman Hindi words, because patients code-mix.

import type { Food, Lang, Medicine, TimeSlot } from "../types";
import { TIME_ORDER } from "../types";

interface Keywords {
  times: Record<TimeSlot, string[]>;
  food: Record<Exclude<Food, "any">, string[]>;
  counts: Record<1 | 2 | 3, string[]>;
}

const COMMON: Keywords = {
  times: {
    morning: ["morning", "breakfast", "subah", "subha", "savere"],
    afternoon: ["afternoon", "noon", "lunch", "dopahar", "dopehar"],
    night: ["night", "evening", "bedtime", "dinner", "raat", "shaam", "sham"],
  },
  food: {
    before: ["before food", "before eating", "before meal", "before meals", "khane se pehle", "khane se pahle", "khana khane se pehle"],
    after: ["after food", "after eating", "after meal", "after meals", "khane ke baad", "khana khane ke baad", "khana khake", "khana kha ke"],
    empty_stomach: ["empty stomach", "khali pet", "khaali pet", "bhookhe pet"],
  },
  counts: {
    1: ["once", "one time", "ek baar"],
    2: ["twice", "two times", "do baar", "2 times", "2 baar"],
    3: ["thrice", "three times", "teen baar", "3 times", "3 baar"],
  },
};

const BY_LANG: Record<Lang, Keywords> = {
  en: { times: { morning: [], afternoon: [], night: [] }, food: { before: [], after: [], empty_stomach: [] }, counts: { 1: [], 2: [], 3: [] } },
  hi: {
    times: {
      morning: ["सुबह", "सवेरे", "नाश्ते", "मॉर्निंग"],
      afternoon: ["दोपहर", "लंच"],
      night: ["रात", "शाम", "सोने से पहले", "नाइट"],
    },
    food: {
      before: ["खाने से पहले", "खाना खाने से पहले", "खाने के पहले"],
      after: ["खाने के बाद", "खाना खाने के बाद", "खाना खाकर", "खाना खा के", "खाने के बाद में"],
      empty_stomach: ["खाली पेट", "भूखे पेट"],
    },
    counts: { 1: ["एक बार"], 2: ["दो बार", "2 बार"], 3: ["तीन बार", "3 बार"] },
  },
  ta: {
    times: {
      morning: ["காலை", "காலையில்"],
      afternoon: ["மதியம்", "மத்தியானம்"],
      night: ["இரவு", "இரவில்", "ராத்திரி", "மாலை"],
    },
    food: {
      before: ["சாப்பிடுவதற்கு முன்", "சாப்பாட்டுக்கு முன்", "சாப்பிடும் முன்"],
      after: ["சாப்பிட்ட பிறகு", "சாப்பாட்டுக்கு பிறகு", "சாப்பிட்ட பின்", "சாப்பிட்டு"],
      empty_stomach: ["வெறும் வயிற்றில்", "வெறும் வயிறு"],
    },
    counts: { 1: ["ஒரு முறை", "ஒருமுறை"], 2: ["இரண்டு முறை", "இரண்டுமுறை"], 3: ["மூன்று முறை", "மூன்றுமுறை"] },
  },
  bn: {
    times: {
      morning: ["সকাল", "সকালে"],
      afternoon: ["দুপুর", "দুপুরে"],
      night: ["রাত", "রাতে", "সন্ধ্যা", "সন্ধ্যায়"],
    },
    food: {
      before: ["খাওয়ার আগে", "খাবার আগে", "খাওয়ার আগেই"],
      after: ["খাওয়ার পরে", "খাবার পরে", "খাওয়ার পর", "খেয়ে"],
      empty_stomach: ["খালি পেটে", "খালি পেট"],
    },
    counts: { 1: ["একবার", "এক বার"], 2: ["দুবার", "দু বার", "দুই বার"], 3: ["তিনবার", "তিন বার"] },
  },
};

function contains(text: string, word: string): boolean {
  if (/^[\x00-\x7F]+$/.test(word)) return ` ${text} `.includes(` ${word} `); // Roman: whole words
  return text.includes(word); // Indic scripts: substring (no reliable word boundaries)
}

export interface Answer {
  times: TimeSlot[];
  food: Food | null;
  understood: boolean;
}

export function parseAnswer(raw: string, lang: Lang): Answer {
  const text = raw
    .toLowerCase()
    .replace(/[.,!?।|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const kw = [COMMON, BY_LANG[lang], ...(lang === "hi" ? [] : [BY_LANG.hi])];
  const times = new Set<TimeSlot>();
  const foods = new Set<Exclude<Food, "any">>();
  let count: number | null = null;

  for (const k of kw) {
    // Food phrases first; "sone se pehle" (before sleep) must not count as "before food".
    for (const [food, words] of Object.entries(k.food) as [Exclude<Food, "any">, string[]][]) {
      if (words.some((w) => contains(text, w))) foods.add(food);
    }
    for (const slot of TIME_ORDER) if (k.times[slot].some((w) => contains(text, w))) times.add(slot);
    for (const n of [1, 2, 3] as const) if (k.counts[n].some((w) => contains(text, w))) count = n;
  }
  if (!times.size && count) {
    (count === 1 ? ["morning"] : count === 2 ? ["morning", "night"] : TIME_ORDER).forEach((t) => times.add(t as TimeSlot));
  }
  const food = foods.size === 1 ? [...foods][0] : null; // two different food answers = unclear food
  return { times: TIME_ORDER.filter((t) => times.has(t)), food, understood: times.size > 0 || foods.size > 0 };
}

export type Verdict = "correct" | "partial" | "wrong" | "unclear";

export interface Comparison {
  verdict: Verdict;
  timesOk: boolean;
  foodOk: boolean;
  /** Per slot: expected vs answered. */
  slots: { slot: TimeSlot; expected: boolean; answered: boolean }[];
  foodChecked: boolean;
}

export function compareAnswer(med: Medicine, a: Answer): Comparison {
  const slots = TIME_ORDER.map((slot) => ({ slot, expected: med.times.includes(slot), answered: a.times.includes(slot) }));
  const timesOk = slots.every((s) => s.expected === s.answered);
  const foodChecked = med.food != null && med.food !== "any";
  const foodOk = !foodChecked || a.food === med.food;
  if (!a.understood) return { verdict: "unclear", timesOk: false, foodOk: false, slots, foodChecked };
  const anyRight = slots.some((s) => s.expected && s.answered) || (foodChecked && foodOk);
  const verdict: Verdict = timesOk && foodOk ? "correct" : anyRight ? "partial" : "wrong";
  return { verdict, timesOk, foodOk, slots, foodChecked };
}
