# KhataAI — Unstop Submission Copy (Rack It Up 2026)

> Copy-paste ready text for the Unstop submission form. Replace `https://kaustubh73.github.io/khata-ai/`, `https://github.com/Kaustubh73/khata-ai`, and `https://github.com/Kaustubh73/khata-ai/blob/main/docs/demo.mp4` before submitting.

---

## Project Name
**KhataAI**

## Tagline (One-Liner)
Offline-first Hinglish & Hindi digital udhaar (credit) ledger for Indian kirana stores with FIFO overdue aging and 8-language WhatsApp reminders.

## Theme
**Local Business & Commerce** *(with AI for Everyday India flavor)*

## Team
**Kaustubh Gupta** (Solo entry — IIT Hyderabad alumnus, NLP/AI researcher)

## Links
- **Live Deployed Demo:** `https://kaustubh73.github.io/khata-ai/`
- **GitHub Repository:** `https://github.com/Kaustubh73/khata-ai`
- **Demo Video (< 3 min):** `https://github.com/Kaustubh73/khata-ai/blob/main/docs/demo.mp4`

---

## Short Description (~100 Words)

KhataAI is an offline-first Hinglish and Hindi digital udhaar (credit) ledger built for India’s 13 million kirana stores. Instead of clicking through slow English forms, a shopkeeper simply types or speaks natural phrases like *"Ramesh ko 3 kilo chawal 180 mein diye udhaar"* or *"कल सुनीता ने ५०० रुपये वापस दिए"*. Our deterministic client-side NLP parser extracts customer, amount (including Hindi idioms like *dedh sau* and *saade teen sau*), direction, item, and date with zero API keys or internet required. KhataAI computes FIFO overdue aging (0–7 / 8–30 / 30+ days) and generates polite 8-language WhatsApp payment reminders with one-click `wa.me` links.

*(Word count: 101 words)*

---

## Detailed Description (~300 Words)

Across India, over 13 million neighborhood kirana stores run on informal credit (*udhaar*). Most shopkeepers still rely on paper *bahi-khata* registers because existing accounting apps force slow, multi-field English data entry during peak counter hours, require constant internet and cloud sign-ups, and offer no help with awkward payment follow-ups. As a result, shopkeepers lose track of 30+ day overdue dues and struggle with tight working capital.

**KhataAI** reimagines the neighborhood khata around how Indian shopkeepers actually speak and work. Shopkeepers type or dictate (via browser Web Speech API, with graceful text fallback) casual Hinglish, Devanagari Hindi, or English lines—such as *"Ramesh ko 3 kilo chawal 180 mein diye udhaar"*, *"Sunita ne 500 wapas diye"*, *"Kal Abdul Bhai ne saade teen sau rupaye udhaar liye"*, or instant queries like *"aaj ka hisaab"*.

Under the hood, KhataAI uses a **deterministic, zero-dependency, 100% offline parser** that handles Devanagari digits (`५००`), Indian fractional number words (`dedh sau`, `dhai hazaar`, `sawa sau`, `saade teen sau`, `paune do sau`), quantity-versus-price disambiguation (`3 kilo chawal` vs `₹180`), and Hindi ergative/dative grammar (`Ramesh ne 500 diye` = payment received vs `Ramesh ko 500 diye` = credit given). Every parse shows live preview chips, confidence, and linguistic signals before saving. For unusual phrasing, an **optional BYO-key LLM fallback** (disabled by default, stored only in `localStorage`) parses edge cases with strict JSON schema validation.

KhataAI turns raw entries into actionable cash-flow intelligence: FIFO-accurate overdue aging buckets (0–7 / 8–30 / 30+ days), Top Debtors tracking, per-customer running-balance ledgers, 15-step Undo, UTF-8 CSV/JSON portability, dark/light themes, and a bilingual English/हिन्दी UI. Finally, its offline **WhatsApp Reminder Generator** crafts polite messages in **8 Indian languages** (Hinglish, Hindi, English, Marathi, Kannada, Telugu, Tamil, Bengali) across 3 tones (Gentle / Firm / Final) with one-click `wa.me` deep links and optional UPI IDs.

*(Word count: 299 words)*

---

## Key Features

- **Natural Hinglish, Devanagari & English Entry Parsing:** Live structured extraction of customer, rupee amount, credit/payment direction, item/quantity, and relative/explicit dates (`aaj`, `kal`, `parso`, `3 din pehle`, `10/12`).
- **Voice Dictation + Instant Queries:** Browser Web Speech API (`hi-IN` / `en-IN`) with graceful fallback, plus instant query support (`aaj ka hisaab`, `kul udhaar`, `Ramesh ka hisaab`).
- **100% Offline & Privacy-First:** Zero servers, zero tracking, zero hardcoded API keys; all data stays in `localStorage`. Optional BYO-key OpenAI-compatible LLM fallback with strict JSON schema validation.
- **FIFO Overdue Aging Dashboard:** Real-time outstanding totals, 7-day collections vs. credit, interactive 0–7 / 8–30 / 30+ day FIFO aging buckets, and Top Debtors list.
- **8-Language × 3-Tone WhatsApp Reminders:** Template-based reminders in Hinglish, Hindi, English, Marathi, Kannada, Telugu, Tamil, and Bengali (Gentle / Firm / Final) with UPI ID and one-click `wa.me` deep links.
- **Complete Ledger Controls:** Per-customer running-balance history, inline edit/delete, 15-step Undo, UTF-8 Excel-safe CSV export, validated JSON backup import/export, 1-click Demo Data (12 customers, 60 entries), and English/हिन्दी UI toggle.

---

## Tech Stack

- **Frontend:** React 19, TypeScript 5.7 (strict mode), Vite 6 (static `dist/` bundle with sub-path-safe `base: './'`), Lucide React icons, custom responsive CSS with light/dark design tokens.
- **NLP & Ledger Engine:** Zero-dependency TypeScript deterministic parser (`numberWords.ts`, `parser.ts`), FIFO aging engine (`ledgerEngine.ts`), Web Speech API hook (`useVoiceInput.ts`), optional OpenAI-compatible schema-validated LLM client (`llmAssist.ts`).
- **Testing & CI/CD:** Vitest (62 unit tests passing across parser, FIFO aging, CSV/JSON export-import, reminders, and LLM schema guard) + GitHub Actions static deployment workflow (`.github/workflows/deploy.yml`).

---

## What Is Next

1. **Cross-Script Customer Entity Resolution:** Automatically unify Latin and Devanagari spellings of the same customer (e.g., `"Ramesh"` and `"रमेश"`) via phonetic transliteration.
2. **Installable PWA + IndexedDB:** Offline service worker caching and IndexedDB storage for 50,000+ entries on low-end Android phones.
3. **One-Tap UPI QR & Encrypted Backup:** Embed scannable UPI payment QRs alongside reminders and add optional end-to-end encrypted Google Drive backup for phone upgrades.
4. **Multilingual Parser Expansion:** Extend deterministic parsing beyond Hinglish/Hindi/English to Marathi, Gujarati, Tamil, Telugu, and Bengali udhaar phrasing.
