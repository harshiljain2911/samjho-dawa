// Tamil and Bengali templates must be checked by a native speaker.
//
// Patient-facing text is built ONLY from these fixed templates, filled with values the
// doctor has confirmed. Doses are never machine-translated. Medicine names stay as the
// generic English name, which is what is printed on the strip and read by the pharmacist.

import type { Food, LabTest, Lang, Medicine, TimeSlot } from "../types";
import { TIME_ORDER } from "../types";

export const LANGS: { code: Lang; label: string; native: string; speech: string }[] = [
  { code: "hi", label: "Hindi", native: "हिन्दी", speech: "hi-IN" },
  { code: "en", label: "English", native: "English", speech: "en-IN" },
  { code: "ta", label: "Tamil", native: "தமிழ்", speech: "ta-IN" },
  { code: "bn", label: "Bengali", native: "বাংলা", speech: "bn-IN" },
];

export const speechTag = (lang: Lang) => LANGS.find((l) => l.code === lang)!.speech;

interface Template {
  line: string; // {medicine} {qty} {form} {times} {food} {days}
  times: Record<TimeSlot, string>;
  and: string;
  food: Record<Food, string>;
  forms: Record<string, string>;
  formsPlural?: Record<string, string>;
  half: string;
  days: string; // label next to the big number
  testLine: string; // {test} {note}
  tests: Record<string, string>;
  notes: Record<string, string>;
  followUp: string; // {days}
  ui: {
    title: string;
    play: string;
    stop: string;
    repeat: string;
    print: string;
    tests: string;
    followUp: string;
    scan: string;
    tapInstead: string;
    check: string;
    listening: string;
    noVoice: string;
  };
  teach: {
    ask: string;
    askSimple: string;
    correct: string;
    checkDoctor: string;
    unclear: string;
    listenAgain: string;
    wrongTime: string;
    wrongFood: string;
  };
}

