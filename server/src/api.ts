import { Router, type Request, type Response } from "express";
import { aiStatus, extractWithAI } from "./ai";
import {
  applyCorrection,
  isConfirmable,
  parsePrescription,
  withFlags,
  TIME_ORDER,
  type Food,
  type FollowUp,
  type LabTest,
  type Medicine,
  type TimeSlot,
} from "./parser";
import { getPrescription, savePrescription, type PatientLang } from "./store";

export const api = Router();

const LANGS: PatientLang[] = ["hi", "en", "ta", "bn"];
const FOODS: Food[] = ["after", "before", "empty_stomach", "any"];

function num(v: unknown): number | null {
  const n = typeof v === "string" ? parseFloat(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : null;
}

/** Never trust the client: coerce every row back into the Medicine shape before validating. */
export function sanitizeMedicine(raw: any, i = 0): Medicine {
  const times = Array.isArray(raw?.times) ? TIME_ORDER.filter((t) => raw.times.includes(t)) : [];
  return {
    id: typeof raw?.id === "string" && raw.id ? raw.id.slice(0, 40) : `row${i}`,
    name: String(raw?.name ?? "").slice(0, 80).trim(),
    strength: num(raw?.strength),
    unit: raw?.unit ? String(raw.unit).slice(0, 10) : null,
    qty: num(raw?.qty),
    form: raw?.form ? String(raw.form).slice(0, 20) : null,
    times: times as TimeSlot[],
    food: FOODS.includes(raw?.food) ? raw.food : null,
    days: num(raw?.days),
    rawText: String(raw?.rawText ?? "").slice(0, 500),
    flags: [],
    nameConfirmed: Boolean(raw?.nameConfirmed),
    qtyAssumed: Boolean(raw?.qtyAssumed),
    freqCount: num(raw?.freqCount),
    asNeeded: Boolean(raw?.asNeeded),
  };
}

function sanitizeTests(raw: any): LabTest[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 20)
    .map((t) => ({ name: String(t?.name ?? "").slice(0, 60).trim(), note: String(t?.note ?? "").slice(0, 120).trim() }))
    .filter((t) => t.name);
}

function sanitizeFollowUp(raw: any): FollowUp | null {
  const d = num(raw?.inDays);
  return d && d > 0 ? { inDays: d } : null;
}

function text(req: Request, field: string, max = 5000): string {
  const v = req.body?.[field];
  return typeof v === "string" ? v.slice(0, max) : "";
}

api.get("/config", (_req, res) => {
  res.json(aiStatus());
});

api.post("/extract", async (req: Request, res: Response) => {
  const transcript = text(req, "transcript");
  if (!transcript.trim()) return res.status(400).json({ error: "Transcript is empty" });
  if (req.body?.useAI && aiStatus().available) {
    try {
      const result = await extractWithAI(transcript);
      return res.json({ ...result, source: "ai" });
    } catch (e) {
      const result = parsePrescription(transcript);
      return res.json({ ...result, source: "rules", warning: `AI extraction failed (${(e as Error).message}); used the built-in parser instead.` });
    }
  }
  res.json({ ...parsePrescription(transcript), source: "rules" });
});

api.post("/validate", (req, res) => {
  const meds = Array.isArray(req.body?.medicines) ? req.body.medicines.slice(0, 30) : [];
  const medicines = meds.map((m: unknown, i: number) => withFlags(sanitizeMedicine(m, i)));
  res.json({ medicines, confirmable: isConfirmable(medicines) });
});

api.post("/correct", (req, res) => {
  const correction = text(req, "text", 500);
  const medicines = (Array.isArray(req.body?.medicines) ? req.body.medicines.slice(0, 30) : []).map(sanitizeMedicine);
  const result = applyCorrection(
    { medicines, tests: sanitizeTests(req.body?.tests), followUp: sanitizeFollowUp(req.body?.followUp) },
    correction,
  );
  res.json(result);
});

api.post("/prescriptions", (req, res) => {
  const medicines = (Array.isArray(req.body?.medicines) ? req.body.medicines.slice(0, 30) : []).map((m: unknown, i: number) =>
    withFlags(sanitizeMedicine(m, i)),
  );
  // The safety gate is enforced on the server too, not only by the disabled button.
  if (!isConfirmable(medicines)) {
    return res.status(400).json({ error: "Every medicine needs a name, quantity, timing and number of days before confirming." });
  }
  const lang: PatientLang = LANGS.includes(req.body?.lang) ? req.body.lang : "hi";
  const saved = savePrescription({ lang, medicines, tests: sanitizeTests(req.body?.tests), followUp: sanitizeFollowUp(req.body?.followUp) });
  res.status(201).json({ id: saved.id });
});

api.get("/prescriptions/:id", (req, res) => {
  const p = getPrescription(String(req.params.id));
  if (!p) return res.status(404).json({ error: "Prescription not found" });
  res.json(p);
});
