import { FILLER, FORM_WORDS, STRENGTH_UNITS } from "./lexicon";
import { timesFromCount } from "./numbers";
import { TIME_ORDER, type Food, type TimeSlot } from "./types";
import { Work } from "./work";

export interface SegmentFields {
  strength: number | null;
  unit: string | null;
  qty: number | null;
  form: string | null;
  times: TimeSlot[];
  freqCount: number | null;
  asNeeded: boolean;
  food: Food | null;
  days: number | null;
  leftovers: string;
}

const NUM = String.raw`(\d+(?:\.\d+)?)`;
const FORM_ALT = Object.keys(FORM_WORDS).sort((a, b) => b.length - a.length).join("|");
const FOOD_WORDS = "khane|khana|khaane|khaana|bhojan|nashte|nashta|breakfast|lunch|dinner|food|meals?|eating";
const NOT_STRENGTH_NEXT = new Set([
  ...Object.keys(FORM_WORDS), "din", "dino", "dinon", "day", "days", "baar", "bar", "times", "time", "dafa",
  "hafte", "hafta", "week", "weeks", "mahina", "mahine", "month", "months",
]);

const FOOD_TIME: Record<string, TimeSlot> = {
  nashte: "morning", nashta: "morning", breakfast: "morning", lunch: "afternoon", dinner: "night",
};

/** Patient-facing schedules: which slots each time word maps to. */
const TIME_PATTERNS: [RegExp, TimeSlot][] = [
  [/\bsone\s*(?:se|ke)?\s*(?:pehle|pahle|phele)\b|\bbed\s*time\b|\bbedtime\b|\bat\s+bed\b/, "night"],
  [/\b(?:subah|subha|subeh|savere|savera|morning|breakfast|nashta|nashte)\b/, "morning"],
  [/\b(?:dopahar|dopehar|dophar|dupahar|afternoon|noon|lunch)\b/, "afternoon"],
  [/\b(?:shaam|sham|raat|rat|night|evening|dinner)\b/, "night"],
];

function addTime(set: Set<TimeSlot>, t: TimeSlot) {
  set.add(t);
}

function ordered(set: Set<TimeSlot>): TimeSlot[] {
  return TIME_ORDER.filter((t) => set.has(t));
}

/** Reads strength straight after the medicine name: "paracetamol 500", "pantoprazole 40 mg". */
function readStrength(after: string, defaultUnit: string | null): { strength: number | null; unit: string | null; rest: string } {
  const toks = after.split(" ").filter(Boolean);
  if (toks.length && /^\d+(\.\d+)?$/.test(toks[0])) {
    const next = toks[1];
    if (next && next in STRENGTH_UNITS) {
      return convert(parseFloat(toks[0]), STRENGTH_UNITS[next], defaultUnit, toks.slice(2).join(" "));
    }
    // "650 din mein teen baar": "din mein" starts a frequency phrase, so 650 is still a strength.
    const freqPhrase = (next === "din" || next === "day") && /^(mein|me|main|mai|ka|ki|bhar)$/.test(toks[2] ?? "");
    if (!next || freqPhrase || !NOT_STRENGTH_NEXT.has(next)) {
      return { strength: parseFloat(toks[0]), unit: defaultUnit, rest: toks.slice(1).join(" ") };
    }
  }
  // "... ek tablet 500 mg" — strength stated later with an explicit unit.
  const m = new RegExp(String.raw`(?:^|\s)${NUM}\s+(mg|mcg|microgram|gm|g|iu)\b`).exec(after);
  if (m) {
    const rest = (after.slice(0, m.index) + " " + after.slice(m.index + m[0].length)).trim();
    return convert(parseFloat(m[1]), STRENGTH_UNITS[m[2]], defaultUnit, rest);
  }
  return { strength: null, unit: defaultUnit, rest: after };
}

function convert(value: number, unit: string, defaultUnit: string | null, rest: string) {
  if (unit === "g" && defaultUnit === "mg") return { strength: value * 1000, unit: "mg", rest };
  return { strength: value, unit, rest };
}

