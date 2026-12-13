import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  FlaskConical,
  Loader2,
  Package,
  Play,
  Settings,
  Sparkles,
  User,
  X,
  Zap,
} from 'lucide-react';
import { ParseResult, UiLanguage } from '../types/ledger';
import { parseUdhaarLine } from '../lib/parser';
import {
  AdaptionParseMeta,
  parseWithAdaptionProxy,
} from '../lib/llmAssist';
import {
  ADAPTION_MODEL,
  getEffectiveProxyUrl,
  isAdaptionConfigured,
} from '../lib/adaptionConfig';
import { ADAPTION_BENCHMARK } from '../lib/adaptionBenchmark';
import { formatDisplayDate, formatInr } from '../lib/dateUtils';

interface LabExample {
  id: string;
  tag: string;
  text: string;
  note: string;
}

const LAB_EXAMPLES: LabExample[] = [
  {
    id: 'hinglish-typo',
    tag: 'Hinglish Typos',
    text: 'Rmeshh bhaiya ko 250rs aata udhar likho',
    note: 'Misspelled name + informal Hinglish',
  },
  {
    id: 'devanagari',
    tag: 'Devanagari',
    text: 'सुनीता को ढाई सौ रुपये दूध उधार',
    note: 'Hindi script + fractional number word (₹250)',
  },
  {
    id: 'marathi',
    tag: 'Marathi',
    text: 'रमेशला सवा दोनशे रुपये किराणा उधार दिले',
    note: 'Marathi suffix + fractional amount (₹225)',
  },
  {
    id: 'tamil',
    tag: 'Tamil',
    text: 'Murugan 350 arisi kadan',
    note: 'Transliterated Tamil credit keyword (kadan)',
  },
  {
    id: 'kannada',
    tag: 'Kannada',
    text: 'Suresh ge 420 enne saala',
    note: 'Transliterated Kannada credit keyword (saala)',
  },
  {
    id: 'slang',
    tag: 'Slang / Casual',
    text: 'Pintoo ne dhai sau gpay kar diya kal',
    note: 'UPI slang + spoken amount + relative date',
  },
  {
    id: 'multi-item',
    tag: 'Multi-Item',
    text: 'Sunita 180 doodh aur 120 bread udhaar aaj',
    note: 'Two line-items in one utterance (₹300 total)',
  },
  {
    id: 'fractional',
    tag: 'Fractional Amount',
    text: 'Ramesh ko sava do sau chini udhaar',
    note: 'Spoken Hinglish fraction (sava do sau = ₹225)',
  },
];

interface ParserLabModalProps {
  knownCustomerNames: string[];
  proxyUrlOverride: string;
  language: UiLanguage;
  onClose: () => void;
  onOpenSettings: () => void;
  onTryInQuickEntry?: (text: string) => void;
}

function formatMetricVal(value: number | null, unit: '%' | 'ms', measured: boolean): string {
  if (!measured || value === null || !Number.isFinite(value)) return '—';
  return unit === '%' ? `${value}%` : `${value} ms`;
}

