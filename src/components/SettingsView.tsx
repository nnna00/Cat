import React, { useRef, useState } from 'react';
import { Save, Key, Cpu, Download, Upload, FileSpreadsheet, Trash2, Check, Sun, Moon, Monitor } from 'lucide-react';
import { AppSettings, LedgerStore } from '../types';
import { exportStoreAsJson, exportTransactionsAsCsv, mergeImportedStore, normalizeStore } from '../utils/storage';
import { ThemePreference, useTheme } from '../utils/theme';
import PWAInstallButton from './PWAInstallButton';

interface SettingsProps {
  store: LedgerStore;
  onUpdateSettings: (next: AppSettings) => void;
  onImportStore: (nextStore: LedgerStore) => void;
  onResetAll: () => void;
}

export default function SettingsView({
  store,
  onUpdateSettings,
  onImportStore,
  onResetAll,
}: SettingsProps) {
  const { preference, setTheme } = useTheme();
  const [apiKey, setApiKey] = useState(store.settings.GEMINI_API_KEY || '');
  const [model, setModel] = useState(store.settings.GEMINI_MODEL || 'gemini-3-flash-preview');
  const [saveMessage, setSaveMessage] = useState('');
  const [dataMessage, setDataMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [showConfirmReset, setShowConfirmReset] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      GEMINI_API_KEY: apiKey.trim(),
      GEMINI_MODEL: model,
    });
    setSaveMessage('已保存到本地');
    setTimeout(() => setSaveMessage(''), 3000);
  };

  const handleJsonImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(String(event.target?.result || ''));
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('JSON 格式不正确');
        }
        const nextStore = importMode === 'merge'
          ? mergeImportedStore(store, parsed)
          : normalizeStore(parsed);
        onImportStore(nextStore);
        setDataMessage({
          type: 'success',
          text: importMode === 'merge'
            ? `导入成功！已合并保留原有记录，当前共 ${nextStore.transactions.length} 笔账单。`
            : `已覆盖恢复备份，当前共 ${nextStore.transactions.length} 笔账单。`,
        });
      } catch (err) {
        console.error(err);
        setDataMessage({
          type: 'error',
          text: '导入失败：请确认选择的是有效的 JSON 备份文件。',
        });
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleExportJson = () => {
    exportStoreAsJson(store);
    setDataMessage({ type: 'success', text: '已导出完整 JSON 备份文件。' });
  };

  const handleExportCsv = () => {
    exportTransactionsAsCsv(store);
    setDataMessage({ type: 'success', text: `已导出 ${store.transactions.length} 笔账单为 CSV 文件。` });
  };

  const handleConfirmReset = () => {
    onResetAll();
    setShowConfirmReset(false);
    setDataMessage({ type: 'success', text: '已重置为初始空账本。' });
  };

  const themeOptions: { value: ThemePreference; label: string; icon: React.ComponentType<{ size?: number; strokeWidth?: number }> }[] = [
    { value: 'light', label: '浅色', icon: Sun },
    { value: 'dark', label: '深色', icon: Moon },
    { value: 'system', label: '跟随系统', icon: Monitor },
  ];

  return (
    <div className="space-y-5 md:space-y-6 max-w-3xl">
      <div>
        <h2 className="text-[26px] md:text-[28px] font-bold tracking-tight leading-tight text-[var(--hig-label)]">
          数据与设置
        </h2>
        <p className="text-[13px] text-[var(--hig-label-2)] mt-1">
          所有数据保存在当前浏览器本地，兼容 GitHub Pages 静态部署
        </p>
      </div>

      {/* Appearance Theme Switcher */}
      <section className="hig-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-[16px] font-semibold text-[var(--hig-label)]">外观</h3>
          <p className="text-[12px] text-[var(--hig-label-2)] mt-0.5">切换浅色、深色或跟随系统主题</p>
        </div>
        <div className="hig-segmented self-start sm:self-auto">
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.value}
                type="button"
                data-active={preference === opt.value}
                onClick={() => setTheme(opt.value)}
                className="hig-segmented-btn inline-flex items-center gap-1.5 min-h-[34px]"
              >
                <Icon size={14} strokeWidth={1.8} />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Offline PWA Install Card */}
      <section className="hig-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-[16px] font-semibold text-[var(--hig-label)]">离线安装</h3>
          <p className="text-[12px] text-[var(--hig-label-2)] mt-0.5">
            安装到手机主屏幕或电脑桌面，无网络也能打开记账与测算
          </p>
        </div>
        <div className="shrink-0">
          <PWAInstallButton />
        </div>
      </section>

      {/* Data Management Section */}
      <section className="hig-card space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-[16px] font-semibold text-[var(--hig-label)]">备份与导出</h3>
          <span className="text-[12px] text-[var(--hig-label-2)] hig-num">
            {store.transactions.length} 笔账单 · {store.accounts.length} 个账户 · {store.goals.length} 个目标 · {store.budgets.length} 项预算
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="hig-btn-primary inline-flex items-center justify-center gap-2 min-h-[46px]"
          >
            <Download size={16} strokeWidth={2} />
            <span>导出 JSON 备份</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="hig-btn-secondary inline-flex items-center justify-center gap-2 min-h-[46px]"
          >
            <FileSpreadsheet size={16} strokeWidth={1.8} />
            <span>导出 CSV 明细</span>
          </button>
        </div>

        <div className="pt-4 border-t hig-divider space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-medium text-[var(--hig-label)]">导入 JSON 备份</p>
              <p className="text-[12px] text-[var(--hig-label-3)] mt-0.5">默认合并保留原有记录，不清空现有数据</p>
            </div>
            <div className="hig-segmented">
              <button
                type="button"
                data-active={importMode === 'merge'}
                onClick={() => setImportMode('merge')}
                className="hig-segmented-btn"
              >
                合并保留
              </button>
              <button
                type="button"
                data-active={importMode === 'replace'}
                onClick={() => setImportMode('replace')}
                className="hig-segmented-btn"
              >
                覆盖恢复
              </button>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleJsonImport}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-3 rounded-[12px] bg-[var(--hig-fill)] hover:bg-[var(--hig-fill-strong)] text-[14px] font-medium text-[var(--hig-label)] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer min-h-[46px]"
          >
            <Upload size={16} strokeWidth={1.9} />
            <span>选择 JSON 文件并{importMode === 'merge' ? '合并导入' : '覆盖恢复'}</span>
          </button>
        </div>

        {dataMessage && (
          <div
            className={`px-3.5 py-2.5 rounded-[11px] text-[13px] flex items-center gap-2 ${
              dataMessage.type === 'success'
                ? 'bg-[var(--hig-green-soft)] text-[var(--hig-green-text)]'
                : 'bg-[var(--hig-red-soft)] text-[var(--hig-red-text)]'
            }`}
          >
            {dataMessage.type === 'success' && <Check size={15} strokeWidth={2.2} />}
            <span>{dataMessage.text}</span>
          </div>
        )}

        <p className="text-[12px] text-[var(--hig-label-3)] leading-relaxed">
          本地存储键名：<span className="font-mono text-[var(--hig-label-2)]">kuroneko_ledger_store_v1</span>（升级版本自动向后兼容迁移）。
          {store.migratedFromBackend ? ' 已检测到并自动迁移历史记录。' : ''}
        </p>
      </section>

      {/* AI Companion Settings */}
      <section className="hig-card space-y-4">
        <h3 className="text-[16px] font-semibold text-[var(--hig-label)]">AI 伴侣设置（可选）</h3>
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-[var(--hig-label-2)] inline-flex items-center gap-1.5">
              <Key size={13} strokeWidth={1.8} /> 自定义 Gemini API Key
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="留空则尝试使用部署环境变量中的默认 Key"
              className="hig-input"
            />
            <p className="text-[12px] text-[var(--hig-label-3)]">仅保存在当前浏览器本地。</p>
          </div>

          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-[var(--hig-label-2)] inline-flex items-center gap-1.5">
              <Cpu size={13} strokeWidth={1.8} /> 模型选择
            </label>
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="hig-input"
            >
              <option value="gemini-3-flash-preview">Gemini 3 Flash（推荐）</option>
              <option value="gemini-3.1-pro-preview">Gemini 3.1 Pro</option>
              <option value="gemini-2.5-flash-latest">Gemini 2.5 Flash</option>
            </select>
          </div>

          <div className="flex items-center gap-3">
            <button type="submit" className="hig-btn-primary inline-flex items-center gap-2 min-h-[42px]">
              <Save size={15} strokeWidth={2} />
              <span>保存设置</span>
            </button>
            {saveMessage && <span className="text-[13px] font-medium text-[var(--hig-green-text)]">{saveMessage}</span>}
          </div>
        </form>
      </section>

      {/* Danger Zone */}
      <section className="hig-card space-y-3.5">
        <h3 className="text-[16px] font-semibold text-[var(--hig-red-text)]">重置数据</h3>
        <p className="text-[13px] text-[var(--hig-label-2)]">
          将清空当前浏览器中的全部账单、账户、预算、目标、新房与房贷数据。操作前建议先导出 JSON 备份。
        </p>

        {!showConfirmReset ? (
          <button
            type="button"
            onClick={() => setShowConfirmReset(true)}
            className="px-4 py-2.5 rounded-[12px] bg-[var(--hig-red-soft)] text-[var(--hig-red-text)] hover:opacity-85 transition-opacity text-[14px] font-medium inline-flex items-center gap-2 cursor-pointer min-h-[42px]"
          >
            <Trash2 size={15} strokeWidth={1.9} />
            <span>清空本地数据并重置</span>
          </button>
        ) : (
          <div className="p-4 bg-[var(--hig-red-soft)] rounded-[14px] space-y-3">
            <p className="text-[14px] font-semibold text-[var(--hig-red-text)]">确认清空所有本地记录吗？此操作无法撤销。</p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={handleConfirmReset}
                className="px-4 py-2 rounded-[10px] bg-[var(--hig-red)] text-white text-[13px] font-semibold hover:opacity-90 cursor-pointer min-h-[38px]"
              >
                确认清空
              </button>
              <button
                type="button"
                onClick={() => setShowConfirmReset(false)}
                className="hig-btn-secondary py-2 px-4 text-[13px] min-h-[38px]"
              >
                取消
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
