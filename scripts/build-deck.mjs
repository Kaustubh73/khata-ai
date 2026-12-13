import PptxGenJS from 'pptxgenjs';
import path from 'node:path';

const pptx = new PptxGenJS();
pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in (16:9)
pptx.author = 'Kaustubh Gupta';
pptx.title = 'KhataAI — Rack It Up 2026';
pptx.subject = 'Offline Hinglish & Hindi Digital Udhaar Ledger';

const C = {
  bg: 'F8F5EF',
  darkBg: '1C1917',
  surface: 'FFFFFF',
  surfaceAlt: 'F3EEE4',
  brand: 'B45309',
  brandLight: 'FEF3C7',
  credit: 'BE123C',
  creditSoft: 'FFE4E6',
  payment: '0F766E',
  paymentSoft: 'CCFBF1',
  ink: '1C1917',
  muted: '57534E',
  border: 'E6DFD2',
  white: 'FFFFFF',
};

const FONT = 'Helvetica Neue';

function addHeader(slide, kicker, title, slideNum) {
  slide.background = { color: C.bg };
  // Top terracotta accent bar
  slide.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.1, fill: { color: C.brand } });

  slide.addText(kicker.toUpperCase(), {
    x: 0.65,
    y: 0.35,
    w: 9.5,
    h: 0.3,
    fontFace: FONT,
    fontSize: 11,
    bold: true,
    color: C.brand,
    charSpacing: 1.5,
  });

  slide.addText(title, {
    x: 0.65,
    y: 0.62,
    w: 11.8,
    h: 0.65,
    fontFace: FONT,
    fontSize: 26,
    bold: true,
    color: C.ink,
  });

  // Footer
  slide.addShape(pptx.ShapeType.line, {
    x: 0.65,
    y: 7.05,
    w: 12.03,
    h: 0,
    line: { color: C.border, width: 1 },
  });
  slide.addText('KhataAI  •  Rack It Up 2026  •  Local Business & Commerce', {
    x: 0.65,
    y: 7.12,
    w: 8,
    h: 0.25,
    fontFace: FONT,
    fontSize: 10,
    color: C.muted,
  });
  slide.addText(`${slideNum} / 10`, {
    x: 11.6,
    y: 7.12,
    w: 1.08,
    h: 0.25,
    align: 'right',
    fontFace: FONT,
    fontSize: 10,
    bold: true,
    color: C.muted,
  });
}

function addCard(slide, x, y, w, h, accentColor = null) {
  slide.addShape(pptx.ShapeType.roundRect, {
    x,
    y,
    w,
    h,
    rectRadius: 0.12,
    fill: { color: C.surface },
    line: { color: C.border, width: 1 },
  });
  if (accentColor) {
    slide.addShape(pptx.ShapeType.rect, {
      x,
      y: y + 0.12,
      w: 0.08,
      h: h - 0.24,
      fill: { color: accentColor },
    });
  }
}

// ================= SLIDE 1: TITLE =================
{
  const s = pptx.addSlide();
  s.background = { color: C.darkBg };
  s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.14, fill: { color: C.brand } });
  s.addShape(pptx.ShapeType.roundRect, {
    x: 0.75,
    y: 1.15,
    w: 1.1,
    h: 1.1,
    rectRadius: 0.2,
    fill: { color: C.brand },
  });
  s.addText('₹', {
    x: 0.75,
    y: 1.15,
    w: 1.1,
    h: 1.1,
    align: 'center',
    valign: 'middle',
    fontFace: FONT,
    fontSize: 44,
    bold: true,
    color: 'FFFBEB',
  });

  s.addText('RACK IT UP 2026  •  LOCAL BUSINESS & COMMERCE', {
    x: 2.1,
    y: 1.25,
    w: 9.5,
    h: 0.35,
    fontFace: FONT,
    fontSize: 12,
    bold: true,
    color: 'FBBF24',
    charSpacing: 1.8,
  });
  s.addText('KhataAI', {
    x: 2.1,
    y: 1.6,
    w: 9.5,
    h: 0.9,
    fontFace: FONT,
    fontSize: 48,
    bold: true,
    color: C.white,
  });

  s.addText('Offline-First Hinglish & Hindi Digital Udhaar Ledger\nfor India’s 13 Million Kirana Stores', {
    x: 0.75,
    y: 2.8,
    w: 11.4,
    h: 1.2,
    fontFace: FONT,
    fontSize: 24,
    color: 'E7E5E4',
    lineSpacingMultiple: 1.25,
  });

  // Pill highlights
  const pills = [
    { text: '100% Offline • Zero API Key', color: C.payment },
    { text: 'Hinglish + Devanagari NLP', color: C.brand },
    { text: 'FIFO Aging + 8-Lang WhatsApp', color: C.credit },
  ];
  pills.forEach((p, idx) => {
    const px = 0.75 + idx * 3.85;
    s.addShape(pptx.ShapeType.roundRect, {
      x: px,
      y: 4.35,
      w: 3.6,
      h: 0.56,
      rectRadius: 0.28,
      fill: { color: '292524' },
      line: { color: p.color, width: 1.5 },
    });
    s.addText(p.text, {
      x: px,
      y: 4.35,
      w: 3.6,
      h: 0.56,
      align: 'center',
      valign: 'middle',
      fontFace: FONT,
      fontSize: 13.5,
      bold: true,
      color: C.white,
    });
  });

  s.addText('Solo Entry: Kaustubh Gupta (IIT Hyderabad Alumnus • NLP/AI Researcher)', {
    x: 0.75,
    y: 5.75,
    w: 11.5,
    h: 0.4,
    fontFace: FONT,
    fontSize: 15,
    bold: true,
    color: 'FDE68A',
  });
  s.addText('Live Demo: {{LIVE_URL}}   |   GitHub: {{REPO_URL}}', {
    x: 0.75,
    y: 6.22,
    w: 11.5,
    h: 0.35,
    fontFace: FONT,
    fontSize: 13,
    color: 'A8A29E',
  });
}

