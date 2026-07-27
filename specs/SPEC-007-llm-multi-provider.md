# SPEC-007: Cliente LLM multi-proveedor

## Estado
✅ Implementado

**Commits:** parte de `ca73cde`

## Contexto

El diferenciador de Idea Collector vs una app de notas es que al final genera un **prompt consolidado** que se puede enviar a un LLM para arrancar el proyecto. Rubén quería poder elegir entre múltiples proveedores (no atarse a uno), comparar resultados, y cambiar fácilmente sin recompilar la app.

Inicialmente planeamos 3 proveedores (OpenAI, Anthropic, Google). Rubén agregó 3 más: **OpenRouter, MiniMax, Kimi K3**, con el razonamiento de que para uso personal, poder A/B testear modelos es crítico.

## Objetivos

1. Cliente unificado que abstrae la API de cada proveedor.
2. 6 proveedores soportados: OpenAI, Anthropic, Google, OpenRouter, MiniMax, Kimi K3.
3. Cambio de proveedor/modelo en caliente sin recompilar la app.
4. API keys cifradas en `expo-secure-store` (Keychain/Keystore).
5. Botón "Generar con LLM" en la pantalla Prompt muestra el output del modelo.

## Fuera de scope

- No incluye UI de Settings para configurar API keys (eso es SPEC-010).
- No incluye A/B testing automático (la idea se hace a mano cambiando el proveedor activo).
- No incluye historial de generaciones (cada generación se pierde al cerrar la pantalla).
- No incluye streaming (las respuestas se esperan completas).
- No incluye rate limiting o manejo de quota.
- No incluye fallback automático entre proveedores.

## Criterios de aceptación

### Funcionales
- [x] 6 proveedores implementados en `src/services/llm.ts`.
- [x] Interfaz `LLMClient` unificada.
- [x] `generate(prompt, opts)` retorna `LLMResponse` con texto + modelo + tokens.
- [x] API keys guardadas en SecureStore.
- [x] Cambio de proveedor activo persiste entre sesiones.
- [x] Botón "Generar con LLM" en pantalla Prompt funciona con el proveedor activo.

### Técnicos
- [x] `expo-secure-store` instalado y usado.
- [x] TypeScript estricto, tipos para `Proveedor` y `LLMResponse`.
- [x] Cada proveedor en una función separada de ~30 líneas (OpenAI-compatible para 4 de ellos, nativos para Anthropic y Google).
- [x] Sin dependencias de SDK pesados (solo `fetch` nativo).

### UX
- [x] Si no hay API key, el botón "Generar con LLM" muestra error claro.
- [x] La pantalla muestra el proveedor activo (ej: "openai / gpt-4o-mini").
- [x] El output del LLM se muestra en una card separada.

## Decisiones de diseño

### Decisión 1: Por qué 6 proveedores (no 1 ni 3)

- **Contexto:** OpenAI es el estándar, Anthropic es fuerte en escritura, Google es multimodal. ¿Por qué más?
- **Razón:** Rubén es single-user con tiempo para experimentar. Poder probar 6 modelos del mismo prompt da información sobre cuál es mejor para SU caso de uso (consolidar ideas en PRD).
- **OpenRouter** en particular es valioso: un solo endpoint da acceso a TODOS los modelos de TODOS los proveedores, incluyendo open source (Llama, Qwen, DeepSeek, Mistral).
- **Trade-off:** Más código que mantener, pero ~30 líneas por proveedor no es problema.

### Decisión 2: 4 proveedores usan formato OpenAI-compatible

- **Opciones consideradas:**
  - **(a) Cada proveedor con su API nativa:** más código, más bugs.
  - **(b) OpenAI, OpenRouter, MiniMax, Kimi K3 usan formato OpenAI-compatible:** un solo adapter, 4 proveedores en ~30 líneas cada uno.
- **Decisión:** (b).
- **Razón:** Esos 4 proveedores son OpenAI-compatible (mismo formato de request/response). Solo Anthropic (Messages API) y Google (Gemini API) tienen formato distinto.
- **Trade-off:** Si un proveedor rompe compat con OpenAI, hay que actualizar el adapter.

### Decisión 3: API keys en SecureStore (no en DB)

- **Contexto:** Las API keys son credenciales sensibles. ¿Dónde guardarlas?
- **Opciones consideradas:**
  - **(a) En SQLite:** persistencia normal, pero texto plano en la DB.
  - **(b) En SecureStore:** cifrado por el SO (Keychain en iOS, EncryptedSharedPreferences en Android).
  - **(c) Pedir al usuario cada vez:** más seguro pero fricción alta.
- **Decisión:** (b) SecureStore.
- **Razón:** Cifrado nativo del SO, sin fricción para el usuario. La DB no tiene acceso a las keys.
- **Trade-off:** Si la app se desinstala, las keys se pierden. Aceptable (es single-device, se reconfigura fácil).

### Decisión 4: Sin UI de Settings en v0.1

