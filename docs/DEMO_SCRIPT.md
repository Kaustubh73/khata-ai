# KhataAI — Demo Video Script (2:15–2:30 Runtime)

> **Target length:** ~2 minutes 20 seconds (strictly under the 3:00 hackathon hard cap).  
> **Setup:** Open the built KhataAI app (`npm run preview` → `http://127.0.0.1:4173/` or deployed `{{LIVE_URL}}`) at `1280×720` with a fresh/empty `localStorage` so the demo starts cleanly.

---

## Scene-by-Scene Walkthrough & Narration

### 0:00 – 0:15 · Hook & Problem
- **On screen:** Clean KhataAI landing screen (empty state showing `"100% Offline • On-Device"` badge and `"Load Demo Kirana Data"` CTA).
- **Action:** Hover over the offline badge and click **"Load Demo Kirana Data"**.
- **Narration:** *"Namaste judges! Across India, thirteen million kirana stores manage informal credit — udhaar — in paper notebooks or clunky English apps. Meet KhataAI: an offline-first Hinglish and Hindi digital udhaar ledger. With one click, let’s load a realistic forty-five-day kirana ledger with twelve customers and sixty entries."*

### 0:15 – 0:38 · Live Hinglish Parsing (Quantity vs. Price + Ergative/Dative Grammar)
- **On screen:** Quick Entry bar at top of Dashboard.
- **Action:**
  1. Type `Ramesh Sharma ko 3 kilo chawal 180 mein diye udhaar`
  2. Pause 4 seconds to highlight the live preview chips (`Udhaar Given`, `Ramesh Sharma MATCHED`, `₹180`, `3 kilo chawal`, `Offline Rule • 98%`, and linguistic signals `grammar:ko+diye`).
  3. Click **"Save Entry"**.
- **Narration:** *"Watch what happens when a shopkeeper types natural Hinglish: Ramesh Sharma ko teen kilo chawal ek sau assi mein diye udhaar. With zero API keys and zero network calls, our deterministic parser separates three kilo of rice from the one hundred eighty rupee amount, matches Ramesh Sharma, recognizes ko plus diye as credit given, and saves it in one tap."*

### 0:38 – 0:58 · Hinglish Payment + Devanagari Number Idioms
- **On screen:** Quick Entry bar.
- **Action:**
  1. Type `Sunita Devi ne 500 wapas diye` → pause to show `Payment Received` (`grammar:ne+diye`, `payment:wapas`) → click **"Save Entry"**.
  2. Type `कल प्रिया गुप्ता ने डेढ़ सौ रुपये उधार लिए` → pause to show Devanagari parsing (`प्रिया गुप्ता`, `₹150` from `डेढ़ सौ`, date resolved to yesterday from `कल`) → click **"Save Entry"**.
- **Narration:** *"Now watch payment disambiguation: Sunita Devi ne paanch sau wapas diye is automatically classified as Payment Received. It also understands Devanagari Hindi and Indian number idioms — कल प्रिया गुप्ता ने डेढ़ सौ रुपये उधार लिए parses dedh sau as one hundred fifty rupees and kal as yesterday."*

### 0:58 – 1:15 · Instant Natural-Language Query (`aaj ka hisaab`)
- **On screen:** Quick Entry bar.
- **Action:** Type `aaj ka hisaab` → pause 5 seconds on the instant Query Answer Card showing today’s Udhaar Given, Payments Collected, and Total Outstanding → clear input and collapse *"Try these examples"*.
- **Narration:** *"Need a quick counter check? Just type or speak aaj ka hisaab — KhataAI immediately answers with today’s udhaar given, payments collected, and net cash flow without creating a ledger entry."*

### 1:15 – 1:38 · Dashboard & FIFO Overdue Aging Buckets
- **On screen:** Dashboard KPI cards + Overdue Aging Buckets (0–7 / 8–30 / 30+ days) + Top Debtors.
- **Action:**
  1. Scroll gently to show KPIs and FIFO aging bar.
  2. Click the **"30+ days overdue"** bucket card → automatically filters the **Customers** tab to overdue priority accounts.
  3. Click **Ramesh Sharma** to open the Customer Detail modal showing running balance per transaction.
- **Narration:** *"On the dashboard, KhataAI uses FIFO accounting — payments settle the oldest credit first — to split outstanding dues into zero-to-seven, eight-to-thirty, and thirty-plus-day overdue buckets. Tapping thirty-plus days jumps straight to priority customers, and clicking any customer reveals their full statement with running balances and one-tap edit or undo."*

### 1:38 – 2:00 · 8-Language × 3-Tone WhatsApp Reminder Generator
- **On screen:** Inside Customer Detail (or Top Debtors), click **"WhatsApp Reminder"**.
- **Action:**
  1. Show default Hinglish message preview in WhatsApp chat bubble.
  2. Click **हिन्दी** language pill, then **ಕನ್ನಡ** (Kannada) pill, then back to **हिन्दी**.
  3. Click **Gentle**, then **Firm**, then **Final** tone cards to show live message calibration + shop UPI ID + green **"Open in WhatsApp"** `wa.me` button.
  4. Close modal.
- **Narration:** *"Collecting overdue udhaar doesn’t have to be awkward. KhataAI includes an offline template generator in eight Indian languages — Hinglish, Hindi, English, Marathi, Kannada, Telugu, Tamil, and Bengali — across gentle, firm, and final tones, complete with the shop’s UPI ID and a one-click WhatsApp deep link."*

### 2:00 – 2:22 · Bilingual हिन्दी UI, Dark Mode, Privacy & Optional LLM Fallback
- **On screen:**
  1. Click **हिन्दी** UI toggle in top bar + **Dark Mode** moon toggle.
  2. Click **Settings & Data** tab to show CSV Export, JSON Backup Import/Export, and the Optional BYO-Key LLM Fallback card (disabled by default).
- **Narration:** *"Shopkeepers can switch the entire interface to Hindi or Dark Mode in one tap. In Settings, every ledger exports cleanly to Excel-safe CSV or JSON backup. Everything stays strictly on-device in localStorage, with an optional bring-your-own-key LLM fallback that stays off by default. KhataAI is backed by sixty-two passing unit tests and deploys as a zero-backend static app. Thank you!"*