export const TEMPLATES: Record<Lang, Template> = {
  hi: {
    line: "{medicine} — {qty} {form}, {times}, {food}, {days} दिन तक",
    times: { morning: "सुबह", afternoon: "दोपहर", night: "रात" },
    and: " और ",
    food: { after: "खाने के बाद", before: "खाने से पहले", empty_stomach: "खाली पेट", any: "खाने से पहले या बाद, कभी भी" },
    forms: { tablet: "गोली", capsule: "कैप्सूल", spoon: "चम्मच", ml: "ml", drop: "बूंद", puff: "पफ", sachet: "पाउच", syrup: "चम्मच" },
    half: "आधी",
    days: "दिन",
    testLine: "{test} करवाएं{note}",
    tests: {
      "Blood test": "खून की जांच", "Sugar test": "शुगर की जांच", "Urine test": "पेशाब की जांच", "X-ray": "एक्स-रे",
      "Chest X-ray": "छाती का एक्स-रे", ECG: "ईसीजी", "HbA1c test": "HbA1c शुगर जांच", "Thyroid test": "थायरॉइड की जांच", "Lipid profile": "कोलेस्ट्रॉल की जांच",
    },
    notes: { fasting: "खाली पेट", tomorrow: "कल", "next week": "अगले हफ्ते", today: "आज", "day after tomorrow": "परसों" },
    followUp: "{days} दिन बाद डॉक्टर को फिर दिखाएं",
    ui: {
      title: "आपकी दवा", play: "सुनें", stop: "रोकें", repeat: "दोहराएं", print: "प्रिंट", tests: "जांच", followUp: "फिर दिखाएं",
      scan: "फ़ोन पर देखने के लिए स्कैन करें", tapInstead: "या चित्र छूकर बताएं", check: "जांचें", listening: "सुन रहे हैं…",
      noVoice: "इस फ़ोन पर इस भाषा की आवाज़ नहीं है",
    },
    teach: {
      ask: "आप यह दवा कब लेंगे?",
      askSimple: "यह दवा सुबह, दोपहर या रात, कब लेनी है? और खाने से पहले या बाद?",
      correct: "सही है!",
      checkDoctor: "कृपया अपने डॉक्टर या फार्मासिस्ट से पूछें।",
      unclear: "मुझे साफ़ सुनाई नहीं दिया।",
      listenAgain: "चलिए, एक बार फिर सुनते हैं।",
      wrongTime: "समय",
      wrongFood: "खाना",
    },
  },
  en: {
    line: "{medicine} — {qty} {form}, {times}, {food}, for {days} days",
    times: { morning: "morning", afternoon: "afternoon", night: "night" },
    and: " and ",
    food: { after: "after food", before: "before food", empty_stomach: "on an empty stomach", any: "with or without food" },
    forms: { tablet: "tablet", capsule: "capsule", spoon: "spoon", ml: "ml", drop: "drop", puff: "puff", sachet: "sachet", syrup: "spoon" },
    formsPlural: { tablet: "tablets", capsule: "capsules", spoon: "spoons", ml: "ml", drop: "drops", puff: "puffs", sachet: "sachets", syrup: "spoons" },
    half: "half",
    days: "days",
    testLine: "Get a {test} done{note}",
    tests: {},
    notes: { fasting: "on an empty stomach", tomorrow: "tomorrow", "next week": "next week", today: "today", "day after tomorrow": "the day after tomorrow" },
    followUp: "See the doctor again after {days} days",
    ui: {
      title: "Your medicines", play: "Play", stop: "Stop", repeat: "Repeat it back", print: "Print", tests: "Tests", followUp: "Come back",
      scan: "Scan to open on your phone", tapInstead: "Or tap the pictures", check: "Check", listening: "Listening…",
      noVoice: "No voice for this language on this device",
    },
    teach: {
      ask: "When will you take this medicine?",
      askSimple: "Morning, afternoon or night? And before or after food?",
      correct: "That's right!",
      checkDoctor: "Please check with your doctor or pharmacist.",
      unclear: "I could not hear clearly.",
      listenAgain: "Let us listen to it once more.",
      wrongTime: "time",
      wrongFood: "food",
    },
  },
  ta: {
    line: "{medicine} — {qty} {form}, {times}, {food}, {days} நாட்கள்",
    times: { morning: "காலை", afternoon: "மதியம்", night: "இரவு" },
    and: " மற்றும் ",
    food: { after: "சாப்பிட்ட பிறகு", before: "சாப்பிடுவதற்கு முன்", empty_stomach: "வெறும் வயிற்றில்", any: "எப்போது வேண்டுமானாலும்" },
    forms: { tablet: "மாத்திரை", capsule: "கேப்ஸ்யூல்", spoon: "ஸ்பூன்", ml: "ml", drop: "சொட்டு", puff: "பஃப்", sachet: "பாக்கெட்", syrup: "ஸ்பூன்" },
    half: "அரை",
    days: "நாட்கள்",
    testLine: "{test} செய்யுங்கள்{note}",
    tests: {
      "Blood test": "இரத்த பரிசோதனை", "Sugar test": "சர்க்கரை பரிசோதனை", "Urine test": "சிறுநீர் பரிசோதனை", "X-ray": "எக்ஸ்-ரே",
      "Chest X-ray": "மார்பு எக்ஸ்-ரே", ECG: "ஈசிஜி",
    },
    notes: { fasting: "வெறும் வயிற்றில்", tomorrow: "நாளை", "next week": "அடுத்த வாரம்", today: "இன்று", "day after tomorrow": "நாளை மறுநாள்" },
    followUp: "{days} நாட்களுக்குப் பிறகு மருத்துவரை மீண்டும் பாருங்கள்",
    ui: {
      title: "உங்கள் மருந்துகள்", play: "கேளுங்கள்", stop: "நிறுத்து", repeat: "திருப்பிச் சொல்லுங்கள்", print: "அச்சிடு", tests: "பரிசோதனை",
      followUp: "மீண்டும் வாருங்கள்", scan: "போனில் திறக்க ஸ்கேன் செய்யுங்கள்", tapInstead: "அல்லது படத்தைத் தொடுங்கள்", check: "சரிபார்", listening: "கேட்கிறது…",
      noVoice: "இந்த சாதனத்தில் இந்த மொழிக்கான குரல் இல்லை",
    },
    teach: {
      ask: "இந்த மருந்தை எப்போது சாப்பிடுவீர்கள்?",
      askSimple: "காலை, மதியம், இரவு — எப்போது? சாப்பிடுவதற்கு முன்பா பிறகா?",
      correct: "சரி!",
      checkDoctor: "உங்கள் மருத்துவர் அல்லது மருந்தாளரிடம் கேளுங்கள்.",
      unclear: "தெளிவாகக் கேட்கவில்லை.",
      listenAgain: "மீண்டும் ஒருமுறை கேட்போம்.",
      wrongTime: "நேரம்",
      wrongFood: "சாப்பாடு",
    },
  },
  bn: {
    line: "{medicine} — {qty} {form}, {times}, {food}, {days} দিন",
    times: { morning: "সকাল", afternoon: "দুপুর", night: "রাত" },
    and: " আর ",
    food: { after: "খাওয়ার পরে", before: "খাওয়ার আগে", empty_stomach: "খালি পেটে", any: "যেকোনো সময়" },
    forms: { tablet: "ট্যাবলেট", capsule: "ক্যাপসুল", spoon: "চামচ", ml: "ml", drop: "ফোঁটা", puff: "পাফ", sachet: "প্যাকেট", syrup: "চামচ" },
    half: "আধা",
    days: "দিন",
    testLine: "{test} করান{note}",
    tests: {
      "Blood test": "রক্ত পরীক্ষা", "Sugar test": "সুগার পরীক্ষা", "Urine test": "প্রস্রাব পরীক্ষা", "X-ray": "এক্স-রে",
      "Chest X-ray": "বুকের এক্স-রে", ECG: "ইসিজি",
    },
    notes: { fasting: "খালি পেটে", tomorrow: "কাল", "next week": "পরের সপ্তাহে", today: "আজ", "day after tomorrow": "পরশু" },
    followUp: "{days} দিন পরে আবার ডাক্তার দেখান",
    ui: {
      title: "আপনার ওষুধ", play: "শুনুন", stop: "থামান", repeat: "আবার বলুন", print: "প্রিন্ট", tests: "পরীক্ষা", followUp: "আবার আসুন",
      scan: "ফোনে খুলতে স্ক্যান করুন", tapInstead: "অথবা ছবিতে ছুঁয়ে বলুন", check: "দেখুন", listening: "শুনছি…",
      noVoice: "এই ডিভাইসে এই ভাষার কণ্ঠ নেই",
    },
    teach: {
      ask: "আপনি এই ওষুধটা কখন খাবেন?",
      askSimple: "সকাল, দুপুর না রাত — কখন? খাওয়ার আগে না পরে?",
      correct: "ঠিক আছে!",
      checkDoctor: "দয়া করে আপনার ডাক্তার বা ফার্মাসিস্টকে জিজ্ঞেস করুন।",
      unclear: "পরিষ্কার শুনতে পাইনি।",
      listenAgain: "চলুন, আরেকবার শুনি।",
      wrongTime: "সময়",
      wrongFood: "খাবার",
    },
  },
};