// ================= SLIDE 2: PROBLEM =================
{
  const s = pptx.addSlide();
  addHeader(s, 'The Problem', 'India’s ~13M Kirana Stores Run on Informal Udhaar — Without Tools Built for Them', 2);

  const cards = [
    {
      title: '1. Rush-Hour Data Entry Friction',
      body: 'Existing accounting apps force 5+ English form taps per sale. During peak counter hours, shopkeepers fall back to paper scraps.',
      accent: C.credit,
    },
    {
      title: '2. Invisible Overdue Cash-Flow Leakage',
      body: 'Handwritten bahi-khata notebooks hide who has been overdue 30+ days, trapping working capital in forgotten credit balances.',
      accent: C.brand,
    },
    {
      title: '3. Awkward Payment Follow-Ups',
      body: 'Shopkeepers hesitate to chase regular neighborhood customers without polite, culturally calibrated messages in the customer’s language.',
      accent: C.payment,
    },
    {
      title: '4. Connectivity & Privacy Anxiety',
      body: 'Cloud ledger apps break on flaky shop Wi-Fi/4G and require uploading sensitive customer credit ledgers to third-party servers.',
      accent: C.ink,
    },
  ];

  cards.forEach((c, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 0.65 + col * 6.15;
    const y = 1.55 + row * 2.55;
    addCard(s, x, y, 5.88, 2.25, c.accent);
    s.addText(c.title, {
      x: x + 0.3,
      y: y + 0.28,
      w: 5.3,
      h: 0.42,
      fontFace: FONT,
      fontSize: 17,
      bold: true,
      color: C.ink,
    });
    s.addText(c.body, {
      x: x + 0.3,
      y: y + 0.8,
      w: 5.3,
      h: 1.2,
      fontFace: FONT,
      fontSize: 14,
      color: C.muted,
      lineSpacingMultiple: 1.3,
    });
  });
}

