import React, { useState } from 'react';
import { KeyRound, Palette, Target, CheckCircle2, Wifi } from 'lucide-react';
import { ApiSettings } from '../types/models';
import { testApiConnection } from '../utils/aiService';
import { parseOptionalNumber } from '../utils/storage';

interface Props {
  settings: ApiSettings;
  onSaveSettings: (next: ApiSettings) => void;
}

const THEME_PRESETS = [
  { name: '薄荷青', hex: '#0d9488' },
  { name: '晴空蓝', hex: '#2563eb' },
  { name: '樱花粉', hex: '#db2777' },
  { name: '落日橙', hex: '#ea580c' },
  { name: '丁香紫', hex: '#7c3aed' },
  { name: '森系绿', hex: '#16a34a' }
];

export const SettingsPage: React.FC<Props> = ({ settings, onSaveSettings }) => {
  const [draft, setDraft] = useState<ApiSettings>(settings);
  const [calTargetStr, setCalTargetStr] = useState(String(settings.dailyCalorieTarget));
  const [proTargetStr, setProTargetStr] = useState(String(settings.dailyProteinTarget));
  const [testStatus, setTestStatus] = useState('');
  const [testing, setTesting] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const next: ApiSettings = {
      ...draft,
      dailyCalorieTarget: parseOptionalNumber(calTargetStr) ?? 2000,
      dailyProteinTarget: parseOptionalNumber(proTargetStr) ?? 120
    };
    setDraft(next);
    onSaveSettings(next);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestStatus('正在测试 API 连接...');
    try {
      const reply = await testApiConnection(draft);
      setTestStatus(`连接成功：${reply}`);
    } catch (err) {
      setTestStatus(err instanceof Error ? err.message : '连接失败');
    } finally {
      setTesting(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4 pb-24">
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-primarySoft text-primary flex items-center justify-center">
            <Palette className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-800">界面主题颜色</h2>
            <p className="text-[11px] text-slate-400">选择预设色或自定义色号，实时全局生效</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {THEME_PRESETS.map((t) => {
            const active = draft.themeHex.toLowerCase() === t.hex.toLowerCase();
            return (
              <button
                type="button"
                key={t.hex}
                onClick={() => {
                  const next = { ...draft, themeHex: t.hex };
                  setDraft(next);
                  onSaveSettings(next);
                }}
                className={`flex items-center gap-2 p-2 rounded-xl border text-xs font-medium transition ${
                  active
                    ? 'border-slate-800 bg-slate-50 shadow-sm'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full shrink-0"
                  style={{ backgroundColor: t.hex }}
                />
                <span>{t.name}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-xs text-slate-600">自定义取色器：</span>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={draft.themeHex}
              onChange={(e) => {
                const next = { ...draft, themeHex: e.target.value };
                setDraft(next);
                onSaveSettings(next);
              }}
              className="w-8 h-8 rounded-lg border-0 cursor-pointer"
            />
            <span className="text-xs font-mono text-slate-500 uppercase">
              {draft.themeHex}
            </span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-primarySoft text-primary flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800">AI 模型 API 接入口</h2>
              <p className="text-[11px] text-slate-400">兼容 OpenAI / DeepSeek / Grok 等接口</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleTest}
            disabled={testing}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium hover:bg-slate-200"
          >
            <Wifi className="w-3.5 h-3.5" />
            {testing ? '测试中...' : '测试连接'}
          </button>
        </div>

        <div className="space-y-2.5">
          <div>
            <label className="block text-xs text-slate-500 mb-1">API Base URL</label>
            <input
              type="text"
              placeholder="https://api.deepseek.com/v1"
              value={draft.baseUrl}
              onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-500 mb-1">API Key</label>
            <input
              type="password"
              placeholder="sk-..."
              value={draft.apiKey}
              onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-500 mb-1">模型名称 (Model)</label>
            <input
              type="text"
              placeholder="deepseek-chat / gpt-4o-mini / grok-2-latest"
              value={draft.model}
              onChange={(e) => setDraft({ ...draft, model: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
            />
          </div>
        </div>

        {testStatus && (
          <div className="p-2.5 rounded-xl bg-slate-50 text-xs text-slate-700">
            {testStatus}
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-primarySoft text-primary flex items-center justify-center">
            <Target className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-800">每日营养目标基准</h2>
            <p className="text-[11px] text-slate-400">可先清空再自由输入，用于计算热量盈余</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-500 mb-1">目标热量 (kcal)</label>
            <input
              type="text"
              inputMode="decimal"
              value={calTargetStr}
              onChange={(e) => setCalTargetStr(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">目标蛋白质 (g)</label>
            <input
              type="text"
              inputMode="decimal"
              value={proTargetStr}
              onChange={(e) => setProTargetStr(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>
      </div>

      <button
        type="submit"
        className="w-full py-3 rounded-2xl bg-primary text-white text-sm font-semibold shadow-sm flex items-center justify-center gap-1.5 active:scale-[0.99]"
      >
        <CheckCircle2 className="w-4 h-4" />
        {savedNotice ? '已保存全部设置！' : '保存设置'}
      </button>
    </form>
  );
};