function fill(tpl: string, values: Record<string, string>): string {
  return tpl.replace(/\{(\w+)\}/g, (_m, k) => values[k] ?? "");
}

export function joinTimes(times: TimeSlot[], lang: Lang): string {
  const t = TEMPLATES[lang];
  const parts = TIME_ORDER.filter((x) => times.includes(x)).map((x) => t.times[x]);
  if (parts.length <= 2) return parts.join(t.and);
  return `${parts.slice(0, -1).join(", ")}${t.and}${parts[parts.length - 1]}`;
}

export function qtyText(qty: number | null, lang: Lang): string {
  if (qty === 0.5) return TEMPLATES[lang].half;
  return qty == null ? "1" : String(qty);
}

export function formText(form: string | null, qty: number | null, lang: Lang): string {
  const t = TEMPLATES[lang];
  const key = form ?? "tablet";
  if ((qty ?? 1) > 1 && t.formsPlural) return t.formsPlural[key] ?? key;
  return t.forms[key] ?? key;
}

export function medicineName(m: Medicine): string {
  return m.strength != null ? `${m.name} ${m.strength}${m.unit ? " " + m.unit : ""}` : m.name;
}

/** The patient sentence for one confirmed medicine, e.g. "Paracetamol 500 mg — 1 गोली, सुबह और रात, खाने के बाद, 3 दिन तक". */
export function medicineLine(m: Medicine, lang: Lang): string {
  const t = TEMPLATES[lang];
  return fill(t.line, {
    medicine: medicineName(m),
    qty: qtyText(m.qty, lang),
    form: formText(m.form, m.qty, lang),
    times: joinTimes(m.times, lang),
    food: t.food[m.food ?? "any"],
    days: String(m.days ?? ""),
  });
}

/** Maps the parser's English note fragments ("fasting (khali pet), tomorrow") to fixed phrases. */
function noteText(note: string, lang: Lang): string {
  const t = TEMPLATES[lang];
  const parts: string[] = [];
  for (const [k, v] of Object.entries(t.notes)) {
    if (new RegExp(`\\b${k}\\b`, "i").test(note) && !(k === "tomorrow" && /day after tomorrow/i.test(note))) parts.push(v);
  }
  return parts.length ? ` (${parts.join(", ")})` : "";
}

export function testLine(test: LabTest, lang: Lang): string {
  const t = TEMPLATES[lang];
  const name = t.tests[test.name] ?? test.name;
  return fill(t.testLine, { test: lang === "en" ? name.toLowerCase() : name, note: noteText(test.note, lang) });
}

export function followUpLine(days: number, lang: Lang): string {
  return fill(TEMPLATES[lang].followUp, { days: String(days) });
}

/** Short read-back summary for the doctor (English or Hindi) before confirming. */
export function doctorSummary(meds: Medicine[], tests: LabTest[], followUpDays: number | null, lang: "en" | "hi"): string[] {
  const lines = meds.map((m) => medicineLine(m, lang));
  tests.forEach((t) => lines.push(testLine(t, lang)));
  if (followUpDays) lines.push(followUpLine(followUpDays, lang));
  return lines;
}
