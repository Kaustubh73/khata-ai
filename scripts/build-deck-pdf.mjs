import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

function imgDataUri(relPath) {
  const buf = fs.readFileSync(path.resolve(relPath));
  return `data:image/png;base64,${buf.toString('base64')}`;
}

const imgs = {
  dashboard: imgDataUri('docs/screenshots/01-dashboard.png'),
  parsing: imgDataUri('docs/screenshots/02-entry-parsing.png'),
  customer: imgDataUri('docs/screenshots/03-customer-detail.png'),
  whatsapp: imgDataUri('docs/screenshots/04-whatsapp-reminder.png'),
  mobileDark: imgDataUri('docs/screenshots/06-mobile-dark-hindi.png'),
};

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  @page { size: 13.333in 7.5in; margin: 0; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans Devanagari", "Kohinoor Devanagari", Helvetica, Arial, sans-serif;
    color: #1c1917;
    background: #f8f5ef;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .slide {
    width: 13.333in;
    height: 7.5in;
    position: relative;
    overflow: hidden;
    page-break-after: always;
    background: #f8f5ef;
    padding: 0.55in 0.65in 0.55in;
    display: flex;
    flex-direction: column;
  }
  .slide.dark { background: #1c1917; color: #f5f0e8; }
  .topbar-accent {
    position: absolute; top: 0; left: 0; right: 0; height: 8px; background: #b45309;
  }
  .kicker {
    font-size: 12px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase;
    color: #b45309; margin-bottom: 6px;
  }
  .dark .kicker { color: #fbbf24; }
  h1 { margin: 0 0 18px; font-size: 31px; font-weight: 800; letter-spacing: -0.02em; line-height: 1.15; }
  .footer {
    position: absolute; bottom: 0.24in; left: 0.65in; right: 0.65in;
    padding-top: 8px; border-top: 1px solid #e6dfd2;
    display: flex; justify-content: space-between; font-size: 11px; color: #57534e; font-weight: 600;
  }
  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; flex: 1; }
  .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; flex: 1; }
  .card {
    background: #ffffff; border: 1px solid #e6dfd2; border-radius: 14px;
    padding: 20px 22px; position: relative; box-shadow: 0 2px 10px rgba(28,25,23,0.04);
  }
  .card.accent-brand { border-left: 6px solid #b45309; }
  .card.accent-credit { border-left: 6px solid #be123c; }
  .card.accent-payment { border-left: 6px solid #0f766e; }
  .card.accent-ink { border-left: 6px solid #1c1917; }
  .card h3 { margin: 0 0 8px; font-size: 18px; font-weight: 800; }
  .card p, .card li { margin: 0; font-size: 14.5px; color: #57534e; line-height: 1.48; }
  .card ul { margin: 6px 0 0; padding-left: 18px; }
  .card li { margin-bottom: 7px; }
  .pill-row { display: flex; gap: 14px; margin-top: 28px; }
  .pill {
    padding: 11px 22px; border-radius: 999px; background: #292524; color: #fff;
    font-size: 15px; font-weight: 700; border: 1.5px solid #b45309;
  }
  .shot { width: 100%; border-radius: 10px; border: 1px solid #e6dfd2; display: block; }
  .badge {
    display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 10.5px;
    font-weight: 800; letter-spacing: 0.06em; background: #f3eee4; color: #b45309; margin-bottom: 6px;
  }
  .stat-num { font-size: 42px; font-weight: 900; color: #b45309; line-height: 1.05; margin-bottom: 6px; }
</style>
</head>
<body>

<!-- SLIDE 1: TITLE -->
<section class="slide dark">
  <div class="topbar-accent"></div>
  <div style="display:flex;align-items:center;gap:22px;margin-top:46px;">
    <div style="width:92px;height:92px;border-radius:22px;background:#b45309;color:#fffbeb;display:flex;align-items:center;justify-content:center;font-size:48px;font-weight:900;">₹</div>
    <div>
      <div class="kicker" style="margin-bottom:4px;">Rack It Up 2026 &nbsp;•&nbsp; Local Business &amp; Commerce</div>
      <div style="font-size:56px;font-weight:900;letter-spacing:-0.03em;line-height:1;">KhataAI</div>
    </div>
  </div>
  <div style="margin-top:34px;font-size:28px;line-height:1.32;color:#e7e5e4;max-width:980px;">
    Offline-First Hinglish &amp; Hindi Digital Udhaar Ledger<br/>for India’s 13 Million Kirana Stores
  </div>
  <div class="pill-row">
    <div class="pill" style="border-color:#0f766e;">100% Offline • Zero API Key</div>
    <div class="pill" style="border-color:#f59e0b;">Hinglish + Devanagari NLP</div>
    <div class="pill" style="border-color:#fb7185;">FIFO Aging + 8-Lang WhatsApp</div>
  </div>
  <div style="margin-top:auto;padding-bottom:14px;">
    <div style="font-size:17px;font-weight:700;color:#fde68a;">Solo Entry: Kaustubh Gupta (IIT Hyderabad Alumnus • NLP/AI Researcher)</div>
    <div style="font-size:14px;color:#a8a29e;margin-top:6px;">Live Demo: {{LIVE_URL}} &nbsp;&nbsp;|&nbsp;&nbsp; GitHub: {{REPO_URL}}</div>
  </div>
</section>

<!-- SLIDE 2: PROBLEM -->
<section class="slide">
  <div class="topbar-accent"></div>
  <div class="kicker">The Problem</div>
  <h1>India’s ~13M Kirana Stores Run on Informal Udhaar — Without Tools Built for Them</h1>
  <div class="grid-2" style="margin-bottom:32px;">
    <div class="card accent-credit">
      <h3>1. Rush-Hour Data Entry Friction</h3>
      <p>Existing accounting apps demand 5+ English form clicks per transaction. When 6 customers are waiting at the counter, shopkeepers fall back to paper scraps.</p>
    </div>
    <div class="card accent-brand">
      <h3>2. Invisible Overdue Cash-Flow Leakage</h3>
      <p>Paper <em>bahi-khata</em> notebooks hide who has been overdue 30+ days, trapping critical working capital in forgotten credit balances.</p>
    </div>
    <div class="card accent-payment">
      <h3>3. Awkward Payment Follow-Ups</h3>
      <p>Shopkeepers hesitate to chase regular neighborhood customers without polite, culturally calibrated reminders in the customer’s own language.</p>
    </div>
    <div class="card accent-ink">
      <h3>4. Connectivity &amp; Privacy Anxiety</h3>
      <p>Cloud ledger apps break on flaky shop 4G/Wi-Fi and force shopkeepers to upload sensitive credit ledgers to third-party servers behind mandatory logins.</p>
    </div>
  </div>
  <div class="footer"><span>KhataAI • Rack It Up 2026</span><span>2 / 10</span></div>
</section>

<!-- SLIDE 3: SOLUTION -->
<section class="slide">
  <div class="topbar-accent"></div>
  <div class="kicker">The Solution</div>
  <h1>KhataAI: Type or Speak Natural Hinglish &amp; Hindi — Get Instant Accounting</h1>
  <div style="display:flex;flex-direction:column;gap:14px;flex:1;margin-bottom:32px;">
    <div class="card accent-credit" style="padding:16px 20px;">
      <span class="badge" style="color:#be123c;">QTY vs PRICE SEPARATION</span>
      <div style="font-size:17px;font-weight:800;">“Ramesh ko 3 kilo chawal 180 mein diye udhaar”</div>
      <p style="margin-top:4px;">→ <strong>Udhaar Given</strong> • Ramesh • <strong>₹180</strong> • Item: <em>3 kilo chawal</em> • Today (0ms offline)</p>
    </div>
    <div class="card accent-payment" style="padding:16px 20px;">
      <span class="badge" style="color:#0f766e;">ERGATIVE / DATIVE GRAMMAR</span>
      <div style="font-size:17px;font-weight:800;">“Sunita ne 500 wapas diye” &nbsp;vs.&nbsp; “Ramesh ko 500 diye”</div>
      <p style="margin-top:4px;">→ Disambiguates <strong>ne + diye</strong> (Payment Received) vs. <strong>ko + diye</strong> (Credit Given)</p>
    </div>
    <div class="card accent-brand" style="padding:16px 20px;">
      <span class="badge">DEVANAGARI + INDIAN NUMBER IDIOMS</span>
      <div style="font-size:17px;font-weight:800;">“कल प्रिया गुप्ता ने डेढ़ सौ रुपये उधार लिए”</div>
      <p style="margin-top:4px;">→ <strong>Udhaar Given</strong> • प्रिया गुप्ता • <strong>₹150</strong> (डेढ़ सौ) • Date: Yesterday (कल)</p>
    </div>
    <div class="card accent-ink" style="padding:16px 20px;">
      <span class="badge" style="color:#1c1917;">INSTANT NATURAL-LANGUAGE QUERIES</span>
      <div style="font-size:17px;font-weight:800;">“aaj ka hisaab” &nbsp;/&nbsp; “Ramesh ka baaki” &nbsp;/&nbsp; “kul udhaar”</div>
      <p style="margin-top:4px;">→ Instant answer card with today’s Udhaar vs. Jama or customer net balance — zero clicks</p>
    </div>
  </div>
  <div class="footer"><span>KhataAI • Rack It Up 2026</span><span>3 / 10</span></div>
</section>

<!-- SLIDE 4: LIVE DEMO 1 -->
<section class="slide">
  <div class="topbar-accent"></div>
  <div class="kicker">Live Demo Walkthrough (1/2)</div>
  <h1>Real-Time Hinglish Parser Preview &amp; FIFO Aging Dashboard</h1>
  <div class="grid-2" style="margin-bottom:32px;">
    <div class="card" style="padding:14px;">
      <img class="shot" src="${imgs.parsing}" alt="Live Hinglish Parser" />
      <h3 style="margin-top:12px;font-size:16px;">Explainable Offline Parsing (98% Confidence)</h3>
      <p style="font-size:13px;">Separates 3 kilo quantity from ₹180 price, matches existing customer, shows exact signals (<code>grammar:ko+diye</code>), plus one-click direction flip &amp; Try Examples.</p>
    </div>
    <div class="card" style="padding:14px;">
      <img class="shot" src="${imgs.dashboard}" alt="Dashboard FIFO Aging" />
      <h3 style="margin-top:12px;font-size:16px;">Cash-Flow KPIs &amp; Interactive FIFO Aging</h3>
      <p style="font-size:13px;">Total Outstanding, 7-day Collections, Today’s Hisaab, and clickable <strong>0–7 / 8–30 / 30+ days</strong> overdue aging buckets. Demo Data loads 12 customers &amp; 60 entries.</p>
    </div>
  </div>
  <div class="footer"><span>KhataAI • Rack It Up 2026</span><span>4 / 10</span></div>
</section>

<!-- SLIDE 5: LIVE DEMO 2 -->
<section class="slide">
  <div class="topbar-accent"></div>
  <div class="kicker">Live Demo Walkthrough (2/2)</div>
  <h1>Customer Running Khata, 8-Language WhatsApp Reminders &amp; Mobile Hindi UX</h1>
  <div style="display:grid;grid-template-columns:1.15fr 1.15fr 0.72fr;gap:18px;flex:1;margin-bottom:32px;">
    <div class="card" style="padding:14px;">
      <img class="shot" src="${imgs.customer}" alt="Customer Khata" />
      <h3 style="margin-top:12px;font-size:16px;">Customer Running Statement</h3>
      <p style="font-size:13px;">Chronological ledger with per-row running balance, inline edit/delete, 15-step Undo, editable phone, and one-tap Udhaar/Jama.</p>
    </div>
    <div class="card" style="padding:14px;">
      <img class="shot" src="${imgs.whatsapp}" alt="WhatsApp Reminder" />
      <h3 style="margin-top:12px;font-size:16px;color:#0f766e;">8-Language WhatsApp Reminders</h3>
      <p style="font-size:13px;">Hinglish, Hindi, English, Marathi, Kannada, Telugu, Tamil &amp; Bengali × Gentle / Firm / Final tones + UPI ID + one-click <code>wa.me</code> link.</p>
    </div>
    <div class="card" style="padding:12px;display:flex;flex-direction:column;align-items:center;">
      <img class="shot" src="${imgs.mobileDark}" alt="Mobile Dark Hindi" style="width:auto;height:4.35in;" />
      <div style="margin-top:8px;font-size:13px;font-weight:800;color:#b45309;">Mobile Dark + हिन्दी UI</div>
    </div>
  </div>
  <div class="footer"><span>KhataAI • Rack It Up 2026</span><span>5 / 10</span></div>
</section>

<!-- SLIDE 6: HOW IT WORKS -->
<section class="slide">
  <div class="topbar-accent"></div>
  <div class="kicker">How It Works</div>
  <h1>Deterministic Hinglish/Devanagari NLP Pipeline + Optional LLM Fallback</h1>
  <div class="grid-3" style="margin-bottom:32px;">
    <div class="card accent-brand"><h3>01 · Normalize</h3><p>Devanagari digits (०–९ → 0–9), currency markers (₹, Rs., /-), 2.5k shorthand, attached units (500gm, 2L).</p></div>
    <div class="card accent-brand"><h3>02 · Intent &amp; Date</h3><p>Query detector (<em>aaj ka hisaab</em>) + relative/explicit dates (<em>kal, parso, 4 din pehle, 8 tarikh, 10 Dec</em>).</p></div>
    <div class="card accent-brand"><h3>03 · Indian Numbers</h3><p>Full Hindi 0–99 cardinals + fractional compounds: <em>dedh</em> (1.5), <em>dhai</em> (2.5), <em>sawa</em> (+¼), <em>saade</em> (+½), <em>paune</em> (−¼).</p></div>
    <div class="card accent-brand"><h3>04 · Qty vs Price</h3><p>Scores currency &amp; unit adjacency so <em>3 kilo chawal</em> stays item and <em>₹180</em> becomes the rupee amount.</p></div>
    <div class="card accent-brand"><h3>05 · NER &amp; Grammar</h3><p>Known-customer matcher + postposition anchors: <em>ne…diye</em> (Payment) vs. <em>ko…diye</em> (Credit); imperative <em>likh do</em> guarded.</p></div>
    <div class="card accent-payment"><h3>06 · Optional LLM</h3><p>Disabled by default (zero external traffic). BYO-key OpenAI-compatible fallback only when unparsed, with strict JSON schema guard.</p></div>
  </div>
  <div class="footer"><span>KhataAI • Rack It Up 2026</span><span>6 / 10</span></div>
</section>

<!-- SLIDE 7: TECH DEPTH -->
<section class="slide">
  <div class="topbar-accent"></div>
  <div class="kicker">Technical Depth &amp; Architecture</div>
  <h1>Lean Static SPA, FIFO Accounting Math &amp; 62 Automated Tests</h1>
  <div class="grid-2" style="margin-bottom:32px;">
    <div class="card accent-brand">
      <h3>Zero-Backend Static Architecture</h3>
      <ul>
        <li><strong>Stack:</strong> React 19 + strict TypeScript 5.7 + Vite 6 (~105 KB gzipped JS, 3.9 KB CSS).</li>
        <li><strong>Deploy Anywhere:</strong> Relative <code>base: './'</code> works identically at root or sub-path (<code>/rack-it-up/</code>) on GitHub Pages, Cloudflare Pages, Netlify, or Vercel.</li>
        <li><strong>Voice Input:</strong> Browser Web Speech API (<code>hi-IN</code> / <code>en-IN</code>) with graceful text fallback.</li>
        <li><strong>Portability:</strong> UTF-8 BOM CSV export (Excel-safe Devanagari) + schema-validated JSON backup import/export.</li>
        <li><strong>CI/CD:</strong> GitHub Actions workflow runs tests + build + Pages deploy automatically.</li>
      </ul>
    </div>
    <div style="display:flex;flex-direction:column;gap:18px;">
      <div class="card accent-payment" style="flex:1;">
        <h3 style="color:#0f766e;">62 / 62 Vitest Unit Tests Passing (&lt;1s)</h3>
        <p><strong>52 Parser Tests:</strong> Hinglish, Devanagari, Hindi digits, fractional idioms, qty/price split, ergative/dative verbs, dates, queries, phone-number &amp; imperative edge cases.<br/><br/><strong>10 Engine Tests:</strong> FIFO aging, weekly collections, CSV escaping, JSON validation, WhatsApp links, LLM schema validator.</p>
      </div>
      <div class="card accent-credit" style="flex:1;">
        <h3 style="color:#be123c;">FIFO Overdue Aging Accuracy</h3>
        <p>Payments settle the oldest unpaid credit entries first (First-In, First-Out). Example: ₹1,000 credit (54d ago) + ₹400 credit (3d ago) + ₹1,000 payment → oldest unpaid balance is ₹400 at <strong>3 days (0–7d bucket)</strong>, not 54 days.</p>
      </div>
    </div>
  </div>
  <div class="footer"><span>KhataAI • Rack It Up 2026</span><span>7 / 10</span></div>
</section>

<!-- SLIDE 8: IMPACT -->
<section class="slide">
  <div class="topbar-accent"></div>
  <div class="kicker">Impact &amp; Inclusion</div>
  <h1>Built for Real Indian Kirana Workflows at Nationwide Scale</h1>
  <div class="grid-3" style="flex:0 0 auto;margin-bottom:20px;">
    <div class="card accent-brand"><div class="stat-num">~13M</div><h3>Kirana Stores in India</h3><p>Neighborhood retail backbone running on informal trust &amp; monthly udhaar.</p></div>
    <div class="card accent-payment"><div class="stat-num" style="color:#0f766e;">8 Langs</div><h3>Reminder Templates</h3><p>Hinglish, Hindi, English, Marathi, Kannada, Telugu, Tamil &amp; Bengali.</p></div>
    <div class="card accent-credit"><div class="stat-num" style="color:#be123c;">0 KB</div><h3>Server Data Sent</h3><p>100% on-device localStorage — zero tracking, works offline anywhere.</p></div>
  </div>
  <div class="card" style="flex:1;margin-bottom:32px;">
    <h3>Why Shopkeepers Actually Adopt KhataAI</h3>
    <ul>
      <li><strong>Zero onboarding friction:</strong> No OTP, no mandatory account, no subscription paywall — open in any mobile browser and start recording in 5 seconds.</li>
      <li><strong>Faster cash-flow recovery:</strong> Surfacing 30+ day FIFO overdue balances and making polite regional-language WhatsApp follow-ups one tap directly improves working capital.</li>
      <li><strong>Responsible AI design:</strong> Deterministic NLP handles 95%+ of daily kirana entries offline with zero hallucination; LLM fallback is strictly opt-in and schema-guarded.</li>
    </ul>
  </div>
  <div class="footer"><span>KhataAI • Rack It Up 2026</span><span>8 / 10</span></div>
</section>

<!-- SLIDE 9: ROADMAP -->
<section class="slide">
  <div class="topbar-accent"></div>
  <div class="kicker">Roadmap</div>
  <h1>From 48-Hour Hackathon Build to Production Kirana Companion</h1>
  <div class="grid-3" style="margin-bottom:32px;">
    <div class="card accent-brand">
      <div class="kicker">Phase 1 • Next 2 Weeks</div>
      <h3>Cross-Script Linking &amp; PWA</h3>
      <ul>
        <li>Phonetic transliteration uniting “Ramesh” and “रमेश” automatically.</li>
        <li>Installable PWA Service Worker for instant offline launch from Android home screen.</li>
        <li>IndexedDB storage engine supporting 50,000+ entries smoothly.</li>
      </ul>
    </div>
    <div class="card accent-payment">
      <div class="kicker" style="color:#0f766e;">Phase 2 • Month 2</div>
      <h3>UPI QR &amp; Encrypted Backup</h3>
      <ul>
        <li>Dynamic UPI payment QR embedded directly alongside WhatsApp reminders.</li>
        <li>Optional end-to-end encrypted Google Drive backup for phone upgrades.</li>
        <li>Multi-line batch paste for end-of-day notebook digitization.</li>
      </ul>
    </div>
    <div class="card accent-credit">
      <div class="kicker" style="color:#be123c;">Phase 3 • Quarter 2</div>
      <h3>Pan-India Regional Parsers</h3>
      <ul>
        <li>Deterministic parsers for Marathi, Gujarati, Tamil, Telugu, and Bengali udhaar speech.</li>
        <li>Bluetooth thermal receipt summary printing for regular monthly accounts.</li>
        <li>GST-friendly monthly summary exports.</li>
      </ul>
    </div>
  </div>
  <div class="footer"><span>KhataAI • Rack It Up 2026</span><span>9 / 10</span></div>
</section>

<!-- SLIDE 10: TEAM & LINKS -->
<section class="slide dark">
  <div class="topbar-accent"></div>
  <div class="kicker" style="margin-top:26px;">Thank You • Try KhataAI Live</div>
  <h1 style="font-size:44px;color:#fff;margin-bottom:8px;">Built Solo by Kaustubh Gupta</h1>
  <div style="font-size:19px;color:#d6d3d1;margin-bottom:34px;">IIT Hyderabad Alumnus &nbsp;•&nbsp; NLP &amp; Multilingual AI Researcher</div>
  <div style="display:flex;flex-direction:column;gap:16px;max-width:11.6in;">
    <div style="background:#292524;border:1px solid #44403c;border-radius:14px;padding:18px 24px;">
      <div class="kicker" style="margin-bottom:4px;">Live Deployed Demo</div>
      <div style="font-size:20px;font-weight:700;color:#fff;">{{LIVE_URL}}</div>
    </div>
    <div style="background:#292524;border:1px solid #44403c;border-radius:14px;padding:18px 24px;">
      <div class="kicker" style="margin-bottom:4px;">GitHub Repository (MIT License)</div>
      <div style="font-size:20px;font-weight:700;color:#fff;">{{REPO_URL}}</div>
    </div>
    <div style="background:#292524;border:1px solid #44403c;border-radius:14px;padding:18px 24px;">
      <div class="kicker" style="margin-bottom:4px;">Reproducible Local Verification</div>
      <div style="font-size:17px;font-weight:700;color:#fde68a;">npm test (62/62 passing) &nbsp;•&nbsp; npm run build &nbsp;•&nbsp; npm run preview</div>
    </div>
  </div>
</section>

</body>
</html>`;

const browser = await chromium.launch({ args: ['--no-proxy-server'] });
const page = await browser.newPage();
await page.setContent(html, { waitUntil: 'networkidle' });
const outPdf = path.resolve('docs/KhataAI-deck.pdf');
await page.pdf({
  path: outPdf,
  width: '13.333in',
  height: '7.5in',
  printBackground: true,
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
});
await browser.close();
console.log('Generated:', outPdf);
