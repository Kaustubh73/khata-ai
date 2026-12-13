import React, { useRef, useState } from 'react';
import {
  Cpu,
  Database,
  Download,
  FileJson,
  ShieldCheck,
  Store,
  Trash2,
  Upload,
} from 'lucide-react';
import { LlmConfig, ShopSettings, UiLanguage } from '../types/ledger';
import { t } from '../lib/i18n';

interface SettingsViewProps {
  settings: ShopSettings;
  llmConfig: LlmConfig;
  language: UiLanguage;
  onUpdateSettings: (next: ShopSettings) => void;
  onUpdateLlmConfig: (next: LlmConfig) => void;
  onExportCsv: () => void;
  onExportJson: () => void;
  onImportJsonText: (raw: string) => { ok: boolean; message: string };
  onLoadDemo: () => void;
  onClearAll: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  llmConfig,
  language,
  onUpdateSettings,
  onUpdateLlmConfig,
  onExportCsv,
  onExportJson,
  onImportJsonText,
  onLoadDemo,
  onClearAll,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importStatus, setImportStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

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
      {/* Shop Profile */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <Store size={18} color="var(--brand)" />
            Shop Profile (used in WhatsApp reminders)
          </h3>
        </div>
        <div className="form-grid">
          <div className="form-field">
            <label className="form-label" htmlFor="shop-name">
              Shop Name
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
              UPI ID (optional — included in reminders)
            </label>
            <input
              id="shop-upi"
              className="form-input"
              value={settings.upiId}
              onChange={(e) => onUpdateSettings({ ...settings, upiId: e.target.value })}
              placeholder="yourshop@upi"
            />
          </div>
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
            <div style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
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

      {/* Optional BYO-Key LLM Fallback */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <Cpu size={18} color="var(--brand)" />
            Optional LLM Fallback (Bring Your Own Key)
          </h3>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13.5,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={llmConfig.enabled}
              onChange={(e) => onUpdateLlmConfig({ ...llmConfig, enabled: e.target.checked })}
              style={{ width: 18, height: 18 }}
            />
            Enable fallback
          </label>
        </div>

        <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
          By default, KhataAI runs <strong>100% offline</strong> using its deterministic Hinglish +
          Devanagari + English rule parser and makes <strong>zero network requests</strong>. Enable
          this only if you want an OpenAI-compatible LLM to parse unusual sentences that the rule
          parser cannot understand. Output is strictly schema-validated before saving.
        </p>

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
          <ShieldCheck size={16} />
          <span>Privacy guarantee: No key is hardcoded. Leave disabled for zero external traffic.</span>
        </div>
      </div>
    </div>
  );
};
