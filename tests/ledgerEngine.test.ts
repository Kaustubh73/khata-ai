import { describe, expect, it } from 'vitest';
import {
  computeCustomerSummary,
  computeDashboardMetrics,
  exportEntriesToCsv,
  parseImportJson,
} from '../src/lib/ledgerEngine';
import { buildDemoData } from '../src/lib/demoData';
import { buildReminderMessage, buildWhatsAppLink, normalizeWhatsAppPhone } from '../src/lib/reminders';
import { validateLlmLedgerJson } from '../src/lib/llmAssist';
import { Customer, LedgerEntry } from '../src/types/ledger';

const REF_DATE = '2026-12-13';

function makeCustomer(id: string, name: string, phone?: string): Customer {
  return { id, name, phone, createdAt: '2026-10-01T09:00:00.000Z' };
}

function makeEntry(
  id: string,
  customerId: string,
  customerName: string,
  amount: number,
  direction: 'credit_given' | 'payment_received',
  date: string,
  item?: string
): LedgerEntry {
  return {
    id,
    customerId,
    customerName,
    amount,
    direction,
    date,
    item,
    rawText: `${customerName} ${amount}`,
    source: 'rule',
    confidence: 0.95,
    createdAt: `${date}T10:00:00.000Z`,
  };
}

describe('Ledger balance & FIFO aging calculations', () => {
  it('computes net balance, total credit, and total paid accurately', () => {
    const c = makeCustomer('c1', 'Ramesh');
    const entries = [
      makeEntry('e1', 'c1', 'Ramesh', 500, 'credit_given', '2026-12-01'),
      makeEntry('e2', 'c1', 'Ramesh', 300, 'credit_given', '2026-12-10'),
      makeEntry('e3', 'c1', 'Ramesh', 200, 'payment_received', '2026-12-11'),
    ];
    const summary = computeCustomerSummary(c, entries, REF_DATE);
    expect(summary.totalCredit).toBe(800);
    expect(summary.totalPaid).toBe(200);
    expect(summary.balance).toBe(600);
    expect(summary.oldestUnpaidDate).toBe('2026-12-01');
    expect(summary.overdueDays).toBe(12);
    expect(summary.agingBucket).toBe('8-30');
  });

  it('uses FIFO payment allocation so settling old credit advances oldestUnpaidDate', () => {
    const c = makeCustomer('c1', 'Sunita');
    const entries = [
      makeEntry('e1', 'c1', 'Sunita', 1000, 'credit_given', '2026-10-20'), // 54 days ago
      makeEntry('e2', 'c1', 'Sunita', 400, 'credit_given', '2026-12-10'), // 3 days ago
      makeEntry('e3', 'c1', 'Sunita', 1000, 'payment_received', '2026-11-15'), // pays off e1 completely
    ];
    const summary = computeCustomerSummary(c, entries, REF_DATE);
    expect(summary.balance).toBe(400);
    expect(summary.oldestUnpaidDate).toBe('2026-12-10');
    expect(summary.overdueDays).toBe(3);
    expect(summary.agingBucket).toBe('0-7');
  });

  it('places unpaid credit >30 days old in 30+ aging bucket', () => {
    const c = makeCustomer('c1', 'Abdul');
    const entries = [
      makeEntry('e1', 'c1', 'Abdul', 1200, 'credit_given', '2026-11-01'), // 42 days ago
      makeEntry('e2', 'c1', 'Abdul', 300, 'payment_received', '2026-11-20'),
    ];
    const summary = computeCustomerSummary(c, entries, REF_DATE);
    expect(summary.balance).toBe(900);
    expect(summary.overdueDays).toBe(42);
    expect(summary.agingBucket).toBe('30+');
  });

  it('marks settled and advance customers properly', () => {
    const c1 = makeCustomer('c1', 'Kavita');
    const settled = computeCustomerSummary(
      c1,
      [
        makeEntry('e1', 'c1', 'Kavita', 500, 'credit_given', '2026-12-01'),
        makeEntry('e2', 'c1', 'Kavita', 500, 'payment_received', '2026-12-05'),
      ],
      REF_DATE
    );
    expect(settled.balance).toBe(0);
    expect(settled.agingBucket).toBe('settled');

    const advance = computeCustomerSummary(
      c1,
      [
        makeEntry('e1', 'c1', 'Kavita', 300, 'credit_given', '2026-12-01'),
        makeEntry('e2', 'c1', 'Kavita', 500, 'payment_received', '2026-12-05'),
      ],
      REF_DATE
    );
    expect(advance.balance).toBe(-200);
    expect(advance.agingBucket).toBe('settled');
  });

  it('aggregates dashboard metrics across aging buckets, today, and 7-day collections', () => {
    const customers = [
      makeCustomer('c1', 'Recent'),
      makeCustomer('c2', 'Mid'),
      makeCustomer('c3', 'Old'),
      makeCustomer('c4', 'Advance'),
    ];
    const entries = [
      makeEntry('e1', 'c1', 'Recent', 200, 'credit_given', '2026-12-13'), // today (0d)
      makeEntry('e2', 'c2', 'Mid', 600, 'credit_given', '2026-11-28'), // 15d
      makeEntry('e3', 'c3', 'Old', 1500, 'credit_given', '2026-11-01'), // 42d
      makeEntry('e4', 'c3', 'Old', 500, 'payment_received', '2026-12-10'), // collected this week
      makeEntry('e5', 'c4', 'Advance', 300, 'payment_received', '2026-12-13'), // collected today
    ];

    const { metrics } = computeDashboardMetrics(customers, entries, REF_DATE);
    expect(metrics.totalOutstanding).toBe(1800); // 200 + 600 + 1000
    expect(metrics.totalAdvance).toBe(300);
    expect(metrics.creditToday).toBe(200);
    expect(metrics.collectedToday).toBe(300);
    expect(metrics.collectedThisWeek).toBe(800); // 500 + 300
    expect(metrics.aging['0-7']).toEqual({ amount: 200, count: 1 });
    expect(metrics.aging['8-30']).toEqual({ amount: 600, count: 1 });
    expect(metrics.aging['30+']).toEqual({ amount: 1000, count: 1 });
    expect(metrics.topDebtors[0].customer.name).toBe('Old');
  });

  it('builds realistic demo data with 12 customers and ~60 entries across 45 days', () => {
    const { customers, entries } = buildDemoData(REF_DATE);
    expect(customers.length).toBe(12);
    expect(entries.length).toBeGreaterThanOrEqual(55);
    const { metrics } = computeDashboardMetrics(customers, entries, REF_DATE);
    expect(metrics.totalOutstanding).toBeGreaterThan(5000);
    expect(metrics.aging['0-7'].count).toBeGreaterThan(0);
    expect(metrics.aging['8-30'].count).toBeGreaterThan(0);
    expect(metrics.aging['30+'].count).toBeGreaterThan(0);
  });
});

