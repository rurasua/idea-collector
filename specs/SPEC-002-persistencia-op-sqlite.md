# SPEC-002: Persistencia real con @op-engineering/op-sqlite

## Estado
✅ Implementado

**Commits:** varios durante la sesión de debugging de libcrypto (incluido en el push final a d4a25d2)

## Contexto

La SPEC-001 funciona pero solo en memoria: cerrar la app hace que las ideas se pierdan. Para que Idea Collector sea usable, las ideas capturadas deben persistir entre cierres de la app.

SQLite es la elección natural para una app Android local-first. El proyecto Expo SDK 57 incluye `@expo-sqlite/...` que sería la primera opción, pero tiene un problema conocido de empaquetado que descubrimos durante el desarrollo.

## Objetivos

1. Las ideas, proyectos y referencias se persisten en disco en un archivo SQLite.
2. La app abre directamente, sin Metro ni servicios externos.
3. El seeder corre solo la primera vez (cuando la DB está vacía), no cada vez.
4. La app funciona aunque la DB falle (modo "sin DB" resilente) — degradación graceful, no crash.

## Fuera de scope

- Sync en la nube (no aplica, app personal single-device).
- SQLCipher / cifrado at-rest (diferido a v0.2 con build de release).
- Migración de schema entre versiones (cuando llegue el momento, se hace con `ALTER TABLE`).

## Criterios de aceptación

### Funcionales
- [x] Las ideas creadas se mantienen al cerrar y reabrir la app.
- [x] El seeder corre la primera vez → 3 proyectos demo visibles.
- [x] El seeder NO corre las veces siguientes → no se duplican datos.
- [x] Borrar un proyecto borra sus ideas (FK con `ON DELETE CASCADE`).
- [x] Captura de idea en cualquier proyecto → persiste inmediatamente.

### Técnicos
- [x] APK release 32 MB en `android/app/build/outputs/apk/release/`.
- [x] APK contiene `libop-sqlite.so` (1.5 MB).
- [x] APK NO contiene `libexpo-sqlite.so` ni `libcrypto.so`.
- [x] `libop-sqlite.so` solo depende de libs estándar de Android (no OpenSSL).
- [x] APK firmado con v2 scheme.
- [x] TypeScript pasa (`npx tsc --noEmit`).
- [x] `npx llvm-readelf -d libop-sqlite.so` muestra `NEEDED` solo con libs del sistema.

### UX
- (No aplica, feature invisible para el usuario).

## Decisiones de diseño

### Decisión 1: @op-engineering/op-sqlite vs expo-sqlite vs react-native-sqlite-storage

- **Contexto:** necesitamos SQLite que funcione en builds release de Expo SDK 57.
- **Opciones consideradas:**
  - **(a) `expo-sqlite`** (oficial de Expo): la API más limpia, JSI-based. PERO tiene un bug donde `libexpo-sqlite.so` requiere `libcrypto.so` (OpenSSL) que el plugin no bundlea → `dlopen failed: library "libcrypto.so" not found` en release.
  - **(b) `react-native-sqlite-storage`**: bien mantenido, callbacks + promises. PERO v6.0.1 (de 2021) usa `jcenter()` que fue removido en Gradle 9+ → build falla con `Could not find method jcenter()`.
  - **(c) `@op-engineering/op-sqlite`**: fork moderno, JSI-based, usa SQLite del sistema Android, sin dependencia de OpenSSL. Compatible con SDK 57. `executeSync` síncrono (más simple que el callback API).
- **Decisión:** (c) op-sqlite.
- **Razón:** Único plugin que funciona sin workarounds en SDK 57 con build release. API síncrona simple.
- **Trade-off:** Cambio de plugin del que estaba planeado originalmente (expo-sqlite), requiere reescribir `client.ts`. Pero el API del store se mantiene igual.

### Decisión 2: Modo "sin DB" resilente vs fallar duro

- **Contexto:** el binding nativo de SQLite puede fallar en builds dev o ciertos dispositivos. Si la DB falla, ¿la app crashea o sigue funcionando?
- **Opciones consideradas:**
  - **(a) Fallar duro:** throw error, mostrar pantalla de error. UX terrible, no permite probar UI.
  - **(b) Modo sin DB resilente:** queries devuelven `[]`, mutations crean `fakeIdea` en memoria, app sigue funcionando.
- **Decisión:** (b).
- **Razón:** Permite iterar en UI sin tener la DB funcionando. La app es usable en este modo (sirve para demo, testing). El seeder siempre corre y muestra datos.
- **Trade-off:** En modo sin DB, cerrar la app pierde los datos. Pero como el modo es solo de transición, no es problema a largo plazo.

