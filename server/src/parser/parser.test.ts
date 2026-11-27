import { describe, expect, it } from "vitest";
import { applyCorrection, isConfirmable, normalizeTranscript, parsePrescription, validateMedicine } from "./index";
import { transliterateWord } from "./devanagari";
import { levenshtein, phoneticKey } from "./fuzzy";
import { normalizeNumbers } from "./numbers";

const codes = (m: { flags: { code: string }[] }) => m.flags.map((f) => f.code);

describe("sample prescriptions (Roman Hinglish)", () => {
  it("sample 1: paracetamol + pantoprazole + fasting blood test", () => {
    const r = parsePrescription(
      "Paracetamol 500, ek tablet subah shaam khane ke baad, teen din. Pantoprazole 40, ek tablet subah khali pet, paanch din. Kal blood test khali pet.",
    );
    expect(r.medicines).toHaveLength(2);
    const [p, q] = r.medicines;
    expect(p).toMatchObject({ name: "Paracetamol", strength: 500, unit: "mg", qty: 1, form: "tablet", times: ["morning", "night"], food: "after", days: 3 });
    expect(q).toMatchObject({ name: "Pantoprazole", strength: 40, times: ["morning"], food: "empty_stomach", days: 5 });
    expect(p.flags).toEqual([]);
    expect(r.tests).toEqual([{ name: "Blood test", note: "fasting (khali pet), tomorrow" }]);
    expect(r.unparsed).toEqual([]);
  });

  it("sample 2: din mein teen baar, raat ko, follow-up after a week", () => {
    const r = parsePrescription(
      "Amoxicillin 500 ek capsule din mein teen baar khane ke baad saat din. Cetirizine 10 ek tablet raat ko paanch din. Ek hafte baad dikhana.",
    );
    expect(r.medicines[0]).toMatchObject({ name: "Amoxicillin", qty: 1, form: "capsule", times: ["morning", "afternoon", "night"], food: "after", days: 7 });
    expect(r.medicines[1]).toMatchObject({ name: "Cetirizine", strength: 10, times: ["night"], food: null, days: 5 });
    expect(codes(r.medicines[1])).toContain("food_missing");
    expect(r.followUp).toEqual({ inDays: 7 });
  });

  it("sample 3: subah aur raat, tees din, fasting sugar test next week", () => {
    const r = parsePrescription("Metformin 500 ek tablet subah aur raat khane ke baad tees din. Sugar test fasting next week.");
    expect(r.medicines[0]).toMatchObject({ name: "Metformin", strength: 500, times: ["morning", "night"], food: "after", days: 30 });
    expect(r.tests[0].name).toBe("Sugar test");
    expect(r.tests[0].note).toContain("fasting");
    expect(r.tests[0].note).toContain("next week");
    expect(r.followUp).toBeNull();
  });

  it("works without punctuation (raw speech output)", () => {
    const r = parsePrescription(
      "paracetamol 500 ek tablet subah shaam khane ke baad teen din pantoprazole 40 ek tablet subah khali pet paanch din kal blood test khali pet",
    );
    expect(r.medicines.map((m) => m.name)).toEqual(["Paracetamol", "Pantoprazole"]);
    expect(r.medicines[1].food).toBe("empty_stomach");
    expect(r.tests).toHaveLength(1);
  });
});

describe("Devanagari and mixed script", () => {
  it("parses a fully Devanagari prescription", () => {
    const r = parsePrescription("पैरासिटामोल 500 एक गोली सुबह शाम खाने के बाद तीन दिन");
    expect(r.medicines[0]).toMatchObject({ name: "Paracetamol", strength: 500, qty: 1, form: "tablet", times: ["morning", "night"], food: "after", days: 3 });
  });

  it("parses Devanagari digits and khali pet", () => {
    const r = parsePrescription("पैंटोप्राजोल ४० एक गोली सुबह खाली पेट पांच दिन");
    expect(r.medicines[0]).toMatchObject({ name: "Pantoprazole", strength: 40, times: ["morning"], food: "empty_stomach", days: 5 });
  });

  it("parses mixed Roman medicine name with Devanagari instructions", () => {
    const r = parsePrescription("Cetirizine 10 एक गोली रात को पांच दिन, एक हफ्ते बाद दिखाना");
    expect(r.medicines[0]).toMatchObject({ name: "Cetirizine", times: ["night"], days: 5 });
    expect(r.followUp).toEqual({ inDays: 7 });
  });

  it("transliterates unknown Devanagari medicine names and asks 'Did you mean'", () => {
    expect(transliterateWord("मेटफॉर्मिन")).toBe("metphormin");
    const r = parsePrescription("मेटफोर्मिन्न 500 एक गोली सुबह रात खाने के बाद तीस दिन");
    const flag = r.medicines[0].flags.find((f) => f.code === "fuzzy_match");
    expect(flag?.suggestion).toBe("Metformin");
  });

  it("Devanagari blood test with khoon ki jaanch", () => {
    const r = parsePrescription("कल खून की जांच खाली पेट");
    expect(r.tests).toEqual([{ name: "Blood test", note: "fasting (khali pet), tomorrow" }]);
  });
});

