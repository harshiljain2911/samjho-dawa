import { extractFollowUp } from "./extras";
import { buildMedicine } from "./build";
import { findExact, findFuzzy, findMentions } from "./medicines";
import { normalizeTranscript } from "./normalize";
import { parseSegment } from "./segment";
import type { FollowUp, LabTest, Medicine } from "./types";
import { withFlags } from "./validate";
import { Work } from "./work";

export interface Prescription {
  medicines: Medicine[];
  tests: LabTest[];
  followUp: FollowUp | null;
}

export interface CorrectionResult {
  ok: boolean;
  message: string;
  prescription: Prescription;
  changedId: string | null;
}

const COMMAND_WORDS =
  /\b(?:change|make|set|update|correct|badlo|badal\s+do|badal|kar\s+do|kardo|karo|instead|ki\s+jagah|to|into|should\s+be|hona\s+chahiye|chahiye|it|the|for|please|nahi|not)\b/g;

function canonical(name: string): string {
  const exact = findExact(name);
  if (exact) return exact.name.toLowerCase();
  const fz = findFuzzy(name);
  return (fz ? fz.entry.name : name).toLowerCase();
}

const TIME_LABEL = { morning: "morning", afternoon: "afternoon", night: "night" } as const;

/**
 * Applies a spoken/typed correction such as "pantoprazole saat din",
 * "change pantoprazole to 7 days", "remove cetirizine" or "follow up 10 din baad dikhana".
 * Only fields that were actually said are changed; everything is re-validated.
 */
export function applyCorrection(p: Prescription, text: string): CorrectionResult {
  const normalized = normalizeTranscript(text).replace(/\|/g, " ");
  const medicines = p.medicines.map((m) => ({ ...m }));
  let followUp = p.followUp;

  const w = new Work(normalized);
  const fu = extractFollowUp(w);
  if (fu) followUp = fu;

  const isRemove = /\b(remove|delete|hatao|hata\s+do|hata|cancel|nikal\s+do|nikalo)\b/.test(normalized);
  const cleaned = w
    .rest()
    .replace(/\b(remove|delete|hatao|hata\s+do|hata|cancel|nikal\s+do|nikalo|add|aur\s+add)\b/g, " ")
    .replace(COMMAND_WORDS, " ")
    .replace(/\s+/g, " ")
    .trim();
  const tokens = cleaned ? cleaned.split(" ") : [];
  const mentions = findMentions(tokens);

  if (!mentions.length) {
    if (fu) return { ok: true, message: `Follow-up set to ${fu.inDays} days`, prescription: { ...p, medicines, followUp }, changedId: null };
    if (medicines.length !== 1 || !tokens.length) {
      return { ok: false, message: 'Please say the medicine name too, e.g. "pantoprazole saat din"', prescription: p, changedId: null };
    }
  }

  const mn = mentions[0];
  const targetName = mn ? (mn.exact ? mn.entry.name : mn.heard) : medicines[0].name;
  const idx = mn
    ? medicines.findIndex((m) => canonical(m.name) === mn.entry.name.toLowerCase() || m.name.toLowerCase() === mn.heard)
    : 0;

  if (isRemove) {
    if (idx < 0) return { ok: false, message: `${targetName} is not in the table`, prescription: p, changedId: null };
    const [removed] = medicines.splice(idx, 1);
    return { ok: true, message: `Removed ${removed.name}`, prescription: { ...p, medicines, followUp }, changedId: removed.id };
  }

  const after = mn ? tokens.slice(mn.end).join(" ") : tokens.join(" ");
  const prefix = mn ? tokens.slice(0, mn.start).join(" ") : "";

  if (idx < 0) {
    const unparsed: string[] = [];
    const added = buildMedicine(targetName, mn.entry, prefix, after, unparsed);
    medicines.push(added);
    return { ok: true, message: `Added ${added.name}`, prescription: { ...p, medicines, followUp }, changedId: added.id };
  }

  const row = medicines[idx];
  const f = parseSegment(after, prefix, row.unit);
  const changes: string[] = [];
  if (f.strength != null) {
    row.strength = f.strength;
    row.unit = f.unit ?? row.unit;
    changes.push(`strength ${f.strength}${row.unit ? " " + row.unit : ""}`);
  }
  if (f.qty != null) {
    row.qty = f.qty;
    row.qtyAssumed = false;
    changes.push(`quantity ${f.qty}`);
  }
  if (f.form) row.form = f.form;
  if (f.times.length) {
    row.times = f.times;
    row.freqCount = f.freqCount;
    row.asNeeded = false;
    changes.push(`timing ${f.times.map((t) => TIME_LABEL[t]).join(" + ")}`);
  }
  if (f.food) {
    row.food = f.food;
    changes.push(`food ${f.food.replace("_", " ")}`);
  }
  if (f.days != null) {
    row.days = f.days;
    changes.push(`${f.days} days`);
  }

  if (!changes.length) {
    if (fu) return { ok: true, message: `Follow-up set to ${fu.inDays} days`, prescription: { ...p, medicines, followUp }, changedId: null };
    return { ok: false, message: `I found ${row.name} but not what to change. Try "${row.name} 7 din"`, prescription: p, changedId: null };
  }
  medicines[idx] = withFlags(row);
  return {
    ok: true,
    message: `Updated ${row.name}: ${changes.join(", ")}`,
    prescription: { ...p, medicines, followUp },
    changedId: row.id,
  };
}
