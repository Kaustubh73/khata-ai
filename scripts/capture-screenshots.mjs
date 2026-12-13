import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('docs/screenshots');
fs.mkdirSync(OUT_DIR, { recursive: true });

const PORT = 4176;
const URL = `http://127.0.0.1:${PORT}/`;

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

async function main() {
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

  try {
    await waitForServer(URL);

    const browser = await chromium.launch({
      args: ['--no-proxy-server'],
    });

    // --- DESKTOP 1280x800 ---
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    await page.goto(URL, { waitUntil: 'networkidle' });

    // Click "Load Demo Kirana Data"
    await page.getByRole('button', { name: /Load Demo Kirana Data|Demo Data/i }).first().click();
    await page.waitForTimeout(300);
    // Dismiss toast for clean screenshots
    const dismissToast = async (p) => {
      const btn = p.getByRole('button', { name: 'Dismiss notification' });
      if (await btn.count()) await btn.click();
      await p.waitForTimeout(150);
    };
    await dismissToast(page);

    // 1. Live Entry Parsing view (type Hinglish entry with quantity vs price)
    const input = page.locator('#khata-quick-input');
    await input.fill('Ramesh Sharma ko 3 kilo chawal 180 mein diye udhaar');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, '02-entry-parsing.png'), fullPage: false });
    console.log('Saved 02-entry-parsing.png');

    // Save the entry, collapse examples, dismiss toast for clean dashboard shot
    await page.getByRole('button', { name: /Save Entry/i }).first().click();
    await page.waitForTimeout(250);
    await dismissToast(page);
    await page.getByRole('button', { name: /Try these examples/i }).click();
    await page.waitForTimeout(250);

    // 2. Dashboard view (1280x800)
    await page.screenshot({ path: path.join(OUT_DIR, '01-dashboard.png'), fullPage: false });
    console.log('Saved 01-dashboard.png');

    // 3. WhatsApp Reminder modal (click first Remind button in Top Debtors)
    await page.getByRole('button', { name: /Remind/i }).first().click();
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: 'हिन्दी', exact: true }).click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, '04-whatsapp-reminder.png'), fullPage: false });
    console.log('Saved 04-whatsapp-reminder.png');
    await page.getByRole('button', { name: 'Close' }).click();
    await page.waitForTimeout(250);

    // 4. Customer Detail modal (open Customers tab and open Ramesh Sharma Khata)
    await page.getByRole('button', { name: /Customers/i }).first().click();
    await page.waitForTimeout(250);
    await page.locator('.debtor-info', { hasText: 'Ramesh Sharma' }).first().click();
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT_DIR, '03-customer-detail.png'), fullPage: false });
    console.log('Saved 03-customer-detail.png');
    await context.close();

    // --- MOBILE 390x844 ---
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
    });
    const mPage = await mobileCtx.newPage();
    await mPage.goto(URL, { waitUntil: 'networkidle' });
    await mPage.getByRole('button', { name: /Load Demo Kirana Data|Demo Data/i }).first().click();
    await mPage.waitForTimeout(300);
    await dismissToast(mPage);
    await mPage.getByRole('button', { name: /Try these examples/i }).click();
    await mPage.waitForTimeout(250);

    // Check zero horizontal overflow on mobile
    const overflow = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    if (overflow) {
      console.warn('WARNING: Mobile horizontal overflow detected!');
    }

    await mPage.screenshot({ path: path.join(OUT_DIR, '05-mobile-dashboard.png'), fullPage: false });
    console.log('Saved 05-mobile-dashboard.png');

    // Mobile Dark Mode + Hindi UI
    await mPage.getByRole('button', { name: 'Toggle Theme' }).click();
    await mPage.getByRole('button', { name: 'Toggle UI Language' }).click();
    await mPage.waitForTimeout(300);
    await mPage.locator('#khata-quick-input').fill('कल प्रिया गुप्ता ने डेढ़ सौ रुपये उधार लिए');
    await mPage.waitForTimeout(350);
    await mPage.screenshot({ path: path.join(OUT_DIR, '06-mobile-dark-hindi.png'), fullPage: false });
    console.log('Saved 06-mobile-dark-hindi.png');

    await mobileCtx.close();
    await browser.close();
  } finally {
    server.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
