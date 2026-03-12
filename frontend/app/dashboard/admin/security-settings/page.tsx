'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Save,
  RotateCcw,
  Shield,
  Gauge,
  Globe,
  Lock,
  Bot,
  Server,
  Settings,
} from 'lucide-react';

interface SecuritySetting {
  id: string;
  setting_key: string;
  setting_value: Record<string, unknown>;
  category: string;
  description: string | null;
  updated_at: string;
}

const categoryConfig: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  rate_limit: { label: 'Rate Limiting', icon: Gauge, color: 'text-amber-400' },
  cors: { label: 'CORS Policy', icon: Globe, color: 'text-blue-400' },
  auth: { label: 'Authentication', icon: Lock, color: 'text-emerald-400' },
  ai_backend: { label: 'AI Backend', icon: Bot, color: 'text-violet-400' },
  mcp_server: { label: 'MCP Server', icon: Server, color: 'text-rose-400' },
  general: { label: 'General', icon: Settings, color: 'text-zinc-400' },
};

export default function SecuritySettingsPage() {
  const [settings, setSettings] = useState<SecuritySetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [editedValues, setEditedValues] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('');
  const [successKey, setSuccessKey] = useState<string | null>(null);

  const fetchSettings = useCallback(async () => {
    try {
      const params = activeCategory ? `?category=${activeCategory}` : '';
      const res = await fetch(`/api/admin/security-settings${params}`);
      const json = await res.json();
      setSettings(json.settings || []);
      setEditedValues({});
    } catch (err) {
      console.error('Failed to fetch settings:', err);
    } finally {
      setLoading(false);
    }
  }, [activeCategory]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  function handleValueChange(key: string, value: string) {
    setEditedValues((prev) => ({ ...prev, [key]: value }));
  }

  function resetValue(key: string) {
    setEditedValues((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  }

  async function saveSetting(key: string) {
    const rawValue = editedValues[key];
    if (rawValue === undefined) return;

    setSavingKey(key);
    try {
      let parsedValue;
      try {
        parsedValue = JSON.parse(rawValue);
      } catch {
        alert('Invalid JSON value. Please enter valid JSON.');
        setSavingKey(null);
        return;
      }

      const res = await fetch('/api/admin/security-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ setting_key: key, setting_value: parsedValue }),
      });

      if (res.ok) {
        setSuccessKey(key);
        setTimeout(() => setSuccessKey(null), 2000);
        fetchSettings();
      }
    } catch (err) {
      console.error('Failed to save setting:', err);
    } finally {
      setSavingKey(null);
    }
  }

  const grouped = settings.reduce<Record<string, SecuritySetting[]>>((acc, s) => {
    if (!acc[s.category]) acc[s.category] = [];
    acc[s.category].push(s);
    return acc;
  }, {});

  const categories = Object.keys(categoryConfig);

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-100">Security Settings</h1>
        <p className="text-sm text-zinc-500 mt-1">
          Configure rate limits, CORS policies, AI parameters, and other security controls.
        </p>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={() => setActiveCategory('')}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
            !activeCategory
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
              : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:border-zinc-700'
          }`}
        >
          All
        </button>
        {categories.map((cat) => {
          const conf = categoryConfig[cat];
          return (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                activeCategory === cat
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:border-zinc-700'
              }`}
            >
              <conf.icon className="w-3 h-3" />
              {conf.label}
            </button>
          );
        })}
      </div>

      {/* Settings List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-zinc-800 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : Object.keys(grouped).length === 0 ? (
        <div className="text-center py-12 border border-dashed border-zinc-700 rounded-xl">
          <Shield className="w-10 h-10 text-zinc-700 mx-auto mb-3" />
          <p className="text-sm text-zinc-500">No settings found for this category.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {Object.entries(grouped).map(([category, catSettings]) => {
            const conf = categoryConfig[category] || {
              label: category,
              icon: Settings,
              color: 'text-zinc-400',
            };

            return (
              <div key={category}>
                <div className="flex items-center gap-2 mb-4">
                  <conf.icon className={`w-5 h-5 ${conf.color}`} />
                  <h2 className="text-sm font-semibold text-zinc-200 uppercase tracking-wider">
                    {conf.label}
                  </h2>
                </div>

                <div className="space-y-3">
                  {catSettings.map((setting) => {
                    const currentValue = JSON.stringify(setting.setting_value, null, 2);
                    const editedValue = editedValues[setting.setting_key];
                    const isEdited = editedValue !== undefined;
                    const isSaving = savingKey === setting.setting_key;
                    const isSuccess = successKey === setting.setting_key;

                    return (
                      <div
                        key={setting.id}
                        className={`border rounded-xl p-4 transition-all ${
                          isEdited
                            ? 'border-amber-500/30 bg-amber-500/5'
                            : isSuccess
                            ? 'border-emerald-500/30 bg-emerald-500/5'
                            : 'border-zinc-800 bg-zinc-900 hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-4 mb-2">
                          <div>
                            <h3 className="text-sm font-medium text-zinc-200 font-mono">
                              {setting.setting_key}
                            </h3>
                            {setting.description && (
                              <p className="text-xs text-zinc-500 mt-0.5">{setting.description}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {isEdited && (
                              <>
                                <button
                                  onClick={() => resetValue(setting.setting_key)}
                                  className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-800 transition-colors"
                                  title="Reset changes"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => saveSetting(setting.setting_key)}
                                  disabled={isSaving}
                                  className="flex items-center gap-1 px-3 py-1 text-xs bg-emerald-600 text-white rounded-lg hover:bg-emerald-500 disabled:opacity-50 transition-colors"
                                >
                                  <Save className="w-3 h-3" />
                                  {isSaving ? 'Saving...' : 'Save'}
                                </button>
                              </>
                            )}
                            {isSuccess && (
                              <span className="text-xs text-emerald-400 font-medium">Saved!</span>
                            )}
                          </div>
                        </div>
                        <textarea
                          value={editedValue ?? currentValue}
                          onChange={(e) => handleValueChange(setting.setting_key, e.target.value)}
                          rows={Math.min(currentValue.split('\n').length + 1, 6)}
                          className="w-full px-3 py-2 text-sm font-mono bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 resize-y"
                        />
                        <p className="text-xs text-zinc-600 mt-1">
                          Last updated: {new Date(setting.updated_at).toLocaleString()}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}