### Decisión 3: `executeSync` vs `execute` async

- **Contexto:** op-sqlite expone dos APIs: `executeSync()` (síncrono) y `execute()` (devuelve Promise).
- **Decisión:** `executeSync()`.
- **Razón:** La API síncrona es más simple (no hay que await cada query), más rápida (no overhead de Promise para queries locales), y la DB es local así que el bloqueo del thread JS es despreciable.
- **Trade-off:** No se puede usar `await` ni composición. Pero todas nuestras queries son triviales.

## Archivos clave

- `src/db/schema.ts` — Schema v2 (Proyectos + Ideas + ON DELETE CASCADE)
- `src/db/client.ts` — Cliente DB con op-sqlite, queries, fallback resilente
- `src/db/init.ts` — Inicialización + seeder
- `src/db/seed.ts` — 3 proyectos demo + 9 ideas
- `src/store/ideas.ts` — Store Zustand con fallback en memoria
- `src/store/proyectos.ts` — Store Zustand con fallback en memoria
- `app.json` — Plugins de Expo (sin expo-sqlite)
- `package.json` — Deps: `@op-engineering/op-sqlite`
- `android/app/build.gradle` — Config de release (signingConfigs, splits)
- `android/gradle.properties` — Flags de R8/Proguard

## Verificación

### Automática
```bash
cd C:\projects\idea-collector
npx tsc --noEmit

# Verificar que libop-sqlite está en el APK y NO requiere libcrypto
NDK="C:/Users/Geo Estratos/AppData/Local/Android/ndk/27.1.12297006/toolchains/llvm/prebuilt/windows-x86_64/bin"
APK="android/app/build/outputs/apk/release/app-arm64-v8a-release.apk"
unzip -l "$APK" | grep "libop-sqlite.so"  # debe estar
unzip -l "$APK" | grep "libcrypto.so"     # NO debe estar
$NDK/llvm-readelf.exe -d android/app/build/intermediates/merged_native_libs/release/mergeReleaseNativeLibs/out/lib/arm64-v8a/libop-sqlite.so | grep NEEDED
# debe listar solo: liblog, libreactnative, libjsi, libfbjni, libm, libc++_shared, libdl, libc
```

### Manual en celular (prueba de fuego)
1. Instalar APK release: `adb install app-arm64-v8a-release.apk`.
2. Lanzar app → ver 3 proyectos demo (seeded 12 demo registros en log).
3. Capturar una idea nueva en "App para contadores".
4. **Cerrar la app completamente** (back + swipe up del recent apps).
5. Reabrir app → la idea sigue ahí.
6. Verificar log: el segundo launch NO debe tener "Seeded 12 demo registros" (significa que la DB ya tiene datos).

### Logs a monitorear
```bash
adb logcat -d --pid=$(adb shell pidof com.geoestratos.ideacollector) | grep -E "ReactNativeJS|libop-sqlite"
```

Log esperado al primer launch: `Load libop-sqlite.so ... ok` y `Seeded 12 demo registros`.
Log esperado al segundo launch: `Load libop-sqlite.so ... ok` (sin "Seeded").

## Notas de implementación

### El bug libcrypto (causa del cambio de plugin)

`expo-sqlite` en SDK 57 tiene un bug donde la librería nativa compilada tiene una dependencia simbólica a `libcrypto.so` (de OpenSSL) pero el plugin no la incluye en el APK. El síntoma es:

```
java.lang.UnsatisfiedLinkError: dlopen failed: library "libcrypto.so" not found
```

Probamos 3 soluciones antes de cambiar de plugin:
1. `useLegacyPackaging: true` en `app.json` → no resolvió.
2. Re-correr `expo prebuild` con flag → no resolvió.
3. Compilar OpenSSL manualmente → muy costoso en Windows (necesita Strawberry Perl).

**Lección:** verificar primero el bug de un plugin antes de invertir en workarounds. Cambiar a `op-sqlite` fue 30 min de reescritura de `client.ts` vs 2 horas intentando compilar OpenSSL.

### El bug jcenter (causa de descartar react-native-sqlite-storage)

`react-native-sqlite-storage@6.0.1` (versión de 2021) tiene `jcenter()` en su `build.gradle`. Gradle 9+ removió `jcenter()`. El síntoma:

```
Could not find method jcenter() for arguments [] on repository container
```

No hay fix sin forkear el plugin. Por eso directamente lo descartamos.

### Por qué `executeSync` no bloquea la UI

SQLite local con DB pequeña (< 1 MB) ejecuta queries en microsegundos. Bloquear el thread JS durante ese tiempo es imperceptible. Si la DB creciera a > 10 MB, habría que reconsiderar, pero Idea Collector nunca va a tener ese volumen.