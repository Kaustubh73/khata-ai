import { LlmConfig, ParseResult } from '../types/ledger';
import {
  ADAPTION_MODEL,
  ADAPTION_TIMEOUT_MS,
  HYBRID_CONFIDENCE_THRESHOLD,
  getEffectiveProxyUrl,
  isAdaptionConfigured,
} from './adaptionConfig';
import { todayIso } from './dateUtils';
import { parseUdhaarLine } from './parser';
import { isCrossScriptMatch } from './scriptMatch';

export interface LlmFallbackPayload {
  customerName: string;
  amount: number;
  direction: 'credit_given' | 'payment_received';
  item?: string | null;
  date?: string | null;
  confidence?: number;
}

export interface AdaptionParseMeta {
  usedAdaption: boolean;
  fallbackReason?: string;
  latencyMs: number;
  model?: string;
  reasoning?: string;
}

export interface AdaptionParseResponse {
  result: ParseResult;
  meta: AdaptionParseMeta;
}

export interface AdaptionParseOptions {
  proxyUrl?: string;
  existingCustomers?: string[];
  today?: string;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

export interface HybridParseOptions {
  proxyUrl?: string;
  hybridEnabled: boolean;
  forceAdaption?: boolean;
  confidenceThreshold?: number;
  existingCustomers?: string[];
  today?: string;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

export interface AdaptionRemindResult {
  ok: boolean;
  message?: string;
  model?: string;
  latencyMs: number;
  error?: string;
}

export interface AdaptionRemindOptions {
  text: string;
  language: string;
  tone: string;
  proxyUrl?: string;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function elapsedMs(startMs: number): number {
  return Math.max(0, Math.round(nowMs() - startMs));
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function isValidIsoCalendarDate(candidate: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(candidate)) return false;
  const parsed = new Date(`${candidate}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === candidate;
}

/**
 * Strictly validates raw LLM JSON output against the expected ledger schema.
 * Accepts either `customerName` (BYOK OpenAI format) or `customer` (Adaption proxy format).
 */
export function validateLlmLedgerJson(
  rawObj: unknown,
  referenceDate: string = todayIso()
): { ok: true; data: LlmFallbackPayload } | { ok: false; error: string } {
  if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) {
    return { ok: false, error: 'LLM response is not a JSON object.' };
  }
  const obj = rawObj as Record<string, unknown>;

  const rawCustomer =
    typeof obj.customerName === 'string' && obj.customerName.trim()
      ? obj.customerName
      : typeof obj.customer === 'string' && obj.customer.trim()
        ? obj.customer
        : '';

  if (!rawCustomer.trim()) {
    return { ok: false, error: 'Missing valid customerName string.' };
  }

  const amount =
    typeof obj.amount === 'number' || (typeof obj.amount === 'string' && obj.amount.trim() !== '')
      ? Number(obj.amount)
      : Number.NaN;
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) {
    return { ok: false, error: 'Amount must be a positive number <= 10,000,000.' };
  }

  if (obj.direction !== 'credit_given' && obj.direction !== 'payment_received') {
    return { ok: false, error: 'Direction must be "credit_given" or "payment_received".' };
  }

  let dateStr = referenceDate;
  if (typeof obj.date === 'string') {
    const trimmedDate = obj.date.trim();
    if (isValidIsoCalendarDate(trimmedDate)) {
      dateStr = trimmedDate;
    }
  }

  const item =
    typeof obj.item === 'string' && obj.item.trim().length > 0
      ? obj.item.trim().slice(0, 120)
      : undefined;

  const rawConf =
    typeof obj.confidence === 'number' && Number.isFinite(obj.confidence) ? obj.confidence : 0.8;
  const confidence = Math.max(0.1, Math.min(0.99, Math.round(rawConf * 100) / 100));

  return {
    ok: true,
    data: {
      customerName: rawCustomer.trim().slice(0, 80),
      amount: Math.round(amount * 100) / 100,
      direction: obj.direction,
      item,
      date: dateStr,
      confidence,
    },
  };
}

/**
 * Calls the Adaption AI proxy (`/api/parse`) without any browser-side API key,
 * validates the structured JSON strictly, and automatically falls back to the
 * offline deterministic parser on unconfigured proxy, offline state, timeout,
 * HTTP error, network error, or schema failure.
 */
async function parseWithAdaptionProxyDirect(
  rawText: string,
  options: AdaptionParseOptions = {}
): Promise<AdaptionParseResponse> {
  const startedAt = nowMs();
  const today = options.today || todayIso();
  const existingCustomers = options.existingCustomers || [];
  const timeoutMs =
    typeof options.timeoutMs === 'number' && options.timeoutMs > 0
      ? options.timeoutMs
      : ADAPTION_TIMEOUT_MS;

  const fallback = (fallbackReason: string): AdaptionParseResponse => ({
    result: parseUdhaarLine(rawText, {
      referenceDate: today,
      knownCustomers: existingCustomers,
    }),
    meta: {
      usedAdaption: false,
      fallbackReason,
      latencyMs: elapsedMs(startedAt),
    },
  });

  if (!isAdaptionConfigured(options.proxyUrl)) {
    return fallback('Adaption proxy URL is not configured.');
  }

  if (isBrowserOffline()) {
    return fallback('Browser is offline.');
  }

  const fetchImpl = options.fetchFn ?? globalThis.fetch;
  if (typeof fetchImpl !== 'function') {
    return fallback('Fetch API is unavailable.');
  }

  const baseUrl = getEffectiveProxyUrl(options.proxyUrl);
  const endpoint = `${baseUrl}/api/parse`;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: rawText,
        existingCustomers,
        today,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return fallback(`Adaption proxy returned HTTP ${response.status}.`);
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      return fallback('Adaption proxy returned malformed JSON.');
    }

    const validated = validateLlmLedgerJson(payload, today);
    if (!validated.ok) {
      return fallback(`Adaption schema validation failed: ${validated.error}`);
    }

    const obj = payload as Record<string, unknown>;
    const model =
      typeof obj.model === 'string' && obj.model.trim().length > 0
        ? obj.model.trim().slice(0, 80)
        : ADAPTION_MODEL;
    const reasoning =
      typeof obj.reasoning === 'string' && obj.reasoning.trim().length > 0
        ? obj.reasoning.trim().slice(0, 240)
        : undefined;

    return {
      result: {
        kind: 'entry',
        rawText: rawText.trim(),
        parserUsed: 'llm',
        entry: {
          customerName: validated.data.customerName,
          amount: validated.data.amount,
          direction: validated.data.direction,
          item: validated.data.item ?? undefined,
          date: validated.data.date || today,
          confidence: validated.data.confidence ?? 0.85,
          matchedSignals: [`adaption:${model}`],
        },
      },
      meta: {
        usedAdaption: true,
        latencyMs: elapsedMs(startedAt),
        model,
        reasoning,
      },
    };
  } catch (err) {
    if (timedOut || (err instanceof Error && err.name === 'AbortError')) {
      return fallback(`Adaption proxy timed out after ${timeoutMs}ms.`);
    }
    const message = err instanceof Error ? err.message : 'Unknown error';
    return fallback(`Adaption proxy network error: ${message}`);
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Sequential request queue: Adaption calls are never burst in parallel (avoids HTTP 429).
// ---------------------------------------------------------------------------
let adaptionQueue: Promise<unknown> = Promise.resolve();

export function parseWithAdaptionProxy(
  ...args: Parameters<typeof parseWithAdaptionProxyDirect>
): ReturnType<typeof parseWithAdaptionProxyDirect> {
  const run = adaptionQueue.then(
    () => parseWithAdaptionProxyDirect(...args),
    () => parseWithAdaptionProxyDirect(...args)
  );
  adaptionQueue = run.catch(() => undefined);
  return run;
}

// ---------------------------------------------------------------------------
// Smart gate (validated on the 56-case khata_udhaar_eval benchmark: 94.6% hybrid accuracy).
// ---------------------------------------------------------------------------
export type EscalationReason =
  | 'unparsed'
  | 'low_confidence'
  | 'unknown_customer'
  | 'multi_number';

export function countNumbersInNote(text: string): number {
  return (text.match(/[0-9\u0966-\u096F]+(?:[.,][0-9\u0966-\u096F]+)*/g) || []).length;
}

export function isKnownCustomerName(name: string | undefined, knownCustomers: string[]): boolean {
  if (!name || !name.trim()) return false;
  const n = name.trim().toLowerCase();
  return knownCustomers.some((k) => {
    if (!k) return false;
    if (k.trim().toLowerCase() === n) return true;
    try {
      return isCrossScriptMatch(k, name);
    } catch {
      return false;
    }
  });
}

/**
 * Escalate to Adaption when the offline parse is unparsed/ambiguous, OR confidence < threshold,
 * OR the parsed customer is not a known ledger customer (likely typo/new script), OR the note
 * contains 2+ numbers (multi-item bills, quantities x prices).
 */
export function shouldEscalateToAdaption(
  result: ParseResult | null,
  rawText: string,
  knownCustomers: string[] = [],
  threshold: number = HYBRID_CONFIDENCE_THRESHOLD
): { escalate: boolean; reason?: EscalationReason } {
  if (!result) return { escalate: false };
  if (result.kind === 'query') return { escalate: false };
  if (result.kind !== 'entry' || !result.entry) return { escalate: true, reason: 'unparsed' };
  if ((result.entry.confidence ?? 0) < threshold) return { escalate: true, reason: 'low_confidence' };
  if (knownCustomers.length > 0 && !isKnownCustomerName(result.entry.customerName, knownCustomers)) {
    return { escalate: true, reason: 'unknown_customer' };
  }
  if (countNumbersInNote(rawText) >= 2) return { escalate: true, reason: 'multi_number' };
  return { escalate: false };
}

/**
 * Offline-first hybrid parser: runs the deterministic local parser immediately,
 * and escalates to Adaption AI only when enabled, configured, and either forced
 * or the offline parse is unparsed/ambiguous or below the confidence threshold.
 */
export async function parseHybrid(
  rawText: string,
  options: HybridParseOptions
): Promise<AdaptionParseResponse> {
  const startedAt = nowMs();
  const today = options.today || todayIso();
  const existingCustomers = options.existingCustomers || [];
  const threshold =
    typeof options.confidenceThreshold === 'number'
      ? options.confidenceThreshold
      : HYBRID_CONFIDENCE_THRESHOLD;

  const offlineResult = parseUdhaarLine(rawText, {
    referenceDate: today,
    knownCustomers: existingCustomers,
  });

  if (!options.hybridEnabled) {
    return {
      result: offlineResult,
      meta: {
        usedAdaption: false,
        latencyMs: elapsedMs(startedAt),
      },
    };
  }

  if (!isAdaptionConfigured(options.proxyUrl)) {
    return {
      result: offlineResult,
      meta: {
        usedAdaption: false,
        fallbackReason: options.forceAdaption
          ? 'Adaption proxy URL is not configured.'
          : undefined,
        latencyMs: elapsedMs(startedAt),
      },
    };
  }

  const shouldEscalate =
    Boolean(options.forceAdaption) ||
    shouldEscalateToAdaption(offlineResult, rawText, existingCustomers, threshold).escalate;

  if (!shouldEscalate) {
    return {
      result: offlineResult,
      meta: {
        usedAdaption: false,
        latencyMs: elapsedMs(startedAt),
      },
    };
  }

  const proxyResponse = await parseWithAdaptionProxy(rawText, {
    proxyUrl: options.proxyUrl,
    existingCustomers,
    today,
    timeoutMs: options.timeoutMs,
    fetchFn: options.fetchFn,
  });

  if (proxyResponse.meta.usedAdaption) {
    return proxyResponse;
  }

  return {
    result: offlineResult,
    meta: proxyResponse.meta,
  };
}

/**
 * Optional reminder polishing via Adaption proxy (`/api/remind`).
 * Never sends browser-side API keys and always returns a safe error object on failure.
 */
export async function refineReminderWithAdaption(
  options: AdaptionRemindOptions
): Promise<AdaptionRemindResult> {
  const startedAt = nowMs();
  const timeoutMs =
    typeof options.timeoutMs === 'number' && options.timeoutMs > 0
      ? options.timeoutMs
      : ADAPTION_TIMEOUT_MS;

  if (!isAdaptionConfigured(options.proxyUrl)) {
    return {
      ok: false,
      latencyMs: elapsedMs(startedAt),
      error: 'Adaption proxy URL is not configured.',
    };
  }

  if (isBrowserOffline()) {
    return {
      ok: false,
      latencyMs: elapsedMs(startedAt),
      error: 'Browser is offline.',
    };
  }

  const fetchImpl = options.fetchFn ?? globalThis.fetch;
  if (typeof fetchImpl !== 'function') {
    return {
      ok: false,
      latencyMs: elapsedMs(startedAt),
      error: 'Fetch API is unavailable.',
    };
  }

  const baseUrl = getEffectiveProxyUrl(options.proxyUrl);
  const endpoint = `${baseUrl}/api/remind`;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: options.text,
        language: options.language,
        tone: options.tone,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        ok: false,
        latencyMs: elapsedMs(startedAt),
        error: `Adaption reminder proxy returned HTTP ${response.status}.`,
      };
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      return {
        ok: false,
        latencyMs: elapsedMs(startedAt),
        error: 'Adaption reminder proxy returned malformed JSON.',
      };
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return {
        ok: false,
        latencyMs: elapsedMs(startedAt),
        error: 'Adaption reminder response is not a JSON object.',
      };
    }

    const obj = payload as Record<string, unknown>;
    if (typeof obj.message !== 'string' || !obj.message.trim()) {
      return {
        ok: false,
        latencyMs: elapsedMs(startedAt),
        error: 'Adaption reminder response missing valid message.',
      };
    }

    const model =
      typeof obj.model === 'string' && obj.model.trim().length > 0
        ? obj.model.trim().slice(0, 80)
        : ADAPTION_MODEL;

    return {
      ok: true,
      message: obj.message.trim(),
      model,
      latencyMs: elapsedMs(startedAt),
    };
  } catch (err) {
    if (timedOut || (err instanceof Error && err.name === 'AbortError')) {
      return {
        ok: false,
        latencyMs: elapsedMs(startedAt),
        error: `Adaption reminder proxy timed out after ${timeoutMs}ms.`,
      };
    }
    const message = err instanceof Error ? err.message : 'Unknown error';
    return {
      ok: false,
      latencyMs: elapsedMs(startedAt),
      error: `Adaption reminder request failed: ${message}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Optional OpenAI-compatible LLM fallback.
 * NEVER called unless the user explicitly enables it and provides their own API key in localStorage.
 */
export async function parseWithOptionalLlm(
  rawText: string,
  config: LlmConfig,
  knownCustomers: string[] = [],
  referenceDate: string = todayIso()
): Promise<ParseResult> {
  if (!config.enabled || !config.apiKey.trim() || !config.baseUrl.trim()) {
    return {
      kind: 'unparsed',
      rawText,
      parserUsed: 'rule',
      reason: 'Optional LLM assist is disabled.',
    };
  }

  const endpoint = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const systemPrompt = [
    'You extract structured Indian kirana udhaar (credit ledger) entries from casual Hinglish, Hindi, or English text.',
    `Today is ${referenceDate}.`,
    knownCustomers.length > 0
      ? `Known customers (prefer matching spelling if clearly the same person): ${knownCustomers.slice(0, 30).join(', ')}.`
      : '',
    'Return ONLY a single valid JSON object with keys:',
    '{"customerName": string, "amount": number, "direction": "credit_given" | "payment_received", "item": string | null, "date": "YYYY-MM-DD", "confidence": number}',
    'Use "credit_given" when the customer took goods or money on credit (udhaar/baaki/liya).',
    'Use "payment_received" when the customer repaid or settled money (wapas/jama/paid/mile).',
    'Never output markdown fences or explanations.',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: config.model.trim() || 'gpt-4o-mini',
        temperature: 0,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: rawText },
        ],
      }),
    });

