// Devanagari handling. Speech recognition (hi-IN) and Wispr Flow can return Hindi in
// Devanagari script. We map known words to the Roman Hinglish the rest of the parser
// understands, and phonetically transliterate anything else (usually medicine names),
// which the fuzzy matcher then compares against the medicine list.

const DEV_RANGE = "ऀ-ॿ";
const NOT_DEV_BEFORE = `(?<![${DEV_RANGE}])`;
const NOT_DEV_AFTER = `(?![${DEV_RANGE}])`;

const DEV_DIGITS: Record<string, string> = {
  "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
};

/** Known Devanagari words and phrases → Roman. Longest phrases are applied first. */
const KEYWORDS: [string, string][] = [
  ["खाना खाने के बाद", "khane ke baad"],
  ["खाने के बाद", "khane ke baad"],
  ["खाने से पहले", "khane se pehle"],
  ["खाने के पहले", "khane se pehle"],
  ["नाश्ते के बाद", "nashte ke baad"],
  ["नाश्ते से पहले", "nashte se pehle"],
  ["खाली पेट", "khali pet"],
  ["सोने से पहले", "sone se pehle"],
  ["दिन में", "din mein"],
  ["एक्स-रे", "xray"], ["एक्स रे", "xray"], ["एक्सरे", "xray"],
  ["सुबह", "subah"], ["सवेरे", "savere"], ["दोपहर", "dopahar"], ["शाम", "shaam"], ["रात", "raat"],
  ["को", "ko"], ["और", "aur"], ["दिन", "din"], ["दिनों", "din"], ["में", "mein"], ["मे", "mein"],
  ["बार", "baar"], ["बाद", "baad"], ["पहले", "pehle"], ["तक", "tak"], ["रोज़", "roz"], ["रोज", "roz"],
  ["गोली", "goli"], ["गोलियां", "goli"], ["टैबलेट", "tablet"], ["टेबलेट", "tablet"], ["टेबलेट्स", "tablet"],
  ["कैप्सूल", "capsule"], ["चम्मच", "chammach"], ["बूंद", "boond"], ["पुड़िया", "pudiya"], ["पाउच", "sachet"],
  ["हफ्ते", "hafte"], ["हफ़्ते", "hafte"], ["हफ्ता", "hafta"], ["हफ़्ता", "hafta"], ["सप्ताह", "hafta"],
  ["महीना", "mahina"], ["महीने", "mahine"],
  ["दिखाना", "dikhana"], ["दिखाएं", "dikhana"], ["दिखाइए", "dikhana"], ["दिखाएँ", "dikhana"], ["दिखाओ", "dikhana"],
  ["आना", "aana"], ["आइए", "aana"], ["आएं", "aana"], ["आएँ", "aana"], ["आओ", "aana"],
  ["जांच", "test"], ["जाँच", "test"], ["टेस्ट", "test"], ["ब्लड", "blood"], ["खून", "khoon"],
  ["शुगर", "sugar"], ["पेशाब", "peshab"], ["यूरिन", "urine"], ["फास्टिंग", "fasting"],
  ["कल", "kal"], ["परसों", "parso"], ["अगले", "agle"], ["लेना", "lena"], ["लें", "lena"], ["लेनी", "lena"],
  ["एमजी", "mg"], ["मिलीग्राम", "mg"], ["एम जी", "mg"], ["की", "ki"], ["का", "ka"], ["के", "ke"], ["से", "se"],
  // numbers
  ["एक", "ek"], ["दो", "do"], ["तीन", "teen"], ["चार", "char"], ["पांच", "paanch"], ["पाँच", "paanch"],
  ["छह", "chhe"], ["छः", "chhe"], ["छे", "chhe"], ["सात", "saat"], ["आठ", "aath"], ["नौ", "nau"], ["दस", "das"],
  ["ग्यारह", "gyarah"], ["बारह", "barah"], ["तेरह", "terah"], ["चौदह", "chaudah"], ["पंद्रह", "pandrah"],
  ["पन्द्रह", "pandrah"], ["सोलह", "solah"], ["बीस", "bees"], ["तीस", "tees"], ["चालीस", "chalis"],
  ["पचास", "pachas"], ["सौ", "sau"], ["हज़ार", "hazar"], ["हजार", "hazar"],
  ["आधा", "aadha"], ["आधी", "aadhi"], ["डेढ़", "dedh"], ["ढाई", "dhai"],
];

const CONSONANTS: Record<string, string> = {
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "n", "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "n",
  "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n", "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
  "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m", "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh",
  "ष": "sh", "स": "s", "ह": "h", "ळ": "l",
};
const NUKTA_CONSONANTS: Record<string, string> = { "क": "q", "ख": "kh", "ग": "g", "ज": "z", "ड": "r", "ढ": "rh", "फ": "f" };
const VOWELS: Record<string, string> = {
  "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo", "ऋ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ऑ": "o",
};
const MATRAS: Record<string, string> = {
  "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo", "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o", "ॅ": "e",
};
const VIRAMA = "्";
const NUKTA = "़";

/** Phonetic Devanagari → Roman transliteration with final-schwa deletion. */
export function transliterateWord(word: string): string {
  const chars = Array.from(word);
  let out = "";
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch in CONSONANTS) {
      let base = CONSONANTS[ch];
      let next = chars[i + 1];
      if (next === NUKTA) {
        base = NUKTA_CONSONANTS[ch] ?? base;
        i++;
        next = chars[i + 1];
      }
      out += base;
      if (next && next in MATRAS) {
        out += MATRAS[next];
        i++;
      } else if (next === VIRAMA) {
        i++;
      } else if (i < chars.length - 1) {
        // Inherent vowel. Dropped at the end of a word, and in V-C(a)-CV contexts
        // (Hindi schwa deletion): मेटफॉर्मिन → metphormin, not metaphormin.
        const prev = chars[i - 1];
        const afterNext = chars[i + 2];
        const prevIsVowel = prev !== undefined && (prev in MATRAS || prev in VOWELS);
        const nextIsConsonantWithVowel = next in CONSONANTS && afterNext !== undefined && afterNext in MATRAS;
        if (!(prevIsVowel && nextIsConsonantWithVowel)) out += "a";
      }
    } else if (ch in VOWELS) {
      out += VOWELS[ch];
    } else if (ch === "ं" || ch === "ँ") {
      out += "n";
    } else if (ch === "ः") {
      out += "h";
    } else if (ch in DEV_DIGITS) {
      out += DEV_DIGITS[ch];
    }
  }
  return out;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function hasDevanagari(s: string): boolean {
  return /[ऀ-ॿ]/.test(s);
}

/**
 * Converts all Devanagari in a string to Roman.
 * @param extra additional [devanagari, roman] pairs, e.g. medicine names from medicines.json
 */
export function devanagariToRoman(input: string, extra: [string, string][] = []): string {
  if (!hasDevanagari(input)) return input;
  let s = input.replace(/[०-९]/g, (d) => DEV_DIGITS[d]);
  s = s.replace(/।|॥/g, " . ");
  const all = [...extra, ...KEYWORDS].sort((a, b) => b[0].length - a[0].length);
  for (const [dev, roman] of all) {
    const re = new RegExp(`${NOT_DEV_BEFORE}${escapeRe(dev)}${NOT_DEV_AFTER}`, "g");
    s = s.replace(re, ` ${roman} `);
  }
  // Whatever Devanagari is left (unknown words, misspelt medicine names) → phonetic Roman.
  s = s.replace(new RegExp(`[${DEV_RANGE}]+`, "g"), (w) => ` ${transliterateWord(w)} `);
  return s;
}
