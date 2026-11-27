import { devanagariToRoman } from "./devanagari";
import { normalizeNumbers } from "./numbers";
import { devanagariMedicinePairs } from "./medicines";

/**
 * Turns a raw transcript (Roman Hinglish, Devanagari, or mixed) into a lowercase,
 * space-separated Roman string. Sentence breaks become " | ".
 */
export function normalizeTranscript(raw: string): string {
  let s = (raw || "").normalize("NFC");
  s = devanagariToRoman(s, devanagariMedicinePairs());
  s = s.toLowerCase();

  // Dotted abbreviations: b.d. / t.d.s. / o.d. / h.s.
  s = s
    .replace(/\bb\.\s?i?\.?\s?d\b\.?/g, " bd ")
    .replace(/\bt\.\s?d\.\s?s\b\.?/g, " tds ")
    .replace(/\bt\.\s?i\.\s?d\b\.?/g, " tid ")
    .replace(/\bq\.\s?i\.\s?d\b\.?/g, " qid ")
    .replace(/\bo\.\s?d\b\.?/g, " od ")
    .replace(/\bh\.\s?s\b\.?/g, " hs ");

  // Indian "1-0-1" schedule notation (morning-afternoon-night).
  s = s.replace(/(?<![\d.])(\d(?:\.5)?|½)\s*-\s*(\d(?:\.5)?|½)\s*-\s*(\d(?:\.5)?|½)(?![\d-])/g, (_m, a, b, c) => {
    const f = (x: string) => (x === "½" ? "0.5" : x).replace(".", "p");
    return ` sched_${f(a)}_${f(b)}_${f(c)} `;
  });

  s = s.replace(/\bx\s*-?\s*rays?\b/g, " xray ");
  s = s.replace(/(\d),(\d{3})\b/g, "$1$2"); // 60,000 → 60000
  s = s.replace(/(\d+)\s*k\b/g, (_m, n) => String(Number(n) * 1000)); // 60k → 60000
  s = s.replace(/(\d)(mg|mcg|gm|g|ml|iu)\b/g, "$1 $2"); // 500mg → 500 mg
  s = s.replace(/\b(vitamin|vit)\s*-?\s*(d3|d|c|b12)\b/g, "$1 $2");

  // Sentence breaks (but keep decimal points such as 2.5).
  s = s.replace(/\.(?!\d)|[;!?\n\r]/g, " | ");
  s = s.replace(/[^a-z0-9.|_\s]/g, " ");

  const tokens = s.split(/\s+/).filter(Boolean);
  const numbered = normalizeNumbers(tokens);
  return numbered.join(" ").replace(/(\|\s*)+/g, "| ").trim().replace(/^\|\s*|\s*\|$/g, "").trim();
}

export function splitSentences(normalized: string): string[] {
  return normalized
    .split("|")
    .map((x) => x.trim())
    .filter(Boolean);
}
