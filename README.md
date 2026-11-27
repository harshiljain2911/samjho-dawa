# Samjho Dawa (समझो दवा, "understand your medicine")

**India Runs on Voice hackathon (Scaler × Wispr Flow), Healthcare.** Working prototype, dummy data only, **not for clinical use**.

## The problem
- In busy government OPDs a doctor gets 2 to 5 minutes per patient and writes a hurried prescription full of abbreviations (BD, TDS, OD).
- Many patients cannot read English, or cannot read at all. Many are elderly, or are migrants who speak another language.
- They leave without knowing when and how to take their medicines.

**Samjho Dawa:** the doctor dictates in Hinglish and checks a structured table. After Confirm, the patient gets a slip with big pictures, audio in Hindi, Tamil, Bengali or English, a QR code, and a "repeat it back" check.

## Run it (one command)

```bash
docker compose up --build
```

Then open **http://localhost:3000** in **Chrome**. No API keys and no `.env` file are needed.

Without Docker: `npm install && npm run build && npm start` (Node 20+), then open the same URL. Tests: `npm test`.

## 60-second demo script for judges
1. Open http://localhost:3000. Keep **Patient language** on Hindi.
2. Click **Load sample → Fever + acidity**. The raw transcript appears on the left ("What was heard") and the structured table on the right. Paracetamol is morning + night, after food, 3 days. Pantoprazole is morning, empty stomach, 5 days. Below them is a fasting blood test.
3. In **Correct by voice or text**, type `pantoprazole saat din` (or tap the mic and say it), then press **Apply**. Only that row changes, to 7 days.
4. Try the safety gate: clear a **Days** box. The row turns orange and **Confirm** locks. Put the value back.
5. Press **Read back (हिन्दी)** to hear the summary, then the big green **Confirm**.
6. The patient slip opens at `/p/<id>`. It has sun, half-sun and moon icons, plate icons, tablet counts, a days calendar, a **सुनें** (Play) button that reads slowly, a QR code and a **Print** button.
7. On a card, press **दोहराएं** (Repeat it back) and answer aloud, e.g. "सुबह और रात खाने के बाद". Or tap the pictures and press **जांचें**. A right answer gets a big green tick and "सही है!". A wrong one marks the wrong part, replays the instruction and says to check with the doctor or pharmacist.
8. Also try **Throat infection** (din mein teen baar, raat ko, ek hafte baad dikhana) and **Diabetes** (subah aur raat, tees din, fasting sugar test). For misspellings, type `paracitamol 500 BD 3 days` and the app asks "Did you mean Paracetamol?" with Yes/No.

The Wispr Flow path: click in the box labelled **"Or dictate with Wispr Flow here"** and dictate with Wispr Flow, which types into the focused field. Then press **Process**.

## Architecture

```
Doctor voice (Chrome Web Speech, en-IN / hi-IN)  ─┐
Wispr Flow / typing into the text box             ├─▶ transcript ─▶ POST /api/extract
Load-sample buttons                               ─┘                     │
                                    rule-based parser (default) ◀────────┤──▶ optional AI (same JSON schema)
                                                │                                    │
                                                └──────▶ same validation + flags ◀───┘
                                                                  │
                         editable table + orange flags + "Did you mean?" + raw transcript
                         corrections by voice/text (POST /api/correct) + read-back (TTS)
                                                                  │
                                  CONFIRM (locked until every row has name, qty, timing, days;
                                           re-checked on the server)
                                                                  │
                         POST /api/prescriptions ─▶ in-memory + JSON file ─▶ /p/:id patient slip
                                                                  │
                     fixed-template text (hi/en/ta/bn) + SVG pictograms + slow TTS + QR + print
                                                                  │
                     teach-back: ask aloud ─▶ listen (patient language) or tap icons ─▶ compare
```

- **One container.** An Express (TypeScript) server serves the built React + Vite app and the JSON API on port 3000.
- **Storage:** in memory, mirrored to `server/storage/prescriptions.json`. Dummy data only. **Audio is never stored or sent to our server.** Speech recognition and synthesis run in the browser.
- **QR:** generated locally with the `qrcode` package from `window.location.origin`, so it works for a phone on the same network.

### Rule-based vs optional AI
| | Built-in parser (default) | Optional AI |
|---|---|---|
| Needs a key | No | `ANTHROPIC_API_KEY` (Claude Opus 5.5) or `OPENAI_API_KEY` |
| Where | `server/src/parser/` (pure functions, 39 unit tests in total) | `server/src/ai.ts` |
| Output | `{ medicines, tests, followUp, unparsed }` | the **same** schema |
| Safety checks | `validate.ts` flags | the **same** `validate.ts` flags |

The parser handles Roman Hinglish, Devanagari and mixed text. It understands number words (ek…tees, one…thirty, एक…तीस, "six fifty" = 650), BD/TDS/OD/HS, "1-0-1" schedules, food phrases, durations (din, hafte, mahina), tests and follow-ups. It fuzzy-matches against 88 common generics in `server/data/medicines.json`.

Flags are shown in orange and are **never silently fixed**: medicine not in list, "Did you mean…?" (fuzzy match), unusual strength, daily dose above a conservative review limit, missing quantity, timing, days or food, SOS, and frequency/timing conflicts. Words the parser does not understand are listed for the doctor under "Not understood".

Without a key, the AI toggle is disabled and reads **"AI key not set, using built-in parser"**. If an AI call fails, the app falls back to the parser and shows a warning. The Anthropic call has server-side refusal fallback enabled.

## Known limits
- Browser speech needs **Chrome** (desktop or Android) and, in Chrome, an internet connection for recognition. Without it the app says "Voice input needs Chrome, please type instead" and the text box still works. Read-aloud needs an installed voice for the language. Otherwise the slip says "No voice for this language on this device" and still shows icons and text.
- **Tamil and Bengali** templates and teach-back keywords must be checked by native speakers (see `client/src/i18n/`).
- The medicine list and dose limits are illustrative, not a clinical reference. **Not for clinical use.**
- Recognition results with confidence below 0.5 are rejected ("I could not hear clearly, please speak closer"). Some browsers report no confidence.

## Repo layout
```
server/src/parser/   rule-based parser, validation, corrections (+ tests)
server/src/ai.ts     optional AI extraction (same schema, same validation)
server/data/         medicines.json (88 generics)
client/src/pages/    DoctorPage, PatientSlip
client/src/i18n/     templates.ts (fixed patient text), teachback.ts (answer keywords)
client/src/components/ pictograms, table, confirm gate, cards, teach-back
```

MIT licensed. Built for the hackathon. All application code is written from scratch.
