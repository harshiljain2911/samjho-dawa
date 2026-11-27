// Mirrors server/src/parser/types.ts (kept small and in sync by hand).
export type TimeSlot = "morning" | "afternoon" | "night";
export type Food = "after" | "before" | "empty_stomach" | "any";
export type Lang = "hi" | "en" | "ta" | "bn";

export const TIME_ORDER: TimeSlot[] = ["morning", "afternoon", "night"];

export interface Flag {
  field: "name" | "strength" | "qty" | "times" | "food" | "days" | "dose";
  code: string;
  message: string;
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
  food: Food | null;
  days: number | null;
  rawText: string;
  flags: Flag[];
  nameConfirmed?: boolean;
  qtyAssumed?: boolean;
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

export interface Extraction {
  medicines: Medicine[];
  tests: LabTest[];
  followUp: FollowUp | null;
  unparsed: string[];
  normalized: string;
  source: "rules" | "ai";
  warning?: string;
}

export interface SavedPrescription {
  id: string;
  createdAt: string;
  lang: Lang;
  medicines: Medicine[];
  tests: LabTest[];
  followUp: FollowUp | null;
}
