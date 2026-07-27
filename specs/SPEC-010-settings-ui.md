# SPEC-010: Settings UI para configurar API keys del LLM

## Estado
🚧 En progreso

**Branch:** `feat/settings-ui`
**PR / Issue:** —

## Contexto

SPEC-007 implementó el cliente LLM multi-proveedor (6 proveedores: OpenAI, Anthropic, Google, OpenRouter, MiniMax, Kimi K3), las API keys se cifran en `expo-secure-store`, y el proveedor/modelo activo está persistido. **Pero falta UI para que el usuario los configure.** Sin esto, "Generar con LLM" en la pantalla Prompt solo es accesible si pre-configurás las keys por código (no es práctico).

La pantalla Settings vive en el PRD §6.1 como tab "Settings" en la tab bar inferior, pero la tab bar nunca se implementó (decisión de v0.1 para evitar complejidad). En su lugar, **acceso a Settings desde el ícono de ⚙️ en el header de Home**.

## Objetivos

1. Una pantalla `Settings` accesible desde el ⚙️ en el header de Home.
2. Sección **API Keys**: input por cada uno de los 6 proveedores, con botón "Test" y "Limpiar".
3. Sección **Proveedor activo**: dropdown con los 6 proveedores, select de modelo (dependiente del proveedor), preview "X caracteres en uso".
4. Sección **Storage**: tamaño de la DB en MB, botón "Exportar DB como JSON", botón "Limpiar todos los proyectos demo".
5. Sección **Acerca de**: versión de la app, link al repo GitHub, botón "Ver Aviso de Privacidad".
6. Al volver de Settings, los cambios (proveedor activo, modelo) se reflejan inmediatamente en la pantalla Prompt.

## Fuera de scope

- No incluye UI de temas (light/dark/system). Dark mode only forever.
- No incluye UI de tags ni categorías. Diferido.
- No incluye sync ni configuración de cuenta. Single-user forever.
- No incluye configuración de Focus Session timers / check-ins. Diferido a SPEC-011.
- No incluye onboarding tutorial. Diferido a SPEC-018.
- No incluye SQLCipher toggle. Diferido a SPEC-019.

## Criterios de aceptación

### Funcionales
- [ ] Pantalla `Settings` accesible desde el ⚙️ en Home.
- [ ] Tab "API Keys" muestra 6 inputs (uno por proveedor), cada uno con:
  - Label del proveedor y modelo default.
  - Input password (oculto por defecto, botón 👁️ para mostrar).
  - Botón "Guardar" que persiste en SecureStore.
  - Botón "Probar" que hace una llamada barata al endpoint `/v1/models` (OpenAI) o equivalente.
  - Botón "Limpiar" que borra la key.
- [ ] Tab "Proveedor activo" muestra:
  - Dropdown con los 6 proveedores.
  - Al elegir uno, select de modelo muestra los modelos disponibles (hardcoded por proveedor).
  - Botón "Guardar" persiste en SecureStore.
  - Preview: "Proveedor activo: openai / gpt-4o-mini".
- [ ] Tab "Storage" muestra:
  - Tamaño de la DB en MB (`SELECT page_count * page_size FROM pragma_page_count, pragma_page_size`).
  - Conteo de proyectos y de ideas.
  - Botón "Exportar DB como JSON" → genera un JSON con todas las tablas y lo copia al portapapeles.
- [ ] Tab "Acerca de" muestra:
  - Versión de la app y del proyecto.
  - Link al repo: `https://github.com/rurasua/idea-collector`.
  - Botón "Aviso de Privacidad" → abre modal con el texto de §11.2 del PRD.
- [ ] Al volver de Settings a Prompt, los cambios (proveedor activo, modelo) se ven reflejados.

### Técnicos
- [ ] TypeScript estricto, `npx tsc --noEmit` pasa.
- [ ] No requires nuevos permisos de Android.
- [ ] No requires nuevas dependencias npm.
- [ ] Usa `expo-secure-store` (ya instalado).
- [ ] Usa `expo-clipboard` (ya instalado).
- [ ] Pantalla navegable con `router.push` (no tab bar).

### UX
- [ ] Todos los inputs son password por defecto, con botón 👁️ para mostrar.
- [ ] Los dropdowns de proveedor/modelo son `<Pressable>` que abren un modal con la lista, no `<Picker>` nativo (que es feo en dark mode).
- [ ] Confirmación con `Alert.alert` antes de "Limpiar API key" y "Exportar DB".
- [ ] Dark mode aplicado consistentemente.
- [ ] Back gesture de Android vuelve a Home.

## Decisiones de diseño

### Decisión 1: Acceso desde ⚙️ en header (no tab bar)

- **Contexto:** El PRD original tenía Settings como tab de la tab bar inferior. La tab bar nunca se implementó.
- **Decisión:** Settings accesible desde el ícono ⚙️ en el header de Home (`app/(main)/home.tsx`).
- **Razón:** Menos arquitectura que una tab bar, mismo resultado. El header de Home es visible solo cuando hay scroll up, pero el ⚙️ es discoverable desde el primer launch.
- **Trade-off:** Menos descubrible que una tab bar siempre visible. Cuando haya 4+ secciones (Settings, Profile, Storage, About), habría que reconsiderar.

### Decisión 2: API keys como password, no como text

- **Razón:** Seguridad. Alguien con acceso al celular (screenshot, hombro surfing) no debe ver las keys.
- **Decisión:** `secureTextEntry={true}` por defecto, con botón 👁️ para toggle.
- **Trade-off:** Pequeña fricción para escribir/pegar keys. Pero es práctica estándar.

### Decisión 3: Dropdown custom en lugar de Picker nativo

