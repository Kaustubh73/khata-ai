import { chromium } from 'playwright';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const VIDEO_DIR = path.resolve('docs/demo-video');
const TMP_DIR = path.join(VIDEO_DIR, 'tmp');
fs.mkdirSync(TMP_DIR, { recursive: true });

const PORT = 4177;
const URL = `http://127.0.0.1:${PORT}/`;

const SCENES = [
  {
    id: '01_intro',
    caption: 'KhataAI — Offline Hinglish & Hindi Udhaar Ledger for Indian Kirana Stores',
    narration:
      'Namaste judges! Across India, thirteen million kirana stores track informal udhaar in paper notebooks. Meet KhataAI: an offline-first Hinglish and Hindi digital ledger. Let us load a realistic forty-five-day kirana ledger with twelve customers and sixty entries.',
  },
  {
    id: '02_hinglish_credit',
    caption: 'Live Offline NLP: "Ramesh Sharma ko 3 kilo chawal 180 mein diye udhaar"',
    narration:
      'Watch natural Hinglish entry parsing. Ramesh Sharma ko teen kilo chawal one hundred eighty mein diye udhaar. With zero API keys, our deterministic parser separates three kilo of rice from one hundred eighty rupees, detects credit given from ko plus diye, and saves it in one tap.',
  },
  {
    id: '03_payment_devanagari',
    caption: 'Ergative Payment + Devanagari Idioms: "कल प्रिया गुप्ता ने डेढ़ सौ रुपये उधार लिए"',
    narration:
      'Next, Sunita Devi ne five hundred wapas diye is automatically recognized as Payment Received. KhataAI also parses Devanagari Hindi and Indian fractional number idioms like dedh sau for one hundred fifty rupees and kal for yesterday.',
  },
  {
    id: '04_query',
    caption: 'Instant Counter Query: "aaj ka hisaab" — zero clicks, zero entries created',
    narration:
      'Need a quick daily check? Simply type or speak aaj ka hisaab, and KhataAI displays today’s udhaar given, payments collected, and total outstanding immediately.',
  },
  {
    id: '05_dashboard_fifo',
    caption: 'FIFO Overdue Aging (0–7 / 8–30 / 30+ days) & Customer Running Statement',
    narration:
      'On the dashboard, FIFO accounting settles oldest credit first so overdue buckets stay accurate. Clicking thirty-plus days overdue filters priority debtors, and opening Ramesh Sharma shows his full running-balance statement.',
  },
  {
    id: '06_whatsapp',
    caption: '8-Language × 3-Tone Offline WhatsApp Reminders + One-Click wa.me Link',
    narration:
      'To recover overdue payments politely, KhataAI generates offline WhatsApp reminders in eight Indian languages including Hinglish, Hindi, Kannada, and Tamil across gentle, firm, and final tones, complete with UPI ID and a one-click WhatsApp link.',
  },
  {
    id: '07_outro',
    caption: 'हिन्दी UI + Dark Mode + CSV/JSON Backup + Optional BYO-Key LLM • 62/62 Tests Passing',
    narration:
      'Shopkeepers can toggle Hindi interface and dark mode anytime, export Excel-ready CSV or JSON backups, and optionally enable a schema-validated bring-your-own-key LLM fallback. All data stays on-device, backed by sixty-two passing unit tests. Thank you!',
  },
];

