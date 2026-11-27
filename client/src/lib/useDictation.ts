import { useCallback, useEffect, useRef, useState } from "react";
import { getRecognitionCtor, MIN_CONFIDENCE } from "./speech";

/**
 * Continuous dictation for the doctor. Final phrases are passed to onFinal; phrases with
 * confidence below 0.5 are NOT passed on (we never guess) and raise a warning instead.
 */
export function useDictation(lang: string, onFinal: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [warning, setWarning] = useState<string | null>(null);
  const recRef = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const wantRef = useRef(false);
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;
  const supported = getRecognitionCtor() !== null;

  const stop = useCallback(() => {
    wantRef.current = false;
    setListening(false);
    setInterim("");
    try {
      recRef.current?.stop();
    } catch {
      /* ignore */
    }
  }, []);

  const start = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    let heardSomething = false;

    rec.onresult = (e: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const alt = r[0];
        if (r.isFinal) {
          const text = String(alt.transcript || "").trim();
          if (!text || (typeof alt.confidence === "number" && alt.confidence < MIN_CONFIDENCE)) {
            setWarning("I could not hear clearly, please speak closer");
          } else {
            heardSomething = true;
            setWarning(null);
            onFinalRef.current(text);
          }
        } else {
          live += alt.transcript;
        }
      }
      setInterim(live);
    };
    rec.onerror = (e: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setWarning("Microphone permission was denied. Please allow the mic, or type instead.");
        wantRef.current = false;
      } else if (e.error === "no-speech") {
        setWarning("I could not hear clearly, please speak closer");
      } else if (e.error === "network") {
        setWarning("Speech service needs an internet connection in Chrome. You can type instead.");
        wantRef.current = false;
      }
    };
    rec.onend = () => {
      // Chrome stops after a pause; restart while the doctor still wants to dictate.
      if (wantRef.current) {
        try {
          rec.start();
          return;
        } catch {
          /* fall through */
        }
      }
      if (!heardSomething && !wantRef.current) setInterim("");
      setListening(false);
    };

    recRef.current = rec;
    wantRef.current = true;
    setWarning(null);
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }, [lang]);

  useEffect(() => () => stop(), [stop]);

  return { supported, listening, interim, warning, start, stop, toggle: () => (wantRef.current ? stop() : start()) };
}
