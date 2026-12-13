import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Cpu,
  Database,
  Download,
  FileJson,
  FlaskConical,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
  Upload,
} from 'lucide-react';
import { LlmConfig, ShopSettings, UiLanguage } from '../types/ledger';
import {
  ADAPTION_MODEL,
  DEFAULT_ADAPTION_PROXY_URL,
  getEffectiveProxyUrl,
  isAdaptionConfigured,
} from '../lib/adaptionConfig';
import { AdaptionPrefs } from '../lib/storage';
import { t } from '../lib/i18n';

interface SettingsViewProps {
  settings: ShopSettings;
  llmConfig: LlmConfig;
  adaptionPrefs: AdaptionPrefs;
  language: UiLanguage;
  onUpdateSettings: (next: ShopSettings) => void;
  onUpdateLlmConfig: (next: LlmConfig) => void;
  onUpdateAdaptionPrefs: (next: AdaptionPrefs) => void;
  onOpenParserLab: () => void;
  onExportCsv: () => void;
  onExportJson: () => void;
  onImportJsonText: (raw: string) => { ok: boolean; message: string };
  onLoadDemo: () => void;
  onClearAll: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  llmConfig,
  adaptionPrefs,
  language,
  onUpdateSettings,
  onUpdateLlmConfig,
  onUpdateAdaptionPrefs,
  onOpenParserLab,
  onExportCsv,
  onExportJson,
  onImportJsonText,
  onLoadDemo,
  onClearAll,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importStatus, setImportStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [showLegacyByok, setShowLegacyByok] = useState(llmConfig.enabled);

