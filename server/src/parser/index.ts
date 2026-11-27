import { extractFollowUp, extractTests } from "./extras";
import { isKeyword } from "./lexicon";
import { findMentions } from "./medicines";
import { normalizeTranscript, splitSentences } from "./normalize";
import { hasDosageCue } from "./segment";
import { buildMedicine, titleCase } from "./build";
import type { FollowUp, LabTest, Medicine, ParseResult } from "./types";
import { Work } from "./work";

export * from "./types";
export { validateMedicine, withFlags, isConfirmable } from "./validate";
export { normalizeTranscript } from "./normalize";
export { applyCorrection } from "./correct";
export { buildMedicine, newId } from "./build";

/** Sentences with dosage words but no known medicine: keep the unknown name, flag it. */
function unknownMedicine(tokens: string[], unparsed: string[]): Medicine | null {
  const text = tokens.join(" ");
  if (!hasDosageCue(text)) return null;
  const start = tokens.findIndex((t) => !isKeyword(t) && /^[a-z][a-z0-9]*$/.test(t));
  if (start < 0) return null;
  let end = start + 1;
  while (end < tokens.length && end - start < 3 && !isKeyword(tokens[end]) && /^[a-z]/.test(tokens[end])) end++;
  const name = titleCase(tokens.slice(start, end).join(" "));
  return buildMedicine(name, null, tokens.slice(0, start).join(" "), tokens.slice(end).join(" "), unparsed);
}

function meaningful(text: string): boolean {
  return text.split(" ").some((t) => t.length > 1 && !isKeyword(t));
}

/** Rule-based extraction: transcript (Roman, Devanagari or mixed) → structured prescription. */
export function parsePrescription(transcript: string): ParseResult {
  const normalized = normalizeTranscript(transcript);
  const medicines: Medicine[] = [];
  const tests: LabTest[] = [];
  const unparsed: string[] = [];
  let followUp: FollowUp | null = null;

  for (const sentence of splitSentences(normalized)) {
    const w = new Work(sentence);
    for (const t of extractTests(w)) if (!tests.some((x) => x.name === t.name)) tests.push(t);
    followUp = extractFollowUp(w) ?? followUp;
    const rest = w.rest();
    if (!rest) continue;

    const tokens = rest.split(" ");
    const mentions = findMentions(tokens);
    if (!mentions.length) {
      const unk = unknownMedicine(tokens, unparsed);
      if (unk) medicines.push(unk);
      else if (meaningful(rest)) unparsed.push(rest);
      continue;
    }
    mentions.forEach((mn, idx) => {
      const prefix = idx === 0 ? tokens.slice(0, mn.start).join(" ") : "";
      const end = idx + 1 < mentions.length ? mentions[idx + 1].start : tokens.length;
      const after = tokens.slice(mn.end, end).join(" ");
      const name = mn.exact ? mn.entry.name : titleCase(mn.heard);
      medicines.push(buildMedicine(name, mn.entry, prefix, after, unparsed));
    });
  }

  return { medicines, tests, followUp, unparsed, normalized };
}
