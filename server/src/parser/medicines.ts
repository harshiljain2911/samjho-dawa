import fs from "fs";
import path from "path";
import { DATA_DIR } from "../paths";
import { fuzzyThreshold, levenshtein, phoneticKey } from "./fuzzy";
import { isKeyword } from "./lexicon";
import type { MedicineEntry } from "./types";

interface Variant {
  entry: MedicineEntry;
  text: string; // lowercase
  words: number;
  key: string;
}

let DB: MedicineEntry[] | null = null;
let VARIANTS: Variant[] = [];

export function loadMedicines(): MedicineEntry[] {
  if (DB) return DB;
  const file = path.join(DATA_DIR, "medicines.json");
  const json = JSON.parse(fs.readFileSync(file, "utf8")) as { medicines: MedicineEntry[] };
  DB = json.medicines;
  VARIANTS = [];
  for (const entry of DB) {
    for (const v of [entry.name, ...entry.aliases]) {
      const text = v.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
      VARIANTS.push({ entry, text, words: text.split(" ").length, key: phoneticKey(text) });
    }
  }
  return DB;
}

export function devanagariMedicinePairs(): [string, string][] {
  return loadMedicines().flatMap((m) => m.devanagari.map((d) => [d, m.name.toLowerCase()] as [string, string]));
}

/** Exact (case-insensitive) lookup by name or alias. */
export function findExact(name: string): MedicineEntry | null {
  loadMedicines();
  const t = name.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  return VARIANTS.find((v) => v.text === t)?.entry ?? null;
}

/** Best fuzzy suggestion for a heard name, or null when nothing is close enough. */
export function findFuzzy(name: string): { entry: MedicineEntry; distance: number } | null {
  loadMedicines();
  const t = name.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  if (!t) return null;
  const key = phoneticKey(t);
  const words = t.split(" ").length;
  let best: { entry: MedicineEntry; distance: number } | null = null;
  for (const v of VARIANTS) {
    if (v.words !== words) continue;
    if (v.key[0] !== key[0]) continue;
    const limit = fuzzyThreshold(Math.min(v.key.length, key.length));
    const d = levenshtein(key, v.key);
    if (d <= limit && (!best || d < best.distance)) best = { entry: v.entry, distance: d };
  }
  return best;
}

export interface Mention {
  start: number; // token index
  end: number; // exclusive
  heard: string;
  entry: MedicineEntry;
  exact: boolean;
}

/**
 * Finds medicine names in a token list. Longest match wins (so "amoxicillin clavulanate"
 * beats "amoxicillin"). Exact matches are preferred; otherwise a fuzzy match is returned
 * with exact=false so the UI can ask "Did you mean ...?".
 */
export function findMentions(tokens: string[]): Mention[] {
  loadMedicines();
  const out: Mention[] = [];
  let i = 0;
  while (i < tokens.length) {
    let found: Mention | null = null;
    for (let n = Math.min(4, tokens.length - i); n >= 1 && !found; n--) {
      const slice = tokens.slice(i, i + n);
      if (slice.some((t) => t === "|")) continue;
      const phrase = slice.join(" ");
      const exact = VARIANTS.find((v) => v.words === n && v.text === phrase);
      if (exact) {
        found = { start: i, end: i + n, heard: phrase, entry: exact.entry, exact: true };
      }
    }
    if (!found) {
      for (let n = Math.min(3, tokens.length - i); n >= 1 && !found; n--) {
        const slice = tokens.slice(i, i + n);
        if (slice.some((t) => isKeyword(t))) continue;
        const phrase = slice.join(" ");
        if (phrase.replace(/ /g, "").length < 5) continue;
        const fz = findFuzzy(phrase);
        if (fz) found = { start: i, end: i + n, heard: phrase, entry: fz.entry, exact: false };
      }
    }
    if (found) {
      out.push(found);
      i = found.end;
    } else {
      i++;
    }
  }
  return out;
}
