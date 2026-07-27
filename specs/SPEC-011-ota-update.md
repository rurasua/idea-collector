# SPEC-011: OTA update via GitHub Releases

## Estado
🚧 En progreso

**Branch:** `feat/ota-update-github-releases`

## Contexto

Cada vez que sale una nueva versión de Idea Collector, Rubén tiene que:
1. Conectarse a GitHub desde el navegador.
2. Encontrar el Release nuevo.
3. Descargar el APK.
4. Habilitar "fuentes desconocidas" (la primera vez).
5. Instalar encima del anterior.

Para una app que se actualiza **cada 1-2 semanas**, ese flujo se vuelve fricción. Rubén quiere un aviso dentro de la app que diga "nueva versión disponible" y le permita ir directo al release.

**Decisión de stack:** usamos **GitHub Releases + GitHub API** (no EAS Update). Razones:
- Ya tenemos el repo en GitHub, no agregamos dependencia externa.
- GitHub Releases es gratis, sin auth para lectura, sin rate limit problemático para 1 usuario.
- Vos manejás el versionado explícitamente (tag + APK adjunto).
- Funciona con sideload (no requiere Play Store).

**Limitación importante:** OTA update SOLO actualiza el bundle JS. NO actualiza código nativo (librerías C++, permisos Android). Si una nueva versión cambia una lib nativa, hay que reinstalar el APK manualmente igual. El banner detectará el caso y mostrará "Reinstalar APK requerido" en lugar de "Descargar bundle".

## Objetivos

1. Al iniciar la app, hacer 1 request a `https://api.github.com/repos/rurasua/idea-collector/releases/latest`.
2. Si la versión del último release (`tag_name`) es mayor que la versión actual (`app.json.expo.version`), mostrar un banner arriba del Home.
3. Banner tiene 2 botones: **"Ver en GitHub"** (abre el navegador en la página del release) y **"Más tarde"** (cierra el banner, lo vuelve a mostrar en 24h).
4. Si la app está actualizada, no hacer nada (no mostrar nada).
5. Si la red falla, no romper la app (silent fail).

## Fuera de scope

- No actualiza código nativo (solo JS bundle). Diferido a "auto-install de APK" si Rubén quiere.
- No incluye cache de "última versión vista" (siempre consulta GitHub al abrir). Diferido.
- No incluye prerelease / beta channel. Solo `releases/latest` (excluye drafts y prereleases por default).
- No incluye un feed de "qué hay de nuevo" (release notes). Va al abrir GitHub, que ya tiene el cuerpo del release.
- No funciona con GitHub Enterprise (usa la API pública `api.github.com`).

## Criterios de aceptación

### Funcionales
- [ ] Al abrir la app, en menos de 2s se hace el check.
- [ ] Si hay release nuevo: banner amarillo arriba del Home con texto "Nueva versión v0.2.0 disponible" y botones "Ver en GitHub" / "Más tarde".
- [ ] "Ver en GitHub" abre `https://github.com/rurasua/idea-collector/releases/latest` en el navegador del celular.
- [ ] "Más tarde" cierra el banner y guarda timestamp en SecureStore.
- [ ] Si el último "Más tarde" fue hace menos de 24h, no se muestra el banner aunque haya release nuevo.
- [ ] Si no hay release nuevo: no se muestra banner, no se molesta al usuario.
- [ ] Si la red falla: la app abre normalmente, no se muestra banner, no se loguea error visible.
- [ ] Si la versión actual es la última: no se muestra banner.

### Técnicos
- [ ] TypeScript estricto, `npx tsc --noEmit` pasa.
- [ ] No requiere nuevas dependencias npm.
- [ ] Usa `fetch` nativo.
- [ ] Usa `expo-secure-store` para persistir el "Más tarde".
- [ ] Usa `expo-web-browser` o `Linking` para abrir el navegador (Linking ya está disponible, no requiere deps).
- [ ] Compara versiones con semver (parse manual, sin librería externa).

### UX
- [ ] Banner aparece arriba del header de Home (no lo desplaza).
- [ ] Banner es dismissible con gesto (swipe) o botón.
- [ ] Banner tiene un ícono/emoji distintivo (✨) y un color de acento.
- [ ] No aparece banner si la app está en modo dev (no release).
- [ ] El request a GitHub se hace UNA SOLA VEZ al abrir la app (no polling).

## Decisiones de diseño

### Decisión 1: GitHub Releases vs EAS Update

- **Opciones consideradas:**
  - **(a) EAS Update** (oficial de Expo): bundle OTA nativo, transparente. PERO requiere cuenta Expo + token + cloud.
  - **(b) GitHub Releases + banner con link**: manual pero sin dependencias externas.
  - **(c) Custom OTA server** (S3, R2, etc.): máximo control, mucho setup.
