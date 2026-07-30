# PLAYBOOK — Idea Collector · Receta operativa por módulo

> **Propósito:** cuando el usuario pida una feature nueva, **leer este archivo primero**, detectar qué módulos toca, y ejecutar sin improvisar. El `RUNBOOK.md` cubre setup/instalación; este PLAYBOOK cubre **cómo trabajar con cada módulo del stack** y los **bugs que ya pagamos**.

**Stack del proyecto:**
- Expo SDK 57 + React Native 0.81 + TypeScript estricto
- Expo Router (file-based, con grupos `(main)`, `(share)`)
- `op-sqlite` (JSI, NO `expo-sqlite`)
- Zustand para estado global
- `expo-camera` + `react-native-mlkit-ocr` (SPEC-012)
- `expo-speech-recognition` (vOz, SPEC-013)
- `expo-file-system` v57 (API legacy en `/legacy`)
- `expo-sharing` para system share sheet
- `expo-document-picker` para file picker
- `lucide-react-native` + `react-native-svg` para iconos
- OTA updates via GitHub Releases (SPEC-011)

**Reglas de oro (leer antes de hacer cualquier cambio):**

1. **NUNCA tocar `src/db/*`**, `src/store/*`, `src/services/*`, manifest, ni keystore sin confirmar con el usuario.
2. **Después de cada `prebuild --clean`**, reaplicar signingConfigs + AndroidManifest + `gradle.properties` (ver RUNBOOK §11).
3. **Bumpear `versionCode` en `android/app/build.gradle`** además del `app.json` (prebuild lo resetea).
4. **TS compila sin errores = prerrequisito absoluto** antes de commit.
5. **Verificación ad-hoc antes de declarar terminado** (script Python en `%TEMP%/hermes-verify-*.py`).

---

## 📑 Índice de módulos

