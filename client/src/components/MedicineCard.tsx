import type { ReactNode } from "react";
import { joinTimes, medicineLine, medicineName, qtyText, formText, TEMPLATES } from "../i18n/templates";
import type { Lang, Medicine } from "../types";
import { TIME_ORDER } from "../types";
import { CalendarIcon, DoseIcon, FoodIcon, SpeakerIcon, TimeIcon } from "./Pictograms";

function DoseCount({ med }: { med: Medicine }) {
  const qty = med.qty ?? 1;
  const whole = Math.floor(qty);
  const half = qty - whole >= 0.5;
  const showCount = ["tablet", "capsule", "sachet", null].includes(med.form) && qty <= 6;
  return (
    <div className="picto">
      <div className="count">
        {showCount ? (
          <>
            {Array.from({ length: whole }, (_, i) => (
              <DoseIcon key={i} form={med.form} size={46} />
            ))}
            {half && <DoseIcon form={med.form} size={46} half />}
          </>
        ) : (
          <DoseIcon form={med.form} size={52} />
        )}
      </div>
    </div>
  );
}

function DaysBox({ days, label }: { days: number; label: string }) {
  return (
    <div className="picto days-box">
      <CalendarIcon size={44} />
      <span className="big">{days}</span>
      <span>{label}</span>
      {days <= 14 && (
        <div className="day-squares" aria-hidden="true">
          {Array.from({ length: days }, (_, i) => (
            <span key={i} />
          ))}
        </div>
      )}
    </div>
  );
}

interface Props {
  med: Medicine;
  lang: Lang;
  onPlay: () => void;
  playing: boolean;
  children?: ReactNode; // teach-back
}

export default function MedicineCard({ med, lang, onPlay, playing, children }: Props) {
  const t = TEMPLATES[lang];
  return (
    <article className="card" aria-label={medicineName(med)}>
      <div className="card-title">
        <h2>{medicineName(med)}</h2>
        <span className="muted">
          {qtyText(med.qty, lang)} {formText(med.form, med.qty, lang)}
        </span>
      </div>
      <p className="card-line">{medicineLine(med, lang)}</p>

      <div className="picto-row">
        <DoseCount med={med} />
        {TIME_ORDER.map((slot) => (
          <div key={slot} className={`picto ${med.times.includes(slot) ? "" : "off"}`} aria-hidden={!med.times.includes(slot)}>
            <TimeIcon slot={slot} size={52} />
            <span>{t.times[slot]}</span>
          </div>
        ))}
        <div className="picto">
          <FoodIcon food={med.food} size={52} />
          <span>{t.food[med.food ?? "any"]}</span>
        </div>
        {med.days != null && <DaysBox days={med.days} label={t.days} />}
      </div>
      <p className="sr-only">{joinTimes(med.times, lang)}</p>

      <div className="card-actions">
        <button type="button" className="btn primary" onClick={onPlay} aria-pressed={playing}>
          <SpeakerIcon size={24} /> {playing ? t.ui.stop : t.ui.play}
        </button>
      </div>
      {children}
    </article>
  );
}
