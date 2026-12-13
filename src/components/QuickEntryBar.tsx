import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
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
import { findMatchingCustomer } from '../lib/ledgerEngine';
import {
  AdaptionParseMeta,
  parseHybrid,
  parseWithOptionalLlm,
  shouldEscalateToAdaption,
} from '../lib/llmAssist';
import {
  ADAPTION_MODEL,
  HYBRID_CONFIDENCE_THRESHOLD,
  isAdaptionConfigured,
} from '../lib/adaptionConfig';
import { AdaptionPrefs } from '../lib/storage';
import { TRY_EXAMPLES } from '../lib/demoData';
import { formatDisplayDate, formatInr } from '../lib/dateUtils';
import { t } from '../lib/i18n';
import { useVoiceInput } from '../hooks/useVoiceInput';

interface QuickEntryBarProps {
  knownCustomerNames: string[];
  summaries: CustomerSummary[];
  metrics: DashboardMetrics;
  llmConfig: LlmConfig;
  adaptionPrefs: AdaptionPrefs;
  language: UiLanguage;
  onToggleHybrid: (enabled: boolean) => void;
  onSaveDraft: (draft: ParsedEntryDraft, rawText: string, source: 'rule' | 'llm') => void;
  onOpenCustomer: (customerId: string) => void;
}