1. [Setup inicial del proyecto](#1-setup-inicial)
2. [Persistencia: SQLite + op-sqlite + DB client](#2-sqlite)
3. [Estado global: Zustand store](#3-zustand)
4. [Routing: Expo Router](#4-router)
5. [UI: Modal centrado + FAB](#5-modal)
6. [Imágenes: Cámara + OCR](#6-camera)
7. [Voz: Speech-to-text](#7-voice)
8. [Share Sheet: Recibir de otras apps](#8-share-sheet)
9. [File System: leer/escribir archivos](#9-filesystem)
10. [Sharing: compartir archivos del app](#10-sharing)
11. [Document picker: elegir archivos](#11-document-picker)
12. [Iconos: lucide-react-native](#12-icons)
13. [Build release: APK sideload](#13-build)
14. [OTA updates: GitHub Releases](#14-ota)
15. [Bugs ya corregidos (memoria)](#15-bugs)

---

## 1. Setup inicial

**Ver `RUNBOOK.md` §1-3** para Windows + crear proyecto + instalar deps.

**Dependencias clave del proyecto (al día 2026-07):**

```json
{
  "expo": "~57.0.8",
  "expo-router": "~57.0.8",
  "expo-camera": "~57.0.3",
  "expo-speech-recognition": "^56.0.1",
  "expo-image-picker": "~57.0.6",
  "expo-file-system": "~57.0.1",
  "expo-document-picker": "~57.0.1",
  "expo-sharing": "~57.0.8",
  "react-native-mlkit-ocr": "^1.0.7",
  "op-sqlite": "^11.0.0",
  "lucide-react-native": "^1.27.0",
  "react-native-svg": "^15.15.5",
  "react-native-receive-sharing-intent": "^2.0.0",
  "react-native-screens": "~4.0.0",
  "react-native-gesture-handler": "~2.0.0",
  "react-native-safe-area-context": "~4.10.0",
  "react-native-reanimated": "~4.0.0",
  "zustand": "^5.0.0"
}
```

**Ruta del proyecto:** `C:\projects\idea-collector\` (sin espacios, crítico para evitar bug de CMake "manifest still dirty after 100 tries").

---

## 2. SQLite (op-sqlite)

**Archivos:** `src/db/client.ts`, `src/db/schema.ts`, `src/db/init.ts`, `src/db/seed.ts`.

### 2.1 Patrón del DB client

Todas las queries se exportan como funciones nombradas. NO usar SQL inline en los stores o screens.

```typescript
// src/db/client.ts
export async function listIdeasByProyecto(proyectoId: string): Promise<Idea[]> {
  const db = await getDatabase();
  const result = db.executeSync(
    'SELECT * FROM ideas WHERE proyecto_id = ? ORDER BY created_at DESC',
    [proyectoId],
  );
  return (result.rows ?? []).map((r: any) => rowToIdea(r));
}
```

### 2.2 Patrón modo "sin DB" resilente

`getDatabase()` debe **nunca tirar error** durante el primer load, porque la app puede arrancar antes de que `initDatabase()` termine. Patrón:

```typescript
export async function getDatabase(): Promise<DB> {
  if (dbInstance) return dbInstance;
  const db = open({
    name: 'IdeaCollector.db',
    location: 'default',
  });
  dbInstance = db;     // guarda la instancia ANTES de init
  return db;
}
```

Y los stores deben intentar usar la DB y, si falla, devolver arrays vacíos:

```typescript
load: async () => {
  try {
    const proyectos = await db.listProyectos();
    set({ proyectos, loaded: true });
  } catch (err) {
    console.warn('load() failed (modo sin DB):', String(err));
    set({ proyectos: [], loaded: true });  // marca cargado igual para no loop
  }
}
```

### 2.3 Schema con FK + CASCADE

```sql
CREATE TABLE proyectos (
  id TEXT PRIMARY KEY,
  titulo TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'capturando',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE ideas (
  id TEXT PRIMARY KEY,
  proyecto_id TEXT REFERENCES proyectos(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  ...
);
```

### 2.4 Migración idempotente

Si agregás una columna a una tabla existente, NO uses `ALTER TABLE` directo (falla la segunda vez). Patrón:

```typescript
// src/db/init.ts
try {
  db.executeSync('ALTER TABLE ideas ADD COLUMN imagen_path TEXT');
} catch (e) {
  // columna ya existe, ignore
  console.warn('Migracion ya aplicada o no necesaria:', String(e));
}
```

### 2.5 Bug histórico: `expo-sqlite` vs `op-sqlite`

**Usar `op-sqlite` SIEMPRE.** `expo-sqlite` (nativo de Expo) tiene problemas de binding. Si alguien sugiere instalar `expo-sqlite`, rechazarlo.

---

## 3. Zustand stores

**Archivos:** `src/store/proyectos.ts`, `src/store/ideas.ts`.

### 3.1 Patrón: cached load + acciones de mutación directa

```typescript
export const useProyectosStore = create<ProyectosState>((set, get) => ({
  proyectos: [],
  loaded: false,
  loading: false,

  // cached load: si ya cargó, no hace nada
  load: async () => {
    if (get().loaded || get().loading) return;
    set({ loading: true });
    try {
      const proyectos = await db.listProyectos();
      set({ proyectos, loaded: true, loading: false });
    } catch (err) {
      set({ proyectos: [], loaded: true, loading: false });
    }
  },

  // mutacion: agrega al array in-place
  create: async (input) => {
    const proyecto = await db.insertProyecto(input);
    set({ proyectos: [proyecto, ...get().proyectos] });
    return proyecto;
  },

  // mutacion: actualiza un item del array
  rename: async (id, titulo) => {
    set({
      proyectos: get().proyectos.map((p) =>
        p.id === id ? { ...p, titulo, updatedAt: Date.now() } : p
      ),
    });
  },

  // mutacion: prepend (para imports)
  prepend: (proyecto) => {
    set({ proyectos: [proyecto, ...get().proyectos] });
  },
}));
```

### 3.2 ⚠️ BUG #1: cached load bloquea actualizaciones

**Síntoma:** "Hice la operación (rename, import, delete) y la lista no se actualiza hasta cerrar y reabrir la app."

**Causa:** el `load()` ignora la llamada si ya cargó (`if (loaded) return`). Después de una mutación, llamar a `loadProyectos()` no hace nada.

**Fix:** NO llamar `loadProyectos()` después de mutaciones. Usar acciones de mutación directa (`rename`, `prepend`, `create`, `remove`) que ya actualizan el array. Si la mutación es en la DB pero la hiciste fuera del store (ej. `importProyecto()`), devolver el objeto completo y agregarlo con `prepend`.

```typescript
// ❌ MAL: no actualiza la lista
await renameProyecto(id, nuevoTitulo);
await loadProyectos(); // no-op porque ya cargó

// ✅ BIEN: actualiza el array directamente
await renameProyecto(id, nuevoTitulo);
await renameInStore(id, nuevoTitulo); // mutacion directa
```

### 3.3 Acción `prepend` (para imports)

El nombre "prepend" refleja que mete al **inicio** del array (los proyectos más recientes primero). Usar para insert resultados de `import` o `create`.

---

## 4. Expo Router

**Archivos:** `app/_layout.tsx`, `app/(main)/*.tsx`, `app/(share)/*.tsx`.

### 4.1 Estructura de grupos

```
app/
├── _layout.tsx              ← root layout (theme provider, store hydration)
├── index.tsx                ← redirect al primer screen
├── (main)/
│   ├── _layout.tsx          ← Navigator (puede ser stack)
│   ├── home.tsx
│   ├── proyectos/[id].tsx
│   ├── proyectos/[id]/ideas/[ideaId].tsx
│   ├── prompt.tsx
│   ├── settings.tsx
│   └── post-share.tsx
└── (share)/
    └── post-share.tsx       ← entry point cuando llega share desde otra app
```

### 4.2 Patrón: grupos `(main)` vs `(share)`

- **(main)**: pantallas con BottomNav y toolbar superior.
- **(share)**: pantalla que se abre cuando el SO lanza un intent SEND a nuestra app (URL, texto, imagen). Es una entry efímera, no debe tener BottomNav.

### 4.3 ⚠️ BUG #2: Stack.Screen options duplicados

**Síntoma:** "Después de hacer prebuild, la nav bar nativa de Expo Router aparece arriba en oscuro sobre mi diseño rediseñado."

**Causa:** `headerShown: false` en `screenOptions` no se hereda bien en expo-router v57 a cada `Stack.Screen` si este tiene `options={{ title: '...' }}`.

**Fix:** poner `headerShown: false` en CADA `Stack.Screen` explícitamente:

```tsx
<Stack.Screen name="(main)/home" options={{ headerShown: false, title: 'Idea Collector' }} />
```

### 4.4 Bump de version en cada release

```typescript
// app.json
{ "version": "0.4.6" }
```

```typescript
// src/constants/version.ts
export const APP_VERSION = '0.4.6';
```

```gradle
// android/app/build.gradle (se resetea en prebuild)
defaultConfig {
    versionCode 6
    versionName "0.4.6"
}
```

**Tres archivos, sincronizados.** El prebuild solo preserva `app.json` — los otros dos hay que actualizarlos a mano.

---

## 5. Modal centrado + FAB

**Componente:** `src/components/CenteredModal.tsx`.

### 5.1 Patrón

```tsx
<CenteredModal visible={showForm} title="Nueva idea" onClose={closeForm}>
  <TextInput />
  <Pressable onPress={onCreate} />
</CenteredModal>
```

Internamente usa `Modal transparent animationType="fade"`, `<KeyboardAvoidingView>` con `behavior="padding"` (Android), `Pressable` que envuelve todo para cerrar al tap fuera.

### 5.2 FAB siempre arriba a la derecha

```tsx
<Pressable
  style={{
    position: 'absolute',
    top: 8,
    right: 16,
    backgroundColor: '#0A84FF',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
  }}
>
  <Text>+ Nuevo proyecto</Text>
</Pressable>
```

**NUNCA abajo** (choca con el teclado).

### 5.3 Modal autoFocus en TextInput

```tsx
<TextInput autoFocus value={renameValue} onChangeText={setRenameValue} />
```

---

## 6. Cámara + OCR

**Archivos:** `src/components/CameraCapture.tsx`, `src/components/CaptureImageButton.tsx`, `src/services/image-ocr.ts`.

### 6.1 Cámara en vivo (NO picker)

```tsx
import { CameraView, useCameraPermissions } from 'expo-camera';

const [permission, requestPermission] = useCameraPermissions();

if (!permission) return <View />;
if (!permission.granted) {
  return <Button onPress={requestPermission} title="Permitir camara" />;
}

<CameraView facing="back" ref={cameraRef}>
  <Pressable onPress={takePicture}>
    <View style={circle} />
  </Pressable>
</CameraView>
```

### 6.2 Alert con 2 opciones: Cámara / Galería

```tsx
Alert.alert('Origen de la imagen', undefined, [
  { text: 'Camara', onPress: () => setShowCamera(true) },
  { text: 'Galeria', onPress: () => pickFromGallery() },
  { text: 'Cancelar', style: 'cancel' },
]);
```

### 6.3 OCR con react-native-mlkit-ocr

```typescript
import TextRecognition from 'react-native-mlkit-ocr';

const result = await TextRecognition.recognize(filePath);
// result: Array<{ text: string, blocks: [...] }>
const fullText = result.map(r => r.text).join('\n');
```

### 6.4 ⚠️ BUG #3: loops infinitos en handlers async

**Síntoma:** `Too many re-renders. React limits the number of renders to prevent an infinite loop` apuntando a un componente.

**Causa:** llamar directamente una función async que hace `setState` DENTRO del render (no en un event handler ni en useEffect).

```tsx
// ❌ MAL: handler se ejecuta en cada render
if (source === 'gallery') {
  handleGalleryPick(); // llama a setState internamente
  return <ActivityIndicator />;
}

// ✅ BIEN: dentro de useEffect
useEffect(() => {
  if (source !== 'gallery') return;
  let cancelled = false;
  (async () => {
    const result = await pickFromGallery();
    if (!cancelled) setSource('menu');
  })();
  return () => { cancelled = true; };
}, [source]);
```

---

## 7. Speech-to-text (voz)

**Archivos:** `src/services/voice-recorder.ts`, `src/components/VoiceButton.tsx`.

### 7.1 Usar `expo-speech-recognition`, NO `@react-native-voice/voice`

`@react-native-voice/voice` no tiene mantenimiento y rompe con Gradle 8+. La oficial de Expo es `expo-speech-recognition`.

### 7.2 Hook para transcripción en vivo

```tsx
import * as Speech from 'expo-speech-recognition';

useEffect(() => {
  const sub = Speech.addSpeechRecognitionListener((event) => {
    if (event.results?.[0]) setText(event.results[0].transcript);
  });
  return () => sub.remove();
}, []);

const start = async () => {
  await Speech.start({ lang: 'es-MX', interimResults: true });
};
```

---

## 8. Share Sheet (recibir de otras apps)

**Archivos:** `app/(share)/post-share.tsx`, `src/services/share-handler.ts`, `src/components/Linkify.tsx`.

### 8.1 ⚠️ BUG #4: prebuild borra los intent-filters SEND

**Síntoma:** "La app desaparece del menú Compartir de YouTube/IG/Galería."

**Causa:** `expo prebuild --clean` regenera `AndroidManifest.xml` desde cero, perdiendo los `<intent-filter>` con `mimeType="text/*"` e `image/*"`.

**Fix:** en cada paso de build, reaplicar al `AndroidManifest.xml`:

```xml
<intent-filter>
  <action android:name="android.intent.action.SEND"/>
  <category android:name="android.intent.category.DEFAULT"/>
  <data android:mimeType="text/*"/>
</intent-filter>
<intent-filter>
  <action android:name="android.intent.action.SEND"/>
  <category android:name="android.intent.category.DEFAULT"/>
  <data android:mimeType="image/*"/>
</intent-filter>
```

### 8.2 Procesar el contenido compartido

```tsx
// app/(share)/post-share.tsx
useEffect(() => {
  import * as Sharing from 'expo-sharing';
  Sharing.getSharedPayloadsAsync().then((payloads) => {
    if (payloads.length > 0) {
      const payload = payloads[0];
      // payload puede tener: text, mimeType, uri, etc.
      setContent(parsePayload(payload));
    }
  });
}, []);
```

### 8.3 Linkify: NO usar Text anidado para URLs

**Bug histórico:** `Linkify` que hace `text.concat(urls.map(...))` con `<Text>` anidados causa **texto duplicado visual** en runtime. La causa raíz exacta es desconocida (probablemente un bug de Hermes con Text anidados), pero la solución es:

```tsx
// ❌ MAL: <Text> anidados con keys
<Text>{before}<Text onPress={...}>{url}</Text>{after}</Text>

// ✅ BIEN: <Text> plano con showAsLink opcional
<Text numberOfLines={3}>{description}</Text>
```

---

## 9. File System

**Versión instalada:** `expo-file-system` v57.

### 9.1 ⚠️ BUG #5: warning de writeAsStringAsync deprecado

**Síntoma:** "Method writeAsStringAsync imported from 'expo-file-system' is deprecated." aparece en el `Alert.alert` como un error.

**Causa:** la API `writeAsStringAsync` / `readAsStringAsync` está deprecada en v57. La API moderna `File` / `Directory` se introdujo en v54 pero **no expone `create()` ni `write()`** en v57 (solo lectura/observación).

**Fix:** importar la **legacy API explícitamente** desde `expo-file-system/legacy`:

```typescript
// ❌ MAL: importa deprecado
import * as FileSystem from 'expo-file-system';

// ✅ BIEN: legacy API sin warnings
import { Paths } from 'expo-file-system';        // Paths SÍ es API moderna
import * as FileSystem from 'expo-file-system/legacy';  // para write/read
```

Aplicar en TODOS los archivos que usen `writeAsStringAsync` / `readAsStringAsync`:
- `src/services/export-import.ts` ✓
- `app/(main)/home.tsx` ✓
- cualquier otro nuevo

### 9.2 Cache es escribible siempre

```typescript
const fileUri = `${Paths.cache.uri}${filename}`;
await FileSystem.writeAsStringAsync(fileUri, json, { encoding: 'utf8' });
```

`Paths.cache` está siempre accesible sin permisos. No usar `/storage/emulated/0/Download/` directo (Android 13+ lo bloquea sin SAF o `MANAGE_EXTERNAL_STORAGE`).

---

## 10. Sharing (compartir a apps)

**Versión:** `expo-sharing` (instalado en SPEC-015).

**Patrón:** archivo en cache + abrir sheet del sistema:

```typescript
import * as Sharing from 'expo-sharing';

const fileUri = `${Paths.cache.uri}${filename}`;
await FileSystem.writeAsStringAsync(fileUri, json, { encoding: 'utf8' });

const isAvailable = await Sharing.isAvailableAsync();
if (!isAvailable) {
  throw new Error('No hay forma de compartir en este dispositivo.');
}
await Sharing.shareAsync(fileUri, {
  mimeType: 'application/json',
  dialogTitle: 'Guardar o compartir proyecto',
});
```

El usuario elige destino (Archivos > Descargas, Drive, WhatsApp, etc.).

---

## 11. Document picker (elegir archivo)

**Versión:** `expo-document-picker`.

```typescript
import * as DocumentPicker from 'expo-document-picker';

const result = await DocumentPicker.getDocumentAsync({
  type: ['application/json', '*/*'],
  copyToCacheDirectory: true,
});
if (result.canceled) return;
const asset = result.assets?.[0];
const json = await FileSystem.readAsStringAsync(asset.uri);  // IMPORTANTE: de /legacy
```

---

## 12. Iconos (lucide-react-native)

**Versión:** `lucide-react-native@1.27.0` + `react-native-svg@15.15.5` (peer dep).

```tsx
import { Download, Upload, Folder } from 'lucide-react-native';

<Download size={14} color="#F5F5F7" strokeWidth={2} />
```

**`strokeWidth: 1.6-2`** para outline fino (estilo iOS mínimo).

Si `lucide-react-native` no se instala (da error de peer dep), usar `react-native-svg` directo con SVG paths. Pero siempre intentar lucide primero.

---

## 13. Build release

**Archivos críticos (reaplicar en cada prebuild):**
- `android/app/build.gradle` (signingConfigs + versionCode + splits)
- `android/gradle.properties` (3 passwords: STORE, KEY_ALIAS, KEY_PASSWORD)
- `android/app/src/main/AndroidManifest.xml` (intent-filters SEND)

### 13.1 Procedimiento

```bash
source ~/.bashrc
cd /c/projects/idea-collector

# 1. Prebuild
CI=1 npx expo prebuild --platform android --no-install --clean

# 2. Bumpear versionCode en build.gradle (CAMBIAR MANUALMENTE)
#    versionCode 1 → versionCode 6 (o el siguiente)
#    versionName "0.4.5" → versionName "0.4.6"

# 3. Reaplicar signingConfigs + AndroidManifest + gradle.properties
#    (ver scripts en RUNBOOK.md §11)

# 4. Build con NODE_ENV=production (evita warning de Expo)
cd android
NODE_ENV=production ./gradlew assembleRelease --no-daemon -x lint --max-workers=2

# 5. Verificar
"C:/Users/Geo Estratos/AppData/Local/Android/build-tools/34.0.0/apksigner.bat" verify --print-certs "C:/projects/idea-collector/android/app/build/outputs/apk/release/app-arm64-v8a-release.apk"
# SHA-256 esperado: ae348e7c5e6cc458228c5976532ce0e23f036268730f0f191aef946e55e50617

# 6. Instalar
adb -s JBEMGEFIJNYDLN8D install -r "C:/projects/idea-collector/android/app/build/outputs/apk/release/app-arm64-v8a-release.apk"
adb -s JBEMGEFIJNYDLN8D shell am force-stop com.geoestratos.ideacollector
adb -s JBEMGEFIJNYDLN8D shell monkey -p com.geoestratos.ideacollector -c android.intent.category.LAUNCHER 1 > /dev/null
```

### 13.2 ⚠️ BUG #6: versionCode reseteado por prebuild

**Síntoma:** el APK dice `versionName=0.4.6` en el manifest pero el celular dice `versionName=0.4.0` instalado o no aparece el banner OTA.

**Causa:** `prebuild` regenera `android/app/build.gradle` con `versionCode 1` hardcoded, sobrescribiendo lo que tengas en `app.json`.

**Fix:** bumpear `versionCode` a mano en `build.gradle` antes del build. Si querés que el banner OTA detecte el update, `versionCode` DEBE ser mayor al del celular.

```gradle
defaultConfig {
    versionCode 6  // <-- esto debe ser único acumulativo
    versionName "0.4.6"
}
```

### 13.3 Build incremental

Después del primer build completo (~25 min), los siguientes son incrementales (~3-5 min) si no agregaste deps nativas nuevas.

---

## 14. OTA updates via GitHub Releases

**Servicio:** `src/services/update-checker.ts`.

```typescript
const info = await checkForUpdate(APP_VERSION);
if (info) {
  // info = { latestVersion, releaseUrl, apkUrl }
}
```

**Flujo cada release:**
1. Commit + push a master.
2. Build APK release.
3. **El usuario crea GitHub Release v0.4.6** en [github.com/rurasua/idea-collector/releases/new](https://github.com/rurasua/idea-collector/releases/new).
4. Tag: `v0.4.6`. Attach: `app-arm64-v8a-release.apk`. Publish.
5. El OTA checker (corre al iniciar el Home) detecta la diferencia y muestra el banner amarillo.

---

## 15. Bugs ya corregidos (memoria)

Listado cronológico de bugs que ya pagamos. **Si el usuario reporta algo similar, revisar aquí primero.**

| # | Bug | Fix | Commit |
|---|---|---|---|
| 1 | "Too many re-renders" en CaptureImageButton | Mover handler async a useEffect con cleanup `cancelled` flag | `d00a3c3` |
| 2 | Share Sheet desaparece tras prebuild | Reaplicar intent-filters SEND en cada build | visto varias veces |
| 3 | Rename no se refleja al instante | Usar `rename` mutación directa en lugar de `loadProyectos()` | `f759c29` |
| 4 | Import del archivo no aparece al instante | Acción `prepend` en el store, retornando objeto completo en `ImportResult` | `49e292b` |
| 5 | `writeAsStringAsync is deprecated` aparece como Alert | Importar de `expo-file-system/legacy` en vez de `expo-file-system` | `5bbde65`, `c03f294` |
| 6 | Header nativo de Expo Router no se oculta | `headerShown: false` en CADA Stack.Screen explícitamente | `e728170` |
| 7 | APK versionCode no incrementa tras prebuild | Bumpear `versionCode` en `android/app/build.gradle` a mano | `9fc67d8` |
| 8 | Texto duplicado/superpuesto en cards | Eliminar Linkify, usar `<Text>` plano con `numberOfLines` | `8737bf2` |
| 9 | `build.gradle` mal editado (braces desbalanceados) | Borrar y reescribir limpio desde el prebuild | varios |
| 10 | `updateProyecto` no existe en db/client | Usar `executeSync` directo con parametrized SQL | `5bbde65` |
| 11 | APK instalado pero celular dice versionName viejo | Bumpear `versionCode` (no solo `versionName`) en `build.gradle` | `9fc67d8` |

**Reglas para evitar bugs nuevos:**
- **NUNCA** escribir lógica con `setState` dentro del render.
- **NUNCA** llamar `loadProyectos()` después de una mutación (usar acciones de mutación directa).
- **NUNCA** asumir que el APK tiene la versión nueva sin verificar con `dumpsys package`.
- **NUNCA** olvidar reaplicar signingConfigs + manifest + gradle.properties después de prebuild.
- **SIEMPRE** usar `expo-file-system/legacy` para write/read.

---

## 16. Workflow de release (TL;DR)

```bash
# 1. Cambios de código + commit
git add -A && git commit -m "feat(...) ..."

# 2. Bump de versión (3 archivos)
# app.json: version "X.Y.Z"
# src/constants/version.ts: APP_VERSION = 'X.Y.Z'
# android/app/build.gradle: versionCode N+1, versionName "X.Y.Z"

# 3. Prebuild
CI=1 npx expo prebuild --platform android --no-install --clean

# 4. Reaplicar signingConfigs + AndroidManifest + gradle.properties
#    (ver §13.1)

# 5. Build
cd android
NODE_ENV=production ./gradlew assembleRelease --no-daemon -x lint --max-workers=2

# 6. Install + verificar
adb -s JBEMGEFIJNYDLN8D install -r app/build/outputs/apk/release/app-arm64-v8a-release.apk
adb -s JBEMGEFIJNYDLN8D shell dumpsys package com.geoestratos.ideacollector | grep versionName

# 7. Commit + push
git add -A && git commit -m "chore(release): bump X.Y.Z"
git push origin master

# 8. PUBLISH (lo hace el usuario)
# GitHub Release vX.Y.Z + attach APK
```

---

## 17. Verificación ad-hoc antes de declarar terminado

Antes de decir "listo", **siempre** correr un script en `%TEMP%/hermes-verify-*.py` que verifique:

1. ✅ `tsc --noEmit` pasa.
2. ✅ APK firmado con SHA-256 esperado.
3. ✅ APK reciente (< 30 min).
4. ✅ APK con intent-filters SEND (si aplica).
5. ✅ App instalada y corriendo en el Xiaomi (`versionName` + `pidof`).
6. ✅ Logcat no muestra warnings deprecados.
7. ✅ Commit en master + pusheado.

**Plantilla base:**

```python
import os, subprocess, sys
problems = []
# ... checks ...
if problems:
    print(f"FALLO: {len(problems)} problemas")
    for p in problems: print(f"  - {p}")
    sys.exit(1)
else:
    print("TODOS LOS CHECKS PASARON")
```

Limpiar el script después con `rm "C:/Users/Geo Estratos/AppData/Local/Temp/hermes-verify-*.py"`.

---

## 18. Tonooo y estilo

- **Idioma:** español latino (México). Evitar argentinismos: no "vos", "dale", "che", "boludo", "boludo". Usar: "perfecto", "claro que sí", "le doy", "de acuerdo", "muy bien".
- **Tono:** profesional pero cálido.
- **Cuando el usuario está frustrado:** ser honesto sobre lo que se rompió, proponer rollback si corresponde. No prometer más de lo que podemos.
- **Cuando el usuario tiene prisa:** saltar ceremonial, ir directo al fix. Pero **NUNCA** saltarse la verificación ad-hoc.
