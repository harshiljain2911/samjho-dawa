import { useRef, useState } from "react";
import { compareAnswer, parseAnswer, type Answer, type Comparison } from "../i18n/teachback";
import { medicineLine, speechTag, TEMPLATES } from "../i18n/templates";
import { listenOnce, MIN_CONFIDENCE, recognitionSupported, speak } from "../lib/speech";
import type { Food, Lang, Medicine, TimeSlot } from "../types";
import { TIME_ORDER } from "../types";
import { CrossBadge, FoodIcon, MicIcon, TickIcon, TimeIcon } from "./Pictograms";

type Phase = "idle" | "asking" | "listening" | "done";
type Shown = "correct" | "check" | "retry" | "unclear";

const SLOW = 0.85;
const TAPPED = "(tapped)";
const FOOD_TAPS: Exclude<Food, "any">[] = ["before", "after", "empty_stomach"];

function Badge({ ok }: { ok: boolean }) {
  return <span className="badge">{ok ? <TickIcon size={26} /> : <CrossBadge size={26} />}</span>;
}

/**
 * "Repeat it back": asks the patient when they will take the medicine, listens in the
 * patient's language (or lets them tap pictures), and compares with the confirmed card.
 * Rules: unclear → ask once more in simpler words, then just replay. Never show
 * "wrong" twice in a row; the second time we gently replay instead.
 */
export default function TeachBack({ med, lang }: { med: Medicine; lang: Lang }) {
  const t = TEMPLATES[lang];
  const tag = speechTag(lang);
  const [phase, setPhase] = useState<Phase>("idle");
  const [shown, setShown] = useState<Shown | null>(null);
  const [cmp, setCmp] = useState<Comparison | null>(null);
  const [heard, setHeard] = useState("");
  const [showTap, setShowTap] = useState(!recognitionSupported());
  const [tapTimes, setTapTimes] = useState<TimeSlot[]>([]);
  const [tapFood, setTapFood] = useState<Food | null>(null);
  const lastWasWrong = useRef(false);
  const line = medicineLine(med, lang);

  const judge = async (answer: Answer, source: string) => {
    const c = compareAnswer(med, answer);
    setCmp(c);
    setHeard(source);
    setPhase("done");
    if (c.verdict === "correct") {
      lastWasWrong.current = false;
      setShown("correct");
      await speak(t.teach.correct, tag, { rate: SLOW });
      return;
    }
    if (c.verdict === "unclear") {
      setShown("unclear");
      setShowTap(true);
      await speak([t.teach.unclear, line], tag, { rate: SLOW });
      return;
    }
    if (lastWasWrong.current) {
      // Second miss in a row: do not say "wrong" again, just replay calmly.
      lastWasWrong.current = false;
      setShown("retry");
      setShowTap(true);
      await speak([t.teach.listenAgain, line], tag, { rate: SLOW });
      return;
    }
    lastWasWrong.current = true;
    setShown("check");
    setShowTap(true);
    await speak([line, t.teach.checkDoctor], tag, { rate: SLOW });
  };

  const ask = async () => {
    setCmp(null);
    setShown(null);
    setHeard("");
    for (let attempt = 0; attempt < 2; attempt++) {
      setPhase("asking");
      await speak(attempt === 0 ? t.teach.ask : t.teach.askSimple, tag, { rate: SLOW });
      setPhase("listening");
      const r = await listenOnce(tag);
      const clear = r.text && r.confidence >= MIN_CONFIDENCE;
      if (clear) {
        const answer = parseAnswer(r.text, lang);
        if (answer.understood) return judge(answer, r.text);
        setHeard(r.text);
      }
      // Unclear: first time ask again in simpler words; second time fall through to replay.
    }
    setPhase("done");
    setShown("unclear");
    setShowTap(true);
    await speak([t.teach.unclear, line], tag, { rate: SLOW });
  };

  const checkTaps = () => {
    judge({ times: TIME_ORDER.filter((x) => tapTimes.includes(x)), food: tapFood, understood: tapTimes.length > 0 || tapFood !== null }, TAPPED);
  };

  const busy = phase === "asking" || phase === "listening";

  return (
    <div className={`teach ${shown === "correct" ? "correct" : shown === "check" ? "wrong" : ""}`}>
      <div className="card-actions" style={{ marginTop: 0 }}>
        {recognitionSupported() && (
          <button type="button" className="btn" onClick={ask} disabled={busy}>
            <MicIcon size={24} /> {t.ui.repeat}
          </button>
        )}
        {!showTap && (
          <button type="button" className="btn ghost" onClick={() => setShowTap(true)}>
            👆 {t.ui.tapInstead}
          </button>
        )}
      </div>

      {phase === "asking" && <p className="teach-status">🔊 {t.teach.ask}</p>}
      {phase === "listening" && (
        <p className="teach-status">
          <span className="dot" /> {t.ui.listening}
        </p>
      )}
      {heard && heard !== TAPPED && phase === "done" && <p className="teach-heard">“{heard}”</p>}

      {shown === "correct" && (
        <div className="teach-status">
          <TickIcon size={72} /> {t.teach.correct}
        </div>
      )}
      {shown === "check" && <p className="teach-status">{t.teach.checkDoctor}</p>}
      {shown === "retry" && <p className="teach-status">🔁 {t.teach.listenAgain}</p>}
      {shown === "unclear" && <p className="teach-status">🔁 {t.teach.unclear}</p>}

      {cmp && shown === "check" && (
        <div className="compare" aria-label="Which part to check">
          {cmp.slots
            .filter((s) => s.expected || s.answered)
            .map((s) => (
              <div className="picto" key={s.slot}>
                <TimeIcon slot={s.slot} size={44} />
                <span>{t.times[s.slot]}</span>
                <Badge ok={s.expected === s.answered} />
              </div>
            ))}
          {cmp.foodChecked && (
            <div className="picto">
              <FoodIcon food={med.food} size={44} />
              <span>{t.food[med.food ?? "any"]}</span>
              <Badge ok={cmp.foodOk} />
            </div>
          )}
        </div>
      )}

      {showTap && (
        <div>
          <p className="small muted" style={{ margin: "10px 0 0" }}>{t.ui.tapInstead}</p>
          <div className="tap-grid" role="group" aria-label="Tap when you will take it">
            {TIME_ORDER.map((slot) => (
              <button
                type="button"
                key={slot}
                className={`tap ${tapTimes.includes(slot) ? "on" : ""}`}
                aria-pressed={tapTimes.includes(slot)}
                onClick={() => setTapTimes((x) => (x.includes(slot) ? x.filter((y) => y !== slot) : [...x, slot]))}
              >
                <TimeIcon slot={slot} size={44} />
                {t.times[slot]}
              </button>
            ))}
            {FOOD_TAPS.map((f) => (
              <button
                type="button"
                key={f}
                className={`tap ${tapFood === f ? "on" : ""}`}
                aria-pressed={tapFood === f}
                onClick={() => setTapFood((x) => (x === f ? null : f))}
              >
                <FoodIcon food={f} size={44} />
                {t.food[f]}
              </button>
            ))}
          </div>
          <button type="button" className="btn primary" style={{ marginTop: 10 }} onClick={checkTaps} disabled={busy || (!tapTimes.length && !tapFood)}>
            ✓ {t.ui.check}
          </button>
        </div>
      )}
    </div>
  );
}
