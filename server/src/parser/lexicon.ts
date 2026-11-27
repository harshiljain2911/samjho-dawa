// Shared word lists. Kept in one place so the medicine fuzzy-matcher never mistakes an
// instruction word ("pehle", "tablet") for a misspelt medicine name.

export const FORM_WORDS: Record<string, string> = {
  tablet: "tablet", tablets: "tablet", tab: "tablet", tabs: "tablet", goli: "tablet", goliyan: "tablet", golia: "tablet",
  capsule: "capsule", capsules: "capsule", cap: "capsule", caps: "capsule", kapsul: "capsule",
  spoon: "spoon", spoons: "spoon", chammach: "spoon", chamach: "spoon", teaspoon: "spoon", tsp: "spoon",
  ml: "ml", drop: "drop", drops: "drop", boond: "drop",
  puff: "puff", puffs: "puff", sachet: "sachet", sachets: "sachet", packet: "sachet", pudiya: "sachet",
};

export const STRENGTH_UNITS: Record<string, string> = {
  mg: "mg", milligram: "mg", milligrams: "mg", mcg: "mcg", microgram: "mcg", micrograms: "mcg",
  g: "g", gm: "g", gram: "g", grams: "g", iu: "IU", unit: "IU", units: "IU",
};

/** Words that carry no information on their own; leftovers made only of these are ignored. */
export const FILLER = new Set([
  "aur", "and", "ko", "ke", "ka", "ki", "k", "se", "mein", "me", "main", "mai", "lena", "le", "lo", "lijiye", "lein", "len",
  "take", "takes", "tak", "for", "of", "the", "a", "an", "then", "phir", "fir", "hai", "he", "hain", "karna", "karni",
  "de", "dena", "dijiye", "dedo", "wala", "wali", "per", "with", "each", "har", "roz", "rozana", "daily", "every",
  "sir", "ji", "haan", "ok", "okay", "please", "bhi", "ye", "yeh", "is", "it", "to", "also", "medicine", "dawa", "dawai",
  "doctor", "patient", "mg", "it's", "its", "at", "in", "on", "after", "before", "dose", "times", "time", "baar",
  "x", "into", "um", "uh", "hmm", "ab", "abhi", "chahiye", "liye", "lene", "khana", "khane", "start", "continue",
  "rakhna", "rakho", "karo", "do", "is", "are", "be", "was", "naam", "number", "next", "upar", "sath", "saath",
]);

/** Every instruction keyword the parser knows; never fuzzy-matched to a medicine. */
export const KEYWORDS = new Set([
  ...Object.keys(FORM_WORDS), ...Object.keys(STRENGTH_UNITS), ...FILLER,
  "subah", "subha", "subeh", "savere", "savera", "morning", "breakfast", "nashta", "nashte",
  "dopahar", "dopehar", "dophar", "dupahar", "afternoon", "noon", "lunch",
  "shaam", "sham", "raat", "rat", "night", "evening", "bedtime", "dinner", "sone", "sote",
  "khane", "khana", "khaane", "khaana", "bhojan", "food", "meal", "meals", "eating",
  "baad", "bad", "pehle", "pahle", "pehele", "phele", "khali", "khaali", "pet", "empty", "stomach", "fasting",
  "din", "dino", "dinon", "day", "days", "hafta", "hafte", "hafton", "week", "weeks", "mahina", "mahine", "month", "months",
  "twice", "thrice", "once", "bd", "bid", "tds", "tid", "od", "qid", "qds", "hs", "sos",
  "test", "tests", "blood", "sugar", "glucose", "urine", "peshab", "xray", "chest", "khoon", "khun", "jaanch", "janch",
  "dikhana", "dikhaana", "dikhao", "dikhaiye", "aana", "aaiye", "come", "back", "follow", "up", "review", "visit",
  "kal", "tomorrow", "parso", "agle", "agla", "change", "make", "badlo", "remove", "delete", "hatao", "add",
  "kabhi", "anytime", "needed", "zarurat", "jarurat", "pain", "dard", "bukhar", "fever",
]);

/** Normalised medicine-name prefixes we never accept as fuzzy matches (common words). */
export function isKeyword(tok: string): boolean {
  return KEYWORDS.has(tok) || /^\d/.test(tok) || tok.startsWith("sched");
}