describe("abbreviations and frequency", () => {
  it("BD → morning + night", () => {
    const r = parsePrescription("Paracetamol 650 1 tablet BD after food 5 days");
    expect(r.medicines[0]).toMatchObject({ strength: 650, times: ["morning", "night"], food: "after", days: 5 });
  });

  it("TDS / TID → three times", () => {
    expect(parsePrescription("Amoxicillin 500 1 cap TDS after meals 5 days").medicines[0].times).toEqual(["morning", "afternoon", "night"]);
    expect(parsePrescription("Ibuprofen 400 1 tab t.i.d. after food 3 days").medicines[0].times).toEqual(["morning", "afternoon", "night"]);
  });

  it("OD → morning, HS → night", () => {
    expect(parsePrescription("Atorvastatin 10 1 tablet HS 30 days").medicines[0].times).toEqual(["night"]);
    expect(parsePrescription("Amlodipine 5 1 tablet OD 30 days").medicines[0].times).toEqual(["morning"]);
  });

  it("English: twice a day, once a day, for two weeks / a month", () => {
    const a = parsePrescription("Cefixime 200 one tablet twice a day after food for two weeks").medicines[0];
    expect(a).toMatchObject({ times: ["morning", "night"], days: 14, qty: 1 });
    const b = parsePrescription("Telmisartan 40 one tablet once a day before food for 1 month").medicines[0];
    expect(b).toMatchObject({ times: ["morning"], food: "before", days: 30 });
  });

  it("1-0-1 schedule notation", () => {
    const r = parsePrescription("Metformin 500 1-0-1 after food 30 days");
    expect(r.medicines[0]).toMatchObject({ times: ["morning", "night"], qty: 1, days: 30 });
  });

  it("do hafte = 14 days, ek mahina = 30 days, khane se pehle = before", () => {
    expect(parsePrescription("Pantoprazole 40 ek tablet subah khane se pehle do hafte").medicines[0]).toMatchObject({ food: "before", days: 14 });
    expect(parsePrescription("Vitamin D3 60000 ek sachet subah ek mahina").medicines[0]).toMatchObject({ name: "Vitamin D3", strength: 60000, days: 30 });
  });
});

describe("numbers", () => {
  it("normalises compound and Hindi number words", () => {
    expect(normalizeNumbers("twenty one din".split(" "))).toEqual(["21", "din"]);
    expect(normalizeNumbers("paanch sau".split(" "))).toEqual(["500"]);
    expect(normalizeNumbers("six fifty".split(" "))).toEqual(["650"]);
    expect(normalizeNumbers("pandrah din".split(" "))).toEqual(["15", "din"]);
    expect(normalizeNumbers("aadhi goli".split(" "))).toEqual(["0.5", "goli"]);
  });

  it("spoken strengths: 'paracetamol six fifty', 'five hundred mg'", () => {
    expect(parsePrescription("Paracetamol six fifty one tablet twice a day after food three days").medicines[0].strength).toBe(650);
    expect(parsePrescription("Metformin five hundred mg one tablet morning night thirty days").medicines[0].strength).toBe(500);
  });
});

describe("misspellings and fuzzy matching (never silently corrected)", () => {
  it("'paracitamol' and 'pantoprazol' keep the heard name and suggest the real one", () => {
    const r = parsePrescription("paracitamol 500 1 tablet BD 3 days. pantoprazol 40 1 tablet OD khali pet 5 din");
    expect(r.medicines[0].name).toBe("Paracitamol");
    expect(r.medicines[0].flags.find((f) => f.code === "fuzzy_match")?.suggestion).toBe("Paracetamol");
    expect(r.medicines[1].flags.find((f) => f.code === "fuzzy_match")?.suggestion).toBe("Pantoprazole");
    expect(isConfirmable(r.medicines)).toBe(false);
  });

  it("answering 'No' to Did-you-mean keeps the name with a not-in-list warning", () => {
    const m = parsePrescription("paracitamol 500 1 tablet BD after food 3 days").medicines[0];
    const flags = validateMedicine({ ...m, nameConfirmed: true });
    expect(flags.map((f) => f.code)).toContain("not_in_list");
    expect(flags.every((f) => !f.blocking)).toBe(true);
  });

  it("phonetic key and levenshtein behave", () => {
    expect(levenshtein("kitten", "sitting")).toBe(3);
    expect(phoneticKey("Pantoprazole")).toBe(phoneticKey("pantoprazol"));
  });

  it("unknown medicine is kept and flagged as not in list", () => {
    const r = parsePrescription("Xyzomab 20 ek tablet raat ko paanch din");
    expect(r.medicines[0]).toMatchObject({ name: "Xyzomab", strength: 20, times: ["night"], days: 5 });
    expect(codes(r.medicines[0])).toContain("not_in_list");
  });
});

