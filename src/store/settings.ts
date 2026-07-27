// Store global de settings (SPEC-010).
// Carga API keys cifradas desde SecureStore al iniciar la app.
// Permite cambiar proveedor/modelo activo en caliente (sin recompilar).

import { create } from 'zustand';
import {
  PROVEEDORES,
  getApiKey,
  setApiKey,
  deleteApiKey,
  type Proveedor,
} from '@/services/llm';

const ACTIVE_PROVIDER_KEY = 'llm_active_provider';
const ACTIVE_MODEL_KEY = 'llm_active_model';

export const MODELOS_POR_PROVEEDOR: Record<Proveedor, string[]> = {
  openai: ['gpt-4o-mini', 'gpt-4o', 'o1-mini', 'o1-preview', 'gpt-3.5-turbo'],
  anthropic: ['claude-sonnet-4-20250514', 'claude-3-5-sonnet-20241022', 'claude-3-haiku-20240307'],
  google: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-1.5-pro', 'gemini-1.5-flash'],
  openrouter: ['openai/gpt-4o-mini', 'anthropic/claude-3.5-sonnet', 'google/gemini-pro-1.5', 'meta-llama/llama-3.1-405b-instruct'],
  minimax: ['MiniMax-Text-01', 'abab6.5s-chat', 'abab6.5-chat'],
  moonshot: ['moonshot-v1-128k', 'moonshot-v1-32k', 'moonshot-v1-8k'],
};

export interface SettingsState {
  loaded: boolean;
  apiKeys: Record<Proveedor, string | null>;
  providerActivo: Proveedor;
  modeloActivo: string;
  load: () => Promise<void>;
  saveKey: (proveedor: Proveedor, key: string) => Promise<void>;
  clearKey: (proveedor: Proveedor) => Promise<void>;
  setProviderActivo: (proveedor: Proveedor, modelo: string) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  loaded: false,
  apiKeys: {
    openai: null,
    anthropic: null,
    google: null,
    openrouter: null,
    minimax: null,
    moonshot: null,
  },
  providerActivo: 'openai',
  modeloActivo: 'gpt-4o-mini',

  load: async () => {
    if (get().loaded) return;
    const providers = PROVEEDORES.map((p) => p.id) as Proveedor[];
    const keys = await Promise.all(providers.map((p) => getApiKey(p)));
    const apiKeys: Record<Proveedor, string | null> = {
      openai: keys[0], anthropic: keys[1], google: keys[2],
      openrouter: keys[3], minimax: keys[4], moonshot: keys[5],
    };
    // Cargar provider/modelo activo desde SecureStore.
    const SecureStore = await import('expo-secure-store');
    const activeProv = (await SecureStore.getItemAsync(ACTIVE_PROVIDER_KEY)) as Proveedor | null;
    const activeModel = await SecureStore.getItemAsync(ACTIVE_MODEL_KEY);
    set({
      loaded: true,
      apiKeys,
      providerActivo: activeProv ?? 'openai',
      modeloActivo: activeModel ?? 'gpt-4o-mini',
    });
  },

  saveKey: async (proveedor, key) => {
    await setApiKey(proveedor, key);
    set({ apiKeys: { ...get().apiKeys, [proveedor]: key } });
  },

  clearKey: async (proveedor) => {
    await deleteApiKey(proveedor);
    set({ apiKeys: { ...get().apiKeys, [proveedor]: null } });
  },

  setProviderActivo: async (proveedor, modelo) => {
    const SecureStore = await import('expo-secure-store');
    await SecureStore.setItemAsync(ACTIVE_PROVIDER_KEY, proveedor);
    await SecureStore.setItemAsync(ACTIVE_MODEL_KEY, modelo);
    set({ providerActivo: proveedor, modeloActivo: modelo });
  },
}));