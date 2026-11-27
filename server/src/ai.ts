import type { ParseResult } from "./parser";
import { parsePrescription } from "./parser";

// Optional AI extraction. Implemented in a later milestone; without a key the app
// always uses the built-in rule-based parser.

function key(name: string): string {
  const v = process.env[name];
  return v && v.trim() && !/^your-.*-here$/.test(v.trim()) ? v.trim() : "";
}

export function aiStatus(): { available: boolean; provider: "anthropic" | "openai" | null } {
  if (key("ANTHROPIC_API_KEY")) return { available: true, provider: "anthropic" };
  if (key("OPENAI_API_KEY")) return { available: true, provider: "openai" };
  return { available: false, provider: null };
}

export async function extractWithAI(transcript: string): Promise<ParseResult> {
  return parsePrescription(transcript);
}
