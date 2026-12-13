import { LlmConfig, ParseResult } from '../types/ledger';
import { todayIso } from './dateUtils';

export interface LlmFallbackPayload {
  customerName: string;
  amount: number;
  direction: 'credit_given' | 'payment_received';
  item?: string | null;
  date?: string | null;
  confidence?: number;
}

/**
 * Strictly validates raw LLM JSON output against the expected ledger schema.
 */
export function validateLlmLedgerJson(
  rawObj: unknown,
  referenceDate: string = todayIso()
): { ok: true; data: LlmFallbackPayload } | { ok: false; error: string } {
  if (!rawObj || typeof rawObj !== 'object') {
    return { ok: false, error: 'LLM response is not a JSON object.' };
  }
  const obj = rawObj as Record<string, unknown>;

  if (typeof obj.customerName !== 'string' || !obj.customerName.trim()) {
    return { ok: false, error: 'Missing valid customerName string.' };
  }

  const amount = Number(obj.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) {
    return { ok: false, error: 'Amount must be a positive number <= 10,000,000.' };
  }

  if (obj.direction !== 'credit_given' && obj.direction !== 'payment_received') {
    return { ok: false, error: 'Direction must be "credit_given" or "payment_received".' };
  }

  let dateStr = referenceDate;
  if (typeof obj.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.date.trim())) {
    dateStr = obj.date.trim();
  }

  const item =
    typeof obj.item === 'string' && obj.item.trim().length > 0
      ? obj.item.trim().slice(0, 120)
      : undefined;

  const rawConf = typeof obj.confidence === 'number' ? obj.confidence : 0.8;
  const confidence = Math.max(0.1, Math.min(0.99, Math.round(rawConf * 100) / 100));

  return {
    ok: true,
    data: {
      customerName: obj.customerName.trim().slice(0, 80),
      amount: Math.round(amount * 100) / 100,
      direction: obj.direction,
      item,
      date: dateStr,
      confidence,
    },
  };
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
