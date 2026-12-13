# KhataAI — Presentation Deck Content (Rack It Up 2026)

> Slide-by-slide copy (titles, concise bullets, and speaker notes) ready to paste directly into the official Rack It Up 2026 slide template. Replace `https://kaustubh73.github.io/khata-ai/` and `https://github.com/Kaustubh73/khata-ai` before final submission.

---

## Slide 1 — Title
- **Title:** KhataAI
- **Subtitle:** Offline-First Hinglish & Hindi Digital Udhaar Ledger for India’s Kirana Stores
- **Metadata:** Rack It Up 2026 · Theme: Local Business & Commerce (AI for Everyday India) · Solo Entry: Kaustubh Gupta
- **Links:** Live Demo: `https://kaustubh73.github.io/khata-ai/` · Repo: `https://github.com/Kaustubh73/khata-ai`
- **Speaker Notes:** Namaste judges! I’m Kaustubh Gupta, and today I’m presenting KhataAI — an offline-first Hinglish and Hindi digital udhaar ledger designed for India’s 13 million kirana stores. Instead of forcing shopkeepers into slow English forms, KhataAI turns natural counter speech into structured accounts, overdue aging insights, and one-tap WhatsApp reminders.

---

## Slide 2 — The Problem
- **Title:** India’s 13 Million Kirana Stores Run on Informal Udhaar — Without Tools Built for Them
- **Bullets:**
  - **Counter friction:** Busy shopkeepers cannot click through 5 English form fields while 6 customers wait in line.
  - **Hidden cash-flow leakage:** Paper *bahi-khata* registers hide which customers have been overdue 30+ days, choking working capital.
  - **Awkward payment reminders:** Drafting polite follow-ups in the right language and tone takes time and feels uncomfortable.
  - **Connectivity & trust barriers:** Existing cloud ledger apps require logins, internet, and upload sensitive customer credit data to remote servers.
- **Speaker Notes:** Neighborhood kirana stores extend informal credit every day. Paper notebooks are fast to scribble in, but terrible for tracking aging dues or sending reminders. Existing digital apps invert the problem: they are slow at peak hours and demand cloud accounts. Shopkeepers need the speed of spoken Hinglish with the clarity of modern accounting.

---

## Slide 3 — The Solution: KhataAI
- **Title:** Type or Speak Casual Hinglish & Hindi — Get Instant Structured Accounting
- **Bullets:**
  - **Natural single-line entry:** `"Ramesh ko 3 kilo chawal 180 mein diye udhaar"` → Customer: Ramesh · Udhaar: ₹180 · Item: 3 kilo chawal · Today.
  - **Devanagari + number idioms:** `"कल प्रिया गुप्ता ने डेढ़ सौ रुपये उधार लिए"` → Customer: प्रिया गुप्ता · ₹150 · Yesterday.
  - **Instant voice/text queries:** Type `"aaj ka hisaab"` or `"Ramesh ka hisaab"` for immediate answers without creating an entry.
  - **100% offline by default:** Zero API keys, zero servers, instant live preview with one-tap direction flip and 15-step Undo.
- **Speaker Notes:** With KhataAI, the shopkeeper writes or dictates the exact sentence they would tell an assistant. As they type, KhataAI parses customer, rupee amount, credit-vs-payment direction, item, and date in real time, displaying the exact linguistic signals it matched before saving.

---

## Slide 4 — Live Demo Walkthrough: Smart Entry & Dashboard
- **Title:** Instant Hinglish Parsing & Real-Time Cash-Flow Dashboard
- **Visuals:** `docs/screenshots/02-entry-parsing.png` + `docs/screenshots/01-dashboard.png`
- **Bullets:**
  - **Live Parse Preview:** Separates item quantities (`3 kilo chawal`) from rupee amounts (`₹180`) and displays confidence + matched signals.
  - **One-click Demo Data:** Loads 12 realistic kirana customers and 60 entries across 45 days so judges can explore immediately.
  - **FIFO Overdue Aging:** Visualizes outstanding dues across **0–7 days**, **8–30 days**, and **30+ days overdue** buckets — tap any bucket to filter.
- **Speaker Notes:** Here is the live app in action. Notice on the left how typing `"Ramesh Sharma ko 3 kilo chawal 180 mein diye udhaar"` matches the existing customer, separates 3 kilo from ₹180, detects `ko + diye` as Udhaar Given with 98% confidence. On the right, the dashboard immediately surfaces ₹8,455 in 30+ day overdue dues that need priority follow-up.

---

## Slide 5 — Live Demo Walkthrough: Customer Khata, Reminders & Mobile Hindi UI
- **Title:** Per-Customer Running Ledger, 8-Language WhatsApp Reminders & Mobile-First UX
- **Visuals:** `docs/screenshots/03-customer-detail.png`, `docs/screenshots/04-whatsapp-reminder.png`, `docs/screenshots/06-mobile-dark-hindi.png`
- **Bullets:**
  - **Customer Detail Sheet:** Chronological running balance per entry, inline edit/delete, and quick-add buttons.
  - **8-Language × 3-Tone WhatsApp Reminders:** Hinglish, Hindi, English, Marathi, Kannada, Telugu, Tamil, and Bengali across Gentle / Firm / Final tones with optional UPI ID and one-click `wa.me` link.
  - **Mobile-First + Dark Mode + हिन्दी Toggle:** 44px+ touch targets, bottom navigation, and instant English/Hindi UI switching.
