# KhataAI: Unstop submission copy (Rack It Up 2026)

## Project name

KhataAI

## Tagline

Offline-first Hinglish and Hindi digital udhaar ledger for Indian kirana stores, with Adaption AI hybrid parsing, FIFO overdue aging, UPI QR codes, and 8-language WhatsApp reminders.

## Theme and track

- Theme: Local Business & Commerce
- Sponsor track: Best Use of Adaption (Yes)

## Team

Kaustubh Gupta (solo)

## Links

- Live deployed demo: `https://kaustubh73.github.io/khata-ai/`
- GitHub repository: `https://github.com/Kaustubh73/khata-ai`
- Demo video (under 3 min): `https://github.com/Kaustubh73/khata-ai/blob/main/docs/demo.mp4`

## Short description

KhataAI is an offline-first digital udhaar ledger for India's 13 million kirana stores. Shopkeepers type or speak one line in Hinglish, Hindi, English, or a regional language ("Sunita: atta 250, dal 140, cheeni 50 - sab udhaar"), and it becomes a structured khata entry. An on-device parser handles 71.4% of notes in about 0.05 ms. A smart gate sends only the hard notes (typos, multi-item bills, regional phrases) to Adaption's `gemma-4-26b-a4b-it` through a serverless Modal proxy, lifting accuracy from 75.0% to 96.4% on a 56-case kirana benchmark (dataset `3b533559-16b6-4223-8828-453144fb8caf`). KhataAI also includes FIFO overdue aging, WhatsApp reminders in 8 languages with scannable UPI QR codes, Ramesh/रमेश cross-script matching, a Parser Lab comparing rules and AI side by side, and an installable offline PWA. No login, no keys in the browser, and 130 passing tests.

## How did you use Adaption?

An on-device parser handles 71.4% of notes in ~0.05 ms. A smart gate (confidence < 0.75, unknown customer, or 2+ numbers) sends the hard 28.6% to Adaption `gemma-4-26b-a4b-it` via a Modal proxy (key stays server-side). On our 56-note eval set (dataset `3b533559-16b6-4223-8828-453144fb8caf`), accuracy rises from 75.0% to 96.4% (multi-item 0/5->5/5, typos 1/6->6/6, regional 5/8->7/8). Adaption also rewrites WhatsApp reminders.

## Detailed description

India has 12-13 million neighborhood kirana stores that run on informal credit (*udhaar*). Most shopkeepers still write entries in paper *bahi-khata* registers because cloud accounting apps require logins, internet access, and multi-field English forms while customers wait at the counter. Paper notebooks hide accounts that have been overdue for 30+ days and offer no help with writing polite follow-ups in the customer's language.

KhataAI v2 turns natural counter speech into a structured ledger entry. Shopkeepers type or dictate (via the browser Web Speech API, with plain text fallback) in Hinglish, Devanagari Hindi, English, or regional languages: `"Ramesh ko 3 kilo chawal 180 mein diye udhaar"`, `"Sunita ne 500 wapas diye"`, `"Kal Abdul Bhai ne saade teen sau rupaye udhaar liye"`, or queries like `"aaj ka hisaab"`.

Routine entries never leave the phone. A zero-dependency parser runs in the browser (~0.05 ms) and handles Devanagari digits (`५००`), Indian fractional number words (`dedh sau`, `dhai hazaar`, `sawa sau`, `saade teen sau`, `paune do sau`), quantity-versus-price separation (`3 kilo chawal` vs `₹180`), ergative/dative Hindi grammar (`Ramesh ne 500 diye` vs `Ramesh ko 500 diye`), and cross-script Devanagari/Latin customer matching (`Ramesh` = `रमेश`).

When a note looks tricky (confidence `< 0.75`, customer not in the ledger, or `2+` numbers), a smart gate escalates it to Adaption `gemma-4-26b-a4b-it` through a serverless Modal proxy (`https://kaustubh73--khata-ai-adaption-proxy-web.us-east.modal.run`). The API key stays server-side, responses pass strict JSON schema validation, and any timeout (12 s) or offline state falls back to the local draft. On our 56-note kirana eval set (`khata_udhaar_eval.csv`, Adaption dataset `3b533559-16b6-4223-8828-453144fb8caf`), accuracy rises from 75.0% (rules v1) to 96.4% (smart hybrid) while sending only 28.6% of notes to Adaption: multi-item bills jump from 0/5 to 5/5, typos from 1/6 to 6/6, and regional phrases from 5/8 to 7/8.

