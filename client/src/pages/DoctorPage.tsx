import { useCallback, useEffect, useRef, useState } from "react";
import ConfirmGate from "../components/ConfirmGate";
import MedicineTable from "../components/MedicineTable";
import { MicIcon } from "../components/Pictograms";
import { LANGS } from "../i18n/templates";
import { api } from "../lib/api";
import { navigate } from "../lib/router";
import { useDictation } from "../lib/useDictation";
import { SAMPLES } from "../samples";
import type { Extraction, FollowUp, LabTest, Lang, Medicine } from "../types";

const DICTATION_LANGS = [
  { tag: "en-IN", label: "Hinglish / English (en-IN)" },
  { tag: "hi-IN", label: "Hindi (hi-IN)" },
];

export default function DoctorPage() {
  const [transcript, setTranscript] = useState("");
  const [dictLang, setDictLang] = useState("en-IN");
  const [patientLang, setPatientLang] = useState<Lang>("hi");
  const [ai, setAi] = useState<{ available: boolean; provider: string | null }>({ available: false, provider: null });
  const [useAI, setUseAI] = useState(false);

  const [heard, setHeard] = useState<string>(""); // transcript as it was when processed
  const [result, setResult] = useState<Extraction | null>(null);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [tests, setTests] = useState<LabTest[]>([]);
  const [followUp, setFollowUp] = useState<FollowUp | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const version = useRef(0);
  const validateTimer = useRef<number | undefined>(undefined);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.config().then(setAi).catch(() => setAi({ available: false, provider: null }));
  }, []);

  const appendFinal = useCallback((text: string) => {
    setTranscript((t) => (t.trim() ? `${t.trim()} ${text}` : text));
  }, []);
  const dictation = useDictation(dictLang, appendFinal);

  const process = async (text = transcript) => {
    if (!text.trim()) {
      setError("Please speak, type or load a sample first.");
      return;
    }
    dictation.stop();
    setBusy(true);
    setError(null);
    try {
      const r = await api.extract(text, useAI && ai.available);
      version.current++;
      setHeard(text);
      setResult(r);
      setMedicines(r.medicines);
      setTests(r.tests);
      setFollowUp(r.followUp);
      setHighlightId(null);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // Every edit is re-validated on the server (same rules as the parser) so flags never go stale.
  const changeMedicines = (meds: Medicine[]) => {
    setMedicines(meds);
    const v = ++version.current;
    setValidating(true);
    window.clearTimeout(validateTimer.current);
    validateTimer.current = window.setTimeout(async () => {
      try {
        const r = await api.validate(meds);
        if (v === version.current) setMedicines(r.medicines);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        if (v === version.current) setValidating(false);
      }
    }, 300);
  };

  const correct = async (text: string) => {
    try {
      const r = await api.correct(text, medicines, tests, followUp);
      if (r.ok) {
        version.current++;
        setMedicines(r.prescription.medicines);
        setFollowUp(r.prescription.followUp);
        setHighlightId(r.changedId);
      }
      return { ok: r.ok, message: r.message };
    } catch (e) {
      return { ok: false, message: (e as Error).message };
    }
  };

  const confirm = async () => {
    setSaving(true);
    setError(null);
    try {
      const cleanTests = tests.filter((t) => t.name.trim());
      const { id } = await api.save({ medicines, tests: cleanTests, followUp, lang: patientLang });
      navigate(`/p/${id}`);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  const loadSample = (text: string) => {
    setTranscript(text);
    process(text);
  };

  return (
    <div className="doctor">
      <section className="panel">
        <div className="panel-head">
          <h1>Doctor</h1>
          <label className="lang-select">
            Patient language
            <select value={patientLang} onChange={(e) => setPatientLang(e.target.value as Lang)}>
              {LANGS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} ({l.native})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="dictate">
          <button
            type="button"
            className={`mic-button ${dictation.listening ? "live" : ""}`}
            onClick={dictation.toggle}
            disabled={!dictation.supported}
            aria-pressed={dictation.listening}
          >
            <MicIcon size={44} />
            <span>{dictation.listening ? "Tap to stop" : "Tap to speak"}</span>
          </button>
          <div className="dictate-side">
            <label className="small-label">
              Speaking in
              <select value={dictLang} onChange={(e) => setDictLang(e.target.value)} disabled={dictation.listening}>
                {DICTATION_LANGS.map((d) => (
                  <option key={d.tag} value={d.tag}>
                    {d.label}
                  </option>
                ))}
              </select>
            </label>
            {!dictation.supported && <p className="notice">Voice input needs Chrome, please type instead.</p>}
            {dictation.warning && <p className="notice warn">{dictation.warning}</p>}
            {dictation.listening && (
              <p className="live-text" aria-live="polite">
                <span className="dot" /> {dictation.interim || "Listening…"}
              </p>
            )}
          </div>
        </div>

        <label className="wispr">
          <span className="wispr-label">Or dictate with Wispr Flow here</span>
          <textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            rows={4}
            placeholder="Click here and dictate with Wispr Flow, or type: Paracetamol 500 ek tablet subah shaam khane ke baad teen din…"
          />
        </label>

        <div className="actions">
          <button type="button" className="btn primary" onClick={() => process()} disabled={busy}>
            {busy ? "Processing…" : "Process"}
          </button>
          <button type="button" className="btn ghost" onClick={() => setTranscript("")} disabled={busy || !transcript}>
            Clear
          </button>
          <label className={`ai-toggle ${ai.available ? "" : "disabled"}`}>
            <input type="checkbox" checked={useAI && ai.available} disabled={!ai.available} onChange={(e) => setUseAI(e.target.checked)} />
            {ai.available ? `Use AI extraction (${ai.provider})` : "AI key not set, using built-in parser"}
          </label>
        </div>

        <div className="samples">
          <span className="small-label">Load sample:</span>
          {SAMPLES.map((s) => (
            <button key={s.label} type="button" className="btn sample" onClick={() => loadSample(s.text)} disabled={busy}>
              {s.label}
            </button>
          ))}
        </div>
        {error && <p className="notice error">{error}</p>}
      </section>

      {result && (
        <section className="panel" ref={resultRef}>
          <div className="panel-head">
            <h2>Check the prescription</h2>
            <span className={`source-badge ${result.source}`}>{result.source === "ai" ? "AI extraction" : "Built-in parser"}</span>
          </div>
          {result.warning && <p className="notice warn">{result.warning}</p>}

          <div className="review-grid">
            <aside className="raw">
              <h3>What was heard</h3>
              <p className="raw-text">{heard}</p>
              {result.unparsed.length > 0 && (
                <div className="unparsed">
                  <h3>Not understood, please check</h3>
                  <ul>
                    {result.unparsed.map((u, i) => (
                      <li key={i}>{u}</li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>

            <div className="review-main">
              <MedicineTable medicines={medicines} highlightId={highlightId} onChange={changeMedicines} />
              <TestsEditor tests={tests} onChange={setTests} />
              <div className="followup">
                <label>
                  <span className="cell-label">Follow-up after (days)</span>
                  <input
                    inputMode="numeric"
                    className="num"
                    value={followUp?.inDays ?? ""}
                    placeholder="none"
                    onChange={(e) => {
                      const n = parseInt(e.target.value, 10);
                      setFollowUp(Number.isFinite(n) && n > 0 ? { inDays: n } : null);
                    }}
                  />
                </label>
              </div>
              <ConfirmGate
                medicines={medicines}
                tests={tests}
                followUp={followUp}
                dictLang={dictLang}
                validating={validating}
                saving={saving}
                onCorrect={correct}
                onConfirm={confirm}
              />
              {error && <p className="notice error">{error}</p>}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function TestsEditor({ tests, onChange }: { tests: LabTest[]; onChange: (t: LabTest[]) => void }) {
  return (
    <div className="tests-editor">
      <h3>Tests</h3>
      {tests.map((t, i) => (
        <div className="test-row" key={i}>
          <input value={t.name} aria-label="Test name" onChange={(e) => onChange(tests.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
          <input
            value={t.note}
            aria-label="Test note"
            placeholder="note (e.g. fasting)"
            onChange={(e) => onChange(tests.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)))}
          />
          <button type="button" className="btn small ghost" onClick={() => onChange(tests.filter((_, j) => j !== i))}>
            Remove
          </button>
        </div>
      ))}
      <button type="button" className="btn small ghost" onClick={() => onChange([...tests, { name: "", note: "" }])}>
        + Add test
      </button>
    </div>
  );
}
