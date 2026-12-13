# KhataAI x Adaption

KhataAI is an offline-first udhaar (credit) ledger for Indian kirana stores. Routine notes stay on the device, and Adaption handles the hard cases.

## Architecture

1. The offline deterministic parser runs in the browser (~0.05 ms) and handles Hinglish, Devanagari, Hindi number words (`dhai sau`, `sava`, `dedh`, `paune`), and cross-script customer matching.
2. The smart gate (`shouldEscalateToAdaption` in `src/lib/llmAssist.ts`) escalates a note when rules confidence is `< 0.75`, the parsed customer is not in the ledger, or the note has `2+` numbers. In the benchmark, 71.4% of notes stay offline and 28.6% go to Adaption.
3. The Modal serverless proxy at `https://kaustubh73--khata-ai-adaption-proxy-web.us-east.modal.run` keeps the Adaption API key on the server and calls `https://api.prod.adaptionlabs.ai/api/v1/chat/completions` with `gemma-4-26b-a4b-it` (temperature 0, `max_tokens` 300, 500-char input cap, CORS restricted to the app origins). It exposes `GET /health`, `POST /api/parse`, and `POST /api/remind`.
4. The client validates the returned JSON against a strict schema. Any schema error, 12 s timeout, or offline state falls back to the offline draft, and browser requests are queued sequentially.
5. `POST /api/remind` rewrites WhatsApp payment reminders in any Indian language and tone.

Cloudflare Worker subrequests to `adaptionlabs.ai` returned HTTP 403, so the proxy runs on Modal while a thin Cloudflare Worker at `khata-ai-adaption-proxy.kaustubh3943.workers.dev` forwards traffic to it.

## Adaption dataset

- File: `khata_udhaar_eval.csv` (56 rows with instruction, context = shopkeeper note, output = gold JSON, and category)
- Adaption dataset ID: `3b533559-16b6-4223-8828-453144fb8caf`
- Categories: easy Hinglish (8), Hindi number words (8), Devanagari (8), typos (6), slang (6), multi-item (5), regional languages (8), English (4), mixed script (3)

## Benchmark (measured 13 Dec 2026, 15:33 IST)

| Pipeline | Correct | Accuracy |
|---|---|---|
| Rules only (v1) | 42/56 | 75.0% |
| Rules only (v2) | 45/56 | 80.4% |
| Rules + Adaption, confidence-only gate | 46/56 | 82.1% |
| Adaption only | 52/56 | 92.9% |
| **Rules + Adaption, smart gate** | **54/56** | **96.4%** with 28.6% escalation |

Note: case 11 ("sava do sau" = ₹225) was mislabelled ₹250 in the first run. Scores above use the corrected label, recomputed from the same recorded outputs.


Per category (rules -> smart hybrid): multi-item 0/5 -> 5/5, typos 1/6 -> 6/6, regional 5/8 -> 7/8, slang 5/6 -> 5/6, number words 8/8 -> 8/8, easy/Devanagari/English/mixed 23/23 -> 23/23.

Offline median latency is 0.05 ms; Adaption median round-trip is ~1.0 s. One Adaption call hit a rate limit (HTTP 429) and counted as wrong, and one Tamil case ("kadan vangittaru") regressed and was parsed as a payment.

Example wins:

- `"Sunita: atta 250, dal 140, cheeni 50 - sab udhaar"`: rules parsed ₹50; Adaption parsed ₹440 credit.
- `"Ramesh ne 2 kilo chawal 120 aur 1 litre tel 180 udhaar liya"`: rules parsed ₹180; Adaption parsed ₹300 credit.
- `"Sunita ne 500 rupaye bharle"` (Marathi): rules parsed credit; Adaption parsed payment.