// ================= SLIDE 3: SOLUTION =================
{
  const s = pptx.addSlide();
  addHeader(s, 'The Solution', 'KhataAI: Type or Speak Natural Hinglish & Hindi — Get Instant Accounting', 3);

  const rows = [
    {
      input: '"Ramesh ko 3 kilo chawal 180 mein diye udhaar"',
      output: 'Udhaar Given  •  Ramesh  •  ₹180  •  Item: 3 kilo chawal  •  Today',
      badge: 'QTY vs PRICE',
      color: C.credit,
    },
    {
      input: '"Sunita ne 500 wapas diye"',
      output: 'Payment Received  •  Sunita  •  ₹500  •  Ergative "ne ... diye"',
      badge: 'GRAMMAR AWARE',
      color: C.payment,
    },
    {
      input: '"कल प्रिया गुप्ता ने डेढ़ सौ रुपये उधार लिए"',
      output: 'Udhaar Given  •  प्रिया गुप्ता  •  ₹150  •  Date: Yesterday ("कल")',
      badge: 'DEVANAGARI + IDIOM',
      color: C.brand,
    },
    {
      input: '"aaj ka hisaab"  /  "Ramesh ka baaki"',
      output: 'Instant Query Card  •  Today’s Udhaar vs Jama or Customer Balance',
      badge: 'INSTANT QUERY',
      color: C.ink,
    },
  ];

  rows.forEach((r, i) => {
    const y = 1.5 + i * 1.3;
    addCard(s, 0.65, y, 12.03, 1.1, r.color);
    s.addShape(pptx.ShapeType.roundRect, {
      x: 0.9,
      y: y + 0.16,
      w: 1.9,
      h: 0.3,
      rectRadius: 0.12,
      fill: { color: C.surfaceAlt },
    });
    s.addText(r.badge, {
      x: 0.9,
      y: y + 0.16,
      w: 1.9,
      h: 0.3,
      align: 'center',
      valign: 'middle',
      fontFace: FONT,
      fontSize: 9.5,
      bold: true,
      color: r.color,
    });
    s.addText(r.input, {
      x: 2.95,
      y: y + 0.14,
      w: 9.4,
      h: 0.36,
      fontFace: FONT,
      fontSize: 15,
      bold: true,
      color: C.ink,
    });
    s.addText('→  ' + r.output, {
      x: 2.95,
      y: y + 0.56,
      w: 9.4,
      h: 0.36,
      fontFace: FONT,
      fontSize: 13.5,
      color: C.muted,
    });
  });
}

// ================= SLIDE 4: LIVE DEMO PART 1 =================
{
  const s = pptx.addSlide();
  addHeader(s, 'Live Demo Walkthrough (1/2)', 'Real-Time Hinglish Parser Preview & FIFO Aging Dashboard', 4);

  const img1 = path.resolve('docs/screenshots/02-entry-parsing.png');
  const img2 = path.resolve('docs/screenshots/01-dashboard.png');

  addCard(s, 0.65, 1.45, 5.9, 5.35);
  s.addImage({ path: img1, x: 0.8, y: 1.6, w: 5.6, h: 3.5 });
  s.addText('Live Explainable Parsing (0ms Offline)', {
    x: 0.85,
    y: 5.22,
    w: 5.5,
    h: 0.35,
    fontFace: FONT,
    fontSize: 15,
    bold: true,
    color: C.ink,
  });
  s.addText(
    '• Separates "3 kilo chawal" quantity from ₹180 price.\n• Matches existing customer + shows confidence & linguistic signals.\n• One-click direction flip + built-in "Try these examples".',
    { x: 0.85, y: 5.6, w: 5.5, h: 1.05, fontFace: FONT, fontSize: 12, color: C.muted, lineSpacingMultiple: 1.25 }
  );

  addCard(s, 6.78, 1.45, 5.9, 5.35);
  s.addImage({ path: img2, x: 6.93, y: 1.6, w: 5.6, h: 3.5 });
  s.addText('Cash-Flow KPIs & FIFO Overdue Aging', {
    x: 6.98,
    y: 5.22,
    w: 5.5,
    h: 0.35,
    fontFace: FONT,
    fontSize: 15,
    bold: true,
    color: C.ink,
  });
  s.addText(
    '• Total Outstanding, 7-day Collections, and Today’s Hisaab.\n• Interactive FIFO aging buckets: 0–7d, 8–30d, and 30+d overdue.\n• One-click Demo Data loads 12 customers & 60 entries instantly.',
    { x: 6.98, y: 5.6, w: 5.5, h: 1.05, fontFace: FONT, fontSize: 12, color: C.muted, lineSpacingMultiple: 1.25 }
  );
}

