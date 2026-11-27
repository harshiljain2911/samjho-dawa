/**
 * A mutable working copy of a sentence. Each extractor "takes" the text it understood
 * (replacing it with spaces), so later extractors cannot reuse the same words and
 * whatever is left at the end is reported to the doctor as not understood.
 */
export class Work {
  private s: string;

  constructor(text: string) {
    this.s = ` ${text} `;
  }

  take(re: RegExp): RegExpExecArray | null {
    const r = new RegExp(re.source, re.flags.replace("g", ""));
    const m = r.exec(this.s);
    if (!m) return null;
    this.s = this.s.slice(0, m.index) + " ".repeat(m[0].length) + this.s.slice(m.index + m[0].length);
    return m;
  }

  takeAll(re: RegExp): RegExpExecArray[] {
    const out: RegExpExecArray[] = [];
    let m: RegExpExecArray | null;
    while ((m = this.take(re))) out.push(m);
    return out;
  }

  has(re: RegExp): boolean {
    return new RegExp(re.source, re.flags.replace("g", "")).test(this.s);
  }

  rest(): string {
    return this.s.replace(/\s+/g, " ").trim();
  }
}
