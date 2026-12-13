# KhataAI: offline Hinglish and Hindi digital udhaar ledger

Speak or type casual Hinglish, Hindi, English, or regional shop notes to run an offline-first digital udhaar (credit) ledger with FIFO overdue aging, scannable UPI QR codes, and 8-language WhatsApp reminders. Built solo by Kaustubh Gupta for Rack It Up 2026 (Theme: Local Business & Commerce; Sponsor Track: Best Use of Adaption).

[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](LICENSE)
[![Tests](https://img.shields.io/badge/Vitest-130%20passing-brightgreen.svg)](#testing)
[![Offline First](https://img.shields.io/badge/Mode-Offline--First%20PWA-teal.svg)](#privacy-and-offline-first-design)

Live demo: `https://kaustubh73.github.io/khata-ai/` | Repository: `https://github.com/Kaustubh73/khata-ai` | Demo video: [`docs/demo.mp4`](docs/demo.mp4)

## The problem: kirana udhaar in India

India has an estimated 12-13 million neighborhood kirana stores that run largely on informal credit (*udhaar*). Most shopkeepers still track it in paper *bahi-khata* notebooks or rigid English form apps, which creates four practical headaches at the counter:

1. Clicking through five form fields to record `"Ramesh ko 3 kilo chawal 180 mein diye udhaar"` is too slow when six customers are waiting.
2. Paper registers hide who has owed money for 30+ days, tying up working capital.
3. Writing polite payment follow-ups in each customer's preferred language and tone feels awkward.
4. Many shopkeepers do not trust cloud apps that put their ledger behind logins, subscriptions, or flaky shop mobile data.

## What KhataAI does

Shopkeepers type or dictate (using the browser Web Speech API, with plain text fallback) everyday Indian shop notes:

- `"Ramesh ko 3 kilo chawal 180 mein diye udhaar"` -> Udhaar Given, Ramesh, ₹180, *3 kilo chawal*, Today
- `"Sunita ne 500 wapas diye"` -> Payment Received, Sunita, ₹500, Today
- `"Kal Abdul Bhai ne saade teen sau rupaye udhaar liye"` -> Udhaar Given, Abdul Bhai, ₹350, Yesterday
- `"कल प्रिया गुप्ता ने डेढ़ सौ रुपये उधार लिए"` -> Udhaar Given, प्रिया गुप्ता, ₹150, Yesterday
- `"सुनीता देवी ने ५०० रुपये वापस दिए परसों"` -> Payment Received, सुनीता देवी, ₹500, 2 days ago
- `"aaj ka hisaab"` / `"Ramesh ka hisaab"` -> Instant ledger query (creates no entry)

### Features

- Offline deterministic NLP parser running in the browser with no API keys and no network calls, showing live preview chips, a confidence score, and the exact linguistic signals as you type.
- Hybrid offline plus Adaption AI escalation that keeps the offline parser as the instant default (~0.05 ms) and sends hard notes (confidence `< 0.75`, unknown customer, `2+` numbers, or manual "Ask Adaption AI") to Adaption `gemma-4-26b-a4b-it` through a keyless Modal proxy with strict JSON schema checks and automatic offline fallback.
- Cross-script Devanagari and Latin customer matching that links `"Ramesh"` / `"रमेश"` and `"Sunita"` / `"सुनीता"` to the same customer ledger via transliteration and phonetic normalization while keeping distinct names (such as `"Ramesh"` and `"Rajesh"`) separate.
- FIFO overdue aging dashboard with live totals (Total Outstanding, 7-day collections, 7-day credit, Today's Hisaab), FIFO-allocated 0-7 / 8-30 / 30+ day overdue buckets, and a Top Debtors ranking.
- Per-customer khata with search, aging-bucket filters, inline edit and delete, a 15-step undo stack, and chronological statements with a running balance.
- Parser Lab modal to compare offline rules and Adaption AI side by side on any note, alongside the 56-case real kirana benchmark.
- Offline reminder templates in 8 languages (Hinglish, Hindi / हिन्दी, English, Marathi / मराठी, Kannada / ಕನ್ನಡ, Telugu / తెలుగు, Tamil / தமிழ், Bengali / বাংলা) across 3 tones (Gentle, Firm, Final), optional Adaption AI rewrite, one-click `https://wa.me/<phone>?text=...` links, and a zero-dependency TypeScript SVG UPI QR code (`upi://pay?...`) with client-side SVG and PNG download.
- First-visit sample ledger for Sharma Kirana Store (12 customers, ~60 entries across 45 days) with a one-click reset banner, "Try these examples" chips, UTF-8 BOM CSV export (Excel-safe for Devanagari), and validated JSON backup import and export.
- Installable offline PWA with a web app manifest, scalable maskable `₹` icon, scope-relative cache-first service worker (working at `/` and GitHub Pages sub-paths), light/dark themes, 44px+ touch targets, 390px-safe mobile layout, and an instant English / हिन्दी UI toggle.

## Screenshots

| Dashboard & FIFO Aging (1280x800) | Live Hinglish Parser Preview (1280x800) |
| :---: | :---: |
| ![KhataAI Dashboard](docs/screenshots/01-dashboard.png) | ![Live Hinglish Parsing](docs/screenshots/02-entry-parsing.png) |

| Customer Khata & Running Balance (1280x800) | 8-Language WhatsApp Reminder (1280x800) |
| :---: | :---: |
| ![Customer Detail](docs/screenshots/03-customer-detail.png) | ![WhatsApp Reminder Generator](docs/screenshots/04-whatsapp-reminder.png) |

| Mobile Light View (390x844) | Mobile Dark Mode + हिन्दी UI (390x844) |
| :---: | :---: |
| ![Mobile Dashboard](docs/screenshots/05-mobile-dashboard.png) | ![Mobile Dark Hindi](docs/screenshots/06-mobile-dark-hindi.png) |

## How the Hinglish and Devanagari parser works

KhataAI parses entries locally first with a deterministic linguistic pipeline in [`src/lib/parser.ts`](src/lib/parser.ts) and [`src/lib/numberWords.ts`](src/lib/numberWords.ts), avoiding LLM latency and hallucinations on routine entries:

```text
Raw Text / Web Speech Transcript
   │
   ▼
1. Normalization ──► Devanagari digits (०-९ → 0-9), currency/unit tokenization (₹200, 2kg, 500/-)
   │
   ▼
2. Query Intent  ──► "aaj ka hisaab", "kul udhaar", "top debtors", "<Name> ka baaki"
   │
   ▼
3. Date Resolver ──► aaj/kal/parso/tarso, "N din pehle", "pichle hafte", DD/MM, "10 Dec", "8 tarikh"
   │
   ▼
4. Amount vs Qty ──► Indian number words (dedh/dhai/sawa/saade/paune + Hindi 0–99 + sau/hazaar/lakh)
   │                 Scores monetary amounts vs item quantities followed by units (3 kilo vs ₹180)
   ▼
5. Customer NER  ──► Known-customer matcher + Hindi postposition anchors (ne/ko/se/ka + honorifics)
   │
   ▼
6. Direction     ──► Weighted lexicon + ergative/dative disambiguation:
   Classifier        "<Name> ne ... diye" → Payment Received  vs.  "<Name> ko ... diye" → Credit Given
   │
   ▼
7. Smart Gate    ──► Escalates to Adaption gemma-4-26b-a4b-it via Modal proxy if conf < 0.75,
                     unknown customer, or 2+ numbers; strict JSON schema check + 12s offline fallback
```

### Linguistic edge cases handled

- Indian fractional number idioms: `dedh sau` (150), `dhai hazaar` (2500), `sawa sau` (125), `saade teen sau` (350), `paune do sau` (175), and Devanagari equivalents (`डेढ़ सौ`, `साढ़े तीन सौ`).
- Quantity versus price separation: in `"Ramesh ko 3 kilo chawal 180 mein diye udhaar"`, `3` precedes the unit `kilo` and becomes `item: "3 kilo chawal"`, while `180` is picked as the rupee amount.
- Ergative versus dative disambiguation: in Hindi and Hinglish, `diye` ("gave") flips direction based on the postposition. `"Sunita ne 500 diye"` means Sunita paid ₹500 (payment received), whereas `"Ramesh ko 500 diye"` means the shopkeeper gave ₹500 on credit (credit given).
- Imperative verb guard: `"Ramesh 300 udhaar likh do"` does not misread the Hindi auxiliary `do` ("please do") as the number `2`.
- FIFO aging: payments settle a customer's oldest credit entries first (standard FIFO), so overdue days reflect the age of the oldest unpaid bill rather than the customer's first transaction date.

## Using Adaption (Best Use of Adaption track)

KhataAI v2 pairs the in-browser Hinglish/Devanagari parser with a smart gate that escalates hard notes to Adaption `gemma-4-26b-a4b-it` through a serverless Modal proxy. The hosted proxy URL is built in and keeps the Adaption API key on the server, so the app works immediately with no setup or pasted keys.

```mermaid
flowchart LR
  A["Shopkeeper note (voice / text)\nHinglish · Devanagari · regional"] --> B["Offline deterministic parser\n~0.05 ms, in browser"]
  B --> C{"Smart gate"}
  C -- "confident · known customer · 1 amount\n(71.4% of notes)" --> G["Ledger (localStorage, offline PWA)"]
  C -- "conf < 0.75 · unknown customer · 2+ numbers\n(28.6% of notes)" --> D["Modal serverless proxy\n/api/parse · key held server-side"]
  D --> E["Adaption gemma-4-26b-a4b-it\n~1 s median"]
  E --> F["Strict JSON schema validation"]
  F -- valid --> G
  F -- "invalid / offline / timeout 12 s" --> B
```

The smart gate escalates when rules confidence is below `0.75`, the parsed customer is not in the ledger (checking both Latin and Devanagari spellings), or the note contains `2+` numbers (multi-item bills). Requests are queued sequentially so the client never bursts against Adaption rate limits, and shopkeepers can also trigger "Ask Adaption AI" manually.

The Modal proxy runs at `https://kaustubh73--khata-ai-adaption-proxy-web.us-east.modal.run` and exposes `GET /health`, `POST /api/parse` (`{ text, existingCustomers, today }` -> `{ customer, amount, direction, item, date, confidence, reasoning, model, latencyMs }`), and `POST /api/remind` (rewrites reminders in any Indian language). It restricts CORS to the app origins, caps input at 500 characters, and sets `max_tokens` to 300. You can override the URL via `VITE_ADAPTION_PROXY_URL` or Settings.

### Real benchmark (56 cases, measured 13 Dec 2026)

The evaluation set `khata_udhaar_eval.csv` is uploaded to Adaption as dataset `3b533559-16b6-4223-8828-453144fb8caf`. A case counts as correct only when customer (any script), amount, and direction all match.

| Pipeline | Correct | Accuracy |
|---|---|---|
| Rules only (v1 parser) | 42/56 | 75.0% |
| Rules only (v2 parser) | 45/56 | 80.4% |
| Rules + Adaption (confidence-only gate) | 46/56 | 82.1% |
| **Rules + Adaption (smart gate)** | **54/56** | **96.4%** (only 28.6% sent to cloud) |

| Category | n | Rules | Smart hybrid |
|---|---|---|---|
| Multi-item bills | 5 | 0 | **5** |
| Typos | 6 | 1 | **6** |
| Regional (Tamil/Marathi/Kannada/Bengali) | 8 | 5 | **7** |
| Slang | 6 | 5 | 5 |
| Hindi number words | 8 | 7 | 7 |
| Easy / Devanagari / English / Mixed script | 23 | 23 | 23 |

Median latency is 0.05 ms offline versus ~1.0 s for an Adaption round-trip. Full details live in [docs/ADAPTION.md](docs/ADAPTION.md) and `src/lib/adaptionBenchmark.ts` (also shown in Parser Lab).

## Architecture

```text
rack-it-up/
├── public/
│   ├── icon.svg                 # Scalable maskable ₹ kirana PWA icon
│   ├── manifest.webmanifest     # Standalone PWA manifest (relative scope/start_url)
│   └── sw.js                    # Scope-relative cache-first app-shell service worker
├── src/
│   ├── main.tsx                 # React entry + production-only SW registration
│   ├── types/ledger.ts          # Strict TypeScript domain models
│   ├── lib/
│   │   ├── adaptionConfig.ts    # Proxy URL, gemma-4-26b-a4b-it model, 12s timeout, 0.75 threshold
│   │   ├── adaptionBenchmark.ts # Typed Adaption evaluation benchmark summary
│   │   ├── llmAssist.ts         # Hybrid Adaption proxy client, schema guard, reminder polish
│   │   ├── scriptMatch.ts       # Devanagari ↔ Latin transliteration & cross-script matching
│   │   ├── upiQr.ts             # Pure-TS ISO/IEC 18004 QR encoder + UPI URI/SVG builder
│   │   ├── numberWords.ts       # Hindi/Hinglish/English cardinals + dedh/dhai/sawa/saade/paune
│   │   ├── parser.ts            # Deterministic Hinglish + Devanagari + English parser
│   │   ├── ledgerEngine.ts      # Balances, cross-script keys, FIFO aging, CSV/JSON export
│   │   ├── reminders.ts         # 8-language × 3-tone WhatsApp templates + wa.me builder
│   │   ├── demoData.ts          # 12-customer, 60-entry Sharma Kirana sample dataset
│   │   ├── storage.ts           # localStorage persistence + first-visit demo flag
│   │   ├── dateUtils.ts         # Local-timezone safe ISO date + INR formatting
│   │   └── i18n.ts              # English + Hindi UI translations
│   ├── hooks/useVoiceInput.ts   # Web Speech API (hi-IN / en-IN) with graceful fallback
│   ├── components/              # QuickEntryBar, ParserLabModal, DashboardView, CustomersView, LedgerView, ReminderModal, SettingsView
│   └── styles/app.css           # Responsive light/dark design system (390px overflow-safe)
├── tests/
│   ├── parser.test.ts           # Hinglish, Devanagari, numbers, dates, edge cases
│   ├── ledgerEngine.test.ts     # FIFO aging, metrics, CSV/JSON, reminders, LLM guard
│   ├── adaption.test.ts         # Hybrid routing, proxy schema/timeout fallback, reminder polish
│   ├── scriptMatch.test.ts      # Cross-script Devanagari ↔ Latin matching & fractional amounts
│   └── upiQr.test.ts            # UPI URI builder, QR matrix structure, SVG generation
├── scripts/
│   ├── capture-screenshots.mjs  # Automated Playwright screenshot generator
│   └── record-demo.mjs          # Automated captioned demo video recorder
└── .github/workflows/deploy.yml # Static build + test + GitHub Pages deploy workflow
```

## Run, test, build, and deploy

### Local development

```bash
npm install
npm run dev
```

### Testing

```bash
npm test
```

This runs 130 Vitest unit tests covering Hinglish, Devanagari, Hindi digits, fractional number words, quantity/amount disambiguation, ergative/dative direction classification, relative and explicit dates, cross-script customer matching, FIFO aging buckets, UPI QR encoding, CSV/JSON export and import, WhatsApp links, smart-gate routing, and Adaption proxy schema and timeout fallbacks.

### Production build and local preview

```bash
npm run build
npm run preview
# Serves the static bundle from dist/ at http://127.0.0.1:4173/
```

### Static deployment (works under any root or sub-path)

`vite.config.ts` uses `base: process.env.VITE_BASE_PATH || './'`, so `dist/` works unchanged at `/` or any sub-path (such as `/rack-it-up/`):

- GitHub Pages: enable Pages with Source set to GitHub Actions. `.github/workflows/deploy.yml` runs `npm test`, builds `dist/`, and deploys on push to `main`.
- Cloudflare Pages: build command `npm run build`, output directory `dist`.
- Netlify: build command `npm run build`, publish directory `dist`.
- Vercel: Vite preset, build command `npm run build`, output directory `dist`.

## Privacy and offline-first design

All customer records, transactions, and shop settings stay in browser `localStorage`, and the installable PWA service worker (`public/sw.js`) caches the app shell for offline use. Routine notes that pass the offline parser never hit the network; outbound requests happen only when the smart gate escalates a hard note or when you request an Adaption reminder rewrite through the configured proxy (`VITE_ADAPTION_PROXY_URL` or Settings).

The browser never sends an `Authorization` header or stores any Adaption secret; the API key stays inside the Modal serverless proxy. You can export the entire ledger anytime as UTF-8 CSV (Excel-safe) or JSON backup and restore it on another device.

## Limitations and roadmap

### Current limitations

- Speech recognition depends on browser Web Speech API support (works best in Chrome and Edge on Android and desktop; falls back to typing elsewhere).
- `localStorage` stays on one browser unless you export and import a JSON backup.
- Offline deterministic rules cover Hinglish, Hindi (Devanagari), and English best; Marathi, Tamil, Kannada, Bengali, and heavy slang rely on Adaption AI escalation when online.

### Roadmap

1. Fine-tune a small Hinglish ledger model on the Adaption dataset (`3b533559-16b6-4223-8828-453144fb8caf`) with AutoScientist.
2. Move storage to IndexedDB for >50,000-entry offline capacity and add encrypted peer-to-peer or Google Drive backup for phone switches.
3. Add printable thermal receipts and monthly khata PDF statements alongside UPI QR and WhatsApp reminders.
4. Expand offline regional parsers and voice support for Tamil, Telugu, Bengali, Marathi, and Gujarati.

## License

MIT License. See [`LICENSE`](LICENSE).