- **Speaker Notes:** Tapping any customer opens their complete statement with running balance. Clicking Remind opens our zero-LLM WhatsApp generator supporting 8 Indian languages and 3 calibrated tones, pre-filling the shop’s UPI ID and opening WhatsApp directly via `wa.me`. On mobile, the UI adapts cleanly with dark mode and full Hindi interface labels.

---

## Slide 6 — How It Works: Deterministic NLP + Optional LLM Fallback
- **Title:** Linguistically Grounded Offline Parser — Zero Hallucination, Zero API Dependency
- **Bullets:**
  - **Normalization:** Devanagari digits (`०–९` → `0–9`), currency markers (`₹`, `Rs.`, `/-`, `rupaye`), shorthand (`2.5k`), attached units (`500gm`, `2L`).
  - **Indian Number Idioms:** Full Hindi 0–99 cardinals + fractional compounds (`dedh sau` = 150, `dhai hazaar` = 2500, `sawa sau` = 125, `saade teen sau` = 350, `paune do sau` = 175).
  - **Ergative/Dative Disambiguation:** Distinguishes `"Sunita ne 500 diye"` (**Payment Received**) from `"Ramesh ko 500 diye"` (**Credit Given**).
  - **Optional BYO-Key LLM Fallback:** Disabled by default; if enabled in Settings, handles unusual phrasing via any OpenAI-compatible API with **strict JSON schema validation**.
- **Speaker Notes:** Why not just send every line to GPT? Because kirana counters need sub-millisecond offline reliability and can’t risk hallucinated rupee amounts. Our deterministic TypeScript engine handles Hinglish grammar and Indian fractional number idioms natively, while still offering an optional schema-validated LLM fallback if a user brings their own API key.

---

## Slide 7 — Technical Depth & Architecture
- **Title:** Clean, Tested, Zero-Backend Static Architecture
- **Bullets:**
  - **Stack:** React 19 + strict TypeScript + Vite 6 static build (`dist/` = ~105 KB gzipped JS, sub-path safe via `base: './'`).
  - **FIFO Accounting Engine:** Payments settle oldest credit entries first so overdue aging reflects true debt age rather than first-ever purchase date.
  - **62 Passing Vitest Unit Tests:** 52 parser tests (Hinglish, Devanagari, idioms, dates, queries, edge cases) + 10 ledger/FIFO/CSV/JSON/reminder/LLM-schema tests.
  - **Data Portability & CI/CD:** UTF-8 BOM CSV export (Excel-safe for Devanagari), schema-validated JSON backup import/export, and GitHub Actions Pages workflow.
- **Speaker Notes:** Every core component is modular and unit-tested. Our 62 Vitest tests run in under a second and verify edge cases like ignoring 10-digit phone numbers as amounts, preventing Hindi imperative `"likh do"` from parsing as `2`, and verifying FIFO aging math.

---

## Slide 8 — Impact: Everyday Bharat at Scale
- **Title:** Built for Bharat’s Language, Connectivity, and Privacy Realities
- **Bullets:**
  - **Massive addressable market:** ~13 million kirana shops plus millions of milk booths, tailors, pharmacies, and tiffin services across India.
  - **Faster collection cycles:** Surfacing 30+ day FIFO aging and lowering the friction of polite regional-language WhatsApp nudges directly improves shopkeeper cash flow.
  - **True linguistic inclusion:** Works in Romanized Hinglish, Devanagari Hindi, English, and generates reminders across 8 major Indian languages.
  - **Zero lock-in, 100% privacy:** Data never leaves the shopkeeper’s phone; works even in low-connectivity Tier-2/3 towns and rural areas.
- **Speaker Notes:** Small retailers are the backbone of Indian commerce. By combining zero-friction Hinglish input, offline privacy, and 8-language reminders, KhataAI meets shopkeepers exactly where they are — on a budget Android browser with intermittent data.

---

## Slide 9 — Roadmap
- **Title:** What’s Next After Rack It Up 2026
- **Bullets:**
  - **Cross-Script Entity Linking:** Phonetic transliteration to unify `"Ramesh"` and `"रमेश"` into one customer record automatically.
  - **Installable PWA + IndexedDB:** Offline service worker + high-capacity local database for 50,000+ entries.
  - **Embedded UPI QR & Encrypted Backup:** One-tap UPI QR cards in reminders + optional end-to-end encrypted Google Drive sync.
  - **Regional Input Parsers:** Extend deterministic parsing to Marathi, Gujarati, Tamil, Telugu, and Bengali udhaar speech patterns.
- **Speaker Notes:** Because the parser and storage layers are cleanly decoupled, scaling KhataAI to regional input parsers, IndexedDB, and encrypted cloud backup requires zero architectural rewrites.

---

## Slide 10 — Team & Links
- **Title:** Built Solo for Rack It Up 2026
- **Bullets:**
  - **Builder:** Kaustubh Gupta — IIT Hyderabad alumnus, NLP & multilingual AI researcher.
  - **Live Deployed App:** `https://kaustubh73.github.io/khata-ai/`
  - **Source Code (MIT License):** `https://github.com/Kaustubh73/khata-ai`
  - **Verification:** `npm test` (62/62 passing) · `npm run build` · `npm run preview`
- **Speaker Notes:** Thank you for your time! Everything you saw today is live, tested, and 100% reproducible locally or as a static deployment. Click "Load Demo Kirana Data" on the live link and try typing your own Hinglish entry!
