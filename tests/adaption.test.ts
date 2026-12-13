import { parseUdhaarLine } from '../src/lib/parser';
import { describe, expect, it, vi } from 'vitest';
import { ADAPTION_BENCHMARK } from '../src/lib/adaptionBenchmark';
import {
  ADAPTION_MODEL,
  ADAPTION_TIMEOUT_MS,
  HYBRID_CONFIDENCE_THRESHOLD,
  getEffectiveProxyUrl,
  isAdaptionConfigured,
} from '../src/lib/adaptionConfig';
import {
  parseHybrid,
  shouldEscalateToAdaption,
  countNumbersInNote,
  isKnownCustomerName,
  parseWithAdaptionProxy,
  refineReminderWithAdaption,
  validateLlmLedgerJson,
} from '../src/lib/llmAssist';

const REF_DATE = '2026-12-13';
const TEST_PROXY = 'https://khataai-proxy.example.workers.dev/';

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('adaptionConfig', () => {
  it('1. exports expected Adaption constants and normalizes proxy URLs', () => {
    expect(ADAPTION_MODEL).toBe('gemma-4-26b-a4b-it');
    expect(ADAPTION_TIMEOUT_MS).toBe(12000);
    expect(HYBRID_CONFIDENCE_THRESHOLD).toBe(0.75);
    expect(getEffectiveProxyUrl('  https://proxy.example.com///  ')).toBe(
      'https://proxy.example.com'
    );
    expect(isAdaptionConfigured('https://proxy.example.com')).toBe(true);
    // Empty override falls back to the hosted Modal proxy, so the app works out of the box
    expect(isAdaptionConfigured('')).toBe(true);
    expect(isAdaptionConfigured('   ')).toBe(true);
    expect(isAdaptionConfigured('not-a-url')).toBe(false);
  });
});

describe('validateLlmLedgerJson', () => {
  it('2. accepts legacy customerName field and normalizes fields', () => {
    const res = validateLlmLedgerJson(
      {
        customerName: '  Ramesh Kumar  ',
        amount: 250.5,
        direction: 'credit_given',
        item: '  3kg chawal  ',
        date: '2026-12-12',
        confidence: 0.91,
      },
      REF_DATE
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data).toEqual({
        customerName: 'Ramesh Kumar',
        amount: 250.5,
        direction: 'credit_given',
        item: '3kg chawal',
        date: '2026-12-12',
        confidence: 0.91,
      });
    }
  });

  it('3. accepts Adaption proxy customer field', () => {
    const res = validateLlmLedgerJson(
      {
        customer: 'Sunita',
        amount: 500,
        direction: 'payment_received',
        item: null,
        date: '2026-12-13',
        confidence: 0.88,
      },
      REF_DATE
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.customerName).toBe('Sunita');
      expect(res.data.amount).toBe(500);
      expect(res.data.direction).toBe('payment_received');
      expect(res.data.item).toBeUndefined();
    }
  });

  it('4. rejects missing customer, invalid amounts, and invalid directions', () => {
    expect(validateLlmLedgerJson(null, REF_DATE).ok).toBe(false);
    expect(validateLlmLedgerJson([], REF_DATE).ok).toBe(false);
    expect(
      validateLlmLedgerJson({ customer: '   ', amount: 100, direction: 'credit_given' }, REF_DATE).ok
    ).toBe(false);
    expect(
      validateLlmLedgerJson({ customer: 'Ramesh', amount: 0, direction: 'credit_given' }, REF_DATE)
        .ok
    ).toBe(false);
    expect(
      validateLlmLedgerJson(
        { customer: 'Ramesh', amount: -50, direction: 'credit_given' },
        REF_DATE
      ).ok
    ).toBe(false);
    expect(
      validateLlmLedgerJson(
        { customer: 'Ramesh', amount: 99_999_999, direction: 'credit_given' },
        REF_DATE
      ).ok
    ).toBe(false);
    expect(
      validateLlmLedgerJson({ customer: 'Ramesh', amount: 100, direction: 'loan' }, REF_DATE).ok
    ).toBe(false);
  });

  it('5. clamps confidence into [0.1, 0.99] and defaults missing/NaN confidence to 0.8', () => {
    const low = validateLlmLedgerJson(
      { customer: 'Amit', amount: 120, direction: 'credit_given', confidence: -5 },
      REF_DATE
    );
    const high = validateLlmLedgerJson(
      { customer: 'Amit', amount: 120, direction: 'credit_given', confidence: 1.75 },
      REF_DATE
    );
    const missing = validateLlmLedgerJson(
      { customer: 'Amit', amount: 120, direction: 'credit_given' },
      REF_DATE
    );

    expect(low.ok && low.data.confidence).toBe(0.1);
    expect(high.ok && high.data.confidence).toBe(0.99);
    expect(missing.ok && missing.data.confidence).toBe(0.8);
  });

  it('6. sanitizes malformed or impossible calendar dates back to referenceDate', () => {
    const badFormat = validateLlmLedgerJson(
      { customer: 'Priya', amount: 300, direction: 'credit_given', date: '13-12-2026' },
      REF_DATE
    );
    const impossible = validateLlmLedgerJson(
      { customer: 'Priya', amount: 300, direction: 'credit_given', date: '2026-02-31' },
      REF_DATE
    );
    const valid = validateLlmLedgerJson(
      { customer: 'Priya', amount: 300, direction: 'credit_given', date: '2026-12-10' },
      REF_DATE
    );

    expect(badFormat.ok && badFormat.data.date).toBe(REF_DATE);
    expect(impossible.ok && impossible.data.date).toBe(REF_DATE);
    expect(valid.ok && valid.data.date).toBe('2026-12-10');
  });
});