    if (!response.ok) {
      return {
        kind: 'unparsed',
        rawText,
        parserUsed: 'llm',
        reason: `LLM endpoint returned HTTP ${response.status}.`,
      };
    }

    const body = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = body.choices?.[0]?.message?.content?.trim();
    if (!content) {
      return {
        kind: 'unparsed',
        rawText,
        parserUsed: 'llm',
        reason: 'Empty response from LLM.',
      };
    }

    // Extract JSON block if wrapped in fences
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    const parsedJson = JSON.parse(jsonMatch ? jsonMatch[0] : content);
    const validated = validateLlmLedgerJson(parsedJson, referenceDate);

    if (!validated.ok) {
      return {
        kind: 'unparsed',
        rawText,
        parserUsed: 'llm',
        reason: `LLM JSON schema validation failed: ${validated.error}`,
      };
    }

    return {
      kind: 'entry',
      rawText,
      parserUsed: 'llm',
      entry: {
        customerName: validated.data.customerName,
        amount: validated.data.amount,
        direction: validated.data.direction,
        item: validated.data.item ?? undefined,
        date: validated.data.date || referenceDate,
        confidence: validated.data.confidence ?? 0.8,
        matchedSignals: ['llm:schema-validated'],
      },
    };
  } catch (err) {
    return {
      kind: 'unparsed',
      rawText,
      parserUsed: 'llm',
      reason: err instanceof Error ? `LLM request failed: ${err.message}` : 'LLM request failed.',
    };
  }
}