- **Contexto:** Las API keys necesitan configurarse. ¿UI en v0.1 o diferir?
- **Decisión:** Diferir a SPEC-010.
- **Razón:** El foco de v0.1 es validar el ciclo de captura + prompt. Configurar API keys es un nice-to-have, no bloqueante. El botón "Copiar al portapapeles" permite usar el prompt sin LLM.
- **Trade-off:** El botón "Generar con LLM" solo funciona si la key está pre-configurada (que en v0.1 requiere edición manual del código, no es práctico).

## Proveedores soportados

| Proveedor | Default | Caso de uso | API |
|---|---|---|---|
| **OpenAI** | `gpt-4o-mini` | Default. Mejor relación costo/calidad, JSON mode estable. | OpenAI-compatible |
| **Anthropic** | `claude-sonnet-4-20250514` | Escritura larga (PRD), mejor seguimiento de instrucciones. | Messages API (nativa) |
| **Google** | `gemini-2.5-flash` | Multimodal, ventana grande. | Gemini API (nativa) |
| **OpenRouter** | `openai/gpt-4o-mini` | Switcher universal: todos los modelos en 1 endpoint. | OpenAI-compatible |
| **MiniMax** | `MiniMax-Text-01` | Alternativa china, contexto amplio. | OpenAI-compatible |
| **Kimi K3** | `moonshot-v1-128k` | Ventana 128k-200k. | OpenAI-compatible |

## Archivos clave

- `src/services/llm.ts` — Cliente unificado + 6 adapters
- `src/services/prompt-generator.ts` — Genera el prompt consolidado (vive separado de llm.ts)
- `app/(main)/prompt.tsx` — UI que muestra el proveedor activo y llama a `generate()`
- `app.json` — No requiere permisos especiales (es HTTP)

## API

```typescript
// src/services/llm.ts
type Proveedor = 'openai' | 'anthropic' | 'google' | 'openrouter' | 'minimax' | 'moonshot';

interface LLMResponse {
  texto: string;
  proveedor: Proveedor;
  modelo: string;
  tokensInput?: number;
  tokensOutput?: number;
}

// Configurar API keys
await setApiKey('openai', 'sk-...');
await setActiveProveedor('anthropic', 'claude-sonnet-4-20250514');

// Generar
const response = await generate(prompt, {
  systemPrompt: '...',
  temperature: 0.7,
  maxTokens: 2048,
});
console.log(response.texto);
```

## Verificación

### Manual en celular
1. (Requiere API key pre-configurada, ver SPEC-010 para UI).
2. En un proyecto, capturar 2-3 ideas.
3. Tocar "🪄 Generar Prompt Maestro" → ver prompt generado.
4. Tocar "Generar con LLM" → ver output del modelo en una card separada.

### Test de cada proveedor
```bash
# Configurar key de cada uno
await setApiKey('openai', process.env.OPENAI_KEY);
await setApiKey('anthropic', process.env.ANTHROPIC_KEY);
// ... etc

# Generar el mismo prompt con cada uno
const prompt = 'Resume en 3 bullets: las 3 ideas del proyecto App para contadores';
for (const proveedor of ['openai', 'anthropic', 'google', 'openrouter', 'minimax', 'moonshot']) {
  await setActiveProveedor(proveedor);
  const response = await generate(prompt);
  console.log(`${proveedor}: ${response.texto.slice(0, 100)}...`);
}
```

## Notas de implementación

### Por qué el cliente unificado no es un wrapper de cada SDK

Hay SDKs oficiales para cada proveedor (openai, @anthropic-ai/sdk, @google/generative-ai). Pero instalar 6 SDKs suma ~20 MB al bundle JS y muchas dependencias transitivas. Usar `fetch` directo contra las APIs HTTP mantiene el bundle chico y la implementación transparente.

### Por qué `gpt-4o-mini` como default

- Es el más barato de OpenAI ($0.15 / 1M tokens input, $0.60 / 1M output).
- JSON mode estable.
- Calidad suficiente para consolidar ideas.
- Si querés mejor calidad, cambiás a `gpt-4o` o `claude-sonnet-4` desde Settings.

### OpenRouter es el "cheat code"

Con OpenRouter configurás UNA API key y tenés acceso a:
- Todos los modelos de OpenAI (gpt-4o, gpt-4o-mini, o1, etc).
- Todos los modelos de Anthropic (claude-3.5-sonnet, claude-3-opus, etc).
- Todos los modelos de Google (gemini-pro, etc).
- Modelos open source (Llama 3.1 405B, Qwen 2.5 72B, DeepSeek V2.5, etc).
- Modelos chinos (DeepSeek, Qwen, Yi).

Cambiar de modelo = cambiar el string `model` en la config. Sin cambiar de proveedor. Es el "modelo universal" para experimentar.

### Por qué no implementamos streaming

Streaming requiere Server-Sent Events (SSE) parsing en el cliente, más complejo que esperar la respuesta completa. Para Idea Collector (consolidar 5-10 ideas), la respuesta típica es ~500-2000 tokens, que llega en 2-8 segundos. UX aceptable sin streaming. Si en el futuro se quiere streaming, es una adición de ~50 líneas.