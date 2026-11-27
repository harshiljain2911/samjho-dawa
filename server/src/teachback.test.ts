import { describe, expect, it } from "vitest";
// The teach-back matcher lives in the client; it is plain TypeScript, so we test it here too.
import { compareAnswer, parseAnswer } from "../../client/src/i18n/teachback";
import type { Medicine } from "../../client/src/types";

const med = (times: Medicine["times"], food: Medicine["food"]): Medicine => ({
  id: "x", name: "Paracetamol", strength: 500, unit: "mg", qty: 1, form: "tablet", times, food, days: 3, rawText: "", flags: [],
});

describe("teach-back answer matching", () => {
  it("Hindi Devanagari answer that matches → correct", () => {
    const a = parseAnswer("सुबह और रात, खाने के बाद", "hi");
    expect(a).toMatchObject({ times: ["morning", "night"], food: "after", understood: true });
    expect(compareAnswer(med(["morning", "night"], "after"), a).verdict).toBe("correct");
  });

  it("Roman Hinglish answer with a count ('din mein do baar') maps to morning + night", () => {
    const a = parseAnswer("din mein do baar khane ke baad", "hi");
    expect(a.times).toEqual(["morning", "night"]);
  });

  it("partial answer: right time, wrong food", () => {
    const c = compareAnswer(med(["morning"], "empty_stomach"), parseAnswer("subah khane ke baad", "hi"));
    expect(c.verdict).toBe("partial");
    expect(c.timesOk).toBe(true);
    expect(c.foodOk).toBe(false);
  });

  it("Tamil and Bengali keywords", () => {
    expect(parseAnswer("காலை சாப்பிட்ட பிறகு", "ta")).toMatchObject({ times: ["morning"], food: "after" });
    expect(parseAnswer("রাতে খাওয়ার পরে", "bn")).toMatchObject({ times: ["night"], food: "after" });
  });

  it("unrelated speech is unclear, never guessed", () => {
    const a = parseAnswer("haan ji theek hai", "hi");
    expect(a.understood).toBe(false);
    expect(compareAnswer(med(["night"], null), a).verdict).toBe("unclear");
  });

  it("'sone se pehle' means night, not before food", () => {
    const a = parseAnswer("सोने से पहले", "hi");
    expect(a).toMatchObject({ times: ["night"], food: null });
  });
});