function generateVoiceClips() {
  const durations = {};
  for (const scene of SCENES) {
    const aiffPath = path.join(TMP_DIR, `${scene.id}.aiff`);
    const wavPath = path.join(TMP_DIR, `${scene.id}.wav`);
    try {
      execFileSync('say', ['-v', 'Rishi', '-r', '185', '-o', aiffPath, scene.narration]);
    } catch {
      execFileSync('say', ['-r', '185', '-o', aiffPath, scene.narration]);
    }
    execFileSync('/opt/homebrew/bin/ffmpeg', ['-y', '-i', aiffPath, '-ar', '44100', '-ac', '1', wavPath], {
      stdio: 'ignore',
    });
    const probe = execFileSync('/opt/homebrew/bin/ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      wavPath,
    ])
      .toString()
      .trim();
    durations[scene.id] = { wavPath, durationSec: parseFloat(probe) };
  }
  return durations;
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not start at ${url}`);
}

async function setCaption(page, text) {
  await page.evaluate((captionText) => {
    let el = document.getElementById('khataai-demo-caption');
    if (!el) {
      el = document.createElement('div');
      el.id = 'khataai-demo-caption';
      Object.assign(el.style, {
        position: 'fixed',
        bottom: '18px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: '99999',
        background: 'rgba(20, 17, 15, 0.90)',
        color: '#FFFBEB',
        padding: '10px 20px',
        borderRadius: '12px',
        border: '1.5px solid #F59E0B',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans Devanagari", sans-serif',
        fontSize: '16px',
        fontWeight: '700',
        letterSpacing: '-0.01em',
        boxShadow: '0 10px 28px rgba(0,0,0,0.38)',
        maxWidth: '90vw',
        textAlign: 'center',
        pointerEvents: 'none',
      });
      document.body.appendChild(el);
    }
    el.textContent = captionText;
  }, text);
}

async function runScene(page, scene, clipInfo, actionFn) {
  const startMs = Date.now();
  await setCaption(page, scene.caption);
  await actionFn();
  const elapsedMs = Date.now() - startMs;
  const targetMs = Math.ceil((clipInfo.durationSec + 0.8) * 1000);
  if (elapsedMs < targetMs) {
    await page.waitForTimeout(targetMs - elapsedMs);
  }
  return Date.now() - startMs;
}

async function main() {
  console.log('1. Generating Indian-English voiceover clips with macOS say (Rishi)...');
  const clips = generateVoiceClips();
  const totalVoiceSec = Object.values(clips).reduce((acc, c) => acc + c.durationSec + 0.8, 0);
  console.log(`   Total estimated runtime: ${totalVoiceSec.toFixed(1)}s (hard cap: 180s)`);

  process.env.NO_PROXY = '127.0.0.1,localhost';
  process.env.no_proxy = '127.0.0.1,localhost';
  delete process.env.HTTP_PROXY;
  delete process.env.http_proxy;
  delete process.env.HTTPS_PROXY;
  delete process.env.https_proxy;

  const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT)], {
    stdio: 'ignore',
    env: { ...process.env },
  });

  const sceneTimings = [];
  let webmPath = null;

  try {
    await waitForServer(URL);
    console.log('2. Recording automated Playwright walkthrough at 1280x720...');

    const browser = await chromium.launch({ args: ['--no-proxy-server'] });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: { dir: VIDEO_DIR, size: { width: 1280, height: 720 } },
    });
    const page = await context.newPage();
    const recordStart = Date.now();

    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);

    const recordSceneTiming = async (idx, fn) => {
      const scene = SCENES[idx];
      const offsetMs = Date.now() - recordStart;
      await runScene(page, scene, clips[scene.id], fn);
      sceneTimings.push({ id: scene.id, offsetSec: offsetMs / 1000, wavPath: clips[scene.id].wavPath });
    };

    // Scene 1: Intro + Load Demo Data
    await recordSceneTiming(0, async () => {
      await page.waitForTimeout(2500);
      await page.getByRole('button', { name: /Load Demo Kirana Data|Demo Data/i }).first().click();
      await page.waitForTimeout(900);
      const dismiss = page.getByRole('button', { name: 'Dismiss notification' });
      if (await dismiss.count()) await dismiss.click();
    });

    // Scene 2: Hinglish entry with quantity vs price
    await recordSceneTiming(1, async () => {
      const input = page.locator('#khata-quick-input');
      await input.click();
      await input.pressSequentially('Ramesh Sharma ko 3 kilo chawal 180 mein diye udhaar', { delay: 38 });
      await page.waitForTimeout(3200);
      await page.getByRole('button', { name: /Save Entry/i }).first().click();
      await page.waitForTimeout(800);
      const dismiss = page.getByRole('button', { name: 'Dismiss notification' });
      if (await dismiss.count()) await dismiss.click();
    });

    // Scene 3: Payment + Devanagari number idioms
    await recordSceneTiming(2, async () => {
      const input = page.locator('#khata-quick-input');
      await input.fill('');
      await input.pressSequentially('Sunita Devi ne 500 wapas diye', { delay: 38 });
      await page.waitForTimeout(1600);
      await page.getByRole('button', { name: /Save Entry/i }).first().click();
      await page.waitForTimeout(600);
      await input.fill('कल प्रिया गुप्ता ने डेढ़ सौ रुपये उधार लिए');
      await page.waitForTimeout(2600);
      await page.getByRole('button', { name: /Save Entry/i }).first().click();
      await page.waitForTimeout(600);
      const dismiss = page.getByRole('button', { name: 'Dismiss notification' });
      if (await dismiss.count()) await dismiss.click();
    });

    // Scene 4: Instant query "aaj ka hisaab"
    await recordSceneTiming(3, async () => {
      const input = page.locator('#khata-quick-input');
      await input.pressSequentially('aaj ka hisaab', { delay: 55 });
      await page.waitForTimeout(4000);
      await input.fill('');
      await page.getByRole('button', { name: /Try these examples/i }).click();
    });

    // Scene 5: Dashboard FIFO aging + Customer Detail
    await recordSceneTiming(4, async () => {
      await page.evaluate(() => window.scrollTo({ top: 260, behavior: 'smooth' }));
      await page.waitForTimeout(2500);
      await page.getByRole('button', { name: /30\+ days overdue/i }).click();
      await page.waitForTimeout(2200);
      await page.locator('.debtor-info', { hasText: 'Ramesh Sharma' }).first().click();
      await page.waitForTimeout(3200);
    });

    // Scene 6: WhatsApp 8-language reminder generator
    await recordSceneTiming(5, async () => {
      await page.getByRole('button', { name: /WhatsApp Reminder/i }).first().click();
      await page.waitForTimeout(2000);
      await page.getByRole('button', { name: 'हिन्दी', exact: true }).click();
      await page.waitForTimeout(1800);
      await page.getByRole('button', { name: 'ಕನ್ನಡ', exact: true }).click();
      await page.waitForTimeout(1800);
      await page.getByRole('button', { name: 'हिन्दी', exact: true }).click();
      await page.waitForTimeout(1000);
      await page.getByRole('button', { name: /Gentle/i }).first().click();
      await page.waitForTimeout(1200);
      await page.getByRole('button', { name: /Firm/i }).first().click();
      await page.waitForTimeout(1500);
      await page.getByRole('dialog', { name: 'WhatsApp Reminder Generator' }).getByRole('button', { name: 'Close' }).click();
      await page.waitForTimeout(300);
      await page.getByRole('button', { name: 'Close' }).last().click();
    });

    // Scene 7: Hindi UI + Dark mode + Settings/Privacy/LLM
    await recordSceneTiming(6, async () => {
      await page.getByRole('button', { name: 'Toggle UI Language' }).click();
      await page.waitForTimeout(1200);
      await page.getByRole('button', { name: 'Toggle Theme' }).click();
      await page.waitForTimeout(1200);
      await page.getByRole('button', { name: /सेटिंग्स व डेटा|Settings/i }).first().click();
      await page.waitForTimeout(2200);
      await page.evaluate(() => window.scrollTo({ top: 320, behavior: 'smooth' }));
      await page.waitForTimeout(3000);
    });

    const video = page.video();
    await context.close();
    webmPath = await video.path();
    await browser.close();
  } finally {
    server.kill('SIGTERM');
  }

  console.log('3. Muxing video + synchronized voiceover track into docs/demo.mp4...');
  // Build ffmpeg filter_complex to place each narration clip at its exact timestamp offset
  const inputs = ['-i', webmPath];
  const filters = [];
  const mixInputs = [];

  sceneTimings.forEach((st, idx) => {
    inputs.push('-i', st.wavPath);
    const delayMs = Math.max(0, Math.round(st.offsetSec * 1000));
    filters.push(`[${idx + 1}:a]adelay=${delayMs}|${delayMs}[a${idx}]`);
    mixInputs.push(`[a${idx}]`);
  });

  filters.push(`${mixInputs.join('')}amix=inputs=${sceneTimings.length}:normalize=0[aout]`);

  const outMp4 = path.resolve('docs/demo.mp4');
  execFileSync(
    '/opt/homebrew/bin/ffmpeg',
    [
      '-y',
      ...inputs,
      '-filter_complex',
      filters.join(';'),
      '-map',
      '0:v:0',
      '-map',
      '[aout]',
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '23',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      '-shortest',
      outMp4,
    ],
    { stdio: 'inherit' }
  );

  // Check final duration
  const finalDur = execFileSync('/opt/homebrew/bin/ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'default=noprint_wrappers=1:nokey=1',
    outMp4,
  ])
    .toString()
    .trim();

  console.log(`Done! Saved ${outMp4} (duration: ${parseFloat(finalDur).toFixed(1)}s)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
