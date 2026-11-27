import type { FollowUp, LabTest } from "./types";
import type { Work } from "./work";

const LEAD = String.raw`((?:(?:kal|tomorrow|parso|aaj|today)\s+)*)`;
const TRAIL_WORDS = [
  "fasting", "khali pet", "khaali pet", "empty stomach", "kal", "tomorrow", "parso", "aaj", "today",
  "next week", "agle hafte", "agle week", "karwana", "karwa", "karana", "karvana", "karwaiye", "karwayen", "karao",
  "karwao", "karwa lena", "get done", "get it done", "done", "lena", "karna", "ka", "ki", "ke", "bhi", "ho", "hoga",
  "hai", "do", "please", "also", "mein", "me",
];
const TRAIL = String.raw`((?:\s+(?:${TRAIL_WORDS.sort((a, b) => b.length - a.length).join("|")}))*)\b`;

const TESTS: [string, string][] = [
  [String.raw`(?:fasting\s+)?(?:blood\s+)?(?:sugar|glucose)(?:\s+(?:test|jaanch|janch|check|level))?`, "Sugar test"],
  [String.raw`hba1c`, "HbA1c test"],
  [String.raw`(?:blood|khoon|khun)\s+(?:ki\s+|ka\s+|ke\s+)?(?:test|jaanch|janch|check)|cbc`, "Blood test"],
  [String.raw`(?:urine|peshab|pesab)(?:\s+(?:ki|ka))?(?:\s+(?:test|jaanch|janch|check|routine))?`, "Urine test"],
  [String.raw`(?:chest\s+)?xray`, "X-ray"],
  [String.raw`ecg|ekg`, "ECG"],
  [String.raw`thyroid(?:\s+(?:test|profile))?|tsh`, "Thyroid test"],
  [String.raw`lipid(?:\s+(?:profile|test))?`, "Lipid profile"],
];

function noteFrom(words: string): string {
  const notes: string[] = [];
  if (/\b(fasting|khaa?li pet|empty stomach)\b/.test(words)) notes.push("fasting (khali pet)");
  if (/\b(kal|tomorrow)\b/.test(words)) notes.push("tomorrow");
  if (/\bparso\b/.test(words)) notes.push("day after tomorrow");
  if (/\b(aaj|today)\b/.test(words)) notes.push("today");
  if (/\b(next week|agle hafte|agle week)\b/.test(words)) notes.push("next week");
  return notes.join(", ");
}

export function extractTests(w: Work): LabTest[] {
  const out: LabTest[] = [];
  for (const [pattern, name] of TESTS) {
    const re = new RegExp(String.raw`(?:^|\s)${LEAD}\b(${pattern})\b${TRAIL}`);
    let m: RegExpExecArray | null;
    while ((m = w.take(re))) {
      const words = `${m[1]} ${m[2]} ${m[3]}`;
      const label = name === "X-ray" && /chest/.test(m[2]) ? "Chest X-ray" : name;
      if (!out.some((t) => t.name === label)) out.push({ name: label, note: noteFrom(words) });
    }
  }
  return out;
}

const UNIT = String.raw`(din|dino|days?|hafte|hafta|weeks?|mahine|mahina|months?)`;
const VERB = String.raw`(?:dikhana|dikhaana|dikhao|dikhaiye|dikhayen|dikhane|aana|aaiye|aaye|aayen|aao|milna|milo|come(?:\s+back)?|visit|review|follow\s*up|followup|check\s*up|checkup)`;

function unitDays(unit: string): number {
  if (/^(hafte|hafta|week)/.test(unit)) return 7;
  if (/^(mahin|month)/.test(unit)) return 30;
  return 1;
}

export function extractFollowUp(w: Work): FollowUp | null {
  const patterns: RegExp[] = [
    // "5 din baad dikhana", "ek hafte baad aana"
    new RegExp(String.raw`\b(?:(\d+)\s+)?${UNIT}\s+(?:ke\s+)?(?:baad|bad|later|after)\s+(?:phir\s+)?(?:se\s+)?${VERB}\b`),
    // "come after one week", "follow up in 10 days"
    new RegExp(String.raw`\b${VERB}\s+(?:back\s+)?(?:after|in)\s+(?:(\d+)\s+)?${UNIT}\b`),
    // "follow up 1 week", "review 5 din"
    new RegExp(String.raw`\b(?:follow\s*up|followup|review)\s+(?:(\d+)\s+)?${UNIT}\b`),
    // "after 1 week come"
    new RegExp(String.raw`\bafter\s+(?:(\d+)\s+)?${UNIT}\s+${VERB}\b`),
  ];
  for (const re of patterns) {
    const m = w.take(re);
    if (m) return { inDays: (m[1] ? parseFloat(m[1]) : 1) * unitDays(m[2]) };
  }
  // "agle hafte dikhana", "follow up next week"
  const next = w.take(new RegExp(String.raw`\b(?:(?:agle|agla|next)\s+(hafte|hafta|week|mahine|month)\s+(?:phir\s+)?${VERB}|${VERB}\s+(?:back\s+)?(?:agle|next)\s+(hafte|week|mahine|month))\b`));
  if (next) return { inDays: unitDays(next[1] || next[2]) };
  return null;
}
