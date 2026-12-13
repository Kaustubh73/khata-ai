import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Database,
  FlaskConical,
  MessageCircle,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  CustomerSummary,
  DashboardMetrics,
  LedgerEntry,
  UiLanguage,
} from '../types/ledger';
import { formatDisplayDate, formatInr } from '../lib/dateUtils';
import { t } from '../lib/i18n';

interface DashboardViewProps {
  metrics: DashboardMetrics;
  recentEntries: LedgerEntry[];
  language: UiLanguage;
  onOpenCustomer: (customerId: string) => void;
  onOpenReminder: (summary: CustomerSummary) => void;
  onFilterAging: (bucket: '0-7' | '8-30' | '30+') => void;
  onLoadDemo: () => void;
  onViewAllEntries: () => void;
  onOpenParserLab?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  metrics,
  recentEntries,
  language,
  onOpenCustomer,
  onOpenReminder,
  onFilterAging,
  onLoadDemo,
  onViewAllEntries,
  onOpenParserLab,
}) => {
  if (metrics.entryCount === 0) {
    return (
      <div className="empty-state">
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 16,
            background: 'var(--brand-soft)',
            color: 'var(--brand)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 14,
          }}
        >
          <Wallet size={28} />
        </div>
        <h2 style={{ margin: '0 0 8px', fontSize: 20 }}>{t(language, 'noDataTitle')}</h2>
        <p style={{ margin: '0 auto 18px', maxWidth: 460, color: 'var(--text-secondary)', fontSize: 14 }}>
          {t(language, 'noDataDesc')}
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
          <button type="button" className="btn btn-primary" onClick={onLoadDemo}>
            <Database size={17} />
            {t(language, 'loadDemo')}
          </button>
          {onOpenParserLab && (
            <button type="button" className="btn btn-lab" onClick={onOpenParserLab}>
              <FlaskConical size={16} />
              Open Parser Lab
            </button>
          )}
        </div>
      </div>
    );
  }

  const agingTotal =
    metrics.aging['0-7'].amount + metrics.aging['8-30'].amount + metrics.aging['30+'].amount;
  const pct = (val: number) => (agingTotal > 0 ? Math.max(val > 0 ? 4 : 0, (val / agingTotal) * 100) : 0);

  return (
    <div>
      {/* 4 KPI Summary Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>{t(language, 'totalOutstanding')}</span>
            <Wallet size={16} color="var(--credit)" />
          </div>
          <div className="kpi-value credit tabular">{formatInr(metrics.totalOutstanding)}</div>
          <div className="kpi-sub">
            {metrics.activeDebtorsCount} / {metrics.customerCount} customers with dues
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>{t(language, 'collectedThisWeek')}</span>
            <TrendingUp size={16} color="var(--payment)" />
          </div>
          <div className="kpi-value payment tabular">{formatInr(metrics.collectedThisWeek)}</div>
          <div className="kpi-sub">
            All-time collected: <span className="tabular">{formatInr(metrics.totalCollectedAllTime)}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>{t(language, 'creditThisWeek')}</span>
            <TrendingDown size={16} color="var(--brand)" />
          </div>
          <div className="kpi-value brand tabular">{formatInr(metrics.creditThisWeek)}</div>
          <div className="kpi-sub">
            {metrics.entryCount} total ledger entries
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>{t(language, 'todayActivity')}</span>
            <Clock size={16} color="var(--text-muted)" />
          </div>
          <div className="kpi-today-split">
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>UDHAAR</div>
              <div className="tabular" style={{ fontSize: 18, fontWeight: 800, color: 'var(--credit)' }}>
                {formatInr(metrics.creditToday)}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>JAMA</div>
              <div className="tabular" style={{ fontSize: 18, fontWeight: 800, color: 'var(--payment)' }}>
                {formatInr(metrics.collectedToday)}
              </div>
            </div>
          </div>
          <div className="kpi-sub">
            Net today:{' '}
            <strong className="tabular">
              {formatInr(metrics.collectedToday - metrics.creditToday)}
            </strong>
          </div>
        </div>
      </div>

      {/* FIFO Aging Buckets */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <Clock size={17} color="var(--brand)" />
            {t(language, 'agingTitle')}
          </h3>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Tap a bucket to inspect customers
          </span>
        </div>

        <div className="aging-bar" role="img" aria-label="Aging distribution bar">
          <div className="aging-seg-07" style={{ width: `${pct(metrics.aging['0-7'].amount)}%` }} />
          <div className="aging-seg-830" style={{ width: `${pct(metrics.aging['8-30'].amount)}%` }} />
          <div className="aging-seg-30p" style={{ width: `${pct(metrics.aging['30+'].amount)}%` }} />
        </div>

        <div className="aging-grid">
          <button type="button" className="aging-bucket-btn" onClick={() => onFilterAging('0-7')}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
              <span className="aging-dot" style={{ background: '#10b981' }} />
              {t(language, 'bucket07')}
            </div>
            <div className="tabular" style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>
              {formatInr(metrics.aging['0-7'].amount)}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {metrics.aging['0-7'].count} {metrics.aging['0-7'].count === 1 ? 'customer' : 'customers'}
            </div>
          </button>

          <button type="button" className="aging-bucket-btn" onClick={() => onFilterAging('8-30')}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
              <span className="aging-dot" style={{ background: '#f59e0b' }} />
              {t(language, 'bucket830')}
            </div>
            <div className="tabular" style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>
              {formatInr(metrics.aging['8-30'].amount)}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {metrics.aging['8-30'].count} customers
            </div>
          </button>

          <button type="button" className="aging-bucket-btn" onClick={() => onFilterAging('30+')}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
              <span className="aging-dot" style={{ background: '#e11d48' }} />
              {t(language, 'bucket30p')}
            </div>
            <div className="tabular" style={{ fontSize: 20, fontWeight: 800, marginTop: 4, color: 'var(--credit)' }}>
              {formatInr(metrics.aging['30+'].amount)}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {metrics.aging['30+'].count} customers — priority follow-up
            </div>
          </button>
        </div>
      </div>

      {/* Split Panel: Top Debtors + Recent Entries */}
      <div className="dash-split">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <Users size={17} color="var(--credit)" />
              {t(language, 'topDebtors')}
            </h3>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>By net balance</span>
          </div>

          <div className="list-stack">
            {metrics.topDebtors.map((d) => (
              <div key={d.customer.id} className="debtor-row">
                <div
                  className="debtor-info"
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenCustomer(d.customer.id)}
                  onKeyDown={(e) => e.key === 'Enter' && onOpenCustomer(d.customer.id)}
                >
                  <div className="debtor-name">
                    <span>{d.customer.name}</span>
                    <span
                      className={`aging-pill ${
                        d.agingBucket === '30+'
                          ? 'b-30p'
                          : d.agingBucket === '8-30'
                            ? 'b-8-30'
                            : 'b-0-7'
                      }`}
                    >
                      {d.overdueDays}d overdue
                    </span>
                  </div>
                  <div className="debtor-meta">
                    {d.customer.phone ? `+91 ${d.customer.phone}` : 'No phone'} • {d.entryCount}{' '}
                    entries
                  </div>
                </div>

                <div className="debtor-actions">
                  <div className="tabular" style={{ fontSize: 16, fontWeight: 800, color: 'var(--credit)' }}>
                    {formatInr(d.balance)}
                  </div>
                  <button
                    type="button"
                    className="btn btn-wa btn-sm"
                    onClick={() => onOpenReminder(d)}
                    title={t(language, 'remindWhatsApp')}
                    aria-label={`Send WhatsApp reminder to ${d.customer.name}`}
                  >
                    <MessageCircle size={15} />
                    <span>Remind</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">{t(language, 'recentEntries')}</h3>
            <button type="button" className="btn btn-sm" onClick={onViewAllEntries}>
              View all ({metrics.entryCount})
            </button>
          </div>

          <div className="list-stack">
            {recentEntries.slice(0, 6).map((entry) => (
              <div key={entry.id} className="entry-row">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => onOpenCustomer(entry.customerId)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        padding: 0,
                        fontWeight: 700,
                        fontSize: 14,
                        cursor: 'pointer',
                        textDecoration: 'underline',
                        textDecorationColor: 'var(--border-strong)',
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
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                    {entry.item ? `${entry.item} • ` : ''}
                    {formatDisplayDate(entry.date, language)}
                  </div>
                  {entry.rawText && <div className="entry-raw">“{entry.rawText}”</div>}
                </div>

                <div
                  className="tabular"
                  style={{
                    fontSize: 15.5,
                    fontWeight: 800,
                    color: entry.direction === 'credit_given' ? 'var(--credit)' : 'var(--payment)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {entry.direction === 'credit_given' ? '+' : '−'}
                  {formatInr(entry.amount)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Parser Lab Hook Card */}
      {onOpenParserLab && (
        <div className="card lab-hook-card" style={{ marginTop: 18 }}>
          <div style={{ minWidth: 0 }}>
            <div className="card-title" style={{ marginBottom: 4 }}>
              <FlaskConical size={17} color="var(--brand)" />
              <span>Parser Lab · Offline Rules vs ✨ Adaption AI</span>
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Test Hinglish typos, Devanagari, Marathi, Tamil, Kannada & spoken fractions side-by-side and inspect live latency.
            </div>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={onOpenParserLab}>
            <FlaskConical size={15} />
            <span>Open Parser Lab</span>
          </button>
        </div>
      )}
    </div>
  );
};
