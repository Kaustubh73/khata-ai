import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Database,
  Globe,
  LayoutDashboard,
  Moon,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import {
  Customer,
  CustomerSummary,
  Direction,
  ExportBundle,
  LedgerEntry,
  LlmConfig,
  ParsedEntryDraft,
  ShopSettings,
  UndoAction,
} from './types/ledger';
import {
  computeDashboardMetrics,
  exportEntriesToCsv,
  generateId,
  normalizeCustomerKey,
  parseImportJson,
} from './lib/ledgerEngine';
import { buildDemoData } from './lib/demoData';
import {
  loadCustomers,
  loadEntries,
  loadLlmConfig,
  loadSettings,
  saveCustomers,
  saveEntries,
  saveLlmConfig,
  saveSettings,
} from './lib/storage';
import { t } from './lib/i18n';
import { QuickEntryBar } from './components/QuickEntryBar';
import { DashboardView } from './components/DashboardView';
import { CustomerFilter, CustomersView } from './components/CustomersView';
import { EditEntryModal, LedgerView } from './components/LedgerView';
import { ReminderModal } from './components/ReminderModal';
import { SettingsView } from './components/SettingsView';

type TabId = 'dashboard' | 'customers' | 'ledger' | 'settings';

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const App: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>(() => loadCustomers());
  const [entries, setEntries] = useState<LedgerEntry[]>(() => loadEntries());
  const [settings, setSettings] = useState<ShopSettings>(() => loadSettings());
  const [llmConfig, setLlmConfig] = useState<LlmConfig>(() => loadLlmConfig());

  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [customerFilter, setCustomerFilter] = useState<CustomerFilter>('all');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [reminderTarget, setReminderTarget] = useState<CustomerSummary | null>(null);
  const [editingEntry, setEditingEntry] = useState<LedgerEntry | null>(null);
  const [undoStack, setUndoStack] = useState<UndoAction[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  // Sync theme to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
  }, [settings.theme]);

  // Persist to localStorage
  useEffect(() => saveCustomers(customers), [customers]);
  useEffect(() => saveEntries(entries), [entries]);
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveLlmConfig(llmConfig), [llmConfig]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const pushUndo = useCallback(
    (label: string) => {
      setUndoStack((prev) => [
        {
          id: generateId('undo'),
          label,
          previousEntries: entries,
          previousCustomers: customers,
        },
        ...prev.slice(0, 14),
      ]);
    },
    [entries, customers]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const [latest, ...rest] = prev;
      setEntries(latest.previousEntries);
      setCustomers(latest.previousCustomers);
      setToast(`Undid: ${latest.label}`);
      return rest;
    });
  }, []);

  const { summaries, metrics } = useMemo(
    () => computeDashboardMetrics(customers, entries),
    [customers, entries]
  );

  const knownCustomerNames = useMemo(() => customers.map((c) => c.name), [customers]);

  const recentEntries = useMemo(
    () =>
      [...entries].sort(
        (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
      ),
    [entries]
  );

  const ensureCustomer = useCallback(
    (name: string): { customer: Customer; nextCustomers: Customer[] } => {
      const key = normalizeCustomerKey(name);
      const existing = customers.find((c) => normalizeCustomerKey(c.name) === key);
      if (existing) return { customer: existing, nextCustomers: customers };

      const created: Customer = {
        id: generateId('cust'),
        name: name.trim(),
        createdAt: new Date().toISOString(),
      };
      return { customer: created, nextCustomers: [...customers, created] };
    },
    [customers]
  );

  const handleSaveParsedDraft = useCallback(
    (draft: ParsedEntryDraft, rawText: string, source: 'rule' | 'llm') => {
      pushUndo(`Add ₹${draft.amount} (${draft.customerName})`);
      const { customer, nextCustomers } = ensureCustomer(draft.customerName);
      const newEntry: LedgerEntry = {
        id: generateId('ent'),
        customerId: customer.id,
        customerName: customer.name,
        amount: draft.amount,
        direction: draft.direction,
        item: draft.item,
        date: draft.date,
        rawText,
        source,
        confidence: draft.confidence,
        signals: draft.matchedSignals,
        createdAt: new Date().toISOString(),
      };
      setCustomers(nextCustomers);
      setEntries((prev) => [newEntry, ...prev]);
      showToast(`Added ${customer.name} • ₹${draft.amount}`);
    },
    [ensureCustomer, pushUndo, showToast]
  );

  const handleQuickAddForCustomer = useCallback(
    (
      customerId: string,
      customerName: string,
      amount: number,
      direction: Direction,
      item: string,
      date: string
    ) => {
      pushUndo(`Add ₹${amount} (${customerName})`);
      const newEntry: LedgerEntry = {
        id: generateId('ent'),
        customerId,
        customerName,
        amount,
        direction,
        item: item || undefined,
        date,
        rawText: `${customerName} ${amount} ${direction === 'credit_given' ? 'udhaar' : 'jama'}${item ? ` (${item})` : ''}`,
        source: 'manual',
        confidence: 1,
        createdAt: new Date().toISOString(),
      };
      setEntries((prev) => [newEntry, ...prev]);
      showToast(`Saved ₹${amount} for ${customerName}`);
    },
    [pushUndo, showToast]
  );

  const handleSaveEditedEntry = useCallback(
    (updated: LedgerEntry) => {
      pushUndo(`Edit entry (${updated.customerName})`);
      const { customer, nextCustomers } = ensureCustomer(updated.customerName);
      setCustomers(nextCustomers);
      setEntries((prev) =>
        prev.map((e) =>
          e.id === updated.id
            ? { ...updated, customerId: customer.id, customerName: customer.name }
            : e
        )
      );
      setEditingEntry(null);
      showToast('Entry updated');
    },
    [ensureCustomer, pushUndo, showToast]
  );

  const handleDeleteEntry = useCallback(
    (entryId: string) => {
      const target = entries.find((e) => e.id === entryId);
      if (!target) return;
      pushUndo(`Delete ₹${target.amount} (${target.customerName})`);
      setEntries((prev) => prev.filter((e) => e.id !== entryId));
      showToast(`Deleted entry for ${target.customerName}`);
    },
    [entries, pushUndo, showToast]
  );

  const handleUpdateCustomer = useCallback(
    (id: string, patch: { name?: string; phone?: string; note?: string }) => {
      setCustomers((prev) =>
        prev.map((c) => (c.id === id ? { ...c, ...patch } : c))
      );
      showToast('Customer details updated');
    },
    [showToast]
  );

  const handleLoadDemo = useCallback(() => {
    pushUndo('Load Demo Data');
    const demo = buildDemoData();
    setCustomers(demo.customers);
    setEntries(demo.entries);
    setActiveTab('dashboard');
    showToast(`Loaded demo kirana ledger (${demo.customers.length} customers, ${demo.entries.length} entries)`);
  }, [pushUndo, showToast]);

  const handleClearAll = useCallback(() => {
    pushUndo('Clear Ledger');
    setCustomers([]);
    setEntries([]);
    setSelectedCustomerId(null);
    showToast('Ledger cleared');
  }, [pushUndo, showToast]);

  const handleExportCsv = useCallback(() => {
    const csv = exportEntriesToCsv(entries, customers);
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerDownload(`khataai-ledger-${dateStamp}.csv`, csv, 'text/csv;charset=utf-8;');
    showToast('Exported CSV ledger');
  }, [entries, customers, showToast]);

  const handleExportJson = useCallback(() => {
    const bundle: ExportBundle = {
      version: 1,
      exportedAt: new Date().toISOString(),
      app: 'KhataAI',
      shopSettings: {
        shopName: settings.shopName,
        ownerName: settings.ownerName,
        upiId: settings.upiId,
      },
      customers,
      entries,
    };
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerDownload(
      `khataai-backup-${dateStamp}.json`,
      JSON.stringify(bundle, null, 2),
      'application/json'
    );
    showToast('Exported JSON backup');
  }, [customers, entries, settings, showToast]);

  const handleImportJsonText = useCallback(
    (raw: string): { ok: boolean; message: string } => {
      const parsed = parseImportJson(raw);
      if (!parsed.ok) {
        return { ok: false, message: `Import failed: ${parsed.error}` };
      }
      pushUndo('Import JSON Backup');
      setCustomers(parsed.bundle.customers);
      setEntries(parsed.bundle.entries);
      if (parsed.bundle.shopSettings) {
        setSettings((prev) => ({ ...prev, ...parsed.bundle.shopSettings }));
      }
      const msg = `Imported ${parsed.bundle.customers.length} customers and ${parsed.bundle.entries.length} entries.`;
      showToast(msg);
      return { ok: true, message: msg };
    },
    [pushUndo, showToast]
  );

  const handleOpenCustomer = useCallback((customerId: string) => {
    setSelectedCustomerId(customerId);
    setActiveTab('customers');
  }, []);

  const handleFilterAging = useCallback((bucket: '0-7' | '8-30' | '30+') => {
    setCustomerFilter(bucket);
    setActiveTab('customers');
  }, []);

  const llmReady = llmConfig.enabled && Boolean(llmConfig.apiKey.trim());

  return (
    <div className="app-shell">
      {/* Sticky Top Header */}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-lockup">
            <div className="brand-mark" aria-hidden="true">
              ₹
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="brand-title">
                <span>KhataAI</span>
                <span className={`status-chip ${llmReady ? 'llm' : ''}`}>
                  <ShieldCheck size={12} />
                  {llmReady
                    ? t(settings.language, 'llmActiveBadge')
                    : t(settings.language, 'offlineBadge')}
                </span>
              </div>
              <div className="brand-sub">{t(settings.language, 'appTagline')}</div>
            </div>
          </div>

          <nav className="topbar-nav" aria-label="Main navigation">
            <button
              type="button"
              className={`nav-pill ${activeTab === 'dashboard' ? 'active' : ''}`}
              onClick={() => setActiveTab('dashboard')}
            >
              <LayoutDashboard size={15} /> {t(settings.language, 'tabDashboard')}
            </button>
            <button
              type="button"
              className={`nav-pill ${activeTab === 'customers' ? 'active' : ''}`}
              onClick={() => setActiveTab('customers')}
            >
              <Users size={15} /> {t(settings.language, 'tabCustomers')} ({customers.length})
            </button>
            <button
              type="button"
              className={`nav-pill ${activeTab === 'ledger' ? 'active' : ''}`}
              onClick={() => setActiveTab('ledger')}
            >
              <BookOpen size={15} /> {t(settings.language, 'tabLedger')}
            </button>
            <button
              type="button"
              className={`nav-pill ${activeTab === 'settings' ? 'active' : ''}`}
              onClick={() => setActiveTab('settings')}
            >
              <Settings size={15} /> {t(settings.language, 'tabSettings')}
            </button>
          </nav>

          <div className="topbar-actions">
            {entries.length === 0 && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleLoadDemo}
              >
                <Database size={14} /> Demo Data
              </button>
            )}

            {undoStack.length > 0 && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleUndo}
                title={`Undo: ${undoStack[0].label}`}
              >
                <RotateCcw size={14} /> {t(settings.language, 'undo')}
              </button>
            )}

            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                setSettings((s) => ({ ...s, language: s.language === 'en' ? 'hi' : 'en' }))
              }
              title="Switch UI language (English / हिन्दी)"
              aria-label="Toggle UI Language"
            >
              <Globe size={15} />
              <span>{settings.language === 'en' ? 'हिन्दी' : 'EN'}</span>
            </button>

            <button
              type="button"
              className="btn btn-icon btn-sm"
              onClick={() =>
                setSettings((s) => ({ ...s, theme: s.theme === 'light' ? 'dark' : 'light' }))
              }
              title="Toggle light/dark theme"
              aria-label="Toggle Theme"
            >
              {settings.theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="main-wrap">
        {(activeTab === 'dashboard' || activeTab === 'ledger') && (
          <QuickEntryBar
            knownCustomerNames={knownCustomerNames}
            summaries={summaries}
            metrics={metrics}
            llmConfig={llmConfig}
            language={settings.language}
            onSaveDraft={handleSaveParsedDraft}
            onOpenCustomer={handleOpenCustomer}
          />
        )}

        {activeTab === 'dashboard' && (
          <DashboardView
            metrics={metrics}
            recentEntries={recentEntries}
            language={settings.language}
            onOpenCustomer={handleOpenCustomer}
            onOpenReminder={(summary) => setReminderTarget(summary)}
            onFilterAging={handleFilterAging}
            onLoadDemo={handleLoadDemo}
            onViewAllEntries={() => setActiveTab('ledger')}
          />
        )}

        {activeTab === 'customers' && (
          <CustomersView
            summaries={summaries}
            entries={entries}
            language={settings.language}
            activeFilter={customerFilter}
            selectedCustomerId={selectedCustomerId}
            onFilterChange={setCustomerFilter}
            onSelectCustomer={setSelectedCustomerId}
            onOpenReminder={(summary) => setReminderTarget(summary)}
            onUpdateCustomer={handleUpdateCustomer}
            onQuickAddForCustomer={handleQuickAddForCustomer}
            onEditEntry={(entry) => setEditingEntry(entry)}
            onDeleteEntry={handleDeleteEntry}
          />
        )}

        {activeTab === 'ledger' && (
          <LedgerView
            entries={entries}
            language={settings.language}
            editingEntry={editingEntry}
            onStartEdit={(entry) => setEditingEntry(entry)}
            onCancelEdit={() => setEditingEntry(null)}
            onSaveEdit={handleSaveEditedEntry}
            onDeleteEntry={handleDeleteEntry}
            onOpenCustomer={handleOpenCustomer}
            onExportCsv={handleExportCsv}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            llmConfig={llmConfig}
            language={settings.language}
            onUpdateSettings={setSettings}
            onUpdateLlmConfig={setLlmConfig}
            onExportCsv={handleExportCsv}
            onExportJson={handleExportJson}
            onImportJsonText={handleImportJsonText}
            onLoadDemo={handleLoadDemo}
            onClearAll={handleClearAll}
          />
        )}
      </main>

      {/* Edit Modal when opened from Customer Detail */}
      {editingEntry && activeTab !== 'ledger' && (
        <EditEntryModal
          entry={editingEntry}
          language={settings.language}
          onClose={() => setEditingEntry(null)}
          onSave={handleSaveEditedEntry}
        />
      )}

      {/* WhatsApp Reminder Modal */}
      {reminderTarget && (
        <ReminderModal
          summary={
            summaries.find((s) => s.customer.id === reminderTarget.customer.id) || reminderTarget
          }
          settings={settings}
          language={settings.language}
          onClose={() => setReminderTarget(null)}
          onUpdatePhone={(id, phone) => handleUpdateCustomer(id, { phone })}
        />
      )}

      {/* Toast + Quick Undo Bar */}
      {toast && (
        <div className="toast-bar" role="status" aria-live="polite">
          <span>{toast}</span>
          {undoStack.length > 0 && (
            <button
              type="button"
              onClick={handleUndo}
              style={{
                border: 'none',
                background: 'var(--brand)',
                color: '#fff',
                borderRadius: 999,
                padding: '4px 10px',
                fontWeight: 700,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              Undo
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            style={{
              border: 'none',
              background: 'transparent',
              color: 'inherit',
              cursor: 'pointer',
              display: 'flex',
              padding: 2,
            }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-nav" aria-label="Mobile navigation">
        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => setActiveTab('dashboard')}
        >
          <LayoutDashboard size={19} />
          <span>{t(settings.language, 'tabDashboard')}</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'customers' ? 'active' : ''}`}
          onClick={() => setActiveTab('customers')}
        >
          <Users size={19} />
          <span>{t(settings.language, 'tabCustomers')}</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'ledger' ? 'active' : ''}`}
          onClick={() => setActiveTab('ledger')}
        >
          <BookOpen size={19} />
          <span>{t(settings.language, 'tabLedger')}</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          <Settings size={19} />
          <span>{t(settings.language, 'tabSettings')}</span>
        </button>
      </nav>
    </div>
  );
};

export default App;
