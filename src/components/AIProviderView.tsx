import React, { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { KeyRound, Save, RotateCcw, ShieldCheck, Sparkles } from 'lucide-react';

type ProviderStatus = { provider: 'gemini' | 'openai-compatible'; baseUrl?: string; model?: string; configured: boolean };

export function AIProviderView() {
  const [provider, setProvider] = useState<'gemini' | 'openai-compatible'>('gemini');
  const [baseUrl, setBaseUrl] = useState('https://api.demonroute.com/v1');
  const [model, setModel] = useState('dphn/Dolphin3.0-Llama3.1-8B');
  const [apiKey, setApiKey] = useState('');
  const [status, setStatus] = useState<ProviderStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const refresh = async () => {
    const result = await api.getAIProvider();
    if (result?.provider) {
      setStatus(result);
      setProvider(result.provider);
      if (result.baseUrl) setBaseUrl(result.baseUrl);
      if (result.model) setModel(result.model);
    }
  };
  useEffect(() => { refresh().catch(() => setMessage('Could not load AI provider settings.')); }, []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true); setMessage('');
    try {
      const result = await api.saveAIProvider({ provider, baseUrl, model, apiKey });
      if (result?.error) throw new Error(result.error);
      setApiKey('');
      await refresh();
      setMessage('AI provider settings saved. Your API key is held in server memory and is never returned to the browser.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save AI provider settings.');
    } finally { setBusy(false); }
  };

  const reset = async () => {
    setBusy(true); setMessage('');
    try { await api.resetAIProvider(); setApiKey(''); await refresh(); setMessage('Custom provider settings cleared. Gemini is now selected.'); }
    catch { setMessage('Could not reset AI provider settings.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 text-slate-900 sm:p-6 lg:p-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold"><Sparkles className="text-blue-600" /> AI Provider Settings</h1>
        <p className="mt-1 text-sm text-slate-500">Choose the provider used for chat, quiz generation, AI grading, flashcards, and summaries.</p>
      </div>
      {message && <div role="status" className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">{message}</div>}
      <form onSubmit={save} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <fieldset className="space-y-3">
          <legend className="font-semibold">Provider</legend>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border p-4">
            <input type="radio" name="provider" value="gemini" checked={provider === 'gemini'} onChange={() => setProvider('gemini')} />
            <span><strong className="block">Google Gemini</strong><span className="text-xs text-slate-500">Keep using the existing Gemini integration and server API key.</span></span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border p-4">
            <input type="radio" name="provider" value="openai-compatible" checked={provider === 'openai-compatible'} onChange={() => setProvider('openai-compatible')} />
            <span><strong className="block">OpenAI-compatible API</strong><span className="text-xs text-slate-500">Use DemonRoute or another HTTPS endpoint that implements Chat Completions.</span></span>
          </label>
        </fieldset>
        {provider === 'openai-compatible' && <div className="space-y-4 border-t border-slate-100 pt-4">
          <div><label className="mb-1 block text-sm font-medium" htmlFor="provider-base-url">API Base URL</label><input id="provider-base-url" required type="url" value={baseUrl} onChange={e => setBaseUrl(e.target.value)} placeholder="https://api.demonroute.com/v1" className="w-full rounded-lg border border-slate-300 p-3 text-sm" /></div>
          <div><label className="mb-1 block text-sm font-medium" htmlFor="provider-model">Model ID</label><input id="provider-model" required value={model} onChange={e => setModel(e.target.value)} placeholder="provider/model-name" className="w-full rounded-lg border border-slate-300 p-3 text-sm" /></div>
          <div><label className="mb-1 flex items-center gap-2 text-sm font-medium" htmlFor="provider-key"><KeyRound size={15} /> Your API Key</label><input id="provider-key" required={!(status?.provider === 'openai-compatible' && status.configured)} type="password" autoComplete="new-password" value={apiKey} onChange={e => setApiKey(e.target.value)} placeholder={status?.provider === 'openai-compatible' && status.configured ? 'Key already configured — enter a new key to rotate' : 'Paste your provider API key'} className="w-full rounded-lg border border-slate-300 p-3 text-sm" /></div>
          <p className="flex items-start gap-2 text-xs text-slate-500"><ShieldCheck size={16} className="shrink-0 text-emerald-600" /> The key is sent over your authenticated session, held only in server memory, never saved to the database, never returned to the browser, and cleared when you log out or the server restarts.</p>
          <p className="text-xs text-amber-700">Only connect to providers you trust. Uploaded lecture notes and prompts are sent to the selected provider for processing. Review its privacy and retention terms before use.</p>
        </div>}
        <div className="flex flex-wrap justify-between gap-3 border-t border-slate-100 pt-4">
          <button type="button" onClick={reset} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"><RotateCcw size={15} /> Reset to Gemini</button>
          <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"><Save size={15} /> {busy ? 'Saving…' : 'Save provider'}</button>
        </div>
        {status && <p className="text-xs text-slate-500">Active provider: <strong>{status.provider === 'gemini' ? 'Google Gemini' : 'OpenAI-compatible'}</strong>{status.configured ? ' · Configured' : ' · No custom key configured'}</p>}
      </form>
    </div>
  );
}