describe("missing fields and safety flags", () => {
  it("missing days and timing are blocking flags", () => {
    const m = parsePrescription("Cetirizine 10 ek tablet").medicines[0];
    expect(codes(m)).toEqual(expect.arrayContaining(["times_missing", "days_missing", "food_missing"]));
    expect(isConfirmable([m])).toBe(false);
  });

  it("missing quantity is assumed 1 but flagged", () => {
    const m = parsePrescription("Paracetamol 500 subah shaam khane ke baad 3 din").medicines[0];
    expect(m.qty).toBe(1);
    expect(codes(m)).toContain("qty_assumed");
    expect(isConfirmable([m])).toBe(true);
  });

  it("flags unusual strength and high daily dose", () => {
    const a = parsePrescription("Pantoprazole 45 1 tablet OD 5 days").medicines[0];
    expect(codes(a)).toContain("strength_unusual");
    const b = parsePrescription("Paracetamol 1000 2 tablet din mein teen baar khane ke baad 3 din").medicines[0];
    expect(codes(b)).toContain("dose_high");
  });

  it("SOS is flagged and not guessed", () => {
    const m = parsePrescription("Paracetamol 500 ek tablet bukhar hone par 3 din").medicines[0];
    expect(m.times).toEqual([]);
    expect(codes(m)).toContain("as_needed");
  });

  it("puts words it does not understand into unparsed", () => {
    const r = parsePrescription("Paracetamol 500 ek tablet subah shaam khane ke baad teen din. Aaram karna aur garam paani peena.");
    expect(r.unparsed.join(" ")).toContain("aaram");
  });
});

describe("corrections", () => {
  const base = () => {
    const r = parsePrescription(
      "Paracetamol 500, ek tablet subah shaam khane ke baad, teen din. Pantoprazole 40, ek tablet subah khali pet, paanch din.",
    );
    return { medicines: r.medicines, tests: r.tests, followUp: r.followUp };
  };

  it("'pantoprazole saat din' updates only the days", () => {
    const res = applyCorrection(base(), "pantoprazole saat din");
    expect(res.ok).toBe(true);
    expect(res.prescription.medicines[1]).toMatchObject({ days: 7, strength: 40, times: ["morning"], food: "empty_stomach" });
    expect(res.prescription.medicines[0].days).toBe(3);
  });

  it("'change pantoprazole to 7 days' (English)", () => {
    const res = applyCorrection(base(), "change pantoprazole to 7 days");
    expect(res.prescription.medicines[1].days).toBe(7);
  });

  it("changes timing and strength, removes and adds medicines", () => {
    let p = applyCorrection(base(), "paracetamol 650 din mein teen baar").prescription;
    expect(p.medicines[0]).toMatchObject({ strength: 650, times: ["morning", "afternoon", "night"] });
    p = applyCorrection(p, "remove pantoprazole").prescription;
    expect(p.medicines.map((m) => m.name)).toEqual(["Paracetamol"]);
    p = applyCorrection(p, "add cetirizine 10 ek tablet raat ko paanch din").prescription;
    expect(p.medicines.map((m) => m.name)).toEqual(["Paracetamol", "Cetirizine"]);
  });

  it("asks for the medicine name when ambiguous", () => {
    const res = applyCorrection(base(), "saat din");
    expect(res.ok).toBe(false);
  });
});

describe("normalisation", () => {
  it("handles 500mg, dotted abbreviations and Devanagari danda", () => {
    expect(normalizeTranscript("Paracetamol 500mg b.d.")).toBe("paracetamol 500 mg bd");
    expect(normalizeTranscript("सुबह। रात")).toBe("subah | raat");
  });
});

describe("optional AI path", () => {
  it("AI output is validated with the same rules (fuzzy names flagged, missing days blocking)", async () => {
    const { fromAiOutput } = await import("../ai");
    const r = fromAiOutput(
      {
        medicines: [{ name: "pantoprazol", strength: 40, unit: "mg", qty: 1, form: "tablet", times: ["morning"], food: "empty_stomach", days: null, rawText: "" }],
        tests: [],
        followUpDays: 7,
        unparsed: [],
      },
      "pantoprazol 40 subah khali pet",
    );
    const codes = r.medicines[0].flags.map((f) => f.code);
    expect(codes).toContain("fuzzy_match");
    expect(codes).toContain("days_missing");
    expect(r.followUp).toEqual({ inDays: 7 });
  });

  it("without a key the AI path reports unavailable", async () => {
    const { aiStatus } = await import("../ai");
    const saved = [process.env.ANTHROPIC_API_KEY, process.env.OPENAI_API_KEY];
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.OPENAI_API_KEY;
    expect(aiStatus()).toEqual({ available: false, provider: null });
    if (saved[0] !== undefined) process.env.ANTHROPIC_API_KEY = saved[0];
    if (saved[1] !== undefined) process.env.OPENAI_API_KEY = saved[1];
  });
});
