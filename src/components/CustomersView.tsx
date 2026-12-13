import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Edit3,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CustomerSummary,
  Direction,
  LedgerEntry,
  UiLanguage,
} from '../types/ledger';
import { formatDisplayDate, formatInr, todayIso } from '../lib/dateUtils';
import { t } from '../lib/i18n';

export type CustomerFilter = 'all' | 'due' | '0-7' | '8-30' | '30+' | 'settled';

interface CustomersViewProps {
  summaries: CustomerSummary[];
  entries: LedgerEntry[];
  language: UiLanguage;
  activeFilter: CustomerFilter;
  selectedCustomerId: string | null;
  onFilterChange: (f: CustomerFilter) => void;
  onSelectCustomer: (id: string | null) => void;
  onOpenReminder: (summary: CustomerSummary) => void;
  onUpdateCustomer: (id: string, patch: { name?: string; phone?: string; note?: string }) => void;
  onQuickAddForCustomer: (
    customerId: string,
    customerName: string,
    amount: number,
    direction: Direction,
    item: string,
    date: string
  ) => void;
  onEditEntry: (entry: LedgerEntry) => void;
  onDeleteEntry: (entryId: string) => void;
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  summaries,
  entries,
  language,
  activeFilter,
  selectedCustomerId,
  onFilterChange,
  onSelectCustomer,
  onOpenReminder,
  onUpdateCustomer,
  onQuickAddForCustomer,
  onEditEntry,
  onDeleteEntry,
}) => {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'balance' | 'overdue' | 'name'>('balance');

  // Quick-add form inside Customer Detail modal
  const [quickDir, setQuickDir] = useState<Direction | null>(null);
  const [quickAmt, setQuickAmt] = useState('');
  const [quickItem, setQuickItem] = useState('');
  const [quickDate, setQuickDate] = useState(todayIso());

  const [editingMeta, setEditingMeta] = useState(false);
  const [editPhone, setEditPhone] = useState('');
  const [editNote, setEditNote] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return summaries
      .filter((s) => {
        if (activeFilter === 'due' && s.balance <= 0) return false;
        if (activeFilter === 'settled' && s.balance > 0) return false;
        if (
          (activeFilter === '0-7' || activeFilter === '8-30' || activeFilter === '30+') &&
          s.agingBucket !== activeFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          s.customer.name.toLowerCase().includes(q) ||
          (s.customer.phone || '').toLowerCase().includes(q) ||
          (s.customer.note || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'overdue') return b.overdueDays - a.overdueDays || b.balance - a.balance;
        if (sortBy === 'name') return a.customer.name.localeCompare(b.customer.name);
        return b.balance - a.balance;
      });
  }, [summaries, activeFilter, query, sortBy]);

  const selectedSummary = useMemo(
    () => summaries.find((s) => s.customer.id === selectedCustomerId) || null,
    [summaries, selectedCustomerId]
  );

  // Chronological transactions with running balance for the selected customer
  const customerLedgerRows = useMemo(() => {
    if (!selectedSummary) return [];
    const sortedAsc = entries
      .filter((e) => e.customerId === selectedSummary.customer.id)
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));

    let running = 0;
    const withRunning = sortedAsc.map((e) => {
      running += e.direction === 'credit_given' ? e.amount : -e.amount;
      running = Math.round(running * 100) / 100;
      return { entry: e, runningBalance: running };
    });

    return withRunning.reverse();
  }, [entries, selectedSummary]);

  const openDetail = (s: CustomerSummary) => {
    onSelectCustomer(s.customer.id);
    setQuickDir(null);
    setEditingMeta(false);
    setEditPhone(s.customer.phone || '');
    setEditNote(s.customer.note || '');
  };

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSummary || !quickDir) return;
    const amt = Number(quickAmt);
    if (!Number.isFinite(amt) || amt <= 0) return;
    onQuickAddForCustomer(
      selectedSummary.customer.id,
      selectedSummary.customer.name,
      Math.round(amt * 100) / 100,
      quickDir,
      quickItem.trim(),
      quickDate
    );
    setQuickDir(null);
    setQuickAmt('');
    setQuickItem('');
  };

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
            placeholder={t(language, 'searchCustomers')}
            aria-label={t(language, 'searchCustomers')}
          />
        </div>

        <select
          className="form-select"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'balance' | 'overdue' | 'name')}
          aria-label="Sort customers"
        >
          <option value="balance">Sort: Highest Balance</option>
          <option value="overdue">Sort: Oldest Overdue</option>
          <option value="name">Sort: Name (A–Z)</option>
        </select>
      </div>

      <div className="filter-pills" style={{ marginBottom: 16 }}>
        {(
          [
            { id: 'all', label: `All (${summaries.length})` },
            { id: 'due', label: 'Due > ₹0' },
            { id: '30+', label: '30+ days' },
            { id: '8-30', label: '8–30 days' },
            { id: '0-7', label: '0–7 days' },
            { id: 'settled', label: 'Settled' },
          ] as const
        ).map((pill) => (
          <button
            key={pill.id}
            type="button"
            className={`pill-btn ${activeFilter === pill.id ? 'active' : ''}`}
            onClick={() => onFilterChange(pill.id)}
          >
            {pill.label}
          </button>
        ))}
      </div>

      <div className="list-stack">
        {filtered.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 32 }}>
            No customers match this filter.
          </div>
        ) : (
          filtered.map((s) => (
            <div key={s.customer.id} className="debtor-row" style={{ background: 'var(--bg-surface)' }}>
              <div
                className="debtor-info"
                role="button"
                tabIndex={0}
                onClick={() => openDetail(s)}
                onKeyDown={(e) => e.key === 'Enter' && openDetail(s)}
              >
                <div className="debtor-name">
                  <span>{s.customer.name}</span>
                  {s.balance > 0 ? (
                    <span
                      className={`aging-pill ${
                        s.agingBucket === '30+'
                          ? 'b-30p'
                          : s.agingBucket === '8-30'
                            ? 'b-8-30'
                            : 'b-0-7'
                      }`}
                    >
                      {s.overdueDays}d overdue
                    </span>
                  ) : (
                    <span className="aging-pill b-settled">
                      {s.balance < 0 ? t(language, 'advance') : t(language, 'settled')}
                    </span>
                  )}
                </div>
                <div className="debtor-meta">
                  {s.customer.phone ? `+91 ${s.customer.phone}` : 'No phone'}
                  {s.customer.note ? ` • ${s.customer.note}` : ''}
                  {s.lastActivityDate ? ` • Last: ${formatDisplayDate(s.lastActivityDate, language)}` : ''}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ textAlign: 'right' }}>
                  <div
                    className="tabular"
                    style={{
                      fontSize: 16.5,
                      fontWeight: 800,
                      color:
                        s.balance > 0
                          ? 'var(--credit)'
                          : s.balance < 0
                            ? 'var(--payment)'
                            : 'var(--text-muted)',
                    }}
                  >
                    {formatInr(Math.abs(s.balance))}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {s.balance > 0 ? 'Baaki' : s.balance < 0 ? 'Advance' : 'Clear'}
                  </div>
                </div>

                {s.balance > 0 && (
                  <button
                    type="button"
                    className="btn btn-wa btn-sm"
                    onClick={() => onOpenReminder(s)}
                    title={t(language, 'remindWhatsApp')}
                  >
                    <MessageCircle size={15} />
                    <span>Remind</span>
                  </button>
                )}

                <button type="button" className="btn btn-sm" onClick={() => openDetail(s)}>
                  Khata
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Customer Detail Modal */}
      {selectedSummary && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedSummary.customer.name} Khata`}
          onClick={(e) => {
            if (e.target === e.currentTarget) onSelectCustomer(null);
          }}
        >
          <div className="modal-panel wide">
            <div className="modal-header">
              <div>
                <h2 style={{ margin: 0, fontSize: 19 }}>{selectedSummary.customer.name}</h2>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
                  {selectedSummary.customer.phone ? (
                    <span>
                      <Phone size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                      +91 {selectedSummary.customer.phone}
                    </span>
                  ) : (
                    'No phone number saved'
                  )}
                  {selectedSummary.customer.note ? ` • ${selectedSummary.customer.note}` : ''}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setEditPhone(selectedSummary.customer.phone || '');
                    setEditNote(selectedSummary.customer.note || '');
                    setEditingMeta((v) => !v);
                  }}
                >
                  <Edit3 size={14} /> Edit Info
                </button>
                <button
                  type="button"
                  className="btn btn-icon"
                  onClick={() => onSelectCustomer(null)}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {editingMeta && (
              <div
                style={{
                  padding: 12,
                  borderRadius: 10,
                  background: 'var(--bg-surface-alt)',
                  marginBottom: 14,
                }}
              >
                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label">Phone (WhatsApp)</label>
                    <input
                      className="form-input"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      placeholder="9876543210"
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label">Note / Address</label>
                    <input
                      className="form-input"
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                      placeholder="e.g. Lane 3, near temple"
                    />
                  </div>
                </div>
                <div style={{ marginTop: 10, display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-sm" onClick={() => setEditingMeta(false)}>
                    {t(language, 'cancel')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      onUpdateCustomer(selectedSummary.customer.id, {
                        phone: editPhone.trim(),
                        note: editNote.trim(),
                      });
                      setEditingMeta(false);
                    }}
                  >
                    {t(language, 'save')}
                  </button>
                </div>
              </div>
            )}

            {/* Balance Strip */}
            <div className="aging-grid" style={{ marginBottom: 14 }}>
              <div className="kpi-card" style={{ padding: 12 }}>
                <div className="kpi-label">Net Balance</div>
                <div
                  className="tabular"
                  style={{
                    fontSize: 21,
                    fontWeight: 800,
                    color: selectedSummary.balance > 0 ? 'var(--credit)' : 'var(--payment)',
                  }}
                >
                  {formatInr(Math.abs(selectedSummary.balance))}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  {selectedSummary.balance > 0
                    ? `Due (${selectedSummary.overdueDays}d oldest unpaid)`
                    : selectedSummary.balance < 0
                      ? 'Customer advance'
                      : 'Settled'}
                </div>
              </div>
              <div className="kpi-card" style={{ padding: 12 }}>
                <div className="kpi-label">Total Udhaar Given</div>
                <div className="tabular" style={{ fontSize: 19, fontWeight: 700 }}>
                  {formatInr(selectedSummary.totalCredit)}
                </div>
              </div>
              <div className="kpi-card" style={{ padding: 12 }}>
                <div className="kpi-label">Total Paid (Jama)</div>
                <div className="tabular" style={{ fontSize: 19, fontWeight: 700, color: 'var(--payment)' }}>
                  {formatInr(selectedSummary.totalPaid)}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
              <button
                type="button"
                className="btn btn-credit btn-sm"
                onClick={() => {
                  setQuickDir('credit_given');
                  setQuickDate(todayIso());
                }}
              >
                <Plus size={15} /> Add Udhaar
              </button>
              <button
                type="button"
                className="btn btn-payment btn-sm"
                onClick={() => {
                  setQuickDir('payment_received');
                  setQuickDate(todayIso());
                }}
              >
                <Plus size={15} /> Record Payment
              </button>
              {selectedSummary.balance > 0 && (
                <button
                  type="button"
                  className="btn btn-wa btn-sm"
                  onClick={() => onOpenReminder(selectedSummary)}
                >
                  <MessageCircle size={15} /> {t(language, 'remindWhatsApp')}
                </button>
              )}
            </div>

            {/* Inline Quick-Add Form */}
            {quickDir && (
              <form
                onSubmit={handleQuickAddSubmit}
                style={{
                  padding: 12,
                  borderRadius: 10,
                  background: 'var(--bg-surface-alt)',
                  marginBottom: 14,
                  border: '1px solid var(--border-strong)',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 10 }}>
                  {quickDir === 'credit_given' ? 'Add Udhaar (Credit Given)' : 'Record Payment (Jama)'}
                </div>
                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label">Amount (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      required
                      className="form-input"
                      value={quickAmt}
                      onChange={(e) => setQuickAmt(e.target.value)}
                      placeholder="e.g. 250"
                      autoFocus
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label">Date</label>
                    <input
                      type="date"
                      className="form-input"
                      value={quickDate}
                      onChange={(e) => setQuickDate(e.target.value)}
                    />
                  </div>
                  <div className="form-field full">
                    <label className="form-label">Item / Note (optional)</label>
                    <input
                      type="text"
                      className="form-input"
                      value={quickItem}
                      onChange={(e) => setQuickItem(e.target.value)}
                      placeholder="e.g. 2kg atta, UPI cash"
                    />
                  </div>
                </div>
                <div style={{ marginTop: 10, display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-sm" onClick={() => setQuickDir(null)}>
                    {t(language, 'cancel')}
                  </button>
                  <button type="submit" className="btn btn-primary btn-sm">
                    {t(language, 'save')}
                  </button>
                </div>
              </form>
            )}

            {/* Ledger History with Running Balance */}
            <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 8 }}>
              Transaction History ({customerLedgerRows.length})
            </div>
            <div className="list-stack">
              {customerLedgerRows.map(({ entry, runningBalance }) => (
                <div key={entry.id} className="entry-row">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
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
                      <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
                        {formatDisplayDate(entry.date, language)}
                      </span>
                      {entry.item && (
                        <span style={{ fontSize: 13, fontWeight: 600 }}>• {entry.item}</span>
                      )}
                    </div>
                    {entry.rawText && <div className="entry-raw">“{entry.rawText}”</div>}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ textAlign: 'right' }}>
                      <div
                        className="tabular"
                        style={{
                          fontWeight: 800,
                          fontSize: 15,
                          color:
                            entry.direction === 'credit_given'
                              ? 'var(--credit)'
                              : 'var(--payment)',
                        }}
                      >
                        {entry.direction === 'credit_given' ? '+' : '−'}
                        {formatInr(entry.amount)}
                      </div>
                      <div className="tabular" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        Bal: {formatInr(runningBalance)}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-icon btn-sm"
                      onClick={() => onEditEntry(entry)}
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
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
