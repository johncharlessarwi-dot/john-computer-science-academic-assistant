export interface OpenAICompatibleSettings {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface OpenAICompatibleRequestOptions {
  temperature?: number;
  jsonMode?: boolean;
  systemInstruction?: string;
}

export function validateOpenAICompatibleSettings(input: unknown): OpenAICompatibleSettings {
  if (!input || typeof input !== 'object') throw new TypeError('Provider settings are required.');
  const value = input as Record<string, unknown>;
  const baseUrl = typeof value.baseUrl === 'string' ? value.baseUrl.trim().replace(/\/+$/, '') : '';
  const apiKey = typeof value.apiKey === 'string' ? value.apiKey.trim() : '';
  const model = typeof value.model === 'string' ? value.model.trim() : '';
  if (!baseUrl || baseUrl.length > 500) throw new TypeError('Enter a valid API base URL.');
  let parsed: URL;
  try { parsed = new URL(baseUrl); } catch { throw new TypeError('Enter a valid API base URL.'); }
  const hostname = parsed.hostname.toLowerCase();
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new TypeError('The API base URL must use HTTPS and cannot contain credentials, query strings, or fragments.');
  }
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local') ||
      hostname === '127.0.0.1' || hostname === '::1' || /^10\./.test(hostname) ||
      /^192\.168\./.test(hostname) || /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname) ||
      /^169\.254\./.test(hostname) || hostname.startsWith('[') || /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    throw new TypeError('Private, local, and IP-literal API hosts are not allowed.');
  }
  if (!apiKey || apiKey.length > 4096 || /[\r\n]/.test(apiKey)) throw new TypeError('Enter a valid API key.');
  if (!model || model.length > 200 || /[\r\n]/.test(model)) throw new TypeError('Enter a valid model ID.');
  return { baseUrl, apiKey, model };
}

export async function generateOpenAICompatibleText(
  settings: OpenAICompatibleSettings,
  prompt: string,
  options: OpenAICompatibleRequestOptions = {},
): Promise<string> {
  const response = await fetch(settings.baseUrl + '/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + settings.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: settings.model,
      messages: [
        ...(options.systemInstruction ? [{ role: 'system', content: options.systemInstruction }] : []),
        { role: 'user', content: prompt },
      ],
      ...(typeof options.temperature === 'number' ? { temperature: options.temperature } : {}),
      ...(options.jsonMode ? { response_format: { type: 'json_object' } } : {}),
    }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error('The AI provider rejected the API key.');
    if (response.status === 402) throw new Error('The AI provider account has insufficient credit.');
    if (response.status === 429) throw new Error('The AI provider rate limit was reached. Try again shortly.');
    throw new Error('The AI provider request failed (' + response.status + ').');
  }
  const payload = await response.json() as {
    choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  const text = Array.isArray(content) ? content.map(part => part.text || '').join('') : content;
  if (typeof text !== 'string' || !text.trim()) throw new Error('The AI provider returned an empty response.');
  return text;
}