export const ParserLabModal: React.FC<ParserLabModalProps> = ({
  knownCustomerNames,
  proxyUrlOverride,
  language,
  onClose,
  onOpenSettings,
}) => {
  const [inputText, setInputText] = useState(LAB_EXAMPLES[0].text);
  const [activeExampleId, setActiveExampleId] = useState<string | null>(LAB_EXAMPLES[0].id);

  const [offlineResult, setOfflineResult] = useState<ParseResult | null>(null);
  const [offlineLatencyMs, setOfflineLatencyMs] = useState<number>(0);

  const [adaptionResult, setAdaptionResult] = useState<ParseResult | null>(null);
  const [adaptionMeta, setAdaptionMeta] = useState<AdaptionParseMeta | null>(null);
  const [adaptionLoading, setAdaptionLoading] = useState(false);

  const requestCounterRef = useRef(0);
  const configured = isAdaptionConfigured(proxyUrlOverride);
  const effectiveUrl = getEffectiveProxyUrl(proxyUrlOverride);

  const runComparison = useCallback(
    async (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) {
        setOfflineResult(null);
        setAdaptionResult(null);
        setAdaptionMeta(null);
        setAdaptionLoading(false);
        return;
      }

      // 1. Instant offline deterministic parse
      const t0 = performance.now();
      const deterministic = parseUdhaarLine(trimmed, { knownCustomers: knownCustomerNames });
      const t1 = performance.now();
      setOfflineResult(deterministic);
      setOfflineLatencyMs(Math.max(0.1, Math.round((t1 - t0) * 10) / 10));

      // 2. Live Adaption AI hybrid parse (graceful fallback if unconfigured/offline)
      const reqId = ++requestCounterRef.current;
      setAdaptionLoading(true);
      try {
        const resp = await parseWithAdaptionProxy(trimmed, {
          proxyUrl: proxyUrlOverride,
          existingCustomers: knownCustomerNames,
        });
        if (requestCounterRef.current !== reqId) return;
        setAdaptionResult(resp.result);
        setAdaptionMeta(resp.meta);
      } catch {
        if (requestCounterRef.current !== reqId) return;
        setAdaptionResult(deterministic);
        setAdaptionMeta({
          usedAdaption: false,
          fallbackReason: 'Unexpected proxy error — offline fallback active',
          latencyMs: 0,
        });
      } finally {
        if (requestCounterRef.current === reqId) {
          setAdaptionLoading(false);
        }
      }
    },
    [knownCustomerNames, proxyUrlOverride]
  );

  useEffect(() => {
    void runComparison(LAB_EXAMPLES[0].text);
  }, [runComparison]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveExampleId(null);
    void runComparison(inputText);
  };

  const renderParsedBody = (res: ParseResult | null) => {
    if (!res) {
      return <div className="lab-empty-note">Enter a sentence above to compare parsers.</div>;
    }

    if (res.kind === 'entry' && res.entry) {
      const d = res.entry;
      return (
        <div className="lab-result-body">
          <div className="lab-result-top">
            <span
              className={`dir-badge ${d.direction === 'credit_given' ? 'credit' : 'payment'}`}
            >
              {d.direction === 'credit_given' ? (
                <>
                  <ArrowUpRight size={13} /> Udhaar Given
                </>
              ) : (
                <>
                  <ArrowDownLeft size={13} /> Payment Received
                </>
              )}
            </span>
            <span className="lab-conf-pill tabular">
              Confidence: {Math.round(d.confidence * 100)}%
            </span>
          </div>

          <div className="lab-fields-list">
            <div className="lab-field-item">
              <span className="lab-field-k">
                <User size={13} /> Customer
              </span>
              <span className="lab-field-v">{d.customerName}</span>
            </div>
            <div className="lab-field-item">
              <span className="lab-field-k">Amount</span>
              <span className="lab-field-v tabular">{formatInr(d.amount)}</span>
            </div>
            <div className="lab-field-item">
              <span className="lab-field-k">
                <Package size={13} /> Item
              </span>
              <span className="lab-field-v">{d.item || '—'}</span>
            </div>
            <div className="lab-field-item">
              <span className="lab-field-k">
                <Calendar size={13} /> Date
              </span>
              <span className="lab-field-v">{formatDisplayDate(d.date, language)}</span>
            </div>
          </div>

          {d.warnings && d.warnings.length > 0 && (
            <div className="lab-warning-line">
              <AlertTriangle size={13} />
              <span>{d.warnings[0]}</span>
            </div>
          )}

          {d.matchedSignals && d.matchedSignals.length > 0 && (
            <div className="signals-row" style={{ marginTop: 8 }}>
              <span>Signals:</span>
              {d.matchedSignals.map((sig, idx) => (
                <span key={`${sig}-${idx}`} className="signal-tag">
                  {sig}
                </span>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (res.kind === 'query') {
      return (
        <div className="lab-result-body">
          <div className="lab-status-pill info">Query detected: {res.queryType}</div>
          {res.queryCustomer && (
            <div style={{ fontSize: 13, marginTop: 6 }}>
              Target customer: <strong>{res.queryCustomer}</strong>
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="lab-result-body">
        <div className="lab-status-pill warn">
          {res.kind === 'ambiguous' ? 'Ambiguous parse' : 'Unparsed'}
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 6 }}>
          {res.reason || 'Could not extract both customer name and rupee amount.'}
        </div>
      </div>
    );
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="KhataAI Parser Lab"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel wide lab-modal" data-testid="parser-lab-modal">
        <div className="modal-header">
          <div style={{ minWidth: 0 }}>
            <h3 className="lab-modal-title">
              <FlaskConical size={19} color="var(--brand)" />
              <span>Parser Lab</span>
              <span className="lab-model-tag">{ADAPTION_MODEL}</span>
            </h3>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
              Side-by-side live comparison: Offline deterministic rules vs Adaption AI hybrid fallback
            </div>
          </div>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Close Parser Lab">
            <X size={18} />
          </button>
        </div>

        {/* Custom Input Form */}
        <form onSubmit={handleSubmit} className="lab-input-row">
          <input
            type="text"
            className="form-input lab-text-input"
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value);
              setActiveExampleId(null);
            }}
            placeholder="Type any Hinglish, Hindi, Marathi, Tamil, or Kannada khata sentence..."
            aria-label="Custom sentence for Parser Lab"
          />
          <button type="submit" className="btn btn-primary" disabled={!inputText.trim() || adaptionLoading}>
            <Play size={15} />
            <span>Compare</span>
          </button>
        </form>

        {/* 8 Tricky Indian Kirana Examples */}
        <div className="lab-section-heading">8 Tricky Indian Kirana Examples (click to run live)</div>
        <div className="lab-examples-grid">
          {LAB_EXAMPLES.map((ex) => (
            <button
              key={ex.id}
              type="button"
              className={`lab-example-chip ${activeExampleId === ex.id ? 'active' : ''}`}
              onClick={() => {
                setInputText(ex.text);
                setActiveExampleId(ex.id);
                void runComparison(ex.text);
              }}
            >
              <div className="example-chip-tag">{ex.tag}</div>
              <div className="example-chip-text">{ex.text}</div>
              <div className="example-chip-hint">{ex.note}</div>
            </button>
          ))}
        </div>

        {/* Side-by-Side Comparison Cards */}
        <div className="lab-compare-grid">
          {/* Left Card: Offline Deterministic */}
          <div className="lab-card" data-testid="lab-offline-card">
            <div className="lab-card-header">
              <div className="lab-card-title">
                <Zap size={16} color="var(--payment)" />
                <span>⚡ Offline Deterministic Parser</span>
              </div>
              <span className="lab-latency-badge tabular">{offlineLatencyMs} ms</span>
            </div>
            <div className="lab-card-sub">
              100% on-device regex, transliteration & Indian number-word rules · Zero network
            </div>
            {renderParsedBody(offlineResult)}
          </div>

          {/* Right Card: Adaption AI Hybrid */}
          <div className="lab-card adaption" data-testid="lab-adaption-card">
            <div className="lab-card-header">
              <div className="lab-card-title">
                <Sparkles size={16} color="var(--brand)" />
                <span>✨ Adaption AI Hybrid</span>
              </div>
              {adaptionLoading ? (
                <span className="lab-latency-badge loading">
                  <Loader2 size={12} className="spin-icon" /> Calling...
                </span>
              ) : adaptionMeta?.usedAdaption ? (
                <span className="lab-latency-badge adaption tabular">
                  ✨ {Math.round(adaptionMeta.latencyMs)} ms
                </span>
              ) : (
                <span className="lab-latency-badge muted">Fallback</span>
              )}
            </div>

            <div className="lab-card-sub">
              Model: <strong>{adaptionMeta?.model || ADAPTION_MODEL}</strong>
              {configured ? ` · Proxy active` : ' · Proxy unconfigured'}
            </div>

            {adaptionLoading ? (
              <div className="lab-loading-box">
                <Loader2 size={18} className="spin-icon" />
                <span>Querying Adaption AI proxy ({ADAPTION_MODEL})...</span>
              </div>
            ) : (
              <>
                {adaptionMeta && !adaptionMeta.usedAdaption && (
                  <div className="lab-fallback-banner">
                    <div style={{ minWidth: 0 }}>
                      <strong>
                        {configured
                          ? 'Offline fallback active'
                          : 'Proxy unconfigured · Offline fallback active'}
                      </strong>
                      {adaptionMeta.fallbackReason && (
                        <div style={{ fontSize: 11.5, marginTop: 2, opacity: 0.9 }}>
                          {adaptionMeta.fallbackReason}
                        </div>
                      )}
                    </div>
                    {!configured && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={onOpenSettings}
                      >
                        <Settings size={13} /> Configure
                      </button>
                    )}
                  </div>
                )}

                {adaptionMeta?.usedAdaption && adaptionMeta.reasoning && (
                  <div className="lab-reasoning-box">
                    <strong>Reasoning:</strong> {adaptionMeta.reasoning}
                  </div>
                )}

                {renderParsedBody(adaptionResult)}
              </>
            )}
          </div>
        </div>

        {/* Benchmark Summary Card */}
        <div className="lab-benchmark-card" data-testid="lab-benchmark-card">
          <div className="lab-benchmark-header">
            <div style={{ minWidth: 0 }}>
              <div className="lab-benchmark-title">
                <span>Benchmark Summary</span>
                <span className={`lab-bench-status ${ADAPTION_BENCHMARK.measured ? 'live' : 'pending'}`}>
                  {ADAPTION_BENCHMARK.measured
                    ? 'Measured live'
                    : ADAPTION_BENCHMARK.statusLabel || 'Pending live run (placeholder)'}
                </span>
              </div>
              <div className="lab-benchmark-sub">
                Dataset: <strong>{ADAPTION_BENCHMARK.datasetName}</strong> · Model:{' '}
                <code>{ADAPTION_BENCHMARK.model}</code>
                {ADAPTION_BENCHMARK.sampleCount !== null
                  ? ` · ${ADAPTION_BENCHMARK.sampleCount} samples`
                  : ' · Samples: —'}
                {effectiveUrl ? ` · Proxy: ${effectiveUrl}` : ''}
              </div>
            </div>
          </div>

          <div className="lab-benchmark-grid">
            {ADAPTION_BENCHMARK.metrics.map((metric) => (
              <div key={metric.id} className="lab-bench-row">
                <div className="lab-bench-metric-name">{metric.label}</div>
                <div className="lab-bench-metric-desc">{metric.description}</div>
                <div className="lab-bench-values tabular">
                  <div>
                    <span className="lab-bench-col-label">Offline</span>
                    <strong>
                      {formatMetricVal(metric.offlineValue, metric.unit, ADAPTION_BENCHMARK.measured)}
                    </strong>
                  </div>
                  <div>
                    <span className="lab-bench-col-label">Adaption Hybrid</span>
                    <strong style={{ color: 'var(--brand)' }}>
                      {formatMetricVal(metric.adaptionValue, metric.unit, ADAPTION_BENCHMARK.measured)}
                    </strong>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="lab-benchmark-sub" style={{ marginTop: 8 }}>
            Adaption dataset <code>{ADAPTION_BENCHMARK.datasetId}</code> ({ADAPTION_BENCHMARK.datasetFile}) ·
            Smart gate: {ADAPTION_BENCHMARK.smartGate} · Cloud fallback only {ADAPTION_BENCHMARK.adaptionEscalationPct}%
          </div>
          <div className="lab-benchmark-grid" data-testid="lab-benchmark-categories">
            {ADAPTION_BENCHMARK.categories.map((c) => (
              <div key={c.category} className="lab-bench-row">
                <div className="lab-bench-metric-name">{c.category}</div>
                <div className="lab-bench-values tabular">
                  <div>
                    <span className="lab-bench-col-label">Rules</span>
                    <strong>{c.rulesCorrect}/{c.n}</strong>
                  </div>
                  <div>
                    <span className="lab-bench-col-label">Smart Hybrid</span>
                    <strong style={{ color: 'var(--brand)' }}>{c.hybridCorrect}/{c.n}</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="lab-benchmark-note">{ADAPTION_BENCHMARK.notes}</div>
        </div>
      </div>
    </div>
  );
};