export function parseSegment(after: string, prefix = "", defaultUnit: string | null = null): SegmentFields {
  const st = readStrength(after, defaultUnit);
  const w = new Work(`${prefix} ${st.rest}`);
  const times = new Set<TimeSlot>();
  let freqCount: number | null = null;
  let qty: number | null = null;
  let form: string | null = null;
  let food: Food | null = null;
  let days: number | null = null;
  let asNeeded = false;

  // 1-0-1 style schedules
  const sched = w.take(/\bsched_(\w+?)_(\w+?)_(\w+?)\b/);
  if (sched) {
    const vals = [sched[1], sched[2], sched[3]].map((v) => parseFloat(v.replace("p", ".")));
    vals.forEach((v, i) => v > 0 && addTime(times, TIME_ORDER[i]));
    freqCount = vals.filter((v) => v > 0).length;
    qty = Math.max(...vals);
  }

  // As needed / SOS
  if (
    w.take(/\b(?:sos|prn|as\s+needed|if\s+needed|when\s+needed|(?:jab|agar)?\s*(?:zarurat|jarurat|zaroorat)\s*(?:ho|pade|padne\s+par)?(?:\s+to)?|(?:jab|agar)?\s*(?:dard|bukhar|fever|pain)\s+(?:ho|hone\s+par|hone\s+pe)(?:\s+to)?)\b/)
  ) {
    asNeeded = true;
  }

  // Frequency
  const every = w.take(/\b(?:har|every)\s*(\d+)\s*(?:ghante|ghanta|hours?|hrs?)\b/);
  if (every) freqCount = Math.min(4, Math.max(1, Math.round(24 / parseFloat(every[1]))));
  const f1 = w.take(/\b(?:din|roz|rozana|daily|day)\s*(?:mein|me|main|mai|ka|ki|bhar)?\s*(\d)\s*(?:baar|bar|times?|dafa)\b/);
  const f2 = f1 ? null : w.take(/\b(\d)\s*(?:baar|bar|times?|dafa)\s*(?:a|per|1)?\s*(?:din|day|daily|roz)?\b/);
  const f3 = w.take(/\b(once|twice|thrice)\s*(?:a|per|1)?\s*(?:day|daily|din)?\b/);
  if (f1 || f2) freqCount = parseInt((f1 || f2)![1], 10);
  if (f3) freqCount = { once: 1, twice: 2, thrice: 3 }[f3[1] as "once" | "twice" | "thrice"];
  const abbr = w.take(/\b(od|bd|bid|tds|tid|qid|qds|hs)\b/);
  if (abbr) {
    const a = abbr[1];
    if (a === "hs") addTime(times, "night");
    else freqCount = a === "od" ? 1 : a === "bd" || a === "bid" ? 2 : a === "tds" || a === "tid" ? 3 : 4;
  }

  // Food
  const after1 = w.take(new RegExp(String.raw`\b(${FOOD_WORDS})\s*(?:ke|k|ki)?\s*(?:baad|bad|saath|sath)\b`));
  const after2 = after1 ? null : w.take(new RegExp(String.raw`\b(?:after|with)\s*(${FOOD_WORDS}|khana|khane)\b`));
  const before1 = w.take(new RegExp(String.raw`\b(${FOOD_WORDS})\s*(?:se|ke|k)?\s*(?:pehle|pahle|pehele|phele)\b`));
  const before2 = before1 ? null : w.take(new RegExp(String.raw`\bbefore\s*(${FOOD_WORDS}|khana|khane)\b`));
  const empty = w.take(/\b(?:khali|khaali|bhukhe|bhookhe)\s*pet\b|\bempty\s*stomach\b|\bfasting\b/);
  const any = w.take(/\b(?:kabhi\s*bhi|any\s*time|anytime|with\s+or\s+without\s+food)\b/);
  const afterHit = after1 || after2;
  const beforeHit = before1 || before2;
  if (empty) food = "empty_stomach";
  else if (beforeHit) food = "before";
  else if (afterHit) food = "after";
  else if (any) food = "any";
  for (const hit of [afterHit, beforeHit]) {
    const word = hit?.[1];
    if (word && FOOD_TIME[word]) addTime(times, FOOD_TIME[word]);
  }

  // Time words
  for (const [re, slot] of TIME_PATTERNS) {
    if (w.takeAll(re).length) addTime(times, slot);
  }

  // Duration
  const d1 = w.take(new RegExp(String.raw`\b${NUM}\s*(?:din|dino|dinon|days?)\b`));
  const d2 = d1 ? null : w.take(new RegExp(String.raw`(?:\b${NUM}\s*)?\b(?:hafta|hafte|hafton|haftay|weeks?)\b`));
  const d3 = d1 || d2 ? null : w.take(new RegExp(String.raw`(?:\b${NUM}\s*)?\b(?:mahina|mahine|mahino|months?)\b`));
  if (d1) days = parseFloat(d1[1]);
  else if (d2) days = 7 * (d2[1] ? parseFloat(d2[1]) : 1);
  else if (d3) days = 30 * (d3[1] ? parseFloat(d3[1]) : 1);

  // Quantity + form
  const qf = w.take(new RegExp(String.raw`\b${NUM}\s*(${FORM_ALT})\b`));
  if (qf) {
    qty = parseFloat(qf[1]);
    form = FORM_WORDS[qf[2]];
  } else {
    const fo = w.take(new RegExp(String.raw`\b(${FORM_ALT})\b`));
    if (fo) form = FORM_WORDS[fo[1]];
    // "cetirizine 10 ek raat ko" — a lone small number left is the count.
    if (qty === null) {
      const lone = w.take(/(?:^|\s)(0\.5|1|2|3|4)(?=\s|$)/);
      if (lone) qty = parseFloat(lone[1]);
    }
  }

  if (!times.size && freqCount) timesFromCount(freqCount).forEach((t) => times.add(t));

  const leftovers = w
    .rest()
    .split(" ")
    .filter((t) => t && !FILLER.has(t))
    .join(" ");

  return {
    strength: st.strength,
    unit: st.unit,
    qty,
    form,
    times: ordered(times),
    freqCount,
    asNeeded,
    food,
    days,
    leftovers,
  };
}

/** True when a sentence looks like a dosage instruction even without a known medicine name. */
export function hasDosageCue(text: string): boolean {
  return (
    new RegExp(String.raw`\b(${FORM_ALT})\b`).test(text) ||
    /\b(od|bd|bid|tds|tid|hs|sos|twice|thrice|once|baar)\b/.test(text) ||
    /\b(subah|shaam|raat|dopahar|morning|night|afternoon)\b/.test(text) ||
    /\b\d+\s*(din|days?)\b/.test(text) ||
    /\bsched_/.test(text)
  );
}
