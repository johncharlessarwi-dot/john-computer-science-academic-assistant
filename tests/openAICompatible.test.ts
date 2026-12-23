import test from 'node:test';
import assert from 'node:assert/strict';
import { generateOpenAICompatibleText, validateOpenAICompatibleSettings } from '../src/server/openAICompatible.js';

const valid = { baseUrl: 'https://api.demonroute.com/v1/', apiKey: 'test-key', model: 'dphn/Dolphin3.0-Llama3.1-8B' };

test('normalizes the base URL and validates required BYOK settings', () => {
  assert.deepEqual(validateOpenAICompatibleSettings(valid), {
    baseUrl: 'https://api.demonroute.com/v1', apiKey: 'test-key', model: valid.model,
  });
});

test('rejects insecure, local, IP-literal, and malformed provider URLs', () => {
  for (const baseUrl of ['http://api.example.com/v1', 'https://localhost/v1', 'https://127.0.0.1/v1', 'https://192.168.1.4/v1', 'https://user:pass@example.com/v1', 'https://example.com/v1?x=1']) {
    assert.throws(() => validateOpenAICompatibleSettings({ ...valid, baseUrl }));
  }
});

test('rejects missing keys and model identifiers', () => {
  assert.throws(() => validateOpenAICompatibleSettings({ ...valid, apiKey: '' }));
  assert.throws(() => validateOpenAICompatibleSettings({ ...valid, model: '' }));
});

test('sends OpenAI-compatible chat completions with bearer auth and JSON mode', async () => {
  const originalFetch = globalThis.fetch;
  let captured: { url: string; init?: RequestInit } | undefined;
  globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
    captured = { url: String(input), init };
    return new Response(JSON.stringify({ choices: [{ message: { content: '{"summary":"ok"}' } }] }), { status: 200 });
  }) as typeof fetch;
  try {
    const result = await generateOpenAICompatibleText(validateOpenAICompatibleSettings(valid), 'Summarize these notes', { temperature: 0.2, jsonMode: true, systemInstruction: 'Follow academic integrity rules.' });
    assert.equal(result, '{"summary":"ok"}');
    assert.equal(captured?.url, 'https://api.demonroute.com/v1/chat/completions');
    assert.equal((captured?.init?.headers as Record<string, string>).Authorization, 'Bearer test-key');
    const body = JSON.parse(String(captured?.init?.body));
    assert.equal(body.model, valid.model);
    assert.deepEqual(body.response_format, { type: 'json_object' });
    assert.deepEqual(body.messages, [
      { role: 'system', content: 'Follow academic integrity rules.' },
      { role: 'user', content: 'Summarize these notes' },
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('does not expose provider response bodies in HTTP errors', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response('secret-bearing upstream body', { status: 401 })) as typeof fetch;
  try {
    await assert.rejects(
      generateOpenAICompatibleText(validateOpenAICompatibleSettings(valid), 'test'),
      (error: Error) => error.message === 'The AI provider rejected the API key.' && !error.message.includes('secret-bearing'),
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
