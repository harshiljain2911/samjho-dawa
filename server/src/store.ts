import crypto from "crypto";
import fs from "fs";
import path from "path";
import { STORAGE_DIR } from "./paths";
import type { FollowUp, LabTest, Medicine } from "./parser";

export type PatientLang = "hi" | "en" | "ta" | "bn";

export interface SavedPrescription {
  id: string;
  createdAt: string;
  lang: PatientLang;
  medicines: Medicine[];
  tests: LabTest[];
  followUp: FollowUp | null;
}

// In-memory map, mirrored to a JSON file so slips survive a restart. Dummy data only; no audio is ever stored.
const FILE = path.join(STORAGE_DIR, "prescriptions.json");
const items = new Map<string, SavedPrescription>();

function load() {
  try {
    if (fs.existsSync(FILE)) {
      const arr = JSON.parse(fs.readFileSync(FILE, "utf8")) as SavedPrescription[];
      for (const p of arr) items.set(p.id, p);
    }
  } catch (e) {
    console.warn("Could not read stored prescriptions, starting empty:", (e as Error).message);
  }
}

function persist() {
  try {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
    const recent = [...items.values()].slice(-500);
    fs.writeFileSync(FILE, JSON.stringify(recent, null, 2));
  } catch (e) {
    // Storage is best-effort; the in-memory copy still works.
    console.warn("Could not write prescriptions file:", (e as Error).message);
  }
}

load();

export function savePrescription(p: Omit<SavedPrescription, "id" | "createdAt">): SavedPrescription {
  let id = "";
  do id = crypto.randomBytes(6).toString("base64url"); while (items.has(id));
  const saved: SavedPrescription = { ...p, id, createdAt: new Date().toISOString() };
  items.set(id, saved);
  persist();
  return saved;
}

export function getPrescription(id: string): SavedPrescription | null {
  return items.get(id) ?? null;
}