describe('parseWithAdaptionProxy', () => {
  it('7. succeeds against /api/parse, populates signals/meta, and sends NO Authorization header', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      expect(String(input)).toBe('https://khataai-proxy.example.workers.dev/api/parse');
      expect(init?.method).toBe('POST');

      const headers = new Headers(init?.headers);
      expect(headers.get('content-type')).toBe('application/json');
      expect(headers.has('authorization')).toBe(false);
      expect(headers.has('x-api-key')).toBe(false);

      const sentBody = JSON.parse(String(init?.body));
      expect(sentBody).toEqual({
        text: 'Murugan 350 arisi kadan',
        existingCustomers: ['Murugan', 'Ramesh'],
        today: REF_DATE,
      });

      return mockJsonResponse({
        customer: 'Murugan',
        amount: 350,
        direction: 'credit_given',
        item: 'arisi',
        date: REF_DATE,
        confidence: 0.94,
        reasoning: 'Tamil phrase: arisi = rice, kadan = credit',
        model: 'gemma-4-26b-a4b-it',
      });
    });

    const response = await parseWithAdaptionProxy('Murugan 350 arisi kadan', {
      proxyUrl: TEST_PROXY,
      existingCustomers: ['Murugan', 'Ramesh'],
      today: REF_DATE,
      fetchFn: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(response.meta.usedAdaption).toBe(true);
    expect(response.meta.model).toBe('gemma-4-26b-a4b-it');
    expect(response.meta.reasoning).toContain('arisi = rice');
    expect(response.meta.latencyMs).toBeGreaterThanOrEqual(0);
    expect(response.result.kind).toBe('entry');
    expect(response.result.parserUsed).toBe('llm');
    expect(response.result.entry?.customerName).toBe('Murugan');
    expect(response.result.entry?.amount).toBe(350);
    expect(response.result.entry?.direction).toBe('credit_given');
    expect(response.result.entry?.item).toBe('arisi');
    expect(response.result.entry?.matchedSignals).toContain('adaption:gemma-4-26b-a4b-it');
  });

  it('8. falls back to offline parser on HTTP 502 error', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => mockJsonResponse({ error: 'bad gateway' }, 502));

    const response = await parseWithAdaptionProxy('Ramesh ne 200 udhaar liya', {
      proxyUrl: TEST_PROXY,
      today: REF_DATE,
      fetchFn: fetchMock,
    });

    expect(response.meta.usedAdaption).toBe(false);
    expect(response.meta.fallbackReason).toContain('HTTP 502');
    expect(response.result.kind).toBe('entry');
    expect(response.result.parserUsed).toBe('rule');
    expect(response.result.entry?.customerName).toBe('Ramesh');
    expect(response.result.entry?.amount).toBe(200);
  });

  it('9. falls back to offline parser on network error', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => {
      throw new TypeError('Failed to fetch');
    });

    const response = await parseWithAdaptionProxy('Sunita ne 500 wapas diye', {
      proxyUrl: TEST_PROXY,
      today: REF_DATE,
      fetchFn: fetchMock,
    });

    expect(response.meta.usedAdaption).toBe(false);
    expect(response.meta.fallbackReason).toContain('Failed to fetch');
    expect(response.result.kind).toBe('entry');
    expect(response.result.parserUsed).toBe('rule');
    expect(response.result.entry?.direction).toBe('payment_received');
  });

  it('10. falls back to offline parser on malformed JSON body', async () => {
    const fetchMock = vi.fn<typeof fetch>(
      async () =>
        new Response('<html>not json</html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        })
    );

    const response = await parseWithAdaptionProxy('Ramesh ne 200 udhaar liya', {
      proxyUrl: TEST_PROXY,
      today: REF_DATE,
      fetchFn: fetchMock,
    });

    expect(response.meta.usedAdaption).toBe(false);
    expect(response.meta.fallbackReason).toContain('malformed JSON');
    expect(response.result.parserUsed).toBe('rule');
    expect(response.result.entry?.amount).toBe(200);
  });

  it('11. falls back to offline parser on schema validation failure', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      mockJsonResponse({
        customer: 'Ramesh',
        amount: -100,
        direction: 'credit_given',
      })
    );

    const response = await parseWithAdaptionProxy('Ramesh ne 200 udhaar liya', {
      proxyUrl: TEST_PROXY,
      today: REF_DATE,
      fetchFn: fetchMock,
    });

    expect(response.meta.usedAdaption).toBe(false);
    expect(response.meta.fallbackReason).toContain('schema validation failed');
    expect(response.result.parserUsed).toBe('rule');
    expect(response.result.entry?.amount).toBe(200);
  });

  it('12. aborts via AbortController and falls back on timeout', async () => {
    const fetchMock = vi.fn<typeof fetch>((_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        if (signal?.aborted) {
          const abortErr = new Error('The operation was aborted.');
          abortErr.name = 'AbortError';
          reject(abortErr);
          return;
        }
        signal?.addEventListener('abort', () => {
          const abortErr = new Error('The operation was aborted.');
          abortErr.name = 'AbortError';
          reject(abortErr);
        });
      });
    });

    const response = await parseWithAdaptionProxy('Ramesh ne 200 udhaar liya', {
      proxyUrl: TEST_PROXY,
      today: REF_DATE,
      timeoutMs: 30,
      fetchFn: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(response.meta.usedAdaption).toBe(false);
    expect(response.meta.fallbackReason).toContain('timed out');
    expect(response.result.kind).toBe('entry');
    expect(response.result.parserUsed).toBe('rule');
  });

  it('13. falls back immediately without calling fetch when proxyUrl is unconfigured', async () => {
    const fetchMock = vi.fn<typeof fetch>();

    const response = await parseWithAdaptionProxy('Ramesh ne 200 udhaar liya', {
      proxyUrl: 'not-a-url',
      today: REF_DATE,
      fetchFn: fetchMock,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(response.meta.usedAdaption).toBe(false);
    expect(response.meta.fallbackReason).toContain('not configured');
    expect(response.result.kind).toBe('entry');
    expect(response.result.parserUsed).toBe('rule');
  });
});

