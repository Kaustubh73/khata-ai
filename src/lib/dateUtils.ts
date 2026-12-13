/**
 * Local-timezone safe YYYY-MM-DD date utilities for KhataAI.
 */

export function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function shiftIsoDate(baseIso: string, deltaDays: number): string {
  const dt = parseIsoDate(baseIso);
  dt.setDate(dt.getDate() + deltaDays);
  return formatIsoDate(dt);
}

export function daysBetweenIso(earlierIso: string, laterIso: string): number {
  const a = parseIsoDate(earlierIso);
  const b = parseIsoDate(laterIso);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((b.getTime() - a.getTime()) / msPerDay);
}

export function todayIso(): string {
  return formatIsoDate(new Date());
}

export function formatDisplayDate(iso: string, lang: 'en' | 'hi' = 'en'): string {
  const dt = parseIsoDate(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatInr(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  const hasDecimals = Math.abs(rounded - Math.trunc(rounded)) > 0.001;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(rounded);
}
