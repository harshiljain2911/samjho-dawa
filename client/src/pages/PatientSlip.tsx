import { useEffect, useState } from "react";
import QRCode from "qrcode";
import MedicineCard from "../components/MedicineCard";
import { DoctorIcon, SpeakerIcon, TestTubeIcon } from "../components/Pictograms";
import TeachBack from "../components/TeachBack";
import { followUpLine, LANGS, medicineLine, speechTag, TEMPLATES, testLine } from "../i18n/templates";
import { api } from "../lib/api";
import { loadVoices, speak, stopSpeaking, synthesisSupported, voiceFor } from "../lib/speech";
import type { Lang, SavedPrescription } from "../types";

const SLOW = 0.85;

export default function PatientSlip({ id }: { id: string }) {
  const [p, setP] = useState<SavedPrescription | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState<Lang>("hi");
  const [qr, setQr] = useState<string>("");
  const [hasVoice, setHasVoice] = useState(true);
  const [playing, setPlaying] = useState<string | null>(null); // "all" | medicine id

  const url = `${window.location.origin}/p/${id}`;

  useEffect(() => {
    api
      .get(id)
      .then((data) => {
        setP(data);
        setLang(data.lang);
      })
      .catch((e) => setError((e as Error).message));
    // QR generated locally in the browser; no external service.
    QRCode.toDataURL(url, { margin: 1, width: 300, errorCorrectionLevel: "M" }).then(setQr).catch(() => setQr(""));
    return () => stopSpeaking();
  }, [id, url]);

  useEffect(() => {
    loadVoices().then(() => setHasVoice(synthesisSupported() && voiceFor(speechTag(lang)) !== null));
  }, [lang]);

  if (error) return <p className="notice error">{error === "Prescription not found" ? "This slip was not found. Please ask the doctor to confirm again." : error}</p>;
  if (!p) return <p className="muted">Loading…</p>;

  const t = TEMPLATES[lang];
  const tag = speechTag(lang);

  const play = async (key: string, lines: string[]) => {
    if (playing === key) {
      stopSpeaking();
      setPlaying(null);
      return;
    }
    setPlaying(key);
    await speak(lines, tag, { rate: SLOW });
    setPlaying((cur) => (cur === key ? null : cur));
  };

  const allLines = [
    ...p.medicines.map((m) => medicineLine(m, lang)),
    ...p.tests.map((x) => testLine(x, lang)),
    ...(p.followUp ? [followUpLine(p.followUp.inDays, lang)] : []),
  ];

  return (
    <div className="slip" lang={lang}>
      <div className="slip-head">
        <h1>{t.ui.title}</h1>
        <div className="slip-tools">
          <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label="Language">
            {LANGS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.native}
              </option>
            ))}
          </select>
          <button type="button" className="btn ghost" onClick={() => window.print()}>
            {t.ui.print}
          </button>
        </div>
      </div>

      <button type="button" className="btn primary play-all no-print" onClick={() => play("all", allLines)}>
        <SpeakerIcon size={32} /> {playing === "all" ? t.ui.stop : t.ui.play}
      </button>
      {!hasVoice && (
        <p className="notice warn no-print">
          {t.ui.noVoice}
          {lang !== "en" && " / No voice for this language on this device"}
        </p>
      )}
      {(lang === "ta" || lang === "bn") && <p className="lang-note">Tamil / Bengali text is template-based and still needs native-speaker review.</p>}

      <div style={{ marginTop: 14 }}>
        {p.medicines.map((m) => (
          <MedicineCard key={m.id} med={m} lang={lang} playing={playing === m.id} onPlay={() => play(m.id, [medicineLine(m, lang)])}>
            <TeachBack med={m} lang={lang} />
          </MedicineCard>
        ))}
      </div>

      {p.tests.length > 0 && (
        <article className="card">
          <h2>{t.ui.tests}</h2>
          {p.tests.map((x, i) => (
            <div className="extra-card" key={i} style={{ marginTop: 10 }}>
              <TestTubeIcon size={52} />
              <p>{testLine(x, lang)}</p>
            </div>
          ))}
        </article>
      )}

      {p.followUp && (
        <article className="card">
          <div className="extra-card">
            <DoctorIcon size={56} />
            <p>
              <strong style={{ fontSize: 30 }}>{p.followUp.inDays}</strong> {t.days} · {followUpLine(p.followUp.inDays, lang)}
            </p>
          </div>
        </article>
      )}

      <div className="qr-box">
        {qr && <img src={qr} alt="QR code for this slip" />}
        <div>
          <strong>{t.ui.scan}</strong>
          <p className="url">{url}</p>
        </div>
      </div>
      <p className="muted small">Samjho Dawa — prototype, dummy data only, not for clinical use · {new Date(p.createdAt).toLocaleDateString()}</p>
    </div>
  );
}
