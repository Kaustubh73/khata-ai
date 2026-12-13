import { Customer, LedgerEntry, LlmConfig, ShopSettings } from '../types/ledger';

const KEYS = {
  customers: 'khataai_customers_v1',
  entries: 'khataai_entries_v1',
  settings: 'khataai_settings_v1',
  llm: 'khataai_llm_v1',
} as const;

export const DEFAULT_SETTINGS: ShopSettings = {
  shopName: 'Sharma Kirana Store',
  ownerName: 'Shopkeeper',
  upiId: 'sharmakirana@upi',
  language: 'en',
  theme: 'light',
};

export const DEFAULT_LLM_CONFIG: LlmConfig = {
  enabled: false,
  baseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  model: 'gpt-4o-mini',
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadCustomers(): Customer[] {
  return safeReadJson<Customer[]>(KEYS.customers, []);
}

export function saveCustomers(customers: Customer[]): void {
  safeWriteJson(KEYS.customers, customers);
}

export function loadEntries(): LedgerEntry[] {
  return safeReadJson<LedgerEntry[]>(KEYS.entries, []);
}

export function saveEntries(entries: LedgerEntry[]): void {
  safeWriteJson(KEYS.entries, entries);
}

export function loadSettings(): ShopSettings {
  const stored = safeReadJson<Partial<ShopSettings>>(KEYS.settings, {});
  return { ...DEFAULT_SETTINGS, ...stored };
}

export function saveSettings(settings: ShopSettings): void {
  safeWriteJson(KEYS.settings, settings);
}

export function loadLlmConfig(): LlmConfig {
  const stored = safeReadJson<Partial<LlmConfig>>(KEYS.llm, {});
  return { ...DEFAULT_LLM_CONFIG, ...stored };
}

export function saveLlmConfig(config: LlmConfig): void {
  safeWriteJson(KEYS.llm, config);
}
