export type TimeSlot = "morning" | "afternoon" | "night";
export type Food = "after" | "before" | "empty_stomach" | "any";

export const TIME_ORDER: TimeSlot[] = ["morning", "afternoon", "night"];

export type FlagField = "name" | "strength" | "qty" | "times" | "food" | "days" | "dose";

export type FlagCode =
  | "name_missing"
  | "fuzzy_match"
  | "not_in_list"
  | "strength_missing"
  | "strength_unusual"
  | "dose_high"
  | "qty_assumed"
  | "times_missing"
  | "times_conflict"
  | "times_four"
  | "as_needed"
  | "food_missing"
  | "days_missing";

export interface Flag {
  field: FlagField;
  code: FlagCode;
  message: string;
  /** Blocking flags keep the Confirm button disabled. */
  blocking: boolean;
  suggestion?: string;
}

export interface Medicine {
  id: string;
  name: string;
  strength: number | null;
  unit: string | null;
  qty: number | null;
  form: string | null;
  times: TimeSlot[];
  /** null = the doctor did not say; shown as a flag, treated as "any" on the slip. */
  food: Food | null;
  days: number | null;
  rawText: string;
  flags: Flag[];
  /** True when the doctor answered "No" to "Did you mean ...?" and wants to keep the name as heard. */
  nameConfirmed?: boolean;
  /** Set by the parser when the quantity was not said and 1 was assumed. */
  qtyAssumed?: boolean;
  /** Frequency count heard ("BD" = 2) — used to detect conflicts with explicit time words. */
  freqCount?: number | null;
  asNeeded?: boolean;
}

export interface LabTest {
  name: string;
  note: string;
}

export interface FollowUp {
  inDays: number;
}

export interface ParseResult {
  medicines: Medicine[];
  tests: LabTest[];
  followUp: FollowUp | null;
  unparsed: string[];
  /** The transcript after normalisation (Devanagari → Roman, number words → digits). */
  normalized: string;
}

export interface MedicineEntry {
  name: string;
  aliases: string[];
  devanagari: string[];
  unit: string | null;
  form: string;
  strengths: number[];
  reviewAbove: number | null;
}
