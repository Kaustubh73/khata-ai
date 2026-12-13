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
- **Optional BYO-Key LLM Fallback:** If a shopkeeper configures their own OpenAI-compatible API endpoint + key (stored only in `localStorage`), lines the rule parser cannot understand can optionally be parsed by an LLM with **strict JSON schema validation**. Disabled by default.
- **FIFO Overdue Aging Dashboard:** Real-time KPIs (Total Outstanding, 7-day collections, 7-day credit, Today’s Hisaab), FIFO-allocated **0–7 / 8–30 / 30+ days** overdue aging buckets, and Top Debtors ranking.
- **Per-Customer Khata & Running Balance:** Search, filter by aging bucket, edit/delete any entry, 15-step **Undo stack**, and chronological customer statements with running balance.
- **8-Language × 3-Tone WhatsApp Reminders:** Offline template generator in **Hinglish, Hindi (हिन्दी), English, Marathi (मराठी), Kannada (ಕನ್ನಡ), Telugu (తెలుగు), Tamil (தமிழ்), and Bengali (বাংলা)** across **Gentle / Firm / Final** tones, optional UPI ID inclusion, and one-click `https://wa.me/<phone>?text=...` deep links.
- **One-Click Demo Data & Data Portability:** Instant 12-customer / 60-entry kirana demo dataset spanning 45 days, built-in *"Try these examples"* chips, UTF-8 BOM **CSV export** (Excel-safe for Devanagari), and validated **JSON backup import/export**.
- **Mobile-First & Bilingual UI:** Clean light/dark theme, 44px+ touch targets, bottom mobile navigation, and instant **English / हिन्दी** UI language toggle.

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

## Architecture

```text
rack-it-up/
├── src/
│   ├── types/ledger.ts          # Strict TypeScript domain models
│   ├── lib/
│   │   ├── numberWords.ts       # Hindi/Hinglish/English cardinals + dedh/dhai/sawa/saade/paune
│   │   ├── parser.ts            # Deterministic Hinglish + Devanagari + English parser
│   │   ├── ledgerEngine.ts      # Balances, FIFO aging (0-7/8-30/30+), CSV/JSON export & validation
│   │   ├── reminders.ts         # 8-language × 3-tone WhatsApp templates + wa.me builder
│   │   ├── llmAssist.ts         # Optional BYO-key OpenAI-compatible fallback + schema guard
│   │   ├── demoData.ts          # 12-customer, 60-entry realistic kirana dataset + examples
│   │   ├── storage.ts           # localStorage persistence layer
│   │   ├── dateUtils.ts         # Local-timezone safe ISO date + INR formatting
│   │   └── i18n.ts              # English + Hindi UI translations
│   ├── hooks/useVoiceInput.ts   # Web Speech API (hi-IN / en-IN) with graceful fallback
│   ├── components/              # QuickEntryBar, DashboardView, CustomersView, LedgerView, ReminderModal, SettingsView
│   └── styles/app.css           # Responsive light/dark design system
├── tests/
│   ├── parser.test.ts           # 52 unit tests (Hinglish, Devanagari, numbers, dates, edge cases)
│   └── ledgerEngine.test.ts     # 10 unit tests (FIFO aging, metrics, CSV/JSON, reminders, LLM guard)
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

- **Zero backend servers:** All customer records, transactions, and shop settings live exclusively in the browser’s `localStorage`.
- **Zero default network traffic:** The app never calls any external API unless the user explicitly enables *Optional LLM Fallback* and enters their own API key.
- **No hardcoded keys:** API keys are stored solely in the user’s local browser storage and sent only to the user-specified OpenAI-compatible endpoint.
- **Full data ownership:** Export anytime as UTF-8 CSV (Excel-ready) or JSON backup, and restore on any device.

---

## Limitations & Roadmap

### Current Limitations
- **Speech recognition** depends on browser Web Speech API support (best on Chrome/Edge Android & desktop; gracefully falls back to typing elsewhere).
- **Single-device storage:** `localStorage` stays on one browser unless backed up via JSON export/import.
- **Multi-script customer aliasing:** Typing `"Ramesh"` (Latin) and `"रमेश"` (Devanagari) currently creates separate customer entries unless matched in the same script.

### Roadmap
1. **Cross-script customer linking** (transliteration index uniting `"Ramesh"` and `"रमेश"` automatically).
2. **PWA Service Worker + IndexedDB** for installable home-screen icon and >50,000-entry offline capacity.
3. **Encrypted peer-to-peer / Google Drive backup** so shopkeepers never lose their khata if they switch phones.
4. **UPI QR code generation** embedded directly alongside WhatsApp reminders and printable thermal receipt summaries.
5. **Regional parser expansion** adding Marathi, Gujarati, Tamil, Telugu, and Bengali udhaar phrasing to the deterministic parser.

---

## License

MIT License — see [`LICENSE`](LICENSE).
