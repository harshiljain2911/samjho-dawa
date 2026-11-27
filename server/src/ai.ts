import Anthropic from "@anthropic-ai/sdk";
import { newId, normalizeTranscript, TIME_ORDER, withFlags, type Food, type Medicine, type ParseResult, type TimeSlot } from "./parser";

// Optional AI extraction. Only used when a key is set AND the doctor ticks the toggle.
// The AI returns the SAME schema as the rule-based parser, and its output then runs
// through the SAME validation and flags. Any failure falls back to the built-in parser.

function key(name: string): string {
  const v = process.env[name];
  return v && v.trim() && !/^your-.*-here$/.test(v.trim()) ? v.trim() : "";
}

export function aiStatus(): { available: boolean; provider: "anthropic" | "openai" | null } {
  if (key("ANTHROPIC_API_KEY")) return { available: true, provider: "anthropic" };
  if (key("OPENAI_API_KEY")) return { available: true, provider: "openai" };
  return { available: false, provider: null };
}

const nullable = (type: string) => ({ type: [type, "null"] });

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["medicines", "tests", "followUpDays", "unparsed"],
  properties: {
    medicines: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "strength", "unit", "qty", "form", "times", "food", "days", "rawText"],
        properties: {
          name: { type: "string" },
          strength: nullable("number"),
          unit: nullable("string"),
          qty: nullable("number"),
          form: nullable("string"),
          times: { type: "array", items: { type: "string", enum: ["morning", "afternoon", "night"] } },
          food: { type: ["string", "null"], enum: ["after", "before", "empty_stomach", "any", null] },
          days: nullable("number"),
          rawText: { type: "string" },
        },
      },
    },
    tests: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "note"],
        properties: { name: { type: "string" }, note: { type: "string" } },
      },
    },
    followUpDays: nullable("number"),
    unparsed: { type: "array", items: { type: "string" } },
  },
} as const;

const INSTRUCTIONS = `You extract outpatient prescriptions dictated by Indian doctors in Hinglish (Roman or Devanagari, mixed with English).
Return only what was actually said. Never guess or fill in missing values: use null when a value was not said.
Rules:
- Keep each medicine name exactly as heard (do not correct spellings; the app asks the doctor separately).
- strength: the number after the name (e.g. "Paracetamol 500" -> 500, unit "mg").
- qty: how many per dose (ek tablet -> 1, aadhi -> 0.5). form: tablet, capsule, spoon, ml, sachet, drop or puff.
- times: subah/morning -> morning; dopahar/afternoon -> afternoon; shaam/raat/night/evening -> night.
  BD / twice / din mein do baar -> morning+night. TDS / thrice / din mein teen baar -> morning+afternoon+night. OD / once -> morning. HS -> night.
  SOS / as needed -> empty times.
- food: khane ke baad -> after; khane se pehle -> before; khali pet / empty stomach -> empty_stomach; null if not said.
- days: "teen din" -> 3, "ek hafta" -> 7, "ek mahina" -> 30; null if not said.
- tests: blood, sugar, urine, x-ray etc., with a short English note such as "fasting (khali pet), tomorrow".
- followUpDays: only for "N din baad dikhana", "come after one week" and similar.
- unparsed: any words you could not place.`;

interface AiMedicine {
  name: string;
  strength: number | null;
  unit: string | null;
  qty: number | null;
  form: string | null;
  times: string[];
  food: string | null;
  days: number | null;
  rawText: string;
}
interface AiOutput {
  medicines: AiMedicine[];
  tests: { name: string; note: string }[];
  followUpDays: number | null;
  unparsed: string[];
}

async function callAnthropic(transcript: string): Promise<AiOutput> {
  const client = new Anthropic({ apiKey: key("ANTHROPIC_API_KEY"), timeout: 30_000, maxRetries: 1 });
  // Server-side refusal fallback is on ("default" routing). On a refusal we throw and
  // the caller falls back to the rule-based parser.
  const params = {
    model: "claude-opus-5-5",
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
    system: INSTRUCTIONS,
    messages: [{ role: "user", content: transcript }],
  };
  // Cast: keeps this compiling across SDK minor versions whose param types lag the API.
  const res = (await client.beta.messages.create(params as never)) as unknown as Anthropic.Beta.BetaMessage;
  if (res.stop_reason === "refusal") throw new Error("the model declined this request");
  if (res.stop_reason === "max_tokens") throw new Error("the AI response was cut off");
  const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  return JSON.parse(text) as AiOutput;
}

async function callOpenAI(transcript: string): Promise<AiOutput> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key("OPENAI_API_KEY")}` },
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      response_format: { type: "json_schema", json_schema: { name: "prescription", strict: true, schema: SCHEMA } },
      messages: [
        { role: "system", content: INSTRUCTIONS },
        { role: "user", content: transcript },
      ],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI returned ${res.status}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("empty AI response");
  return JSON.parse(content) as AiOutput;
}

const FOODS: Food[] = ["after", "before", "empty_stomach", "any"];
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Converts AI output into our schema, then applies exactly the same validation as the parser. */
export function fromAiOutput(out: AiOutput, transcript: string): ParseResult {
  const medicines: Medicine[] = (Array.isArray(out.medicines) ? out.medicines : []).slice(0, 30).map((m) => {
    const times = TIME_ORDER.filter((t) => Array.isArray(m.times) && m.times.includes(t)) as TimeSlot[];
    const qty = num(m.qty);
    return withFlags({
      id: newId(),
      name: String(m.name ?? "").trim(),
      strength: num(m.strength),
      unit: m.unit ? String(m.unit) : null,
      qty: qty ?? 1,
      qtyAssumed: qty == null,
      form: m.form ? String(m.form).toLowerCase() : null,
      times,
      food: FOODS.includes(m.food as Food) ? (m.food as Food) : null,
      days: num(m.days),
      rawText: String(m.rawText ?? ""),
      flags: [],
      asNeeded: times.length === 0,
    });
  });
  const followUpDays = num(out.followUpDays);
  return {
    medicines,
    tests: (Array.isArray(out.tests) ? out.tests : []).map((t) => ({ name: String(t.name ?? ""), note: String(t.note ?? "") })).filter((t) => t.name),
    followUp: followUpDays && followUpDays > 0 ? { inDays: followUpDays } : null,
    unparsed: (Array.isArray(out.unparsed) ? out.unparsed : []).map(String),
    normalized: normalizeTranscript(transcript),
  };
}

export async function extractWithAI(transcript: string): Promise<ParseResult> {
  const status = aiStatus();
  if (!status.available) throw new Error("AI key not set");
  const out = status.provider === "anthropic" ? await callAnthropic(transcript) : await callOpenAI(transcript);
  return fromAiOutput(out, transcript);
}
