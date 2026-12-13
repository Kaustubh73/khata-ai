import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Edit3,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Direction, LedgerEntry, UiLanguage } from '../types/ledger';
import { formatDisplayDate, formatInr } from '../lib/dateUtils';
import { t } from '../lib/i18n';

interface LedgerViewProps {
  entries: LedgerEntry[];
  language: UiLanguage;
  editingEntry: LedgerEntry | null;
  onStartEdit: (entry: LedgerEntry) => void;
  onCancelEdit: () => void;
  onSaveEdit: (updated: LedgerEntry) => void;
  onDeleteEntry: (id: string) => void;
  onOpenCustomer: (customerId: string) => void;
  onExportCsv: () => void;
}

export const LedgerView: React.FC<LedgerViewProps> = ({
  entries,
  language,
  editingEntry,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onDeleteEntry,
  onOpenCustomer,
  onExportCsv,
}) => {
  const [query, setQuery] = useState('');
  const [dirFilter, setDirFilter] = useState<'all' | Direction>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...entries]
      .filter((e) => {
        if (dirFilter !== 'all' && e.direction !== dirFilter) return false;
        if (!q) return true;
        return (
          e.customerName.toLowerCase().includes(q) ||
          (e.item || '').toLowerCase().includes(q) ||
          e.rawText.toLowerCase().includes(q) ||
          e.date.includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [entries, dirFilter, query]);

  return (
    <div>
      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            type="search"
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search customer, item, date, or raw Hinglish text..."
          />
        </div>

        <div className="filter-pills">
          <button
            type="button"
            className={`pill-btn ${dirFilter === 'all' ? 'active' : ''}`}
            onClick={() => setDirFilter('all')}
          >
            All ({entries.length})
          </button>
          <button
            type="button"
            className={`pill-btn ${dirFilter === 'credit_given' ? 'active' : ''}`}
            onClick={() => setDirFilter('credit_given')}
          >
            {t(language, 'creditGiven')}
          </button>
          <button
            type="button"
            className={`pill-btn ${dirFilter === 'payment_received' ? 'active' : ''}`}
            onClick={() => setDirFilter('payment_received')}
          >
            {t(language, 'paymentReceived')}
          </button>
        </div>

        <button type="button" className="btn btn-sm" onClick={onExportCsv}>
          <Download size={15} /> {t(language, 'exportCsv')}
        </button>
      </div>

      <div className="list-stack">
        {filtered.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
            No entries found.
          </div>
        ) : (
          filtered.map((entry) => (
            <div key={entry.id} className="entry-row" style={{ background: 'var(--bg-surface)' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => onOpenCustomer(entry.customerId)}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      padding: 0,
                      fontWeight: 700,
                      fontSize: 14.5,
                      cursor: 'pointer',
                    }}
                  >
                    {entry.customerName}
                  </button>
                  <span
                    className={`dir-badge ${
                      entry.direction === 'credit_given' ? 'credit' : 'payment'
                    }`}
                    style={{ fontSize: 11, padding: '2px 8px' }}
                  >
                    {entry.direction === 'credit_given' ? (
                      <>
                        <ArrowUpRight size={12} /> Udhaar
                      </>
                    ) : (
                      <>
                        <ArrowDownLeft size={12} /> Jama
                      </>
                    )}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {formatDisplayDate(entry.date, language)}
                  </span>
                  <span className="signal-tag" style={{ fontSize: 10 }}>
                    {entry.source}
                  </span>
                </div>
                {entry.item && (
                  <div style={{ fontSize: 13, fontWeight: 600, marginTop: 4 }}>{entry.item}</div>
                )}
                {entry.rawText && <div className="entry-raw">“{entry.rawText}”</div>}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div
                  className="tabular"
                  style={{
                    fontSize: 16,
                    fontWeight: 800,
                    color: entry.direction === 'credit_given' ? 'var(--credit)' : 'var(--payment)',
                    marginRight: 4,
                  }}
                >
                  {entry.direction === 'credit_given' ? '+' : '−'}
                  {formatInr(entry.amount)}
                </div>

                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  onClick={() => onStartEdit(entry)}
                  title={t(language, 'edit')}
                  aria-label="Edit entry"
                >
                  <Edit3 size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-icon btn-sm btn-danger"
                  onClick={() => onDeleteEntry(entry.id)}
                  title={t(language, 'delete')}
                  aria-label="Delete entry"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Edit Entry Modal */}
      {editingEntry && (
        <EditEntryModal
          entry={editingEntry}
          language={language}
          onClose={onCancelEdit}
          onSave={onSaveEdit}
        />
      )}
    </div>
  );
};

interface EditEntryModalProps {
  entry: LedgerEntry;
  language: UiLanguage;
  onClose: () => void;
  onSave: (updated: LedgerEntry) => void;
}

export const EditEntryModal: React.FC<EditEntryModalProps> = ({
  entry,
  language,
  onClose,
  onSave,
}) => {
  const [customerName, setCustomerName] = useState(entry.customerName);
  const [amount, setAmount] = useState(String(entry.amount));
  const [direction, setDirection] = useState<Direction>(entry.direction);
  const [item, setItem] = useState(entry.item || '');
  const [date, setDate] = useState(entry.date);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amtNum = Number(amount);
    if (!customerName.trim() || !Number.isFinite(amtNum) || amtNum <= 0) return;
    onSave({
      ...entry,
      customerName: customerName.trim(),
      amount: Math.round(amtNum * 100) / 100,
      direction,
      item: item.trim() || undefined,
      date,
    });
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Edit Ledger Entry"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-header">
          <h3 style={{ margin: 0, fontSize: 17 }}>Edit Entry</h3>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label className="form-label">Customer Name</label>
              <input
                className="form-input"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Amount (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                className="form-input"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Direction</label>
              <select
                className="form-select"
                value={direction}
                onChange={(e) => setDirection(e.target.value as Direction)}
              >
                <option value="credit_given">{t(language, 'creditGiven')}</option>
                <option value="payment_received">{t(language, 'paymentReceived')}</option>
              </select>
            </div>

            <div className="form-field">
              <label className="form-label">Date</label>
              <input
                type="date"
                className="form-input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div className="form-field full">
              <label className="form-label">Item / Description</label>
              <input
                className="form-input"
                value={item}
                onChange={(e) => setItem(e.target.value)}
                placeholder="e.g. 3 kilo chawal"
              />
            </div>
          </div>

          <div style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn" onClick={onClose}>
              {t(language, 'cancel')}
            </button>
            <button type="submit" className="btn btn-primary">
              {t(language, 'save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
