import React, { useState } from 'react';
import {
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  ExternalLink,
  Trash2,
  Activity,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AI_PROVIDERS, testApiKey } from '../utils/aiEngine';
import { SpotlightCard, MagnetButton } from './ReactBitsUI';

export function ApiKeysPanel({ apiConfig, onUpdateConfig }) {
  const [visibleKeys, setVisibleKeys] = useState({});
  const [testState, setTestState] = useState({});

  const toggleReveal = (id) => {
    setVisibleKeys((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleKeyChange = (providerId, value) => {
    onUpdateConfig({
      ...apiConfig,
      keys: { ...apiConfig.keys, [providerId]: value },
    });
  };

  const handleModelChange = (providerId, value) => {
    onUpdateConfig({
      ...apiConfig,
      models: { ...apiConfig.models, [providerId]: value },
    });
  };

  const handleBaseUrlChange = (providerId, value) => {
    onUpdateConfig({
      ...apiConfig,
      baseUrls: { ...(apiConfig.baseUrls || {}), [providerId]: value },
    });
  };

  const handleSetActive = (providerId) => {
    onUpdateConfig({
      ...apiConfig,
      activeProvider: providerId,
    });
  };

  const handleClearKey = (providerId) => {
    onUpdateConfig({
      ...apiConfig,
      keys: { ...apiConfig.keys, [providerId]: '' },
    });
    setTestState((prev) => {
      const next = { ...prev };
      delete next[providerId];
      return next;
    });
  };

  const handleTest = async (providerId) => {
    setTestState((prev) => ({
      ...prev,
      [providerId]: { loading: true, ok: null, message: 'Testing endpoint...' },
    }));
    const result = await testApiKey(
      providerId,
      apiConfig.keys[providerId],
      apiConfig.models[providerId],
      apiConfig.baseUrls?.[providerId]
    );
    setTestState((prev) => ({
      ...prev,
      [providerId]: { loading: false, ...result },
    }));
  };

  const configuredCount = Object.values(apiConfig.keys).filter((k) => k && k.trim()).length;
  const freeProviders = AI_PROVIDERS.filter((p) => p.isFreeTier);
  const paidProviders = AI_PROVIDERS.filter((p) => !p.isFreeTier);

  const renderProviderCard = (provider) => {
    const isActive = apiConfig.activeProvider === provider.id;
    const keyVal = apiConfig.keys[provider.id] || '';
    const modelVal = apiConfig.models[provider.id] || provider.defaultModel;
    const baseUrlVal = apiConfig.baseUrls?.[provider.id] || provider.defaultBaseUrl || '';
    const revealed = Boolean(visibleKeys[provider.id]);
    const status = testState[provider.id];

    return (
      <SpotlightCard
        key={provider.id}
        className={`p-5 transition-all ${
          isActive ? 'border-[#4d7cff]/60 bg-[#0e1018]' : ''
        }`}
        spotlightColor="rgba(77, 124, 255, 0.14)"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-[#ececea]">
                {provider.name}
              </h3>
              {provider.isFreeTier && (
                <span className="rounded-md bg-[#173FAD]/30 px-2 py-0.5 text-[10px] font-semibold text-[#93c5fd]">
                  Free Tier
                </span>
              )}
              {keyVal.trim() && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Key saved
                </span>
              )}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#9a9a96]">
              {provider.description}
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleSetActive(provider.id)}
            className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
              isActive
                ? 'bg-[#173FAD] text-white'
                : 'border border-white/[0.1] bg-white/[0.04] text-[#b4b4b0] hover:bg-white/[0.08] hover:text-white'
            }`}
          >
            {isActive ? 'Active Engine' : 'Use Engine'}
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {provider.id === 'freellmapi' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#b4b4b0]">
                Base URL (OpenAI-Compatible)
              </label>
              <input
                type="url"
                value={baseUrlVal}
                onChange={(e) => handleBaseUrlChange(provider.id, e.target.value)}
                placeholder="https://api.freellmapi.com/v1"
                className="w-full rounded-xl border border-white/[0.1] bg-[#050505] px-3 py-2 font-mono-tech text-xs text-[#ececea] placeholder:text-[#666662] focus:border-[#4d7cff] focus:outline-none"
              />
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium text-[#b4b4b0]">
                API Key
              </label>
              <a
                href={provider.docsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-[#4d7cff] hover:underline"
              >
                Get free key
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type={revealed ? 'text' : 'password'}
                  value={keyVal}
                  onChange={(e) => handleKeyChange(provider.id, e.target.value)}
                  placeholder={provider.placeholder}
                  autoComplete="off"
                  className="w-full rounded-xl border border-white/[0.1] bg-[#050505] px-3 py-2 pr-9 font-mono-tech text-xs text-[#ececea] placeholder:text-[#666662] focus:border-[#4d7cff] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => toggleReveal(provider.id)}
                  title={revealed ? 'Hide key' : 'Show key'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7e7e7a] hover:text-white"
                >
                  {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>

              {keyVal && (
                <button
                  type="button"
                  onClick={() => handleClearKey(provider.id)}
                  title="Remove key"
                  className="rounded-xl border border-white/[0.08] bg-[#111114] p-2 text-[#9a9a96] transition-colors hover:border-red-500/40 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label className="mb-1.5 block text-xs font-medium text-[#b4b4b0]">
                Model
              </label>
              <select
                value={modelVal}
                onChange={(e) => handleModelChange(provider.id, e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-[#050505] px-3 py-2 text-xs text-[#ececea] focus:border-[#4d7cff] focus:outline-none"
              >
                {provider.models.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <MagnetButton
              onClick={() => handleTest(provider.id)}
              disabled={!keyVal.trim() || status?.loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-[#ececea] transition-colors hover:bg-white/[0.12] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Activity className="h-3.5 w-3.5 text-[#4d7cff]" />
              {status?.loading ? 'Testing...' : 'Test Key'}
            </MagnetButton>
          </div>

          {status && !status.loading && (
            <div
              className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs ${
                status.ok
                  ? 'border border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                  : 'border border-red-500/25 bg-red-500/10 text-red-300'
              }`}
            >
              {status.ok ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="truncate">
                {status.message}
                {status.latencyMs ? ` (${status.latencyMs}ms)` : ''}
              </span>
            </div>
          )}
        </div>
      </SpotlightCard>
    );
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#0b0b0d] p-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#173FAD]/20 text-[#4d7cff]">
              <KeyRound className="h-4 w-4 stroke-[1.75]" />
            </div>
            <h2 className="text-lg font-semibold text-[#ececea]">
              AI Model API Keys & FreeLLMAPI
            </h2>
          </div>
          <p className="mt-1.5 text-sm text-[#9a9a96]">
            Connect free-tier or paid AI keys to transcribe videos and select viral hooks. Keys stay in your browser localStorage.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 rounded-xl border border-white/[0.08] bg-[#111114] px-3.5 py-2 text-xs">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <span className="text-[#b4b4b0]">
            <strong className="font-mono-tech text-white">{configuredCount}</strong> / {AI_PROVIDERS.length} connected
          </span>
        </div>
      </div>

      {/* Free LLM APIs Section */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 px-1">
          <Sparkles className="h-4 w-4 text-[#4d7cff]" />
          <h3 className="text-sm font-semibold text-[#ececea]">
            Free LLM APIs (FreeLLMAPI & Free-Tier Providers)
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {freeProviders.map(renderProviderCard)}
        </div>
      </div>

      {/* Standard / Paid Providers */}
      <div className="space-y-3">
        <h3 className="px-1 text-sm font-semibold text-[#b4b4b0]">
          Additional Providers
        </h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {paidProviders.map(renderProviderCard)}
        </div>
      </div>
    </div>
  );
}
