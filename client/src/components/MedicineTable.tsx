import type { Flag, Food, Medicine, TimeSlot } from "../types";
import { TIME_ORDER } from "../types";
import { TimeIcon } from "./Pictograms";

const FORMS = ["tablet", "capsule", "spoon", "ml", "sachet", "drop", "puff"];
const FOODS: { value: Food | ""; label: string }[] = [
  { value: "", label: "— not said —" },
  { value: "after", label: "After food" },
  { value: "before", label: "Before food" },
  { value: "empty_stomach", label: "Empty stomach" },
  { value: "any", label: "Any time" },
];
const TIME_LABEL: Record<TimeSlot, string> = { morning: "Morning", afternoon: "Afternoon", night: "Night" };

function FlagList({ flags }: { flags: Flag[] }) {
  if (!flags.length) return null;
  return (
    <ul className="flag-list">
      {flags.map((f, i) => (
        <li key={i} className={f.blocking ? "blocking" : ""}>
          {f.message}
        </li>
      ))}
    </ul>
  );
}

function numOrNull(v: string): number | null {
  if (v.trim() === "") return null;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
}

interface RowProps {
  index: number;
  med: Medicine;
  highlight: boolean;
  onChange: (m: Medicine) => void;
  onRemove: () => void;
}

function MedicineRow({ index, med, highlight, onChange, onRemove }: RowProps) {
  const flagsFor = (...fields: Flag["field"][]) => med.flags.filter((f) => fields.includes(f.field));
  const cls = (...fields: Flag["field"][]) => `cell ${flagsFor(...fields).length ? "flagged" : ""}`;
  const fuzzy = med.flags.find((f) => f.code === "fuzzy_match");
  const set = (patch: Partial<Medicine>) => onChange({ ...med, ...patch });

  const toggleTime = (t: TimeSlot) => {
    const times = med.times.includes(t) ? med.times.filter((x) => x !== t) : TIME_ORDER.filter((x) => x === t || med.times.includes(x));
    // The doctor has now set timings explicitly, so any heard frequency no longer applies.
    set({ times, freqCount: null, asNeeded: false });
  };

  return (
    <div className={`med-row ${highlight ? "just-changed" : ""}`} aria-label={`Medicine ${index + 1}`}>
      <div className={cls("name")}>
        <label>
          <span className="cell-label">Medicine</span>
          <input value={med.name} onChange={(e) => set({ name: e.target.value, nameConfirmed: false })} />
        </label>
        {fuzzy ? (
          <div className="did-you-mean">
            <span>Did you mean <strong>{fuzzy.suggestion}</strong>?</span>
            <button type="button" className="btn small yes" onClick={() => set({ name: fuzzy.suggestion!, nameConfirmed: false })}>
              Yes
            </button>
            <button type="button" className="btn small" onClick={() => set({ nameConfirmed: true })}>
              No, keep "{med.name}"
            </button>
          </div>
        ) : (
          <FlagList flags={flagsFor("name")} />
        )}
      </div>

      <div className={cls("strength", "dose")}>
        <label>
          <span className="cell-label">Strength</span>
          <span className="inline">
            <input
              inputMode="decimal"
              className="num"
              value={med.strength ?? ""}
              onChange={(e) => set({ strength: numOrNull(e.target.value) })}
            />
            <input className="unit" value={med.unit ?? ""} onChange={(e) => set({ unit: e.target.value || null })} aria-label="Unit" />
          </span>
        </label>
        <FlagList flags={flagsFor("strength", "dose")} />
      </div>

      <div className={cls("qty")}>
        <label>
          <span className="cell-label">Each time</span>
          <span className="inline">
            <input
              inputMode="decimal"
              className="num"
              value={med.qty ?? ""}
              onChange={(e) => set({ qty: numOrNull(e.target.value), qtyAssumed: false })}
            />
            <select value={med.form ?? "tablet"} onChange={(e) => set({ form: e.target.value })} aria-label="Form">
              {FORMS.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </span>
        </label>
        <FlagList flags={flagsFor("qty")} />
      </div>

      <div className={cls("times")}>
        <span className="cell-label">Timing</span>
        <div className="time-toggles" role="group" aria-label="Timing">
          {TIME_ORDER.map((t) => (
            <button
              type="button"
              key={t}
              className={`time-toggle ${med.times.includes(t) ? "on" : ""}`}
              aria-pressed={med.times.includes(t)}
              onClick={() => toggleTime(t)}
            >
              <TimeIcon slot={t} size={26} />
              <span>{TIME_LABEL[t]}</span>
            </button>
          ))}
        </div>
        <FlagList flags={flagsFor("times")} />
      </div>

      <div className={cls("food")}>
        <label>
          <span className="cell-label">Food</span>
          <select value={med.food ?? ""} onChange={(e) => set({ food: (e.target.value || null) as Food | null })}>
            {FOODS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
        <FlagList flags={flagsFor("food")} />
      </div>

      <div className={cls("days")}>
        <label>
          <span className="cell-label">Days</span>
          <input inputMode="numeric" className="num" value={med.days ?? ""} onChange={(e) => set({ days: numOrNull(e.target.value) })} />
        </label>
        <FlagList flags={flagsFor("days")} />
      </div>

      <div className="cell row-actions">
        <button type="button" className="btn small ghost" onClick={onRemove} aria-label={`Remove ${med.name || "row"}`}>
          Remove
        </button>
      </div>
      {med.rawText && <div className="heard">Heard: “{med.rawText}”</div>}
    </div>
  );
}

interface Props {
  medicines: Medicine[];
  highlightId: string | null;
  onChange: (meds: Medicine[]) => void;
}

export default function MedicineTable({ medicines, highlightId, onChange }: Props) {
  const update = (i: number, m: Medicine) => onChange(medicines.map((x, j) => (j === i ? m : x)));
  const remove = (i: number) => onChange(medicines.filter((_, j) => j !== i));
  const add = () =>
    onChange([
      ...medicines,
      { id: `new${Date.now()}`, name: "", strength: null, unit: "mg", qty: 1, form: "tablet", times: [], food: null, days: null, rawText: "", flags: [] },
    ]);

  return (
    <div className="med-table">
      <div className="med-head" aria-hidden="true">
        <span>Medicine</span>
        <span>Strength</span>
        <span>Each time</span>
        <span>Timing</span>
        <span>Food</span>
        <span>Days</span>
        <span />
      </div>
      {medicines.map((m, i) => (
        <MedicineRow key={m.id} index={i} med={m} highlight={m.id === highlightId} onChange={(x) => update(i, x)} onRemove={() => remove(i)} />
      ))}
      {!medicines.length && <p className="muted">No medicines found. Add a row or try a different sentence.</p>}
      <button type="button" className="btn ghost" onClick={add}>
        + Add medicine
      </button>
    </div>
  );
}