describe('CSV export, JSON import validation, reminders & LLM schema guard', () => {
  it('exports UTF-8 BOM CSV with escaped quotes and commas', () => {
    const customers = [makeCustomer('c1', 'Ramesh Sharma', '9876543210')];
    const entries = [
      makeEntry('e1', 'c1', 'Ramesh Sharma', 180, 'credit_given', REF_DATE, '3kg chawal, "basmati"'),
    ];
    const csv = exportEntriesToCsv(entries, customers);
    expect(csv.startsWith('\uFEFFDate,Customer,Phone')).toBe(true);
    expect(csv).toContain('"3kg chawal, ""basmati"""');
  });

  it('validates clean JSON bundles and rejects malformed JSON imports', () => {
    const good = parseImportJson(
      JSON.stringify({
        version: 1,
        app: 'KhataAI',
        customers: [makeCustomer('c1', 'Ramesh')],
        entries: [makeEntry('e1', 'c1', 'Ramesh', 250, 'credit_given', REF_DATE)],
      })
    );
    expect(good.ok).toBe(true);

    const bad = parseImportJson(JSON.stringify({ customers: [], entries: [{ amount: -50 }] }));
    expect(bad.ok).toBe(false);
  });

  it('normalizes Indian phone numbers and generates wa.me reminder links across languages', () => {
    expect(normalizeWhatsAppPhone('9876543210')).toBe('919876543210');
    expect(normalizeWhatsAppPhone('+91 98765-43210')).toBe('919876543210');
    expect(normalizeWhatsAppPhone('09876543210')).toBe('919876543210');

    const msgHi = buildReminderMessage({
      customerName: 'Ramesh',
      amount: 1250,
      shopName: 'Sharma Kirana',
      overdueDays: 14,
      upiId: 'sharma@upi',
      language: 'hindi',
      tone: 'gentle',
    });
    expect(msgHi).toContain('नमस्ते Ramesh जी');
    expect(msgHi).toContain('sharma@upi');

    const msgKn = buildReminderMessage({
      customerName: 'Ramesh',
      amount: 500,
      shopName: 'Sharma Kirana',
      language: 'kannada',
      tone: 'firm',
    });
    expect(msgKn).toContain('ನಮಸ್ಕಾರ');

    const link = buildWhatsAppLink('9876543210', msgHi);
    expect(link.startsWith('https://wa.me/919876543210?text=')).toBe(true);
  });

  it('validates LLM JSON output strictly and rejects invalid payloads', () => {
    const ok = validateLlmLedgerJson(
      {
        customerName: 'Ramesh',
        amount: 340,
        direction: 'credit_given',
        item: 'atta',
        date: '2026-12-12',
        confidence: 0.9,
      },
      REF_DATE
    );
    expect(ok.ok).toBe(true);

    const badDir = validateLlmLedgerJson({
      customerName: 'Ramesh',
      amount: 340,
      direction: 'invalid_dir',
    });
    expect(badDir.ok).toBe(false);

    const badAmt = validateLlmLedgerJson({
      customerName: 'Ramesh',
      amount: -10,
      direction: 'credit_given',
    });
    expect(badAmt.ok).toBe(false);
  });
});
