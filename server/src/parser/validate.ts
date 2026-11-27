import { findExact, findFuzzy } from "./medicines";
import type { Flag, Medicine } from "./types";

function toEntryUnit(value: number, unit: string | null, entryUnit: string | null): number | null {
  if (!unit || !entryUnit || unit.toLowerCase() === entryUnit.toLowerCase()) return value;
  if (unit === "g" && entryUnit === "mg") return value * 1000;
  if (unit === "mg" && entryUnit === "mcg") return value * 1000;
  return null;
}

const COUNTABLE = new Set(["tablet", "capsule", "sachet", null]);

/**
 * Recomputes every flag for a medicine row from its current values. Used after parsing,
 * after AI extraction and after each manual edit, so flags never go stale.
 * Flags are warnings shown in orange; "blocking" ones keep Confirm disabled.
 */
export function validateMedicine(m: Medicine): Flag[] {
  const flags: Flag[] = [];
  const name = (m.name || "").trim();
  const entry = name ? findExact(name) : null;

  if (!name) {
    flags.push({ field: "name", code: "name_missing", message: "Medicine name missing", blocking: true });
  } else if (!entry) {
    const fz = findFuzzy(name);
    if (fz && !m.nameConfirmed) {
      flags.push({
        field: "name",
        code: "fuzzy_match",
        message: `Did you mean ${fz.entry.name}?`,
        suggestion: fz.entry.name,
        blocking: true,
      });
    } else {
      flags.push({ field: "name", code: "not_in_list", message: "Not in our medicine list, please double-check the name", blocking: false });
    }
  }

  if (entry && entry.strengths.length) {
    if (m.strength == null) {
      flags.push({ field: "strength", code: "strength_missing", message: `Strength not said (usual: ${entry.strengths.join(", ")} ${entry.unit ?? ""})`.trim(), blocking: false });
    } else {
      const s = toEntryUnit(m.strength, m.unit, entry.unit);
      if (s === null || !entry.strengths.includes(s)) {
        flags.push({ field: "strength", code: "strength_unusual", message: `Unusual strength. Usual: ${entry.strengths.join(", ")} ${entry.unit ?? ""}`.trim(), blocking: false });
      }
    }
  }

  if (entry && entry.reviewAbove && m.strength != null && m.qty != null && m.times.length && COUNTABLE.has(m.form)) {
    const s = toEntryUnit(m.strength, m.unit, entry.unit);
    if (s !== null) {
      const daily = s * m.qty * m.times.length;
      if (daily > entry.reviewAbove) {
        flags.push({ field: "dose", code: "dose_high", message: `Daily total ${daily} ${entry.unit} is above ${entry.reviewAbove} ${entry.unit}, please review`, blocking: false });
      }
    }
  }

  if (m.qty == null || m.qty <= 0) {
    flags.push({ field: "qty", code: "qty_assumed", message: "Quantity missing", blocking: true });
  } else if (m.qtyAssumed) {
    flags.push({ field: "qty", code: "qty_assumed", message: "Quantity not said, assumed 1. Please check", blocking: false });
  }

  if (!m.times.length) {
    flags.push({
      field: "times",
      code: m.asNeeded ? "as_needed" : "times_missing",
      message: m.asNeeded ? "Said 'as needed' (SOS). Please set when to take it" : "Timing missing (morning / afternoon / night)",
      blocking: true,
    });
  } else if (m.freqCount === 4) {
    flags.push({ field: "times", code: "times_four", message: "4 times a day heard, but the slip shows 3 slots. Please check", blocking: false });
  } else if (m.freqCount && m.freqCount !== m.times.length) {
    flags.push({ field: "times", code: "times_conflict", message: `Heard ${m.freqCount} time(s) a day but ${m.times.length} timing(s). Please check`, blocking: false });
  }

  if (m.food == null) {
    flags.push({ field: "food", code: "food_missing", message: "Food instruction not said (before / after food / empty stomach)", blocking: false });
  }

  if (m.days == null || !(m.days > 0)) {
    flags.push({ field: "days", code: "days_missing", message: "Number of days missing", blocking: true });
  }

  return flags;
}

export function withFlags(m: Medicine): Medicine {
  return { ...m, flags: validateMedicine(m) };
}

export function isConfirmable(meds: Medicine[]): boolean {
  return meds.length > 0 && meds.every((m) => validateMedicine(m).every((f) => !f.blocking));
}