// ================= SLIDE 5: LIVE DEMO PART 2 =================
{
  const s = pptx.addSlide();
  addHeader(s, 'Live Demo Walkthrough (2/2)', 'Customer Running Khata, 8-Language WhatsApp Reminders & Mobile Hindi UX', 5);

  const imgCust = path.resolve('docs/screenshots/03-customer-detail.png');
  const imgWa = path.resolve('docs/screenshots/04-whatsapp-reminder.png');
  const imgMob = path.resolve('docs/screenshots/06-mobile-dark-hindi.png');

  addCard(s, 0.65, 1.45, 4.35, 5.35);
  s.addImage({ path: imgCust, x: 0.78, y: 1.6, w: 4.09, h: 2.56 });
  s.addText('Customer Khata Statement', {
    x: 0.82, y: 4.32, w: 4.0, h: 0.35, fontFace: FONT, fontSize: 14.5, bold: true, color: C.ink,
  });
  s.addText('• Per-row running balance\n• Inline edit, delete & 15-step Undo\n• Editable phone + quick Udhaar/Jama', {
    x: 0.82, y: 4.72, w: 4.0, h: 1.7, fontFace: FONT, fontSize: 12.5, color: C.muted, lineSpacingMultiple: 1.35,
  });

  addCard(s, 5.2, 1.45, 4.35, 5.35);
  s.addImage({ path: imgWa, x: 5.33, y: 1.6, w: 4.09, h: 2.56 });
  s.addText('8-Language WhatsApp Reminders', {
    x: 5.37, y: 4.32, w: 4.0, h: 0.35, fontFace: FONT, fontSize: 14.5, bold: true, color: C.payment,
  });
  s.addText('• Hinglish, Hindi, English, Marathi, Kannada, Telugu, Tamil, Bengali\n• 3 Tones: Gentle / Firm / Final\n• UPI ID + one-tap wa.me deep link', {
    x: 5.37, y: 4.72, w: 4.0, h: 1.7, fontFace: FONT, fontSize: 12.5, color: C.muted, lineSpacingMultiple: 1.35,
  });

  addCard(s, 9.75, 1.45, 2.93, 5.35);
  s.addImage({ path: imgMob, x: 10.12, y: 1.58, w: 2.2, h: 4.76 });
  s.addText('Mobile Dark + हिन्दी UI', {
    x: 9.85, y: 6.4, w: 2.75, h: 0.32, align: 'center', fontFace: FONT, fontSize: 12, bold: true, color: C.brand,
  });
}

// ================= SLIDE 6: HOW IT WORKS =================
{
  const s = pptx.addSlide();
  addHeader(s, 'How It Works', 'Deterministic Hinglish/Devanagari NLP Pipeline + Optional Schema-Validated LLM', 6);

  const stages = [
    { num: '01', title: 'Normalize', desc: 'Devanagari digits ०–९ → 0–9, ₹/Rs./-, 2.5k, attached units (500gm, 2L).' },
    { num: '02', title: 'Intent & Date', desc: 'Queries ("aaj ka hisaab") + kal, parso, N din pehle, DD/MM, 8 tarikh.' },
    { num: '03', title: 'Indian Numbers', desc: 'Hindi 0–99 + dedh (1.5), dhai (2.5), sawa (+¼), saade (+½), paune (−¼).' },
    { num: '04', title: 'Qty vs Price', desc: 'Scores currency & unit adjacency so "3 kilo" stays item & ₹180 is amount.' },
    { num: '05', title: 'NER & Grammar', desc: 'Known customers + postpositions: "ne…diye" (Payment) vs "ko…diye" (Credit).' },
    { num: '06', title: 'Optional LLM', desc: 'Off by default. BYO-key fallback only if unparsed + strict JSON schema guard.' },
  ];

  stages.forEach((st, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 0.65 + col * 4.1;
    const y = 1.55 + row * 2.55;
    addCard(s, x, y, 3.85, 2.25, i === 5 ? C.payment : C.brand);
    s.addText(st.num, {
      x: x + 0.25, y: y + 0.22, w: 0.7, h: 0.4, fontFace: FONT, fontSize: 20, bold: true, color: C.brand,
    });
    s.addText(st.title, {
      x: x + 0.95, y: y + 0.26, w: 2.7, h: 0.36, fontFace: FONT, fontSize: 16, bold: true, color: C.ink,
    });
    s.addText(st.desc, {
      x: x + 0.25, y: y + 0.78, w: 3.35, h: 1.25, fontFace: FONT, fontSize: 13.5, color: C.muted, lineSpacingMultiple: 1.3,
    });
  });
}

