export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[b.length];
}

/**
 * A rough phonetic key so that spellings produced by Indian-accent speech recognition
 * or Devanagari transliteration land close together:
 * "paracetamol" / "parasitamol" / "pairaasitaamol" → similar keys.
 */
export function phoneticKey(s: string): string {
  let k = s.toLowerCase().replace(/[^a-z0-9]/g, "");
  k = k
    .replace(/ph/g, "f")
    .replace(/ck/g, "k")
    .replace(/c(?=[eiy])/g, "s")
    .replace(/c/g, "k")
    .replace(/q/g, "k")
    .replace(/x/g, "ks")
    .replace(/z/g, "j")
    .replace(/w/g, "v")
    .replace(/([kgbdtsj])h/g, "$1")
    .replace(/ee|ie/g, "i")
    .replace(/oo/g, "u")
    .replace(/ai|ay/g, "e")
    .replace(/au|ow/g, "o")
    .replace(/y/g, "i")
    .replace(/(.)\1+/g, "$1");
  k = k.replace(/aa/g, "a");
  if (k.length > 4) k = k.replace(/[ea]$/, "");
  return k;
}

/** Maximum edit distance (on phonetic keys) we accept as a "Did you mean" suggestion. */
export function fuzzyThreshold(len: number): number {
  if (len < 5) return 0;
  if (len <= 6) return 1;
  if (len <= 9) return 2;
  return 3;
}
