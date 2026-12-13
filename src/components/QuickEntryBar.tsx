import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Mic,
  MicOff,
  Package,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import {
  CustomerSummary,
  DashboardMetrics,
  Direction,
  LlmConfig,
  ParsedEntryDraft,
  ParseResult,
  UiLanguage,
} from '../types/ledger';
import { parseUdhaarLine } from '../lib/parser';
import { parseWithOptionalLlm } from '../lib/llmAssist';
import { TRY_EXAMPLES } from '../lib/demoData';
import { formatDisplayDate, formatInr } from '../lib/dateUtils';
import { t } from '../lib/i18n';
import { useVoiceInput } from '../hooks/useVoiceInput';

interface QuickEntryBarProps {
  knownCustomerNames: string[];
  summaries: CustomerSummary[];
  metrics: DashboardMetrics;
  llmConfig: LlmConfig;
  language: UiLanguage;
  onSaveDraft: (draft: ParsedEntryDraft, rawText: string, source: 'rule' | 'llm') => void;
  onOpenCustomer: (customerId: string) => void;
}

export const QuickEntryBar: React.FC<QuickEntryBarProps> = ({
  knownCustomerNames,
  summaries,
  metrics,
  llmConfig,
  language,
  onSaveDraft,
  onOpenCustomer,
}) => {
  const [input, setInput] = useState('');
  const [voiceLang, setVoiceLang] = useState<'hi-IN' | 'en-IN'>('hi-IN');
  const [showExamples, setShowExamples] = useState(true);
  const [llmLoading, setLlmLoading] = useState(false);
  const [llmOverride, setLlmOverride] = useState<ParseResult | null>(null);
  const [directionOverride, setDirectionOverride] = useState<Direction | null>(null);
  const [savedFlash, setSavedFlash] = useState<string | null>(null);

  const voice = useVoiceInput(voiceLang, (transcript) => {
    setInput(transcript);
    setLlmOverride(null);
    setDirectionOverride(null);
  });

  // Reset overrides when input text changes
  useEffect(() => {
    setLlmOverride(null);
    setDirectionOverride(null);
  }, [input]);

  const ruleResult: ParseResult | null = useMemo(() => {
    if (!input.trim()) return null;
    return parseUdhaarLine(input, { knownCustomers: knownCustomerNames });
  }, [input, knownCustomerNames]);

  const activeResult = llmOverride || ruleResult;

  const effectiveDraft: ParsedEntryDraft | null = useMemo(() => {
    if (!activeResult || activeResult.kind !== 'entry' || !activeResult.entry) return null;
    return {
      ...activeResult.entry,
      direction: directionOverride ?? activeResult.entry.direction,
    };
  }, [activeResult, directionOverride]);

  const isExistingCustomer = useMemo(() => {
    if (!effectiveDraft) return false;
    const lower = effectiveDraft.customerName.toLowerCase();
    return knownCustomerNames.some((n) => n.toLowerCase() === lower);
  }, [effectiveDraft, knownCustomerNames]);

  const matchedQueryCustomer = useMemo(() => {
    if (!activeResult || activeResult.kind !== 'query' || !activeResult.queryCustomer) return null;
    const q = activeResult.queryCustomer.toLowerCase();
    return (
      summaries.find((s) => s.customer.name.toLowerCase() === q) ||
      summaries.find((s) => s.customer.name.toLowerCase().includes(q)) ||
      null
    );
  }, [activeResult, summaries]);

  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!effectiveDraft || !activeResult) return;
    onSaveDraft(effectiveDraft, input.trim(), activeResult.parserUsed);
    setSavedFlash(
      `${effectiveDraft.customerName} • ${formatInr(effectiveDraft.amount)} (${
        effectiveDraft.direction === 'credit_given' ? 'Udhaar' : 'Payment'
      })`
    );
    setInput('');
    setLlmOverride(null);
    setDirectionOverride(null);
    setTimeout(() => setSavedFlash(null), 2600);
  };

  const handleLlmAssist = async () => {
    if (!input.trim()) return;
    setLlmLoading(true);
    const res = await parseWithOptionalLlm(input.trim(), llmConfig, knownCustomerNames);
    setLlmOverride(res);
    setLlmLoading(false);
  };

  const canUseLlm = llmConfig.enabled && Boolean(llmConfig.apiKey.trim());

  return (
    <section className="quick-entry-card" aria-label="Quick Khata Entry">
      <div className="quick-entry-top">
        <div className="quick-entry-label">
          <Sparkles size={16} color="var(--brand)" />
          <span>{t(language, 'quickEntryLabel')}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {voice.supported && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setVoiceLang((v) => (v === 'hi-IN' ? 'en-IN' : 'hi-IN'))}
              title="Toggle voice recognition language"
            >
              Mic: {voiceLang === 'hi-IN' ? 'हिन्दी/Hinglish' : 'English (IN)'}
            </button>
          )}
          <button
            type="button"
            className="examples-toggle"
            onClick={() => setShowExamples((s) => !s)}
          >
            {t(language, 'tryExamples')}
            {showExamples ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        </div>
      </div>

      <form onSubmit={handleSave} className="entry-input-row">
        <div className="entry-input-wrap">
          <input
            id="khata-quick-input"
            type="text"
            className="entry-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t(language, 'quickEntryPlaceholder')}
            autoComplete="off"
            aria-label={t(language, 'quickEntryLabel')}
          />
          {input && (
            <button
              type="button"
              className="entry-clear-btn"
              onClick={() => setInput('')}
              aria-label="Clear input"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <button
          type="button"
          className={`btn mic-btn ${voice.listening ? 'listening' : ''}`}
          onClick={() => (voice.listening ? voice.stop() : voice.start())}
          disabled={!voice.supported}
          title={
            voice.supported
              ? voice.listening
                ? t(language, 'voiceStop')
                : t(language, 'voiceStart')
              : t(language, 'voiceUnavailable')
          }
          aria-label={voice.listening ? t(language, 'voiceStop') : t(language, 'voiceStart')}
        >
          {voice.listening ? <MicOff size={18} /> : <Mic size={18} />}
          <span>{voice.listening ? t(language, 'voiceStop') : t(language, 'voiceStart')}</span>
        </button>

        <button
          type="submit"
          className="btn btn-primary"
          disabled={!effectiveDraft}
          style={{ minHeight: 48, padding: '0 18px' }}
        >
          <Check size={18} />
          <span>{t(language, 'addEntryNow')}</span>
        </button>
      </form>

      {voice.error && (
        <div style={{ marginTop: 8, fontSize: 12.5, color: 'var(--credit)' }}>{voice.error}</div>
      )}

      {savedFlash && (
        <div
          style={{
            marginTop: 10,
            padding: '8px 12px',
            borderRadius: 8,
            background: 'var(--payment-soft)',
            color: 'var(--payment)',
            fontSize: 13,
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <Check size={15} /> Saved: {savedFlash}
        </div>
      )}

      {/* Live Parsed Entry Preview */}
      {effectiveDraft && activeResult?.kind === 'entry' && (
        <div
          className={`parse-preview ${
            effectiveDraft.direction === 'credit_given' ? 'credit' : 'payment'
          }`}
          data-testid="parse-preview"
        >
          <div className="preview-grid">
            <div className="preview-fields">
              <button
                type="button"
                className={`dir-badge clickable ${
                  effectiveDraft.direction === 'credit_given' ? 'credit' : 'payment'
                }`}
                onClick={() =>
                  setDirectionOverride((prev) => {
                    const current = prev ?? effectiveDraft.direction;
                    return current === 'credit_given' ? 'payment_received' : 'credit_given';
                  })
                }
                title="Click to flip Credit / Payment direction"
              >
                {effectiveDraft.direction === 'credit_given' ? (
                  <>
                    <ArrowUpRight size={15} /> {t(language, 'creditGiven')}
                  </>
                ) : (
                  <>
                    <ArrowDownLeft size={15} /> {t(language, 'paymentReceived')}
                  </>
                )}
              </button>

              <span className="field-chip">
                <User size={14} color="var(--brand)" />
                <span>{effectiveDraft.customerName}</span>
                <span className="field-chip-label">
                  {isExistingCustomer ? 'Matched' : 'New'}
                </span>
              </span>

              <span className="field-chip tabular" style={{ fontSize: 15, fontWeight: 800 }}>
                {formatInr(effectiveDraft.amount)}
              </span>

              {effectiveDraft.item && (
                <span className="field-chip">
                  <Package size={14} color="var(--text-muted)" />
                  <span>{effectiveDraft.item}</span>
                </span>
              )}

              <span className="field-chip">
                <Calendar size={14} color="var(--text-muted)" />
                <span>{formatDisplayDate(effectiveDraft.date, language)}</span>
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: 'var(--text-muted)',
                }}
              >
                {activeResult.parserUsed === 'llm' ? 'LLM' : 'Offline Rule'} •{' '}
                {Math.round(effectiveDraft.confidence * 100)}%
              </span>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => handleSave()}>
                <Check size={15} /> {t(language, 'addEntryNow')}
              </button>
            </div>
          </div>

          {effectiveDraft.warnings && effectiveDraft.warnings.length > 0 && (
            <div
              style={{
                marginTop: 8,
                fontSize: 12,
                color: 'var(--warn)',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <AlertTriangle size={14} />
              <span>{effectiveDraft.warnings[0]} (Tap the direction badge to flip.)</span>
            </div>
          )}

          <div className="signals-row">
            <span>Parsed signals:</span>
            {effectiveDraft.matchedSignals.map((sig, i) => (
              <span key={`${sig}-${i}`} className="signal-tag">
                {sig}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Instant Query Response Card */}
      {activeResult?.kind === 'query' && (
        <div className="parse-preview query" data-testid="query-preview">
          {activeResult.queryType === 'today_summary' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 4 }}>
                  Aaj ka Hisaab (Today’s Summary)
                </div>
                <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  Udhaar Given Today:{' '}
                  <strong className="tabular" style={{ color: 'var(--credit)' }}>
                    {formatInr(metrics.creditToday)}
                  </strong>{' '}
                  • Collected Today:{' '}
                  <strong className="tabular" style={{ color: 'var(--payment)' }}>
                    {formatInr(metrics.collectedToday)}
                  </strong>{' '}
                  • Total Outstanding:{' '}
                  <strong className="tabular">{formatInr(metrics.totalOutstanding)}</strong>
                </div>
              </div>
              <span className="signal-tag">query:today_summary</span>
            </div>
          )}

          {activeResult.queryType === 'total_outstanding' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 4 }}>
                  Kul Udhaar (Total Outstanding)
                </div>
                <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  Total Due:{' '}
                  <strong className="tabular" style={{ color: 'var(--credit)', fontSize: 16 }}>
                    {formatInr(metrics.totalOutstanding)}
                  </strong>{' '}
                  across <strong>{metrics.activeDebtorsCount}</strong> customers (30+ days overdue:{' '}
                  <strong className="tabular">{formatInr(metrics.aging['30+'].amount)}</strong>)
                </div>
              </div>
              <span className="signal-tag">query:total_outstanding</span>
            </div>
          )}

          {activeResult.queryType === 'top_debtors' && (
            <div>
              <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 6 }}>
                Top Debtors (Sabse Jyada Udhaar)
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {metrics.topDebtors.length === 0 ? (
                  <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>No pending balances.</span>
                ) : (
                  metrics.topDebtors.map((d) => (
                    <button
                      key={d.customer.id}
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onOpenCustomer(d.customer.id)}
                    >
                      {d.customer.name}: <strong className="tabular">{formatInr(d.balance)}</strong>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {activeResult.queryType === 'customer_balance' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
              {matchedQueryCustomer ? (
                <>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 15 }}>
                      {matchedQueryCustomer.customer.name} — Balance:{' '}
                      <span
                        className="tabular"
                        style={{
                          color:
                            matchedQueryCustomer.balance > 0 ? 'var(--credit)' : 'var(--payment)',
                        }}
                      >
                        {formatInr(Math.abs(matchedQueryCustomer.balance))}
                      </span>{' '}
                      ({matchedQueryCustomer.balance > 0 ? 'Baaki / Due' : 'Settled'})
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      Total Credit: {formatInr(matchedQueryCustomer.totalCredit)} • Paid:{' '}
                      {formatInr(matchedQueryCustomer.totalPaid)} • {matchedQueryCustomer.entryCount}{' '}
                      entries
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onOpenCustomer(matchedQueryCustomer.customer.id)}
                  >
                    Open Khata
                  </button>
                </>
              ) : (
                <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  No customer matching <strong>"{activeResult.queryCustomer}"</strong> found in ledger.
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Unparsed fallback box */}
      {activeResult?.kind === 'unparsed' && input.trim().length > 2 && (
        <div className="parse-preview error">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              <strong>Needs more detail:</strong> {activeResult.reason}. Try including a customer
              name and rupee amount (e.g., <em>"Ramesh ne 200 udhaar liya"</em>).
            </div>
            {canUseLlm && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleLlmAssist}
                disabled={llmLoading}
              >
                <Sparkles size={14} />
                {llmLoading ? 'Asking LLM...' : 'Try Optional LLM Assist'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Built-in Try These Examples Panel */}
      {showExamples && (
        <div className="examples-wrap">
          <div className="examples-grid">
            {TRY_EXAMPLES.map((ex) => (
              <button
                key={ex.text}
                type="button"
                className="example-chip"
                onClick={() => {
                  setInput(ex.text);
                  setLlmOverride(null);
                  setDirectionOverride(null);
                }}
              >
                <div className="example-chip-tag">{ex.tag}</div>
                <div className="example-chip-text">{ex.text}</div>
                <div className="example-chip-hint">{ex.hint}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
