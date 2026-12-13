# KhataAI × Adaption

KhataAI is an offline-first udhaar (credit) ledger for Indian kirana stores. Adaption powers the hard cases.

## Architecture
1. **Offline deterministic parser** (browser, ~0.05 ms) handles Hinglish, Devanagari, Hindi number words (dhai sau, sava, dedh, paune) and cross-script customer matching.
2. **Smart gate** (`shouldEscalateToAdaption` in `src/lib/llmAssist.ts`): escalate if confidence < 0.75, OR customer not in ledger, OR 2+ numbers in the note. 71.4% of benchmark notes stay offline; 28.6% go to Adaption.
3. **Modal serverless proxy** `https://kaustubh73--khata-ai-adaption-proxy-web.us-east.modal.run` holds the Adaption API key as a server-side secret and calls `https://api.prod.adaptionlabs.ai/api/v1/chat/completions` with model **`gemma-4-26b-a4b-it`** (temperature 0, max_tokens 300, 500-char input cap, CORS limited to the app origins). Endpoints: `GET /health`, `POST /api/parse`, `POST /api/remind`.
4. **Strict schema validation** of the model JSON; any failure, timeout (6 s) or offline state falls back to the offline draft. Requests are queued sequentially in the browser.
5. **Adaption remind**: rewrites WhatsApp payment reminders in any Indian language and tone.

Why Modal and not a Cloudflare Worker: Worker subrequests to adaptionlabs.ai returned HTTP 403, so the proxy runs on Modal (a thin Cloudflare Worker at `khata-ai-adaption-proxy.kaustubh3943.workers.dev` forwards to it).

## Adaption dataset
- File: `khata_udhaar_eval.csv` (56 rows: instruction, context = shopkeeper note, output = gold JSON, category)
- Adaption dataset ID: **`3b533559-16b6-4223-8828-453144fb8caf`**
- Categories: easy Hinglish (8), Hindi number words (8), Devanagari (8), typos (6), slang (6), multi-item (5), regional languages (8), English (4), mixed script (3)

## Benchmark (measured 13 Dec 2026, 15:33 IST)
| Pipeline | Correct | Accuracy |
|---|---|---|
| Rules only (v1) | 41/56 | 73.2% |
| Rules only (v2) | 44/56 | 78.6% |
| Rules + Adaption, confidence-only gate | 45/56 | 80.4% |
| Adaption only | 53/56 | 94.6% |
| **Rules + Adaption, smart gate** | **53/56** | **94.6%** with 28.6% escalation |

Per category (rules → smart hybrid): multi-item 0/5 → 5/5, typos 1/6 → 6/6, regional 5/8 → 7/8, slang 5/6 → 5/6, number words 7/8 → 7/8, easy/Devanagari/English/mixed 23/23 → 23/23.

Latency: offline median 0.05 ms; Adaption median round-trip ~1.0 s. One Adaption call was rate-limited (HTTP 429) and counted wrong; one regression (Tamil "kadan vangittaru" read as payment).

Example wins:
- "Sunita: atta 250, dal 140, cheeni 50 - sab udhaar" — rules ₹50 → Adaption ₹440 credit
- "Ramesh ne 2 kilo chawal 120 aur 1 litre tel 180 udhaar liya" — rules ₹180 → Adaption ₹300 credit
- "Sunita ne 500 rupaye bharle" (Marathi) — rules credit → Adaption payment
