import { parseSegment } from "./segment";
import type { Medicine, MedicineEntry } from "./types";
import { withFlags } from "./validate";

let counter = 0;
export function newId(): string {
  counter = (counter + 1) % 1e6;
  return `m${Date.now().toString(36)}${counter.toString(36)}`;
}

export function titleCase(s: string): string {
  return s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

/** Builds one medicine row from the words after its name (plus any words before it). */
export function buildMedicine(
  name: string,
  entry: MedicineEntry | null,
  prefix: string,
  after: string,
  unparsed: string[],
): Medicine {
  const f = parseSegment(after, prefix, entry?.unit ?? null);
  const med: Medicine = {
    id: newId(),
    name,
    strength: f.strength,
    unit: f.strength != null ? f.unit ?? entry?.unit ?? null : entry?.unit ?? null,
    qty: f.qty ?? 1,
    qtyAssumed: f.qty == null,
    form: f.form ?? entry?.form ?? null,
    times: f.times,
    food: f.food,
    days: f.days,
    rawText: [prefix, name.toLowerCase(), after].filter(Boolean).join(" ").trim(),
    flags: [],
    freqCount: f.freqCount,
    asNeeded: f.asNeeded,
  };
  if (f.leftovers) unparsed.push(`${name}: "${f.leftovers}"`);
  return withFlags(med);
}