describe('parseHybrid', () => {
  it('14. skips Adaption when offline confidence >= 0.75', async () => {
    const fetchMock = vi.fn<typeof fetch>();

    const response = await parseHybrid('Ramesh ne 200 udhaar liya', {
      proxyUrl: TEST_PROXY,
      hybridEnabled: true,
      today: REF_DATE,
      fetchFn: fetchMock,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(response.meta.usedAdaption).toBe(false);
    expect(response.result.kind).toBe('entry');
    expect(response.result.parserUsed).toBe('rule');
    expect((response.result.entry?.confidence ?? 0) >= 0.75).toBe(true);
  });

  it('15. calls Adaption when forceAdaption is true even if offline confidence >= 0.75', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      mockJsonResponse({
        customer: 'Ramesh',
        amount: 200,
        direction: 'credit_given',
        date: REF_DATE,
        confidence: 0.96,
        model: 'gemma-4-26b-a4b-it',
      })
    );

    const response = await parseHybrid('Ramesh ne 200 udhaar liya', {
      proxyUrl: TEST_PROXY,
      hybridEnabled: true,
      forceAdaption: true,
      today: REF_DATE,
      fetchFn: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(response.meta.usedAdaption).toBe(true);
    expect(response.result.parserUsed).toBe('llm');
    expect(response.result.entry?.matchedSignals).toContain('adaption:gemma-4-26b-a4b-it');
  });

  it('16. calls Adaption when offline confidence is below threshold', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      mockJsonResponse({
        customer: 'Suresh',
        amount: 420,
        direction: 'credit_given',
        item: 'oil',
        date: REF_DATE,
        confidence: 0.92,
        model: 'gemma-4-26b-a4b-it',
      })
    );

    // Raise threshold above offline confidence for a plain line without explicit credit keyword
    const response = await parseHybrid('Suresh 420', {
      proxyUrl: TEST_PROXY,
      hybridEnabled: true,
      confidenceThreshold: 0.95,
      today: REF_DATE,
      fetchFn: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(response.meta.usedAdaption).toBe(true);
    expect(response.result.entry?.customerName).toBe('Suresh');
    expect(response.result.entry?.item).toBe('oil');
  });

  it('17. calls Adaption when offline parser returns unparsed', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      mockJsonResponse({
        customer: 'Ramesh',
        amount: 225,
        direction: 'credit_given',
        item: 'kirana',
        date: REF_DATE,
        confidence: 0.9,
        model: 'gemma-4-26b-a4b-it',
      })
    );

    // Input with no detectable numeric digits/words so deterministic parser returns unparsed
    const response = await parseHybrid('Rameshla kirana udhar dile', {
      proxyUrl: TEST_PROXY,
      hybridEnabled: true,
      today: REF_DATE,
      fetchFn: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(response.meta.usedAdaption).toBe(true);
    expect(response.result.kind).toBe('entry');
    expect(response.result.entry?.amount).toBe(225);
  });

  it('18. skips Adaption completely when hybridEnabled is false', async () => {
    const fetchMock = vi.fn<typeof fetch>();

    const response = await parseHybrid('Rameshla kirana udhar dile', {
      proxyUrl: TEST_PROXY,
      hybridEnabled: false,
      forceAdaption: true,
      today: REF_DATE,
      fetchFn: fetchMock,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(response.meta.usedAdaption).toBe(false);
    expect(response.result.kind).toBe('unparsed');
  });

  it('19. returns offline result cleanly with fallbackReason if Adaption fails during escalation', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => mockJsonResponse({ error: 'down' }, 503));

    const response = await parseHybrid('Suresh 420', {
      proxyUrl: TEST_PROXY,
      hybridEnabled: true,
      confidenceThreshold: 0.95,
      today: REF_DATE,
      fetchFn: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(response.meta.usedAdaption).toBe(false);
    expect(response.meta.fallbackReason).toContain('HTTP 503');
    expect(response.result.kind).toBe('entry');
    expect(response.result.parserUsed).toBe('rule');
    expect(response.result.entry?.amount).toBe(420);
  });
});

describe('refineReminderWithAdaption', () => {
  it('20. succeeds against /api/remind with no Authorization header', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      expect(String(input)).toBe('https://khataai-proxy.example.workers.dev/api/remind');
      const headers = new Headers(init?.headers);
      expect(headers.has('authorization')).toBe(false);

      const body = JSON.parse(String(init?.body));
      expect(body).toEqual({
        text: 'Namaste Ramesh ji, ₹450 baaki hai.',
        language: 'hinglish',
        tone: 'gentle',
      });

      return mockJsonResponse({
        message: 'Namaste Ramesh ji, aapse vinamra nivedan hai ki ₹450 ka udhaar jald jama kar dein.',
        model: 'gemma-4-26b-a4b-it',
      });
    });

    const res = await refineReminderWithAdaption({
      text: 'Namaste Ramesh ji, ₹450 baaki hai.',
      language: 'hinglish',
      tone: 'gentle',
      proxyUrl: TEST_PROXY,
      fetchFn: fetchMock,
    });

    expect(res.ok).toBe(true);
    expect(res.message).toContain('Ramesh ji');
    expect(res.model).toBe('gemma-4-26b-a4b-it');
    expect(res.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('21. handles AbortController timeout and HTTP errors safely', async () => {
    const timeoutFetch = vi.fn<typeof fetch>((_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const err = new Error('Aborted');
          err.name = 'AbortError';
          reject(err);
        });
      });
    });

    const timeoutRes = await refineReminderWithAdaption({
      text: 'Reminder text',
      language: 'hindi',
      tone: 'firm',
      proxyUrl: TEST_PROXY,
      timeoutMs: 25,
      fetchFn: timeoutFetch,
    });
    expect(timeoutRes.ok).toBe(false);
    expect(timeoutRes.error).toContain('timed out');

    const errorFetch = vi.fn<typeof fetch>(async () => mockJsonResponse({ error: 'rate limit' }, 429));
    const httpRes = await refineReminderWithAdaption({
      text: 'Reminder text',
      language: 'english',
      tone: 'final',
      proxyUrl: TEST_PROXY,
      fetchFn: errorFetch,
    });
    expect(httpRes.ok).toBe(false);
    expect(httpRes.error).toContain('HTTP 429');
  });

  it('22. returns safe error without calling fetch when proxyUrl is unconfigured', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const res = await refineReminderWithAdaption({
      text: 'Reminder text',
      language: 'hinglish',
      tone: 'gentle',
      proxyUrl: 'not-a-url',
      fetchFn: fetchMock,
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(res.ok).toBe(false);
    expect(res.error).toContain('not configured');
  });
});

describe('ADAPTION_BENCHMARK', () => {
  it('23. contains the real measured 56-case benchmark', () => {
    expect(ADAPTION_BENCHMARK.measured).toBe(true);
    expect(ADAPTION_BENCHMARK.model).toBe('gemma-4-26b-a4b-it');
    expect(ADAPTION_BENCHMARK.sampleCount).toBe(56);
    expect(ADAPTION_BENCHMARK.datasetId).toBe('3b533559-16b6-4223-8828-453144fb8caf');
    expect(ADAPTION_BENCHMARK.smartHybridAccuracyPct).toBe(96.4);
    expect(ADAPTION_BENCHMARK.metrics).toHaveLength(4);
    const n = ADAPTION_BENCHMARK.categories.reduce((a, c) => a + c.n, 0);
    const hyb = ADAPTION_BENCHMARK.categories.reduce((a, c) => a + c.hybridCorrect, 0);
    const rules = ADAPTION_BENCHMARK.categories.reduce((a, c) => a + c.rulesCorrect, 0);
    expect(n).toBe(56);
    expect(hyb).toBe(54);
    expect(rules).toBe(42);
  });
});

describe('smart gate', () => {
  const known = ['Ramesh', 'Sunita', 'Mohan'];
  it('24. counts numbers including Devanagari digits', () => {
    expect(countNumbersInNote('2 kilo chawal 120 aur tel 180')).toBe(3);
    expect(countNumbersInNote('रमेश ने ३५० दिए')).toBe(1);
    expect(countNumbersInNote('Priya settled 1,200 today')).toBe(1);
  });
  it('25. escalates multi-item notes even at high confidence', () => {
    const r = parseUdhaarLine('Ramesh ne 2 kilo chawal 120 aur 1 litre tel 180 udhaar liya', { knownCustomers: known });
    expect(shouldEscalateToAdaption(r, 'Ramesh ne 2 kilo chawal 120 aur 1 litre tel 180 udhaar liya', known).escalate).toBe(true);
  });
  it('26. escalates unknown (typo) customer names', () => {
    const text = 'ramsh ne 200 ka atta lia udhar';
    const r = parseUdhaarLine(text, { knownCustomers: known });
    const g = shouldEscalateToAdaption(r, text, known);
    // Either the v2 fuzzy matcher already resolves the typo to Ramesh, or the gate escalates
    expect(g.escalate || r.entry?.customerName === 'Ramesh').toBe(true);
    expect(shouldEscalateToAdaption({ kind: 'entry', rawText: text, parserUsed: 'rule', entry: { customerName: 'Suresh', amount: 200, direction: 'credit_given', date: '2026-12-13', confidence: 0.98, matchedSignals: [] } } as any, text, known)).toEqual({ escalate: true, reason: 'unknown_customer' });
  });
  it('27. keeps clean known-customer single-amount notes offline', () => {
    const text = 'Sunita ne 500 jama kiye';
    const r = parseUdhaarLine(text, { knownCustomers: known });
    expect(shouldEscalateToAdaption(r, text, known).escalate).toBe(false);
  });
  it('28. treats cross-script names as known', () => {
    expect(isKnownCustomerName('रमेश', known)).toBe(true);
    expect(isKnownCustomerName('Suresh', known)).toBe(false);
  });
  it('29. never escalates queries', () => {
    expect(shouldEscalateToAdaption({ kind: 'query', rawText: 'aaj ka hisaab', parserUsed: 'rule' } as any, 'aaj ka hisaab', known).escalate).toBe(false);
  });
});
