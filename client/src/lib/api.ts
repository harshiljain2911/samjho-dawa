import type { Extraction, FollowUp, LabTest, Lang, Medicine, SavedPrescription } from "../types";

async function call<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

export const api = {
  config: () => call<{ available: boolean; provider: string | null }>("/config"),
  extract: (transcript: string, useAI: boolean) => call<Extraction>("/extract", { transcript, useAI }),
  validate: (medicines: Medicine[]) => call<{ medicines: Medicine[]; confirmable: boolean }>("/validate", { medicines }),
  correct: (text: string, medicines: Medicine[], tests: LabTest[], followUp: FollowUp | null) =>
    call<{
      ok: boolean;
      message: string;
      changedId: string | null;
      prescription: { medicines: Medicine[]; tests: LabTest[]; followUp: FollowUp | null };
    }>("/correct", { text, medicines, tests, followUp }),
  save: (p: { medicines: Medicine[]; tests: LabTest[]; followUp: FollowUp | null; lang: Lang }) =>
    call<{ id: string }>("/prescriptions", p),
  get: (id: string) => call<SavedPrescription>(`/prescriptions/${encodeURIComponent(id)}`),
};