  const adaptionConfigured = isAdaptionConfigured(adaptionPrefs.proxyUrl);
  const effectiveProxyUrl = getEffectiveProxyUrl(adaptionPrefs.proxyUrl);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = onImportJsonText(String(reader.result || ''));
      setImportStatus(result);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="list-stack" style={{ gap: 18 }}>
      {/* Shop Profile & UPI QR */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <Store size={18} color="var(--brand)" />
            Shop Profile & UPI QR Details
          </h3>
          <span className="status-chip" style={{ display: 'inline-flex' }}>
            <QrCode size={12} /> Powers Reminder UPI QR
          </span>
        </div>
        <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
          Your Shop Name and UPI ID automatically populate WhatsApp payment reminders and generate a
          scannable <strong>UPI QR code</strong> right inside every customer’s Reminder dialog (100%
          client-side, zero network calls).
        </p>
        <div className="form-grid">
          <div className="form-field">
            <label className="form-label" htmlFor="shop-name">
              Shop Name (shown in reminders & UPI QR)
            </label>
            <input
              id="shop-name"
              className="form-input"
              value={settings.shopName}
              onChange={(e) => onUpdateSettings({ ...settings, shopName: e.target.value })}
              placeholder="Sharma Kirana Store"
            />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="shop-upi">
              Shop UPI ID (powers scannable Reminder UPI QR)
            </label>
            <input
              id="shop-upi"
              className="form-input"
              value={settings.upiId}
              onChange={(e) => onUpdateSettings({ ...settings, upiId: e.target.value })}
              placeholder="sharmakirana@upi"
            />
          </div>
        </div>
      </div>

      {/* Adaption AI Hybrid Proxy */}
      <div className="card" data-testid="adaption-settings-card">
        <div className="card-header">
          <h3 className="card-title">
            <Sparkles size={18} color="var(--brand)" />
            Adaption AI Hybrid Proxy
          </h3>
          <span className={`adaption-status-pill ${adaptionConfigured ? 'ready' : 'offline'}`}>
            {adaptionConfigured ? 'Proxy Configured' : 'Offline Fallback Only'}
          </span>
        </div>

        <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
          KhataAI always parses locally first in &lt;1 ms. When Hybrid Mode is ON and a sentence is
          ambiguous, misspelled, or regional (Marathi, Tamil, Kannada, slang), KhataAI escalates to
          the <strong>Adaption AI</strong> proxy running <code>{ADAPTION_MODEL}</code> and falls
          back cleanly if offline.
        </p>

        <div className="adaption-settings-meta">
          <div className="adaption-meta-item">
            <span className="adaption-meta-label">Model</span>
            <code className="adaption-meta-code">{ADAPTION_MODEL}</code>
          </div>
          <div className="adaption-meta-item">
            <span className="adaption-meta-label">Default Proxy URL</span>
            <code className="adaption-meta-code">
              {DEFAULT_ADAPTION_PROXY_URL || 'Not set in build env'}
            </code>
          </div>
          <div className="adaption-meta-item">
            <span className="adaption-meta-label">Active Endpoint</span>
            <code className="adaption-meta-code">
              {effectiveProxyUrl || 'None (100% offline mode)'}
            </code>
          </div>
        </div>

        <div className="form-grid" style={{ marginTop: 14 }}>
          <div className="form-field full">
            <label className="form-label" htmlFor="adaption-proxy-url">
              Custom Adaption Proxy URL Override (optional — leave blank to use default)
            </label>
            <div className="proxy-input-row">
              <input
                id="adaption-proxy-url"
                type="url"
                className="form-input"
                style={{ flex: 1, minWidth: 0 }}
                value={adaptionPrefs.proxyUrl}
                onChange={(e) => {
                  const nextUrl = e.target.value;
                  onUpdateAdaptionPrefs({
                    proxyUrl: nextUrl,
                    hybridEnabled:
                      adaptionPrefs.hybridEnabled || isAdaptionConfigured(nextUrl),
                  });
                }}
                placeholder={
                  DEFAULT_ADAPTION_PROXY_URL || 'https://your-adaption-proxy.example.workers.dev'
                }
              />
              {adaptionPrefs.proxyUrl && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() =>
                    onUpdateAdaptionPrefs({
                      ...adaptionPrefs,
                      proxyUrl: '',
                    })
                  }
                >
                  <RotateCcw size={14} /> Reset
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="adaption-settings-footer">
          <label className="hybrid-checkbox-label">
            <input
              type="checkbox"
              checked={adaptionPrefs.hybridEnabled}
              onChange={(e) =>
                onUpdateAdaptionPrefs({
                  ...adaptionPrefs,
                  hybridEnabled: e.target.checked,
                })
              }
              style={{ width: 18, height: 18 }}
            />
            <span>Enable ⚡ Offline + ✨ Adaption AI Hybrid Mode</span>
          </label>

          <button type="button" className="btn btn-sm btn-lab" onClick={onOpenParserLab}>
            <FlaskConical size={14} /> Open Parser Lab
          </button>
        </div>

        <div
          style={{
            marginTop: 12,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 12.5,
            color: 'var(--payment)',
            fontWeight: 600,
          }}
        >
          <ShieldCheck size={16} style={{ flexShrink: 0 }} />
          <span>
            No API key is required or stored in the browser — credentials stay strictly server-side
            on the proxy.
          </span>
        </div>
      </div>

      {/* Data Backup, Export & Demo Data */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <Database size={18} color="var(--payment)" />
            Data Export, Backup & Demo Dataset
          </h3>
        </div>
        <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
          {t(language, 'privacyNote')}
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button type="button" className="btn" onClick={onExportCsv}>
            <Download size={16} /> {t(language, 'exportCsv')}
          </button>

          <button type="button" className="btn" onClick={onExportJson}>
            <FileJson size={16} /> {t(language, 'exportJson')}
          </button>

          <button
            type="button"
            className="btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={16} /> {t(language, 'importJson')}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />

          <button type="button" className="btn btn-primary" onClick={onLoadDemo}>
            <Database size={16} /> {t(language, 'loadDemo')}
          </button>

          {!confirmClear ? (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 size={16} /> {t(language, 'clearAll')}
            </button>
          ) : (
            <div style={{ display: 'inline-flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-credit"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                }}
              >
                Confirm Reset
              </button>
              <button type="button" className="btn" onClick={() => setConfirmClear(false)}>
                Cancel
              </button>
            </div>
          )}
        </div>

        {importStatus && (
          <div
            style={{
              marginTop: 12,
              padding: '9px 12px',
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 600,
              background: importStatus.ok ? 'var(--payment-soft)' : 'var(--credit-soft)',
              color: importStatus.ok ? 'var(--payment)' : 'var(--credit)',
            }}
          >
            {importStatus.message}
          </div>
        )}
      </div>

      {/* Legacy Optional BYO-Key LLM Fallback (Collapsible / Secondary) */}
      <div className="card legacy-byok-card">
        <button
          type="button"
          className="legacy-byok-toggle"
          onClick={() => setShowLegacyByok((v) => !v)}
          aria-expanded={showLegacyByok}
        >
          <span className="card-title" style={{ fontSize: 14 }}>
            <Cpu size={16} color="var(--text-muted)" />
            Advanced: Legacy OpenAI-Compatible BYOK Fallback (Optional)
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)' }}>
            {llmConfig.enabled ? 'Enabled' : 'Collapsed'}
            {showLegacyByok ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </span>
        </button>

        {showLegacyByok && (
          <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', flex: '1 1 240px' }}>
                Secondary fallback if you prefer pointing directly at an OpenAI-compatible endpoint
                with your own key instead of the Adaption AI proxy.
              </p>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={llmConfig.enabled}
                  onChange={(e) => onUpdateLlmConfig({ ...llmConfig, enabled: e.target.checked })}
                  style={{ width: 17, height: 17 }}
                />
                Enable BYOK
              </label>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label className="form-label" htmlFor="llm-url">
                  OpenAI-Compatible Base URL
                </label>
                <input
                  id="llm-url"
                  className="form-input"
                  value={llmConfig.baseUrl}
                  onChange={(e) => onUpdateLlmConfig({ ...llmConfig, baseUrl: e.target.value })}
                  placeholder="https://api.openai.com/v1"
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="llm-model">
                  Model Name
                </label>
                <input
                  id="llm-model"
                  className="form-input"
                  value={llmConfig.model}
                  onChange={(e) => onUpdateLlmConfig({ ...llmConfig, model: e.target.value })}
                  placeholder="gpt-4o-mini"
                />
              </div>

              <div className="form-field full">
                <label className="form-label" htmlFor="llm-key">
                  API Key (stored only in your browser’s localStorage — never sent anywhere else)
                </label>
                <input
                  id="llm-key"
                  type="password"
                  className="form-input"
                  value={llmConfig.apiKey}
                  onChange={(e) => onUpdateLlmConfig({ ...llmConfig, apiKey: e.target.value })}
                  placeholder="sk-..."
                  autoComplete="off"
                />
              </div>
            </div>

            <div
              style={{
                marginTop: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 12.5,
                color: 'var(--payment)',
                fontWeight: 600,
              }}
            >
              <ShieldCheck size={16} style={{ flexShrink: 0 }} />
              <span>Privacy guarantee: No key is hardcoded. Leave disabled for zero external traffic.</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