- **Decisión:** (b).
- **Razón:** Cero cuentas externas, cero servicios pagos, flujo de release simple (vos tag + APK). Suficiente para single-user.
- **Trade-off:** No es auto-update real (es "notificación + link"). El usuario tiene que descargar e instalar manualmente. Para un proyecto personal sideload, eso está OK.

### Decisión 2: Comprobar al abrir la app vs polling continuo

- **Opciones consideradas:**
  - **(a) Al abrir la app (en useEffect de Home).**
  - **(b) Polling cada N horas (background fetch).**
  - **(c) Solo cuando el usuario entra a Settings.**
- **Decisión:** (a).
- **Razón:** Mínimo overhead (1 request), suficiente para nuestro caso. Si Rubén abre la app una vez al día, ve el banner. Background fetch agrega complejidad (permisos, batería) para poco beneficio.

### Decisión 3: Semver parsing manual vs librería

- **Opciones consideradas:**
  - **(a) `semver` lib** (15 KB, dep extra).
  - **(b) Parser custom de `vX.Y.Z` a tuplas.**
- **Decisión:** (b).
- **Razón:** 8 líneas, sin dependencia. Solo comparamos `major`, `minor`, `patch`.

### Decisión 4: Banner vs modal full-screen

- **Decisión:** Banner arriba del Home.
- **Razón:** No interrumpe el flujo. Si no querés actualizar, no actualizás. Si querés, 1 tap te lleva al release.

### Decisión 5: "Más tarde" recordatorio de 24h

- **Razón:** Si el usuario clickea "Más tarde" no quiero ser pesado. 24h es suficiente para que no se le olvide pero no molesta.
- **Decisión:** persistir timestamp en SecureStore. Si `now - dismissedAt < 24h`, no mostrar.

## Archivos clave

- `app/(main)/home.tsx` — Agrega `<UpdateBanner>` arriba del FlatList.
- `src/services/update-checker.ts` (NEW) — Lógica de check + parse semver.
- `src/components/UpdateBanner.tsx` (NEW) — Componente visual del banner.

## API

```typescript
// src/services/update-checker.ts
export interface UpdateInfo {
  available: boolean;
  currentVersion: string;
  latestVersion: string;
  releaseUrl: string;
  releaseNotes?: string;
  publishedAt: string;
}

export async function checkForUpdate(currentVersion: string): Promise<UpdateInfo | null>;

// src/components/UpdateBanner.tsx
<UpdateBanner info={updateInfo} onDismiss={() => void} />
```

## Verificación

### Automática
```bash
cd C:\projects\idea-collector
npx tsc --noEmit
# debe pasar sin errores
```

### Manual en celular (prueba end-to-end)
1. La app tiene versión 0.1.0 instalada.
2. Vos (en PC) tag el repo: `git tag v0.2.0` y push: `git push origin v0.2.0`.
3. Andá a GitHub → Releases → "Create release from tag v0.2.0" → Publish (sin adjuntar APK por ahora, solo para probar el banner).
4. Esperá 1-2 min (GitHub procesa).
5. En el celular, abrí la app → ves banner amarillo arriba "✨ Nueva versión v0.2.0 disponible".
6. Tocá "Ver en GitHub" → abre el navegador en la página del release.
7. Tocá "Más tarde" → banner desaparece.
8. Cerrá y reabrí la app → banner NO aparece (faltan 24h).
9. (Avanzar manualmente el timestamp en SecureStore, o esperar 24h, para test de reaparición).

### Test negativo
1. No hay release nuevo (tag no existe o es menor) → no se muestra banner.
2. Sin red (modo avión) → la app abre normal, no se muestra banner, no se ve error.

## Notas de implementación

### Por qué Linking y no expo-web-browser

`expo-web-browser` abre el navegador in-app (SafariViewController / Chrome Custom Tab), mejor UX que Linking (que abre el navegador externo). Pero no lo tenemos instalado. Para v0.1 alcanza con Linking. Si querés in-app browser, agregar dep es 30 seg.

### Por qué fetch directo y no Octokit

Octokit es la SDK oficial de GitHub, ~100 KB. Para 1 endpoint (`GET /repos/{owner}/{repo}/releases/latest`), `fetch` directo es suficiente y no agrega deps.

### Edge cases del semver parser

- "v0.2.0" → ok.
- "0.2.0" (sin 'v') → ok (strip prefix).
- "v0.2.0-beta.1" → por simplicidad, comparado como `0.2.0` (ignora pre-release). Es el comportamiento default de `releases/latest` igual.
- null o string vacío → return null (silent fail).

### Rate limit de GitHub API

60 requests/hora sin auth. Si la app se abre 60 veces por hora (no va a pasar), llegás al límite. Después necesitarías token. Para uso personal, no es problema.

### Privacidad

El request a `api.github.com` filtra tu IP a GitHub, pero NO envía ningún dato personal. Es anónimo. No requiere consentimiento LFPDPPP.