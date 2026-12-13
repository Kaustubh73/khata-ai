import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Phone,
  QrCode,
  RotateCcw,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CustomerSummary,
  ReminderLanguage,
  ReminderTone,
  ShopSettings,
  UiLanguage,
} from '../types/ledger';
import {
  buildReminderMessage,
  buildWhatsAppLink,
  REMINDER_LANGUAGES,
} from '../lib/reminders';
import { buildUpiUri, generateQrSvg } from '../lib/upiQr';
import { refineReminderWithAdaption } from '../lib/llmAssist';
import { isAdaptionConfigured } from '../lib/adaptionConfig';
import { formatInr } from '../lib/dateUtils';
import { t } from '../lib/i18n';

interface ReminderModalProps {
  summary: CustomerSummary;
  settings: ShopSettings;
  proxyUrlOverride: string;
  language: UiLanguage;
  onClose: () => void;
  onUpdatePhone: (customerId: string, phone: string) => void;
  onOpenSettings: () => void;
}

function slugifyFile(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'customer'
  );
}

export const ReminderModal: React.FC<ReminderModalProps> = ({
  summary,
  settings,
  proxyUrlOverride,
  language,
  onClose,
  onUpdatePhone,
  onOpenSettings,
}) => {
  const [remLang, setRemLang] = useState<ReminderLanguage>(
    language === 'hi' ? 'hindi' : 'hinglish'
  );
  const [tone, setTone] = useState<ReminderTone>(
    summary.overdueDays > 30 ? 'final' : summary.overdueDays > 10 ? 'firm' : 'gentle'
  );
  const [phone, setPhone] = useState(summary.customer.phone || '');
  const [copied, setCopied] = useState(false);

  const [polishedMessage, setPolishedMessage] = useState<string | null>(null);
  const [polishLatencyMs, setPolishLatencyMs] = useState<number | null>(null);
  const [polishLoading, setPolishLoading] = useState(false);
  const [polishNote, setPolishNote] = useState<string | null>(null);
  const [downloadNote, setDownloadNote] = useState<string | null>(null);

  const amountDue = Math.max(0, summary.balance);
  const upiIdTrimmed = (settings.upiId || '').trim();
  const shopNameTrimmed = (settings.shopName || 'Kirana Store').trim();
  const adaptionReady = isAdaptionConfigured(proxyUrlOverride);

  const baseMessage = useMemo(
    () =>
      buildReminderMessage({
        customerName: summary.customer.name,
        amount: amountDue,
        shopName: shopNameTrimmed,
        overdueDays: summary.overdueDays,
        upiId: upiIdTrimmed,
        language: remLang,
        tone,
      }),
    [summary.customer.name, amountDue, shopNameTrimmed, upiIdTrimmed, summary.overdueDays, remLang, tone]
  );

  // Reset AI polish when language or tone changes
  useEffect(() => {
    setPolishedMessage(null);
    setPolishLatencyMs(null);
    setPolishNote(null);
  }, [remLang, tone]);

  const activeMessage = polishedMessage ?? baseMessage;
  const waUrl = useMemo(() => buildWhatsAppLink(phone, activeMessage), [phone, activeMessage]);

  const upiUri = useMemo(() => {
    if (!upiIdTrimmed) return '';
    return buildUpiUri({
      upiId: upiIdTrimmed,
      shopName: shopNameTrimmed,
      amount: amountDue,
      note: 'KhataAI Udhaar',
    });
  }, [upiIdTrimmed, shopNameTrimmed, amountDue]);

  const qrSvg = useMemo(() => {
    if (!upiUri) return '';
    return generateQrSvg(upiUri, {
      size: 220,
      margin: 4,
      fg: '#1c1917',
      bg: '#ffffff',
    });
  }, [upiUri]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // fallback ignore
    }
  };

  const handlePolish = async () => {
    setPolishLoading(true);
    setPolishNote(null);
    try {
      const res = await refineReminderWithAdaption({
        text: baseMessage,
        language: remLang,
        tone,
        proxyUrl: proxyUrlOverride,
      });
      if (res.ok && res.message) {
        setPolishedMessage(res.message);
        setPolishLatencyMs(res.latencyMs);
      } else {
        setPolishNote(res.error || 'Could not reach Adaption AI — using offline template.');
      }
    } catch {
      setPolishNote('Adaption AI unavailable — using offline template.');
    } finally {
      setPolishLoading(false);
    }
  };

  const handleDownloadSvg = () => {
    if (!qrSvg) return;
    const blob = new Blob([qrSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `khataai-upi-${slugifyFile(summary.customer.name)}-${Math.round(amountDue)}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDownloadNote('Downloaded SVG QR');
    setTimeout(() => setDownloadNote(null), 1800);
  };

  const handleDownloadPng = () => {
    if (!qrSvg) return;
    const svgBlob = new Blob([qrSvg], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const size = 512;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);
        canvas.toBlob((pngBlob) => {
          URL.revokeObjectURL(svgUrl);
          if (!pngBlob) return;
          const pngUrl = URL.createObjectURL(pngBlob);
          const a = document.createElement('a');
          a.href = pngUrl;
          a.download = `khataai-upi-${slugifyFile(summary.customer.name)}-${Math.round(amountDue)}.png`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(pngUrl);
          setDownloadNote('Downloaded PNG QR');
          setTimeout(() => setDownloadNote(null), 1800);
        }, 'image/png');
      } else {
        URL.revokeObjectURL(svgUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(svgUrl);
      setDownloadNote('PNG export failed — use Download SVG');
    };
    img.src = svgUrl;
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="WhatsApp Reminder Generator"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel wide reminder-modal" data-testid="reminder-modal">
        <div className="modal-header">
          <div style={{ minWidth: 0 }}>
            <h3 style={{ margin: 0, fontSize: 17, display: 'flex', alignItems: 'center', gap: 8 }}>
              <MessageCircle size={19} color="var(--wa-green)" />
              {t(language, 'remindWhatsApp')}
            </h3>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
              {summary.customer.name} • Outstanding:{' '}
              <strong className="tabular" style={{ color: 'var(--credit)' }}>
                {formatInr(amountDue)}
              </strong>{' '}
              {summary.overdueDays > 0 ? `(${summary.overdueDays} days overdue)` : ''}
            </div>
          </div>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {/* Phone Number Field */}
        <div className="form-field" style={{ marginBottom: 14 }}>
          <label className="form-label" htmlFor="wa-phone-input">
            Customer WhatsApp Number (10-digit Indian mobile)
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
              <Phone
                size={15}
                style={{
                  position: 'absolute',
                  left: 11,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                id="wa-phone-input"
                type="tel"
                className="form-input"
                style={{ width: '100%', paddingLeft: 34 }}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onBlur={() => {
                  if (phone.trim() !== (summary.customer.phone || '')) {
                    onUpdatePhone(summary.customer.id, phone.trim());
                  }
                }}
                placeholder="9876543210"
              />
            </div>
          </div>
        </div>

        {/* Language Selector (8 Indian languages) */}
        <div className="form-field" style={{ marginBottom: 14 }}>
          <span className="form-label">Language (100% template-based, works offline)</span>
          <div className="filter-pills">
            {REMINDER_LANGUAGES.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`pill-btn ${remLang === opt.id ? 'active' : ''}`}
                onClick={() => setRemLang(opt.id)}
              >
                {opt.nativeLabel}
              </button>
            ))}
          </div>
        </div>

        {/* Tone Selector (3 tones) */}
        <div className="form-field" style={{ marginBottom: 12 }}>
          <span className="form-label">Tone Level</span>
          <div className="tone-grid">
            {(
              [
                { id: 'gentle', title: t(language, 'toneGentle'), desc: 'Polite, friendly nudge' },
                { id: 'firm', title: t(language, 'toneFirm'), desc: 'Clear weekly request' },
                { id: 'final', title: t(language, 'toneFinal'), desc: '2-day final notice' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                className="aging-bucket-btn tone-btn"
                style={{
                  borderColor: tone === item.id ? 'var(--brand)' : undefined,
                  background: tone === item.id ? 'var(--brand-soft)' : undefined,
                }}
                onClick={() => setTone(item.id)}
              >
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>{item.title}</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{item.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Two-column Split: WhatsApp Message + Client-side UPI QR Card */}
        <div className="reminder-split">
          <div className="reminder-msg-col">
            <div className="reminder-col-head">
              <span className="form-label">WhatsApp Message Preview</span>
              {adaptionReady && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {polishedMessage && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setPolishedMessage(null);
                        setPolishLatencyMs(null);
                      }}
                    >
                      <RotateCcw size={13} /> Reset
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm btn-adaption"
                    onClick={() => void handlePolish()}
                    disabled={polishLoading}
                  >
                    {polishLoading ? (
                      <>
                        <Loader2 size={13} className="spin-icon" /> Polishing...
                      </>
                    ) : (
                      <>
                        <Sparkles size={13} /> Polish with Adaption AI
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {polishedMessage && polishLatencyMs !== null && (
              <div className="adaption-badge tabular" style={{ marginBottom: 8 }}>
                ✨ Polished by Adaption AI · {Math.round(polishLatencyMs)} ms
              </div>
            )}

            {polishNote && (
              <div className="adaption-note" style={{ marginBottom: 8 }}>
                {polishNote}
              </div>
            )}

            {/* WhatsApp Chat Bubble Preview */}
            <div className="wa-preview-box" style={{ margin: '0 0 12px' }}>
              <div className="wa-bubble">
                {activeMessage}
                <div className="wa-time">WhatsApp • ✓✓</div>
              </div>
            </div>

            {/* Actions */}
            <div className="reminder-actions-row">
              <button type="button" className="btn" onClick={handleCopy}>
                {copied ? <Check size={16} color="var(--payment)" /> : <Copy size={16} />}
                <span>{copied ? t(language, 'copied') : t(language, 'copyMessage')}</span>
              </button>

              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-wa"
              >
                <ExternalLink size={16} />
                <span>{t(language, 'openWhatsApp')}</span>
              </a>
            </div>
          </div>

          {/* Client-side UPI Payment QR Card */}
          <div className="upi-qr-card" data-testid="upi-qr-card">
            <div className="upi-qr-title">
              <QrCode size={16} color="var(--brand)" />
              <span>Scan & Pay UPI QR</span>
            </div>

            {upiIdTrimmed && qrSvg ? (
              <>
                <div
                  className="upi-qr-frame"
                  aria-label={`UPI QR code for ${shopNameTrimmed}, ${formatInr(amountDue)}`}
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />

                <div className="upi-qr-meta">
                  <div className="upi-qr-shop">{shopNameTrimmed}</div>
                  <div className="upi-qr-id">{upiIdTrimmed}</div>
                  <div className="upi-qr-amount tabular">
                    {amountDue > 0 ? formatInr(amountDue) : 'Any amount'}
                  </div>
                </div>

                <div className="upi-qr-actions">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={handleDownloadSvg}
                  >
                    <Download size={14} /> Download SVG
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={handleDownloadPng}
                  >
                    <ImageIcon size={14} /> Download PNG
                  </button>
                </div>

                {downloadNote && (
                  <div className="upi-qr-feedback">{downloadNote}</div>
                )}

                <div className="upi-qr-footnote">
                  Generated 100% locally in browser · Works with GPay, PhonePe, Paytm & BHIM
                </div>
              </>
            ) : (
              <div className="upi-qr-empty">
                <QrCode size={32} color="var(--text-muted)" />
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>No UPI ID configured</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Add your shop UPI ID in Settings to generate a scannable payment QR for customers.
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={onOpenSettings}
                >
                  <Settings size={14} /> Set UPI ID in Settings
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
