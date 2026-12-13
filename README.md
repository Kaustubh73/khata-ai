# KhataAI — Offline Hinglish & Hindi Digital Udhaar Ledger

> **Speak or type casual Hinglish, Hindi, or English — get an instant, offline-first digital udhaar (credit) ledger with FIFO overdue aging and 8-language WhatsApp payment reminders.**  
> Built solo by **Kaustubh Gupta** for **Rack It Up 2026** (Theme: *Local Business & Commerce*).

[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](LICENSE)
[![Tests](https://img.shields.io/badge/Vitest-62%20passing-brightgreen.svg)](#testing)
[![Offline First](https://img.shields.io/badge/Mode-100%25%20Offline%20Client--Side-teal.svg)](#privacy--offline-first-guarantee)

**Live Demo:** `https://kaustubh73.github.io/khata-ai/` · **Repository:** `https://github.com/Kaustubh73/khata-ai` · **Demo Video:** [`docs/demo.mp4`](docs/demo.mp4)

---

## The Problem: Kirana Udhaar in India

India has an estimated **12–13 million neighborhood kirana stores** that run largely on informal neighborhood credit (*udhaar*). Today, most shopkeepers still rely on paper *bahi-khata* notebooks or rigid English-first form apps:

1. **High friction at rush hour:** Clicking through 5 form fields to record `"Ramesh ko 3 kilo chawal 180 mein diye udhaar"` takes too long when 6 customers are waiting at the counter.
2. **Silent cash-flow leakage:** Paper notebooks hide who has been overdue for 30+ days, making working capital tight.
3. **Awkward payment follow-ups:** Shopkeepers hesitate to draft polite reminders in the customer’s preferred language and tone.
4. **Connectivity & privacy anxiety:** Shopkeepers distrust cloud apps that lock their ledger behind accounts, subscriptions, or flaky shop Wi-Fi/4G.

---

## What KhataAI Does

KhataAI lets any shopkeeper type or dictate (via browser Web Speech API, with graceful text fallback) natural Indian shop speech:

- `"Ramesh ko 3 kilo chawal 180 mein diye udhaar"` → **Udhaar Given** · Ramesh · ₹180 · *3 kilo chawal* · Today
- `"Sunita ne 500 wapas diye"` → **Payment Received** · Sunita · ₹500 · Today
- `"Kal Abdul Bhai ne saade teen sau rupaye udhaar liye"` → **Udhaar Given** · Abdul Bhai · ₹350 · Yesterday
- `"कल प्रिया गुप्ता ने डेढ़ सौ रुपये उधार लिए"` → **Udhaar Given** · प्रिया गुप्ता · ₹150 · Yesterday
- `"सुनीता देवी ने ५०० रुपये वापस दिए परसों"` → **Payment Received** · सुनीता देवी · ₹500 · 2 days ago
- `"aaj ka hisaab"` / `"Ramesh ka hisaab"` → **Instant ledger query** (no entry created)

### Key Features

- **100% Offline Deterministic NLP Parser:** Runs directly in the browser with zero API keys and zero network calls. Shows live structured preview chips, confidence score, and exact linguistic signals as you type.
- **Hybrid Offline + Adaption AI Escalation:** Keeps the offline parser as the instant default, and optionally escalates ambiguous, typo-heavy, slang, or regional-language entries (confidence `< 0.75` or explicit *"Ask Adaption AI"*) to Adaption `gemma-4-26b-a4b-it` through a keyless proxy with strict schema validation and automatic offline fallback.
- **Cross-Script Devanagari ↔ Latin Customer Matching:** Automatically links `"Ramesh"` / `"रमेश"` and `"Sunita"` / `"सुनीता"` to the same customer ledger via transliteration and phonetic normalization while avoiding false merges between distinct names (e.g., `"Ramesh"` vs `"Rajesh"`).
- **FIFO Overdue Aging Dashboard:** Real-time KPIs (Total Outstanding, 7-day collections, 7-day credit, Today’s Hisaab), FIFO-allocated **0–7 / 8–30 / 30+ days** overdue aging buckets, and Top Debtors ranking.
- **Per-Customer Khata & Running Balance:** Search, filter by aging bucket, edit/delete any entry, 15-step **Undo stack**, and chronological customer statements with running balance.
- **8-Language × 3-Tone WhatsApp Reminders + Client-Side UPI QR:** Offline template generator in **Hinglish, Hindi (हिन्दी), English, Marathi (मराठी), Kannada (ಕನ್ನಡ), Telugu (తెలుగు), Tamil (தமிழ்), and Bengali (বাংলা)** across **Gentle / Firm / Final** tones, optional Adaption AI tone polish, one-click `https://wa.me/<phone>?text=...` deep links, and a zero-dependency pure-TypeScript **SVG UPI QR code** (`upi://pay?...`) with client-side **Download SVG / PNG** export.
- **First-Visit Sample Kirana Ledger & Data Portability:** Auto-loads a realistic **Sharma Kirana Store** sample dataset (12 customers, ~60 entries spanning 45 days) on first visit with a one-click *"Reset to empty"* banner, built-in *"Try these examples"* chips, UTF-8 BOM **CSV export** (Excel-safe for Devanagari), and validated **JSON backup import/export**.
- **Installable Offline PWA & Mobile-First Bilingual UI:** Web app manifest, scalable maskable `₹` icon, scope-relative cache-first service worker (working identically at `/` and GitHub Pages sub-paths), light/dark themes, 44px+ touch targets, 390px-safe mobile layout, and instant **English / हिन्दी** UI language toggle.

---

## Screenshots

| Dashboard & FIFO Aging (1280×800) | Live Hinglish Parser Preview (1280×800) |
| :---: | :---: |
| ![KhataAI Dashboard](docs/screenshots/01-dashboard.png) | ![Live Hinglish Parsing](docs/screenshots/02-entry-parsing.png) |

| Customer Khata & Running Balance (1280×800) | 8-Language WhatsApp Reminder (1280×800) |
| :---: | :---: |
| ![Customer Detail](docs/screenshots/03-customer-detail.png) | ![WhatsApp Reminder Generator](docs/screenshots/04-whatsapp-reminder.png) |

| Mobile Light View (390×844) | Mobile Dark Mode + हिन्दी UI (390×844) |
| :---: | :---: |
| ![Mobile Dashboard](docs/screenshots/05-mobile-dashboard.png) | ![Mobile Dark Hindi](docs/screenshots/06-mobile-dark-hindi.png) |

---

## How the Hinglish + Devanagari Parser Works

Rather than wrapping a brittle LLM prompt that breaks offline or hallucinates numbers, KhataAI implements a transparent, linguistically grounded pipeline in [`src/lib/parser.ts`](src/lib/parser.ts) and [`src/lib/numberWords.ts`](src/lib/numberWords.ts):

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
7. Optional LLM  ──► Only if user enables BYO key AND rule parser returns unparsed; strict JSON schema check
```

### Linguistic Edge Cases Handled
- **Indian fractional number idioms:** `dedh sau` (150), `dhai hazaar` (2500), `sawa sau` (125), `saade teen sau` (350), `paune do sau` (175), plus Devanagari equivalents (`डेढ़ सौ`, `साढ़े तीन सौ`).
- **Quantity vs. Price separation:** In `"Ramesh ko 3 kilo chawal 180 mein diye udhaar"`, `3` is immediately followed by unit `kilo` and extracted into `item: "3 kilo chawal"`, while `180` is selected as the monetary amount.
- **Ergative vs. Dative disambiguation:** In Hindi/Hinglish, the verb `diye` ("gave") flips meaning depending on the postposition! `"Sunita ne 500 diye"` means Sunita gave money (**payment received**), whereas `"Ramesh ko 500 diye"` means the shopkeeper gave credit to Ramesh (**credit given**).
- **Imperative verb guard:** `"Ramesh 300 udhaar likh do"` does not misparse Hindi auxiliary `do` ("please do") as the number `2`.
- **FIFO Aging Accuracy:** Payments settle the customer’s oldest credit entries first (standard accounting FIFO), so overdue days reflect true unpaid debt age rather than the customer’s first-ever transaction date.

---

## Using Adaption (Best Use of Adaption track)

KhataAI v2 is an **offline-first hybrid**: a zero-latency deterministic Hinglish/Devanagari parser runs in the browser, and a **smart gate** escalates only the hard notes to **Adaption `gemma-4-26b-a4b-it`** through a serverless **Modal proxy** that keeps the Adaption API key server-side. It works out of the box: the hosted proxy URL is built in, so no key or URL has to be pasted.

```mermaid
flowchart LR
  A["Shopkeeper note (voice / text)\nHinglish · Devanagari · regional"] --> B["Offline deterministic parser\n~0.05 ms, in browser"]
  B --> C{"Smart gate"}
  C -- "confident · known customer · 1 amount\n(71.4% of notes)" --> G["Ledger (localStorage, offline PWA)"]
  C -- "conf < 0.75 · unknown customer · 2+ numbers\n(28.6% of notes)" --> D["Modal serverless proxy\n/api/parse · key held server-side"]
  D --> E["Adaption gemma-4-26b-a4b-it\n~1 s median"]
  E --> F["Strict JSON schema validation"]
  F -- valid --> G
  F -- "invalid / offline / timeout 6 s" --> B
```

**Smart gate:** escalate when rules confidence `< 0.75`, OR the parsed customer is not a known ledger customer (Latin/Devanagari cross-script aware), OR the note contains 2+ numbers (multi-item bills). Calls are queued sequentially (never burst) to respect Adaption rate limits. Users can also force *✨ Ask Adaption AI*.

**Proxy:** `https://kaustubh73--khata-ai-adaption-proxy-web.us-east.modal.run` — `GET /health`, `POST /api/parse` `{ text, existingCustomers, today }` → `{ customer, amount, direction, item, date, confidence, reasoning, model, latencyMs }`, `POST /api/remind` (reminder rewrite in any Indian language). CORS-locked to the app origins, 500-char input cap, `max_tokens` 300. Override with `VITE_ADAPTION_PROXY_URL` or in Settings.

### Real benchmark (56 cases, measured 13 Dec 2026)

Eval set `khata_udhaar_eval.csv` uploaded to Adaption as dataset **`3b533559-16b6-4223-8828-453144fb8caf`**. Correct = customer (any script) + amount + direction all match.

| Pipeline | Correct | Accuracy |
|---|---|---|
| Rules only (v1 parser) | 41/56 | 73.2% |
| Rules only (v2 parser) | 44/56 | 78.6% |
| Rules + Adaption (confidence-only gate) | 45/56 | 80.4% |
| **Rules + Adaption (smart gate)** | **53/56** | **94.6%** (only 28.6% sent to cloud) |

| Category | n | Rules | Smart hybrid |
|---|---|---|---|
| Multi-item bills | 5 | 0 | **5** |
| Typos | 6 | 1 | **6** |
| Regional (Tamil/Marathi/Kannada/Bengali) | 8 | 5 | **7** |
| Slang | 6 | 5 | 5 |
| Hindi number words | 8 | 7 | 7 |
| Easy / Devanagari / English / Mixed script | 23 | 23 | 23 |

Median latency: 0.05 ms offline vs ~1.0 s Adaption round-trip. Full details: [docs/ADAPTION.md](docs/ADAPTION.md) and `src/lib/adaptionBenchmark.ts` (shown live in **Parser Lab**).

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
│   │   ├── adaptionConfig.ts    # Proxy URL, gemma-4-26b-a4b-it model, 6s timeout, 0.75 threshold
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

---

## Run, Test, Build & Deploy

### Local Development
```bash
npm install
npm run dev
```

### Testing
```bash
npm test
```
Runs **62 Vitest unit tests** covering Hinglish, Devanagari, Hindi digits, fractional number words, quantity/amount disambiguation, ergative/dative direction classification, relative/explicit dates, FIFO aging buckets, CSV/JSON export-import, WhatsApp deep links, and LLM JSON schema validation.

### Production Build & Local Preview
```bash
npm run build
npm run preview
# Serves the static bundle from dist/ at http://127.0.0.1:4173/
```

### Static Deployment (Works Under Any Root or Sub-Path)
`vite.config.ts` uses `base: process.env.VITE_BASE_PATH || './'`, so `dist/` works unmodified at root (`/`) or any sub-path (e.g., `/rack-it-up/`):

- **GitHub Pages:** Enable Pages → Source: *GitHub Actions*. `.github/workflows/deploy.yml` runs `npm test`, builds `dist/`, and deploys automatically on push to `main`.
- **Cloudflare Pages:** Build command `npm run build`, output directory `dist`.
- **Netlify:** Build command `npm run build`, publish directory `dist`.
- **Vercel:** Framework preset `Vite`, build command `npm run build`, output directory `dist`.

---

## Privacy & Offline-First Guarantee

- **Local-first ledger storage:** All customer records, transactions, and shop settings live exclusively in the browser’s `localStorage` and work fully offline via the installable PWA service worker (`public/sw.js`).
- **Zero default network traffic:** High-confidence entries parse 100% locally. Network requests only occur if a user has `VITE_ADAPTION_PROXY_URL` (or a Settings proxy URL) configured and hybrid escalation or reminder polish is triggered.
- **No browser-side Adaption keys:** Adaption proxy requests send zero `Authorization` headers or secrets from the browser; API keys remain strictly server-side inside the Modal serverless proxy.
- **Full data ownership:** Export anytime as UTF-8 CSV (Excel-ready) or JSON backup, and restore on any device.

---

## Limitations & Roadmap

### Current Limitations
- **Speech recognition** depends on browser Web Speech API support (best on Chrome/Edge Android & desktop; gracefully falls back to typing elsewhere).
- **Single-device storage:** `localStorage` stays on one browser unless backed up via JSON export/import.
- **Regional phrasing offline:** Deterministic offline rules cover Hinglish, Hindi (Devanagari), and English best; Marathi, Tamil, Kannada, and heavy slang benefit from Adaption AI hybrid escalation when online.

### Roadmap
1. **IndexedDB storage upgrade** for >50,000-entry offline capacity and instant full-text search.
2. **Encrypted peer-to-peer / Google Drive backup** so shopkeepers never lose their khata when switching phones.
3. **Printable thermal receipt & monthly khata PDF statements** alongside the existing client-side UPI QR and WhatsApp reminders.
4. **Expanded offline regional parsers** adding deterministic Marathi, Gujarati, Tamil, Telugu, and Bengali udhaar lexicons.

---

## License

MIT License — see [`LICENSE`](LICENSE).