// ================= SLIDE 7: TECH DEPTH & ARCHITECTURE =================
{
  const s = pptx.addSlide();
  addHeader(s, 'Technical Depth & Architecture', 'Lean Static SPA, FIFO Accounting Math & 62 Automated Tests', 7);

  addCard(s, 0.65, 1.5, 5.85, 5.25, C.brand);
  s.addText('Architecture & Stack', {
    x: 0.95, y: 1.75, w: 5.3, h: 0.4, fontFace: FONT, fontSize: 18, bold: true, color: C.ink,
  });
  s.addText(
    '• React 19 + strict TypeScript 5.7 + Vite 6 (~105 KB gzipped JS).\n\n' +
      '• Zero backend required — deploys statically to GitHub Pages, Cloudflare Pages, Netlify, or Vercel with sub-path-safe base: "./".\n\n' +
      '• Browser Web Speech API (hi-IN / en-IN) with graceful fallback.\n\n' +
      '• Data portability: UTF-8 BOM CSV export (Excel-safe Devanagari) + schema-validated JSON backup import/export.\n\n' +
      '• Automated GitHub Actions CI/CD workflow runs npm test + build.',
    { x: 0.95, y: 2.28, w: 5.3, h: 4.2, fontFace: FONT, fontSize: 13.5, color: C.muted, lineSpacingMultiple: 1.28 }
  );

  addCard(s, 6.83, 1.5, 5.85, 2.45, C.payment);
  s.addText('62 / 62 Vitest Unit Tests Passing (< 1s)', {
    x: 7.13, y: 1.72, w: 5.3, h: 0.38, fontFace: FONT, fontSize: 17, bold: true, color: C.payment,
  });
  s.addText(
    '• 52 Parser Tests: Hinglish, Devanagari, Hindi digits, fractional idioms, qty/price split, ergative/dative verbs, relative/explicit dates, edge cases (phone numbers, imperative "likh do").\n• 10 Engine Tests: FIFO aging math, weekly metrics, CSV escaping, JSON validation, WhatsApp links, LLM schema validator.',
    { x: 7.13, y: 2.18, w: 5.3, h: 1.65, fontFace: FONT, fontSize: 12.5, color: C.muted, lineSpacingMultiple: 1.25 }
  );

  addCard(s, 6.83, 4.2, 5.85, 2.55, C.credit);
  s.addText('FIFO Overdue Aging Accuracy', {
    x: 7.13, y: 4.42, w: 5.3, h: 0.38, fontFace: FONT, fontSize: 17, bold: true, color: C.credit,
  });
  s.addText(
    'Payments settle the oldest unpaid credit entries first (First-In, First-Out).\n\nExample: ₹1,000 credit (54d ago) + ₹400 credit (3d ago) + ₹1,000 payment → oldest unpaid balance is ₹400 at 3 days (0–7d bucket), not 54 days!',
    { x: 7.13, y: 4.88, w: 5.3, h: 1.65, fontFace: FONT, fontSize: 13, color: C.muted, lineSpacingMultiple: 1.28 }
  );
}

// ================= SLIDE 8: IMPACT =================
{
  const s = pptx.addSlide();
  addHeader(s, 'Impact & Inclusion', 'Built for Real Indian Kirana Workflows at Nationwide Scale', 8);

  const stats = [
    { num: '~13M', label: 'Kirana Stores in India', sub: 'Core neighborhood retail economy running on informal trust & udhaar' },
    { num: '8 Langs', label: 'Reminder Templates', sub: 'Hinglish, Hindi, English, Marathi, Kannada, Telugu, Tamil, Bengali' },
    { num: '0 KB', label: 'Server Data Sent', sub: '100% on-device localStorage — zero tracking, works offline anywhere' },
  ];

  stats.forEach((st, i) => {
    const x = 0.65 + i * 4.1;
    addCard(s, x, 1.55, 3.85, 2.35, i === 0 ? C.brand : i === 1 ? C.payment : C.credit);
    s.addText(st.num, {
      x: x + 0.25, y: 1.8, w: 3.35, h: 0.65, fontFace: FONT, fontSize: 34, bold: true, color: C.brand,
    });
    s.addText(st.label, {
      x: x + 0.25, y: 2.5, w: 3.35, h: 0.35, fontFace: FONT, fontSize: 15, bold: true, color: C.ink,
    });
    s.addText(st.sub, {
      x: x + 0.25, y: 2.9, w: 3.35, h: 0.85, fontFace: FONT, fontSize: 12.5, color: C.muted,
    });
  });

  addCard(s, 0.65, 4.2, 12.03, 2.55);
  s.addText('Why Shopkeepers Actually Adopt KhataAI', {
    x: 0.95, y: 4.42, w: 11.4, h: 0.4, fontFace: FONT, fontSize: 17, bold: true, color: C.ink,
  });
  s.addText(
    '• Zero onboarding barrier: No OTP, no mandatory account, no subscription paywall — open in any mobile browser and start recording in 5 seconds.\n' +
      '• Directly improves working capital: Highlighting 30+ day overdue accounts and removing friction from polite WhatsApp follow-ups speeds up recovery.\n' +
      '• Safe AI design: Deterministic rules handle 95%+ of daily kirana entries reliably offline; LLM assistance is strictly opt-in and schema-guarded.',
    { x: 0.95, y: 4.92, w: 11.4, h: 1.65, fontFace: FONT, fontSize: 13.5, color: C.muted, lineSpacingMultiple: 1.35 }
  );
}

