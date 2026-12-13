import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, Phone, X } from 'lucide-react';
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
import { formatInr } from '../lib/dateUtils';
import { t } from '../lib/i18n';

interface ReminderModalProps {
  summary: CustomerSummary;
  settings: ShopSettings;
  language: UiLanguage;
  onClose: () => void;
  onUpdatePhone: (customerId: string, phone: string) => void;
}

export const ReminderModal: React.FC<ReminderModalProps> = ({
  summary,
  settings,
  language,
  onClose,
  onUpdatePhone,
}) => {
  const [remLang, setRemLang] = useState<ReminderLanguage>(
    language === 'hi' ? 'hindi' : 'hinglish'
  );
  const [tone, setTone] = useState<ReminderTone>(
    summary.overdueDays > 30 ? 'final' : summary.overdueDays > 10 ? 'firm' : 'gentle'
  );
  const [phone, setPhone] = useState(summary.customer.phone || '');
  const [copied, setCopied] = useState(false);

  const amountDue = Math.max(0, summary.balance);

  const message = useMemo(
    () =>
      buildReminderMessage({
        customerName: summary.customer.name,
        amount: amountDue,
        shopName: settings.shopName || 'Kirana Store',
        overdueDays: summary.overdueDays,
        upiId: settings.upiId,
        language: remLang,
        tone,
      }),
    [summary.customer.name, amountDue, settings.shopName, settings.upiId, summary.overdueDays, remLang, tone]
  );

  const waUrl = useMemo(() => buildWhatsAppLink(phone, message), [phone, message]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // fallback ignore
    }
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
      <div className="modal-panel">
        <div className="modal-header">
          <div>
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
            <div style={{ position: 'relative', flex: 1 }}>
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
        <div className="form-field" style={{ marginBottom: 8 }}>
          <span className="form-label">Tone Level</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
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
                className="aging-bucket-btn"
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

        {/* WhatsApp Chat Bubble Preview */}
        <div className="wa-preview-box">
          <div className="wa-bubble">
            {message}
            <div className="wa-time">WhatsApp • ✓✓</div>
          </div>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'flex-end' }}>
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
    </div>
  );
};
