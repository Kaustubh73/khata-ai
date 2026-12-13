export type Direction = 'credit_given' | 'payment_received';

export type EntrySource = 'rule' | 'llm' | 'manual' | 'demo';

export type UiLanguage = 'en' | 'hi';

export type ThemeMode = 'light' | 'dark';

export type ReminderLanguage =
  | 'hinglish'
  | 'hindi'
  | 'english'
  | 'marathi'
  | 'kannada'
  | 'telugu'
  | 'tamil'
  | 'bengali';

export type ReminderTone = 'gentle' | 'firm' | 'final';

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  note?: string;
  createdAt: string;
}

export interface LedgerEntry {
  id: string;
  customerId: string;
  customerName: string;
  amount: number;
  direction: Direction;
  item?: string;
  date: string; // YYYY-MM-DD
  rawText: string;
  source: EntrySource;
  confidence: number; // 0 to 1
  signals?: string[];
  createdAt: string;
}

export interface ParsedEntryDraft {
  customerName: string;
  amount: number;
  direction: Direction;
  item?: string;
  date: string; // YYYY-MM-DD
  confidence: number;
  matchedSignals: string[];
  warnings?: string[];
}

export type QueryType =
  | 'today_summary'
  | 'customer_balance'
  | 'total_outstanding'
  | 'top_debtors';

export interface ParseResult {
  kind: 'entry' | 'query' | 'ambiguous' | 'unparsed';
  rawText: string;
  parserUsed: 'rule' | 'llm';
  entry?: ParsedEntryDraft;
  queryType?: QueryType;
  queryCustomer?: string;
  reason?: string;
}

export interface LlmConfig {
  enabled: boolean;
  baseUrl: string;
  apiKey: string;
  model: string;
  proxyUrl?: string;
  hybridEnabled?: boolean;
}

export interface ShopSettings {
  shopName: string;
  ownerName: string;
  upiId: string;
  language: UiLanguage;
  theme: ThemeMode;
}

export interface CustomerSummary {
  customer: Customer;
  totalCredit: number;
  totalPaid: number;
  balance: number; // > 0 means customer owes shop; < 0 means advance paid
  entryCount: number;
  lastActivityDate: string | null;
  oldestUnpaidDate: string | null;
  overdueDays: number;
  agingBucket: 'settled' | '0-7' | '8-30' | '30+';
}

export interface AgingBuckets {
  '0-7': { amount: number; count: number };
  '8-30': { amount: number; count: number };
  '30+': { amount: number; count: number };
}

export interface DashboardMetrics {
  totalOutstanding: number;
  totalAdvance: number;
  totalCreditAllTime: number;
  totalCollectedAllTime: number;
  creditToday: number;
  collectedToday: number;
  creditThisWeek: number;
  collectedThisWeek: number;
  activeDebtorsCount: number;
  customerCount: number;
  entryCount: number;
  aging: AgingBuckets;
  topDebtors: CustomerSummary[];
}

export interface UndoAction {
  id: string;
  label: string;
  previousEntries: LedgerEntry[];
  previousCustomers: Customer[];
}

export interface ExportBundle {
  version: 1;
  exportedAt: string;
  app: 'KhataAI';
  shopSettings?: Partial<ShopSettings>;
  customers: Customer[];
  entries: LedgerEntry[];
}
