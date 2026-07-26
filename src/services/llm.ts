// Cliente LLM unificado (PRD §3.1).
// Interfaz LLMClient; adapters por proveedor intercambiables en runtime.
// Las API keys se guardan cifradas en expo-secure-store.

import * as SecureStore from 'expo-secure-store';

export type Proveedor = 'openai' | 'anthropic' | 'google' | 'openrouter' | 'minimax' | 'moonshot';

export const PROVEEDORES: { id: Proveedor; nombre: string; defaultModel: string; endpoint: string }[] = [
  { id: 'openai',     nombre: 'OpenAI (GPT)',         defaultModel: 'gpt-4o-mini',                   endpoint: 'https://api.openai.com/v1/chat/completions' },
  { id: 'anthropic',  nombre: 'Anthropic (Claude)',    defaultModel: 'claude-sonnet-4-20250514',      endpoint: 'https://api.anthropic.com/v1/messages' },
  { id: 'google',     nombre: 'Google (Gemini)',       defaultModel: 'gemini-2.5-flash',              endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent' },
  { id: 'openrouter', nombre: 'OpenRouter (cualquiera)', defaultModel: 'openai/gpt-4o-mini',           endpoint: 'https://openrouter.ai/api/v1/chat/completions' },
  { id: 'minimax',    nombre: 'MiniMax',          defaultModel: 'MiniMax-Text-01',                  endpoint: 'https://api.minimaxi.chat/v1/text/chatcompletion_v2' },
  { id: 'moonshot',   nombre: 'Kimi K3 (Moonshot)',    defaultModel: 'moonshot-v1-128k',               endpoint: 'https://api.moonshot.cn/v1/chat/completions' },
];

export interface LLMResponse {
  texto: string;
  proveedor: Proveedor;
  modelo: string;
  tokensInput?: number;
  tokensOutput?: number;
}

export interface GenerateOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
}

// ============================================================
// API key store (cifrado en SecureStore)
// ============================================================

const KEY_PREFIX = 'llm_key_';

export async function setApiKey(proveedor: Proveedor, key: string): Promise<void> {
  await SecureStore.setItemAsync(KEY_PREFIX + proveedor, key);
}

export async function getApiKey(proveedor: Proveedor): Promise<string | null> {
  return SecureStore.getItemAsync(KEY_PREFIX + proveedor);
}

export async function deleteApiKey(proveedor: Proveedor): Promise<void> {
  await SecureStore.deleteItemAsync(KEY_PREFIX + proveedor);
}

// ============================================================
// Proveedor activo (default global)
// ============================================================

const ACTIVE_PROVEEDOR_KEY = 'llm_active_proveedor';
const ACTIVE_MODEL_KEY = 'llm_active_model';

export async function getActiveProveedor(): Promise<{ proveedor: Proveedor; modelo: string }> {
  const proveedor = (await SecureStore.getItemAsync(ACTIVE_PROVEEDOR_KEY)) as Proveedor | null;
  const modelo = await SecureStore.getItemAsync(ACTIVE_MODEL_KEY);
  const p = proveedor ?? 'openai';
  const def = PROVEEDORES.find((x) => x.id === p)!;
  return { proveedor: p, modelo: modelo ?? def.defaultModel };
}

export async function setActiveProveedor(proveedor: Proveedor, modelo?: string): Promise<void> {
  await SecureStore.setItemAsync(ACTIVE_PROVEEDOR_KEY, proveedor);
  if (modelo) {
    await SecureStore.setItemAsync(ACTIVE_MODEL_KEY, modelo);
  } else {
    await SecureStore.deleteItemAsync(ACTIVE_MODEL_KEY);
  }
}

// ============================================================
// generate() — punto de entrada único, despacha al adapter correcto
// ============================================================

export async function generate(prompt: string, opts: GenerateOptions = {}): Promise<LLMResponse> {
  const active = await getActiveProveedor();
  const key = await getApiKey(active.proveedor);
  if (!key) throw new Error(`No hay API key configurada para ${active.proveedor}. Configura en Settings → API Keys.`);
  const model = opts.model ?? active.modelo;

  switch (active.proveedor) {
    case 'openai':
    case 'openrouter':
    case 'minimax':
    case 'moonshot':
      return openAICompatible(active.proveedor, key, model, prompt, opts);
    case 'anthropic':
      return anthropic(key, model, prompt, opts);
    case 'google':
      return google(key, model, prompt, opts);
  }
}

// ============================================================
// ADAPTERS
// ============================================================

// OpenAI + OpenRouter + MiniMax + Moonshot comparten el mismo formato.
async function openAICompatible(proveedor: Proveedor, key: string, model: string, prompt: string, opts: GenerateOptions): Promise<LLMResponse> {
  const def = PROVEEDORES.find((p) => p.id === proveedor)!;
  const res = await fetch(def.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${key}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        ...(opts.systemPrompt ? [{ role: 'system', content: opts.systemPrompt }] : []),
        { role: 'user', content: prompt },
      ],
      temperature: opts.temperature ?? 0.7,
      max_tokens: opts.maxTokens ?? 2048,
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`${proveedor} ${res.status}: ${errText.slice(0, 200)}`);
  }
  const data = await res.json();
  return {
    texto: data.choices?.[0]?.message?.content ?? '',
    proveedor,
    modelo: model,
    tokensInput: data.usage?.prompt_tokens,
    tokensOutput: data.usage?.completion_tokens,
  };
}

async function anthropic(key: string, model: string, prompt: string, opts: GenerateOptions): Promise<LLMResponse> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: opts.maxTokens ?? 2048,
      system: opts.systemPrompt ?? '',
      messages: [{ role: 'user', content: prompt }],
      temperature: opts.temperature ?? 0.7,
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`anthropic ${res.status}: ${errText.slice(0, 200)}`);
  }
  const data = await res.json();
  return {
    texto: data.content?.[0]?.text ?? '',
    proveedor: 'anthropic',
    modelo: model,
    tokensInput: data.usage?.input_tokens,
    tokensOutput: data.usage?.output_tokens,
  };
}

async function google(key: string, model: string, prompt: string, opts: GenerateOptions): Promise<LLMResponse> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      systemInstruction: opts.systemPrompt ? { parts: [{ text: opts.systemPrompt }] } : undefined,
      generationConfig: {
        temperature: opts.temperature ?? 0.7,
        maxOutputTokens: opts.maxTokens ?? 2048,
      },
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`google ${res.status}: ${errText.slice(0, 200)}`);
  }
  const data = await res.json();
  const texto = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  return {
    texto,
    proveedor: 'google',
    modelo: model,
    tokensInput: data.usageMetadata?.promptTokenCount,
    tokensOutput: data.usageMetadata?.candidatesTokenCount,
  };
}