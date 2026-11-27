// Number words (Roman Hindi + English) → digits. Devanagari number words are first
// transliterated to these Roman forms in devanagari.ts.

const UNITS: Record<string, number> = {
  // Hindi (Roman)
  ek: 1, ik: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4,
  paanch: 5, panch: 5, paach: 5, panj: 5,
  chhe: 6, chhah: 6, chah: 6, chhai: 6, che: 6, cheh: 6,
  saat: 7, aath: 8, aat: 8, nau: 9,
  // English
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
};

const TEENS_AND_HINDI_TENS: Record<string, number> = {
  das: 10, dus: 10, ten: 10,
  gyarah: 11, gyara: 11, eleven: 11,
  barah: 12, baarah: 12, twelve: 12,
  terah: 13, thirteen: 13,
  chaudah: 14, chauda: 14, fourteen: 14,
  pandrah: 15, pandra: 15, fifteen: 15,
  solah: 16, sola: 16, sixteen: 16,
  satrah: 17, satra: 17, seventeen: 17,
  atharah: 18, athara: 18, eighteen: 18,
  unnis: 19, unees: 19, nineteen: 19,
  bees: 20, ikkis: 21, baais: 22, bais: 22, teis: 23, chaubis: 24, chaubees: 24,
  pachchis: 25, pachis: 25, chhabbis: 26, sattais: 27, satais: 27, atthais: 28, athais: 28,
  untis: 29, untees: 29, tees: 30, chalis: 40, chaalis: 40, pachas: 50, pachaas: 50,
  sattar: 70, assi: 80, nabbe: 90,
};

const ENGLISH_TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

const FRACTIONS: Record<string, number> = {
  aadha: 0.5, aadhi: 0.5, adha: 0.5, adhi: 0.5, half: 0.5,
  dedh: 1.5, derh: 1.5, dhai: 2.5, dhaai: 2.5,
};

const MULTIPLIERS: Record<string, number> = {
  sau: 100, hundred: 100, hazar: 1000, hazaar: 1000, thousand: 1000,
};

type Kind = "unit" | "teen" | "tens" | "fraction" | "mult" | "digit";

function classify(tok: string): { kind: Kind; value: number } | null {
  if (/^\d+(\.\d+)?$/.test(tok)) return { kind: "digit", value: parseFloat(tok) };
  if (tok in UNITS) return { kind: "unit", value: UNITS[tok] };
  if (tok in TEENS_AND_HINDI_TENS) return { kind: "teen", value: TEENS_AND_HINDI_TENS[tok] };
  if (tok in ENGLISH_TENS) return { kind: "tens", value: ENGLISH_TENS[tok] };
  if (tok in FRACTIONS) return { kind: "fraction", value: FRACTIONS[tok] };
  if (tok in MULTIPLIERS) return { kind: "mult", value: MULTIPLIERS[tok] };
  return null;
}

export function isNumberWord(tok: string): boolean {
  return classify(tok) !== null && !/^\d/.test(tok);
}

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

/**
 * Converts runs of number words into a single digit token.
 * "twenty one" → 21, "paanch sau" → 500, "six fifty" → 650, "60 hazar" → 60000,
 * but "do teen" stays two numbers (2 3) because that is a range, not a compound.
 */
export function normalizeNumbers(tokens: string[]): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < tokens.length) {
    const first = classify(tokens[i]);
    // A lone multiplier word ("hundred") with nothing before it is not a number.
    if (!first || first.kind === "mult") {
      out.push(tokens[i]);
      i++;
      continue;
    }
    let value = first.value;
    let lastKind: Kind = first.kind;
    let sawMult = false;
    let j = i + 1;
    while (j < tokens.length) {
      const c = classify(tokens[j]);
      if (!c) break;
      if (c.kind === "mult") {
        value = value * c.value;
        sawMult = true;
      } else if (lastKind === "tens" && c.kind === "unit") {
        value += c.value; // twenty one
      } else if (sawMult && (c.kind === "unit" || c.kind === "teen" || c.kind === "tens") && lastKind === "mult") {
        value += c.value; // five hundred fifty
      } else if (lastKind === "unit" && first.kind === "unit" && j === i + 1 && c.kind === "tens") {
        value = value * 100 + c.value; // six fifty → 650 (and the number ends here)
        j++;
        break;
      } else {
        break;
      }
      lastKind = c.kind;
      j++;
    }
    out.push(fmt(value));
    i = j;
  }
  return out;
}

export function timesFromCount(n: number): ("morning" | "afternoon" | "night")[] {
  if (n <= 1) return ["morning"];
  if (n === 2) return ["morning", "night"];
  return ["morning", "afternoon", "night"];
}
