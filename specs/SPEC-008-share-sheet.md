# SPEC-008: Share Sheet (captura desde otras apps)

## Estado
🚧 En progreso

**Branch:** `feat/share-sheet`

## Contexto

Hoy el ciclo de captura es: usuario abre Idea Collector → "+ Nueva idea" → escribe. Eso requiere que el usuario esté **dentro de Idea Collector** cuando tiene la idea. El caso de uso real es distinto:

> *Usuario está scrolleando YouTube, ve un video inspirador sobre SaaS vertical, lo quiere guardar como idea en su proyecto "App para contadores".*

Con Share Sheet, desde YouTube toca Compartir → Idea Collector aparece en la lista → guarda el link como referencia al proyecto. **Una acción, fuera de la app, sin abrir la app.**

Este es el caso de uso diferenciador de Idea Collector vs una app de notas común. El PRD §6.4 lo describe como flujo principal de captura.

## Objetivos

1. La app Idea Collector aparece en el menú Compartir de Android para **URLs** y **texto**.
2. Al elegirla, se abre la app en una pantalla "Post-Share" con:
   - Preview del contenido compartido (URL, thumbnail, texto).
   - Selector de proyecto destino (con búsqueda por nombre).
   - Botón "Guardar como idea" → crea la idea con la URL como descripción inicial.
3. La idea se asocia al proyecto elegido con estado `referencia`.
4. Si la URL es de YouTube, IG, X o similar, **se extrae el dominio como tag automático** (sin scrape del contenido).
5. Si la app se está abriendo por primera vez, el seeder no se vuelve a correr (la persistencia funciona).

## Fuera de scope

- No incluye scrape de contenido de la URL (no descarga título/descripción/thumbnail). Solo guarda la URL + dominio como tag.
- No incluye captura de imágenes (eso es SPEC-012).
- No incluye OCR (eso es SPEC-012).
- No incluye preview embebido (no abre WebView del link). La idea queda con la URL como texto.
- No incluye compartir desde Idea Collector a otras apps (solo IN, no OUT).

## Criterios de aceptación

### Funcionales
- [ ] Desde YouTube, al tocar Compartir sobre un video → Idea Collector aparece en la lista de apps.
- [ ] Al elegir Idea Collector, se abre la app (no requiere login ni nada).
- [ ] Se muestra una pantalla con: la URL pegada + un selector de proyecto + un botón "Guardar".
- [ ] El usuario puede buscar un proyecto por nombre en el selector.
- [ ] Al tocar "Guardar" → la idea se crea con título "Referencia: [dominio]" + descripción = URL.
- [ ] El tag se agrega automáticamente: dominio (ej: "youtube.com", "instagram.com").
- [ ] Después de guardar → toast "✓ Guardado en [proyecto]" → la app navega al detalle del proyecto.
- [ ] Si la app está cerrada, al elegir Compartir → Idea Collector se abre en frío y va directo a Post-Share.
- [ ] Si la app está abierta, al elegir Compartir → navega a Post-Share (no se duplica).
- [ ] Compartir texto (no URL) también funciona: el texto se guarda como descripción de la idea.

### Técnicos
- [ ] Plugin `react-native-receive-sharing-intent` instalado y configurado.
- [ ] Configuración nativa en `AndroidManifest.xml` con `<intent-filter>` para `ACTION_SEND` con `text/plain` y `text/*`.
- [ ] TypeScript estricto, `npx tsc --noEmit` pasa.
- [ ] No requiere nuevos permisos sensibles.
- [ ] `expo prebuild --clean` + reaplicar signingConfigs + splits (workflow conocido).

### UX
- [ ] Pantalla "Post-Share" tiene un título claro: "Guardar como idea".
- [ ] Selector de proyecto es buscable (no solo dropdown).
- [ ] Si no hay proyectos, CTA "Crear primer proyecto" en vez del selector.
- [ ] Dark mode aplicado consistentemente.
- [ ] Back gesture de Android desde Post-Share → cierra la app (porque entró por share, no por navegación normal).

## Decisiones de diseño

### Decisión 1: react-native-receive-sharing-intent vs expo-sharing-receiver

- **Opciones consideradas:**
  - **(a) `react-native-receive-sharing-intent`**: la librería más usada para Share Sheet en RN. Maneja texto, URLs, imágenes. Requiere config nativa.
  - **(b) `expo-sharing-receiver`** (oficial Expo): experimental, menos maduro.
  - **(c) `expo-intent-launcher`** + deep linking custom: complejo, reinventar la rueda.
- **Decisión:** (a).
- **Razón:** Maduro (2019+), mantiene releases recientes, bien documentado, comunidad grande.

### Decisión 2: Nueva pantalla "Post-Share" vs Modal vs navegar a Home

