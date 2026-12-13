import {
  AgingBuckets,
  Customer,
  CustomerSummary,
  DashboardMetrics,
  ExportBundle,
  LedgerEntry,
} from '../types/ledger';
import { daysBetweenIso, shiftIsoDate, todayIso } from './dateUtils';
import { findBestCustomerMatch, transliterateDevanagari } from './scriptMatch';

/**
 * Computes FIFO unpaid aging for a single customer's ledger entries.
 * Payments settle the oldest credit entries first (standard accounting FIFO),
 * so the oldest remaining unpaid credit date accurately reflects how overdue
 * the customer's current outstanding balance is.
 */
export function computeCustomerSummary(
  customer: Customer,
  entries: LedgerEntry[],
  referenceDate: string = todayIso()
): CustomerSummary {
  const customerEntries = entries
    .filter((e) => e.customerId === customer.id)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.createdAt.localeCompare(b.createdAt);
    });

  let totalCredit = 0;
  let totalPaid = 0;
  let lastActivityDate: string | null = null;

  for (const e of customerEntries) {
    if (e.direction === 'credit_given') {
      totalCredit += e.amount;
    } else {
      totalPaid += e.amount;
    }
    if (!lastActivityDate || e.date > lastActivityDate) {
      lastActivityDate = e.date;
    }
  }

  totalCredit = Math.round(totalCredit * 100) / 100;
  totalPaid = Math.round(totalPaid * 100) / 100;
  const balance = Math.round((totalCredit - totalPaid) * 100) / 100;

  if (balance <= 0) {
    return {
      customer,
      totalCredit,
      totalPaid,
      balance,
      entryCount: customerEntries.length,
      lastActivityDate,
      oldestUnpaidDate: null,
      overdueDays: 0,
      agingBucket: 'settled',
    };
  }

  // FIFO: consume payments against earliest credits to find oldest unpaid credit date
  let remainingPayments = totalPaid;
  let oldestUnpaidDate: string | null = null;

  for (const e of customerEntries) {
    if (e.direction !== 'credit_given') continue;
    if (remainingPayments >= e.amount - 0.001) {
      remainingPayments -= e.amount;
    } else {
      oldestUnpaidDate = e.date;
      break;
    }
  }

  const overdueDays = oldestUnpaidDate
    ? Math.max(0, daysBetweenIso(oldestUnpaidDate, referenceDate))
    : 0;

  let agingBucket: '0-7' | '8-30' | '30+';
  if (overdueDays <= 7) {
    agingBucket = '0-7';
  } else if (overdueDays <= 30) {
    agingBucket = '8-30';
  } else {
    agingBucket = '30+';
  }

  return {
    customer,
    totalCredit,
    totalPaid,
    balance,
    entryCount: customerEntries.length,
    lastActivityDate,
    oldestUnpaidDate,
    overdueDays,
    agingBucket,
  };
}

/**
 * Computes FIFO aging breakdown across all customers (assigning each unpaid slice
 * to its exact age bucket 0-7 / 8-30 / 30+ days, plus customer-level summaries).
 */
export function computeDashboardMetrics(
  customers: Customer[],
  entries: LedgerEntry[],
  referenceDate: string = todayIso()
): { summaries: CustomerSummary[]; metrics: DashboardMetrics } {
  const summaries = customers
    .map((c) => computeCustomerSummary(c, entries, referenceDate))
    .sort((a, b) => b.balance - a.balance || a.customer.name.localeCompare(b.customer.name));

  const aging: AgingBuckets = {
    '0-7': { amount: 0, count: 0 },
    '8-30': { amount: 0, count: 0 },
    '30+': { amount: 0, count: 0 },
  };

  let totalOutstanding = 0;
  let totalAdvance = 0;
  let activeDebtorsCount = 0;

  for (const s of summaries) {
    if (s.balance > 0) {
      totalOutstanding += s.balance;
      activeDebtorsCount += 1;
      if (s.agingBucket !== 'settled') {
        aging[s.agingBucket].amount =
          Math.round((aging[s.agingBucket].amount + s.balance) * 100) / 100;
        aging[s.agingBucket].count += 1;
      }
    } else if (s.balance < 0) {
      totalAdvance += Math.abs(s.balance);
    }
  }

  const weekStart = shiftIsoDate(referenceDate, -6);
  let totalCreditAllTime = 0;
  let totalCollectedAllTime = 0;
  let creditToday = 0;
  let collectedToday = 0;
  let creditThisWeek = 0;
  let collectedThisWeek = 0;

  for (const e of entries) {
    if (e.direction === 'credit_given') {
      totalCreditAllTime += e.amount;
      if (e.date === referenceDate) creditToday += e.amount;
      if (e.date >= weekStart && e.date <= referenceDate) creditThisWeek += e.amount;
    } else {
      totalCollectedAllTime += e.amount;
      if (e.date === referenceDate) collectedToday += e.amount;
      if (e.date >= weekStart && e.date <= referenceDate) collectedThisWeek += e.amount;
    }
  }

  const round2 = (n: number) => Math.round(n * 100) / 100;

  return {
    summaries,
    metrics: {
      totalOutstanding: round2(totalOutstanding),
      totalAdvance: round2(totalAdvance),
      totalCreditAllTime: round2(totalCreditAllTime),
      totalCollectedAllTime: round2(totalCollectedAllTime),
      creditToday: round2(creditToday),
      collectedToday: round2(collectedToday),
      creditThisWeek: round2(creditThisWeek),
      collectedThisWeek: round2(collectedThisWeek),
      activeDebtorsCount,
      customerCount: customers.length,
      entryCount: entries.length,
      aging,
      topDebtors: summaries.filter((s) => s.balance > 0).slice(0, 5),
    },
  };
}