- **Razón:** El `<Picker>` de React Native se ve mal en dark mode (los estilos no se pueden controlar bien en Android). Implementamos un dropdown custom que abre un modal con la lista.
- **Costo:** ~50 líneas de código por dropdown.
- **Beneficio:** UX consistente con el resto de la app.

### Decisión 4: "Probar" solo verifica conectividad, no genera un prompt

- **Razón:** Un "test" debe ser rápido y barato. Llamar a un endpoint de "listar modelos" (que cada proveedor expone en distinto path) es la forma estándar de verificar que la key es válida.
- **Endpoints por proveedor:**
  - OpenAI: `GET https://api.openai.com/v1/models`
  - Anthropic: `POST https://api.anthropic.com/v1/messages` con `max_tokens: 1` (no tienen endpoint de "list models")
  - Google: `GET https://generativelanguage.googleapis.com/v1beta/models?key=API_KEY`
  - OpenRouter: `GET https://openrouter.ai/api/v1/models`
  - MiniMax: `GET https://api.MiniMax.chat/v1/models` (compatible con OpenAI)
  - Kimi K3: `GET https://api.moonshot.cn/v1/models` (compatible con OpenAI)
- **Decisión:** 4 de los 6 usan `GET /v1/models` (OpenAI-compatible). Anthropic usa un POST mínimo. Google usa un GET con key en query.
- **Trade-off:** Más código que un "test" genérico, pero es lo correcto.

### Decisión 5: Modelos hardcoded por proveedor

- **Razón:** Listar los modelos dinámicamente desde la API de cada proveedor agrega 6 endpoints más para mantener. Los modelos default por proveedor están documentados en el PRD §3.1.
- **Decisión:** Cada proveedor tiene un array hardcoded de modelos disponibles en el dropdown, con el default seleccionado.
- **Trade-off:** Si el proveedor agrega un modelo nuevo, hay que actualizar el código. Pero es raro y se nota.

## Archivos clave

- `app/(main)/settings.tsx` — Pantalla Settings (NEW)
- `app/(main)/home.tsx` — Agrega ⚙️ en el header (MODIFY)
- `src/services/llm.ts` — Agrega `testConnection(proveedor)` para validar key (MODIFY)
- `src/db/client.ts` — Agrega `getDatabaseSize()` y `exportAllAsJson()` (MODIFY)
- `app/_layout.tsx` — Registra la ruta `settings` (MODIFY)

## API

```typescript
// src/services/llm.ts
export interface TestResult {
  ok: boolean;
  message: string;
  latencyMs?: number;
}
export async function testConnection(proveedor: Proveedor, apiKey: string): Promise<TestResult>;

// src/db/client.ts
export async function getDatabaseSize(): Promise<number>; // bytes
export async function exportAllAsJson(): Promise<string>; // JSON.stringify

// Settings store (NEW)
export interface SettingsState {
  apiKeys: Record<Proveedor, string | null>;
  providerActivo: Proveedor;
  modeloActivo: string;
  loadFromSecureStore: () => Promise<void>;
  setApiKey: (proveedor: Proveedor, key: string | null) => Promise<void>;
  setProviderActivo: (proveedor: Proveedor, modelo: string) => Promise<void>;
}
```

## Verificación

### Automática
```bash
cd C:\projects\idea-collector
npx tsc --noEmit
# debe pasar sin errores
```

### Manual en celular
1. Home → tap ⚙️ arriba a la derecha → ver pantalla Settings.
2. Tab "API Keys" → tap 👁️ de "OpenAI" → input se vuelve visible.
3. Pegar una key de OpenAI → tap "Guardar" → ver "✓ Guardado".
4. Tap "Probar" → ver "✓ Conectado en 234ms" o error.
5. Tab "Proveedor activo" → seleccionar "Anthropic" → seleccionar "claude-sonnet-4-20250514" → Guardar.
6. Tab "Storage" → ver "DB: 0.8 MB · 3 proyectos · 9 ideas".
7. Tab "Acerca de" → tap "Ver Aviso de Privacidad" → modal con texto LFPDPPP.
8. Back → Home → ir a Prompt → ver "Proveedor activo: anthropic / claude-sonnet-4-20250514".

## Notas de implementación

### Por qué Settings como pantalla y no como modal

Pantalla completa (no modal) porque Settings tiene 4 tabs con formularios largos. Un modal con tabs sería apretado en mobile.

### Por qué no usar Expo vector icons

El PRD establece que no usamos NativeWind (decisión de v0.1). Los íconos ⚙️, 👁️, 🪄, etc. son **emojis** directamente en el texto. Más simple, no requiere dependencia.

### Estructura visual de la pantalla Settings

```
┌─────────────────────────────────────────────────┐
│ ← Settings                                       │
├─────────────────────────────────────────────────┤
│ ┌─────────────────────────────────────────────┐ │
│ │ [API Keys]  [Activo]  [Storage]  [Acerca]   │ │ ← tabs horizontales (Pressable)
│ └─────────────────────────────────────────────┘ │
│                                                  │
│ API KEYS                                         │
│                                                  │
│ OpenAI (gpt-4o-mini)                            │
│ [••••••••••••••••] [👁️] [Probar] [Limpiar]       │
│                                                  │
│ Anthropic (claude-sonnet-4-20250514)            │
│ [••••••••••••••••] [👁️] [Probar] [Limpiar]       │
│                                                  │
│ ... (4 más)                                      │
└─────────────────────────────────────────────────┘
```

Cada tab es un bloque de UI. El switch es local con `useState`, no requiere navegar.

### Esquema de tabs

En lugar de 4 pantallas separadas, usamos un solo `<View>` con bloques condicionales. Esto simplifica la navegación y es más rápido de implementar.