- **Decisión:** Pantalla dedicada `app/(main)/post-share.tsx`.
- **Razón:** UX clara: "venís de afuera, no es navegación normal, no tenés contexto de proyecto". Una pantalla dedicada con su header permite:
  - Selector de proyecto prominent.
  - Preview del contenido compartido.
  - CTA "Guardar" explícito.
  - Back que cierre la app (no vuelve a home).

### Decisión 3: ¿Scrape del contenido o solo URL?

- **Decisión:** Solo URL + dominio como tag.
- **Razón:** Scrape requiere fetch + parse HTML por cada URL compartida = latencia + batería + complejidad. Para v0.1 alcanza con guardar la URL. El scrape se puede agregar en v0.2.
- **Trade-off:** El usuario ve un preview menos rico. Pero el ciclo es "guardar rápido, organizar después" (la promesa del producto).

### Decisión 4: Idea nueva o Referencia nueva entidad

- **Opciones consideradas:**
  - **(a) Idea normal con la URL como descripción** (mismo modelo actual).
  - **(b) Nueva entidad `Referencia` con FK a Idea**.
- **Decisión:** (a).
- **Razón:** Mantener el modelo de datos simple. La URL es texto, encaja en `Idea.descripcion`. La distinción visual es por tag `referencia` o por estado futuro.
- **Trade-off:** Si después se quiere modelar Referencia como entidad (con metadata scrapeada, thumbnail, etc), hay que migrar. Pero v0.1 no lo necesita.

### Decisión 5: Dominio como tag automático

- **Decisión:** Sí, el dominio se agrega al `tags` array de la idea.
- **Razón:** Filtrar ideas por fuente ("todas las que saqué de YouTube") es útil para el drill-down.
- **Trade-off:** Más tags = más ruido visual. Pero es fácil de ignorar.

## Archivos clave

- `app/(main)/post-share.tsx` (NEW) — Pantalla de captura post-share
- `app/_layout.tsx` (MODIFY) — Registra la ruta `post-share`
- `src/services/share-handler.ts` (NEW) — Lógica de extracción de URL + dominio
- `src/store/ideas.ts` (MODIFY) — Helper `createFromShare()` que envuelve la creación con tags
- `app.json` (MODIFY) — Plugin `react-native-receive-sharing-intent`
- `android/app/src/main/AndroidManifest.xml` (MODIFY) — `<intent-filter>` para `ACTION_SEND` (re-aplicar tras prebuild)

## API

```typescript
// src/services/share-handler.ts
export interface SharedContent {
  type: 'url' | 'text';
  url?: string;
  text?: string;
  domain?: string;  // extraido de la URL
}

export function parseSharedContent(intent: Intent): SharedContent | null;
```

## Verificación

### Manual en celular
1. Instalar APK release (necesita prebuild + re-firma).
2. Abrir YouTube (o cualquier app) → tocar Compartir sobre un video.
3. En el menú Compartir, buscar "Idea Collector" → tocarla.
4. Se abre la app en la pantalla "Post-Share" con la URL pegada.
5. Tocar el selector de proyecto → elegir uno (ej: "App para contadores").
6. Tocar "Guardar" → toast "✓ Guardado" → navegar al detalle del proyecto.
7. Verificar que la idea aparece en la lista con tag "youtube.com".

### Test negativo
1. Compartir texto sin URL (ej: una nota de Google Keep) → la app abre en Post-Share, el texto se guarda como descripción de la idea.
2. Sin proyectos en la app → CTA "Crear primer proyecto" en vez del selector.

## Notas de implementación

### Por qué `react-native-receive-sharing-intent` y no `expo-sharing-receiver`

El segundo es experimental, sin releases estables a la fecha. El primero tiene ~6 años de uso, maneja correctamente los edge cases de Android (app cerrada, app abierta en otra pantalla, app en background).

### El problema de "app cerrada vs app abierta"

`react-native-receive-sharing-intent` resuelve esto internamente: si la app está cerrada, la abre; si está abierta, navega al evento. Pero el código de navegación depende de cómo se setea el listener (en `_layout.tsx` para cold start, en `useEffect` del Post-Share para hot).

### Re-aplicar AndroidManifest.xml después de prebuild

Igual que con `build.gradle` (SPEC-003), `expo prebuild --clean` resetea el manifest. El plugin debería agregarlo automáticamente via `app.json`, pero si no funciona, hay que editar a mano. Probar primero con el plugin, fallback a edit manual.

### Edge cases del dominio

- `https://www.youtube.com/watch?v=abc123` → dominio: `youtube.com` (strip www).
- `https://youtu.be/abc123` → dominio: `youtu.be`.
- `https://instagram.com/p/abc` → dominio: `instagram.com`.
- Texto sin URL (ej: "Acabo de tener una idea para...") → no hay dominio, se guarda como texto.
- URL malformada → se guarda el texto crudo, sin tag.