// ================= SLIDE 9: ROADMAP =================
{
  const s = pptx.addSlide();
  addHeader(s, 'Roadmap', 'From 48-Hour Hackathon Build to Production Kirana Companion', 9);

  const phases = [
    {
      phase: 'Phase 1 • Next 2 Weeks',
      title: 'Cross-Script Linking & PWA',
      points: '• Phonetic transliteration uniting "Ramesh" & "रमेश"\n• Installable PWA Service Worker + IndexedDB (>50k entries)',
      color: C.brand,
    },
    {
      phase: 'Phase 2 • Month 2',
      title: 'UPI QR & Encrypted Backup',
      points: '• One-tap dynamic UPI QR embedded alongside reminders\n• End-to-end encrypted Google Drive backup for phone upgrades',
      color: C.payment,
    },
    {
      phase: 'Phase 3 • Quarter 2',
      title: 'Pan-India Regional Parsers',
      points: '• Deterministic parsers for Marathi, Gujarati, Tamil, Telugu, Bengali\n• Thermal Bluetooth bill summary & monthly GST-friendly exports',
      color: C.credit,
    },
  ];

  phases.forEach((p, i) => {
    const x = 0.65 + i * 4.1;
    addCard(s, x, 1.65, 3.85, 4.85, p.color);
    s.addText(p.phase.toUpperCase(), {
      x: x + 0.25, y: 1.92, w: 3.35, h: 0.32, fontFace: FONT, fontSize: 11, bold: true, color: p.color,
    });
    s.addText(p.title, {
      x: x + 0.25, y: 2.32, w: 3.35, h: 0.65, fontFace: FONT, fontSize: 19, bold: true, color: C.ink,
    });
    s.addText(p.points, {
      x: x + 0.25, y: 3.15, w: 3.35, h: 2.9, fontFace: FONT, fontSize: 14, color: C.muted, lineSpacingMultiple: 1.45,
    });
  });
}

// ================= SLIDE 10: TEAM & LINKS =================
{
  const s = pptx.addSlide();
  s.background = { color: C.darkBg };
  s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.14, fill: { color: C.brand } });

  s.addText('THANK YOU  •  TRY KHATAAI LIVE', {
    x: 0.75, y: 1.0, w: 11.5, h: 0.38, fontFace: FONT, fontSize: 13, bold: true, color: 'FBBF24', charSpacing: 1.8,
  });
  s.addText('Built Solo by Kaustubh Gupta', {
    x: 0.75, y: 1.5, w: 11.5, h: 0.8, fontFace: FONT, fontSize: 40, bold: true, color: C.white,
  });
  s.addText('IIT Hyderabad Alumnus  •  NLP & Multilingual AI Researcher', {
    x: 0.75, y: 2.35, w: 11.5, h: 0.45, fontFace: FONT, fontSize: 18, color: 'D6D3D1',
  });

  const linkCards = [
    { label: 'LIVE DEPLOYED DEMO', val: '{{LIVE_URL}}' },
    { label: 'GITHUB REPOSITORY (MIT)', val: '{{REPO_URL}}' },
    { label: 'VERIFIED BUILD & TESTS', val: 'npm test (62/62 passing)  •  npm run build  •  npm run preview' },
  ];

  linkCards.forEach((lc, i) => {
    const y = 3.25 + i * 1.15;
    s.addShape(pptx.ShapeType.roundRect, {
      x: 0.75, y, w: 11.8, h: 0.92, rectRadius: 0.14,
      fill: { color: '292524' }, line: { color: '44403C', width: 1 },
    });
    s.addText(lc.label, {
      x: 1.0, y: y + 0.14, w: 11.2, h: 0.26, fontFace: FONT, fontSize: 10.5, bold: true, color: 'FBBF24',
    });
    s.addText(lc.val, {
      x: 1.0, y: y + 0.42, w: 11.2, h: 0.36, fontFace: FONT, fontSize: 16, bold: true, color: C.white,
    });
  });
}

const outPath = path.resolve('docs/KhataAI-deck.pptx');
await pptx.writeFile({ fileName: outPath });
console.log('Generated:', outPath);