export const QuickEntryBar: React.FC<QuickEntryBarProps> = ({
  knownCustomerNames,
  summaries,
  metrics,
  llmConfig,
  adaptionPrefs,
  language,
  onToggleHybrid,
  onSaveDraft,
  onOpenCustomer,
}) => {
  const [input, setInput] = useState('');
  const [voiceLang, setVoiceLang] = useState<'hi-IN' | 'en-IN'>('hi-IN');
  const [showExamples, setShowExamples] = useState(true);
  const [llmLoading, setLlmLoading] = useState(false);
  const [llmOverride, setLlmOverride] = useState<ParseResult | null>(null);
  const [adaptionMeta, setAdaptionMeta] = useState<AdaptionParseMeta | null>(null);
  const [adaptionNote, setAdaptionNote] = useState<string | null>(null);
  const [directionOverride, setDirectionOverride] = useState<Direction | null>(null);
  const [savedFlash, setSavedFlash] = useState<string | null>(null);

  const requestSeqRef = useRef(0);
  const adaptionConfigured = isAdaptionConfigured(adaptionPrefs.proxyUrl);

  const voice = useVoiceInput(voiceLang, (transcript) => {
    setInput(transcript);
    setLlmOverride(null);
    setAdaptionMeta(null);
    setAdaptionNote(null);
    setDirectionOverride(null);
  });

  // Reset overrides when input text changes
  useEffect(() => {
    requestSeqRef.current += 1;
    setLlmOverride(null);
    setAdaptionMeta(null);
    setAdaptionNote(null);
    setDirectionOverride(null);
    setLlmLoading(false);
  }, [input]);

  const ruleResult: ParseResult | null = useMemo(() => {
    if (!input.trim()) return null;
    return parseUdhaarLine(input, { knownCustomers: knownCustomerNames });
  }, [input, knownCustomerNames]);

  const triggerAdaptionParse = useCallback(
    async (rawText: string, forceAdaption: boolean) => {
      const trimmed = rawText.trim();
      if (!trimmed) return;

      const reqId = ++requestSeqRef.current;
      setLlmLoading(true);
      setAdaptionNote(null);

      try {
        const response = await parseHybrid(trimmed, {
          proxyUrl: adaptionPrefs.proxyUrl,
          hybridEnabled: forceAdaption ? true : adaptionPrefs.hybridEnabled,
          forceAdaption,
          confidenceThreshold: HYBRID_CONFIDENCE_THRESHOLD,
          existingCustomers: knownCustomerNames,
        });

        if (requestSeqRef.current !== reqId) return;

        if (response.meta.usedAdaption) {
          setLlmOverride(response.result);
          setAdaptionMeta(response.meta);
          setAdaptionNote(null);
        } else {
          setAdaptionMeta(response.meta);
          setAdaptionNote(
            response.meta.fallbackReason ||
              (adaptionConfigured
                ? 'Adaption AI fell back to offline deterministic parse.'
                : 'Adaption proxy not configured — using instant offline parser (set URL in Settings).')
          );
        }
      } catch {
        if (requestSeqRef.current !== reqId) return;
        setAdaptionNote('Adaption AI unavailable right now — offline draft preserved.');
      } finally {
        if (requestSeqRef.current === reqId) {
          setLlmLoading(false);
        }
      }
    },
    [adaptionConfigured, adaptionPrefs.hybridEnabled, adaptionPrefs.proxyUrl, knownCustomerNames]
  );

  // Automatic hybrid escalation when toggle is ON + proxy configured + low confidence or unparsed/ambiguous
  useEffect(() => {
    const trimmed = input.trim();
    if (!adaptionPrefs.hybridEnabled || !adaptionConfigured || trimmed.length < 4 || !ruleResult) {
      return;
    }
    if (ruleResult.kind === 'query') return;

    // Smart gate: low confidence OR unknown customer OR 2+ numbers (multi-item) -> Adaption
    const needsAdaption = shouldEscalateToAdaption(
      ruleResult,
      trimmed,
      knownCustomerNames,
      HYBRID_CONFIDENCE_THRESHOLD
    ).escalate;

    if (!needsAdaption) return;

    const timer = window.setTimeout(() => {
      void triggerAdaptionParse(trimmed, false);
    }, 650);

    return () => window.clearTimeout(timer);
  }, [
    adaptionConfigured,
    adaptionPrefs.hybridEnabled,
    input,
    knownCustomerNames,
    ruleResult,
    triggerAdaptionParse,
  ]);

  const activeResult = llmOverride || ruleResult;

  const effectiveDraft: ParsedEntryDraft | null = useMemo(() => {
    if (!activeResult || activeResult.kind !== 'entry' || !activeResult.entry) return null;
    return {
      ...activeResult.entry,
      direction: directionOverride ?? activeResult.entry.direction,
    };
  }, [activeResult, directionOverride]);

  const allCustomers = useMemo(() => summaries.map((s) => s.customer), [summaries]);

  const isExistingCustomer = useMemo(() => {
    if (!effectiveDraft) return false;
    return Boolean(findMatchingCustomer(effectiveDraft.customerName, allCustomers));
  }, [effectiveDraft, allCustomers]);

  const matchedQueryCustomer = useMemo(() => {
    if (!activeResult || activeResult.kind !== 'query' || !activeResult.queryCustomer) return null;
    const matched = findMatchingCustomer(activeResult.queryCustomer, allCustomers);
    if (matched) {
      return summaries.find((s) => s.customer.id === matched.id) || null;
    }
    const q = activeResult.queryCustomer.toLowerCase();
    return summaries.find((s) => s.customer.name.toLowerCase().includes(q)) || null;
  }, [activeResult, allCustomers, summaries]);

  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!effectiveDraft || !activeResult) {
      if (input.trim() && adaptionPrefs.hybridEnabled && adaptionConfigured && !llmLoading) {
        void triggerAdaptionParse(input.trim(), true);
      }
      return;
    }
    onSaveDraft(effectiveDraft, input.trim(), activeResult.parserUsed);
    setSavedFlash(
      `${effectiveDraft.customerName} • ${formatInr(effectiveDraft.amount)} (${
        effectiveDraft.direction === 'credit_given' ? 'Udhaar' : 'Payment'
      })`
    );
    setInput('');
    setLlmOverride(null);
    setAdaptionMeta(null);
    setAdaptionNote(null);
    setDirectionOverride(null);
    setTimeout(() => setSavedFlash(null), 2600);
  };

  const handleLegacyByokAssist = async () => {
    if (!input.trim()) return;
    setLlmLoading(true);
    const res = await parseWithOptionalLlm(input.trim(), llmConfig, knownCustomerNames);
    setLlmOverride(res);
    setAdaptionMeta(null);
    setLlmLoading(false);
  };

  const canUseLegacyByok = llmConfig.enabled && Boolean(llmConfig.apiKey.trim());

  return (
    <section className="quick-entry-card" aria-label="Quick Khata Entry">
      <div className="quick-entry-top">
        <div className="quick-entry-label">
          <Sparkles size={16} color="var(--brand)" />
          <span>{t(language, 'quickEntryLabel')}</span>
        </div>

        <div className="quick-entry-controls">
          <button
            type="button"
            role="switch"
            aria-checked={adaptionPrefs.hybridEnabled}
            className={`hybrid-toggle-pill ${adaptionPrefs.hybridEnabled ? 'on' : 'off'}`}
            onClick={() => onToggleHybrid(!adaptionPrefs.hybridEnabled)}
            title={
              adaptionConfigured
                ? `Hybrid mode with Adaption AI (${ADAPTION_MODEL}) for ambiguous/low-confidence entries`
                : 'Hybrid mode toggle (configure Adaption proxy URL in Settings for live AI fallback)'
            }
            data-testid="hybrid-toggle-pill"
          >
            <span className="hybrid-dot" aria-hidden="true" />
            <span>⚡ Offline + ✨ Adaption AI</span>
          </button>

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

      {adaptionPrefs.hybridEnabled && !adaptionConfigured && (
        <div className="hybrid-unconfigured-hint">
          Adaption proxy URL not set — running 100% offline deterministic parser. Configure a proxy URL in Settings to enable live {ADAPTION_MODEL} hybrid fallback.
        </div>
      )}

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
          className="btn btn-primary entry-submit-btn"
          disabled={!effectiveDraft}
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
            maxWidth: '100%',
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

            <div className="preview-actions-row">
              {adaptionMeta?.usedAdaption ? (
                <span
                  className="adaption-badge tabular"
                  title={
                    adaptionMeta.reasoning
                      ? `${adaptionMeta.model || ADAPTION_MODEL}: ${adaptionMeta.reasoning}`
                      : `Model: ${adaptionMeta.model || ADAPTION_MODEL}`
                  }
                  data-testid="adaption-parsed-badge"
                >
                  ✨ Parsed by Adaption AI · {Math.round(adaptionMeta.latencyMs)} ms
                </span>
              ) : (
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
              )}

              <button
                type="button"
                className="btn btn-sm btn-adaption"
                onClick={() => void triggerAdaptionParse(input, true)}
                disabled={llmLoading}
                title={`Ask Adaption AI (${ADAPTION_MODEL}) to verify or re-parse this entry`}
              >
                {llmLoading ? (
                  <>
                    <Loader2 size={13} className="spin-icon" /> Asking...
                  </>
                ) : (
                  <>✨ Ask Adaption AI</>
                )}
              </button>

              <button type="button" className="btn btn-primary btn-sm" onClick={() => handleSave()}>
                <Check size={15} /> {t(language, 'addEntryNow')}
              </button>
            </div>
          </div>

          {adaptionMeta?.usedAdaption && adaptionMeta.reasoning && (
            <div className="adaption-reasoning-line">
              <strong>{adaptionMeta.model || ADAPTION_MODEL}:</strong> {adaptionMeta.reasoning}
            </div>
          )}

          {adaptionNote && (
            <div className="adaption-note" role="status">
              {adaptionNote}
            </div>
          )}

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

      {/* Unparsed / Ambiguous fallback box */}
      {(activeResult?.kind === 'unparsed' || activeResult?.kind === 'ambiguous') &&
        input.trim().length > 2 && (
          <div className="parse-preview error">
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', minWidth: 0, flex: '1 1 200px' }}>
                <strong>Needs more detail:</strong> {activeResult.reason}. Try including a customer
                name and rupee amount (e.g., <em>"Ramesh ne 200 udhaar liya"</em>).
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => void triggerAdaptionParse(input, true)}
                  disabled={llmLoading}
                >
                  {llmLoading ? (
                    <>
                      <Loader2 size={14} className="spin-icon" /> Asking Adaption AI...
                    </>
                  ) : (
                    <>✨ Ask Adaption AI</>
                  )}
                </button>
                {canUseLegacyByok && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={handleLegacyByokAssist}
                    disabled={llmLoading}
                  >
                    <Sparkles size={14} />
                    Try BYOK LLM
                  </button>
                )}
              </div>
            </div>
            {adaptionNote && (
              <div className="adaption-note" role="status">
                {adaptionNote}
              </div>
            )}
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
                  setAdaptionMeta(null);
                  setAdaptionNote(null);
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