The app also provides FIFO overdue aging (0-7 / 8-30 / 30+ days), Top Debtors, per-customer running balances, a 15-step undo stack, Parser Lab (offline rules vs Adaption side by side plus the 56-case benchmark), WhatsApp reminders in 8 Indian languages across 3 tones (with optional Adaption rewrite) plus scannable pure-TypeScript UPI QR codes (SVG/PNG), UTF-8 CSV and JSON backup, an English/हिन्दी UI toggle, and an installable offline PWA.

## Features

- Hybrid Hinglish, Devanagari, English, and regional parsing: local deterministic parser (~0.05 ms for 71.4% of notes) plus smart-gated Adaption `gemma-4-26b-a4b-it` escalation via a keyless Modal proxy (96.4% accuracy on 56 real kirana notes).
- Parser Lab: test any note through offline rules and Adaption side by side and inspect the 56-case benchmark table.
- Cross-script customer resolution: matches `"Ramesh"` and `"रमेश"` to one ledger without falsely merging distinct names.
- Voice dictation and instant queries: browser Web Speech API (`hi-IN` / `en-IN`) with text fallback, plus instant queries (`aaj ka hisaab`, `kul udhaar`, `Ramesh ka hisaab`).
- FIFO overdue aging dashboard: live outstanding totals, 7-day collections vs credit, interactive 0-7 / 8-30 / 30+ day FIFO aging buckets, and Top Debtors.
- 8-language x 3-tone WhatsApp reminders and UPI QR: offline templates in Hinglish, Hindi, English, Marathi, Kannada, Telugu, Tamil, and Bengali (Gentle, Firm, Final), optional Adaption AI rewrite, one-click `wa.me` links, and a pure-TypeScript scannable UPI QR code with SVG and PNG export.
- Installable offline PWA and full ledger controls: service worker (`public/sw.js`), maskable `₹` icon, per-customer running balances, inline edit/delete, 15-step undo, UTF-8 Excel-safe CSV export, validated JSON backup, first-visit Sharma Kirana demo data (12 customers, 60 entries), and English/हिन्दी UI toggle.

## Tech stack

- Frontend and PWA: React 19, TypeScript 5.7 (strict mode), Vite 6 (sub-path-safe `base: './'`), Lucide React icons, custom responsive CSS (light/dark, 390px mobile safe), web manifest, and cache-first service worker.
- On-device NLP and ledger engine: zero-dependency TypeScript parser (`numberWords.ts`, `parser.ts`), cross-script matcher (`scriptMatch.ts`), FIFO aging engine (`ledgerEngine.ts`), pure-TypeScript ISO/IEC 18004 UPI QR encoder (`upiQr.ts`), and Web Speech API hook (`useVoiceInput.ts`).
- Adaption AI hybrid: `gemma-4-26b-a4b-it` via a serverless Modal proxy (`/api/parse`, `/api/remind`), sequential request queue, strict JSON schema validation, 12 s timeout, and offline fallback.
- Testing and deployment: 130 Vitest unit tests passing across 5 test suites (`parser`, `ledgerEngine`, `adaption`, `scriptMatch`, `upiQr`), Playwright checks at 390px, and GitHub Actions static deploy (`.github/workflows/deploy.yml`).

## What is next

1. Fine-tune a small Hinglish ledger model on the Adaption dataset (`3b533559-16b6-4223-8828-453144fb8caf`) with AutoScientist.
2. Upgrade local storage to IndexedDB for 50,000+ entries and add optional encrypted sync or Google Drive backup for phone switches.
3. Add printable thermal receipts and monthly khata PDF statements.
4. Expand voice input and offline deterministic parsing for Tamil, Telugu, Bengali, Marathi, and Gujarati.