/**
 * Exports ledger entries to RFC 4180 CSV with UTF-8 BOM so Excel opens Hindi/Devanagari cleanly.
 */
export function exportEntriesToCsv(entries: LedgerEntry[], customers: Customer[]): string {
  const customerPhoneMap = new Map(customers.map((c) => [c.id, c.phone || '']));
  const escapeCsv = (val: string | number | undefined): string => {
    const str = String(val ?? '');
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headers = [
    'Date',
    'Customer',
    'Phone',
    'Direction',
    'Amount (INR)',
    'Item',
    'Source',
    'Confidence',
    'Raw Input',
  ];

  const rows = [...entries]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .map((e) =>
      [
        e.date,
        e.customerName,
        customerPhoneMap.get(e.customerId) || '',
        e.direction === 'credit_given' ? 'Credit Given (Udhaar)' : 'Payment Received (Jama)',
        e.amount,
        e.item || '',
        e.source,
        e.confidence,
        e.rawText,
      ]
        .map(escapeCsv)
        .join(',')
    );

  return '\uFEFF' + [headers.join(','), ...rows].join('\n');
}

/**
 * Validates and parses a JSON ExportBundle for safe import.
 */
export function parseImportJson(rawJson: string): {
  ok: true;
  bundle: ExportBundle;
} | {
  ok: false;
  error: string;
} {
  try {
    const parsed = JSON.parse(rawJson) as Partial<ExportBundle>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Invalid JSON root object.' };
    }
    if (!Array.isArray(parsed.customers) || !Array.isArray(parsed.entries)) {
      return { ok: false, error: 'JSON must contain "customers" and "entries" arrays.' };
    }

    const customers: Customer[] = [];
    const seenCustomerIds = new Set<string>();
    for (const c of parsed.customers) {
      if (!c || typeof c.id !== 'string' || typeof c.name !== 'string' || !c.name.trim()) {
        return { ok: false, error: 'Malformed customer record in JSON.' };
      }
      if (seenCustomerIds.has(c.id)) continue;
      seenCustomerIds.add(c.id);
      customers.push({
        id: c.id,
        name: c.name.trim(),
        phone: typeof c.phone === 'string' ? c.phone.trim() : undefined,
        note: typeof c.note === 'string' ? c.note.trim() : undefined,
        createdAt: typeof c.createdAt === 'string' ? c.createdAt : new Date().toISOString(),
      });
    }

    const entries: LedgerEntry[] = [];
    for (const e of parsed.entries) {
      if (
        !e ||
        typeof e.id !== 'string' ||
        typeof e.customerId !== 'string' ||
        typeof e.customerName !== 'string' ||
        typeof e.amount !== 'number' ||
        !Number.isFinite(e.amount) ||
        e.amount <= 0 ||
        (e.direction !== 'credit_given' && e.direction !== 'payment_received') ||
        typeof e.date !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(e.date)
      ) {
        return { ok: false, error: 'Malformed ledger entry in JSON.' };
      }
      entries.push({
        id: e.id,
        customerId: e.customerId,
        customerName: e.customerName.trim(),
        amount: Math.round(e.amount * 100) / 100,
        direction: e.direction,
        item: typeof e.item === 'string' && e.item.trim() ? e.item.trim() : undefined,
        date: e.date,
        rawText: typeof e.rawText === 'string' ? e.rawText : '',
        source:
          e.source === 'rule' || e.source === 'llm' || e.source === 'manual' || e.source === 'demo'
            ? e.source
            : 'manual',
        confidence: typeof e.confidence === 'number' ? e.confidence : 1,
        signals: Array.isArray(e.signals) ? e.signals.map(String) : undefined,
        createdAt: typeof e.createdAt === 'string' ? e.createdAt : new Date().toISOString(),
      });
    }

    return {
      ok: true,
      bundle: {
        version: 1,
        exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
        app: 'KhataAI',
        shopSettings: parsed.shopSettings,
        customers,
        entries,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to parse JSON.',
    };
  }
}

export function normalizeCustomerKey(name: string): string {
  return transliterateDevanagari(name).trim().toLowerCase().replace(/\s+/g, ' ');
}

export function findMatchingCustomer(
  name: string,
  customers: Customer[]
): Customer | undefined {
  return findBestCustomerMatch(name, customers);
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
