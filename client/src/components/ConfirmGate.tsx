import { useState } from "react";
import { doctorSummary } from "../i18n/templates";
import { listenOnce, MIN_CONFIDENCE, recognitionSupported, speak, stopSpeaking, synthesisSupported, voiceFor } from "../lib/speech";
import type { FollowUp, LabTest, Medicine } from "../types";
import { MicIcon, SpeakerIcon } from "./Pictograms";

interface Props {
  medicines: Medicine[];
  tests: LabTest[];
  followUp: FollowUp | null;
  dictLang: string;
  validating: boolean;
  saving: boolean;
  onCorrect: (text: string) => Promise<{ ok: boolean; message: string }>;
  onConfirm: () => void;
}

/** Lists what still blocks Confirm, e.g. "2. Cetirizine: Timing missing". */
export function blockers(meds: Medicine[]): string[] {
  if (!meds.length) return ["Add at least one medicine"];
  const out: string[] = [];
  meds.forEach((m, i) => {
    const b = m.flags.filter((f) => f.blocking);
    if (b.length) out.push(`${i + 1}. ${m.name || "(no name)"}: ${b.map((f) => f.message).join("; ")}`);
  });
  return out;
}

export default function ConfirmGate({ medicines, tests, followUp, dictLang, validating, saving, onCorrect, onConfirm }: Props) {
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const blocked = blockers(medicines);
  const canConfirm = !blocked.length && !validating && !saving;

  const apply = async (t = text) => {
    if (!t.trim()) return;
    const r = await onCorrect(t);
    setMsg({ ok: r.ok, text: r.message });
    if (r.ok) setText("");
  };

  const speakCorrection = async () => {
    setListening(true);
    setMsg(null);
    const heard = await listenOnce(dictLang);
    setListening(false);
    if (!heard.text || heard.confidence < MIN_CONFIDENCE) {
      setMsg({ ok: false, text: "I could not hear clearly, please speak closer" });
      return;
    }
    setText(heard.text);
    await apply(heard.text);
  };

  const readBack = async (lang: "en" | "hi") => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    const tag = lang === "hi" ? "hi-IN" : "en-IN";
    if (!voiceFor(tag)) setMsg({ ok: false, text: "No voice for this language on this device" });
    await speak(doctorSummary(medicines, tests, followUp?.inDays ?? null, lang), tag, { rate: 0.95 });
    setSpeaking(false);
  };

  return (
    <div className="gate">
      <h3>Correct by voice or text</h3>
      <div className="correction">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && apply()}
          placeholder='e.g. "pantoprazole saat din" or "change pantoprazole to 7 days"'
          aria-label="Correction"
        />
        {recognitionSupported() && (
          <button type="button" className={`mic-small ${listening ? "live" : ""}`} onClick={speakCorrection} disabled={listening} aria-label="Speak a correction">
            <MicIcon size={24} />
          </button>
        )}
        <button type="button" className="btn" onClick={() => apply()} disabled={!text.trim()}>
          Apply
        </button>
      </div>
      {listening && <p className="notice">Listening…</p>}
      {msg && <p className={`notice ${msg.ok ? "ok" : "warn"}`}>{msg.text}</p>}

      <div className="readback">
        {synthesisSupported() ? (
          <>
            <button type="button" className="btn ghost" onClick={() => readBack("en")} disabled={!medicines.length}>
              <SpeakerIcon size={20} /> {speaking ? "Stop" : "Read back (English)"}
            </button>
            <button type="button" className="btn ghost" onClick={() => readBack("hi")} disabled={!medicines.length}>
              <SpeakerIcon size={20} /> {speaking ? "Stop" : "Read back (हिन्दी)"}
            </button>
          </>
        ) : (
          <p className="notice">This browser cannot read aloud.</p>
        )}
      </div>

      <button type="button" className="confirm-btn" disabled={!canConfirm} onClick={onConfirm}>
        {saving ? "Saving…" : validating ? "Checking…" : "✓ Confirm and make patient slip"}
      </button>
      {blocked.length > 0 && (
        <>
          <p className="muted small">Confirm is locked until every medicine has a name, quantity, timing and days. Nothing is shown to the patient before Confirm.</p>
          <ul className="blockers">
            {blocked.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
