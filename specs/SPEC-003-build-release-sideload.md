# SPEC-003: Build release con sideload (APK firmado distribuible)

## Estado
✅ Implementado

**Commits:** parte de `ca73cde` y `d4a25d2`

## Contexto

Para que Idea Collector sea instalable en cualquier celular Android (no solo el de desarrollo), necesitamos un APK release:
- **Standalone:** no necesita Metro ni servidor.
- **Firmado:** con keystore propio (no el debug auto-generado).
- **Optimizado:** tamaño razonable para distribuir (no 245 MB con 4 arquitecturas).
- **Reproducible:** cualquier developer puede re-construirlo con los mismos pasos.

Esta spec cubre toda la cadena de tools y configs necesarias para producir ese APK.

## Objetivos

1. `./gradlew assembleRelease` produce 2 APKs (arm64-v8a + armeabi-v7a) firmados con keystore propio.
2. Cada APK es instalable por sideload en cualquier Android compatible.
3. La app abre standalone (incluye el bundle JS empaquetado).
4. Tamaño < 50 MB por APK.

## Fuera de scope

- Distribución a Play Store (no aplica, proyecto personal).
- Build de release de iOS (no aplica, solo Android).
- EAS Build cloud (se prefiere build local por privacidad).
- CI/CD con GitHub Actions (fuera de scope, podría agregarse en v0.2).

## Criterios de aceptación

### Funcionales
- [x] `assembleRelease` produce `app-arm64-v8a-release.apk` y `app-armeabi-v7a-release.apk`.
- [x] Ambos APKs están firmados con el keystore propio (no el debug).
- [x] `apksigner verify` confirma v2 scheme.
- [x] APKs incluyen `assets/index.android.bundle` (JS empaquetado).
- [x] APKs NO incluyen keystore.
- [x] APK arm64-v8a instala y abre en Xiaomi Redmi Note 11 sin Metro.

### Técnicos
- [x] Tamaño arm64-v8a: ~32 MB.
- [x] Tamaño armeabi-v7a: ~26 MB.
- [x] R8 / Proguard habilitado (`minifyEnabled true`).
- [x] Resource shrinking habilitado (`shrinkResources true`).
- [x] APK firmado con nuestro keystore (`android-keys/idea-collector.keystore`, password `ideacollector2026`).
- [x] App Package: `com.geoestratos.ideacollector`.

### Seguridad
- [x] Keystore NO está commiteado al repo (excluido por `.gitignore`).
- [x] Password del keystore NO está en el código (debería estar en un lugar seguro del developer, no en git).

## Decisiones de diseño

### Decisión 1: Keystore propio vs debug keystore

- **Contexto:** Android requiere que los APKs estén firmados. Hay 2 opciones: usar el debug keystore (auto-generado) o generar uno propio.
- **Decisión:** Keystore propio.
- **Razón:** El debug keystore no es portable entre máquinas (cada developer tiene uno distinto). Un keystore propio permite firmar APKs que se pueden instalar/actualizar consistentemente desde cualquier lugar.
- **Trade-off:** Hay que resguardar el keystore y el password. Sin ellos, no se pueden firmar updates.

### Decisión 2: Splits por arquitectura (arm64 + armv7) vs universalApk

- **Contexto:** Android soporta múltiples arquitecturas. Un APK universal las incluye todas (245 MB), un APK por arquitectura es más liviano.
- **Decisión:** Splits para arm64-v8a + armeabi-v7a solamente.
- **Razón:** arm64-v8a cubre > 95% de Android en 2026. armeabi-v7a para devices viejos. universalApk false.
- **Trade-off:** No soportamos x86/x86_64 (emuladores) pero el emulador puede correr arm64 vía traducción.

### Decisión 3: R8/Proguard habilitado en release

- **Contexto:** R8 reduce el tamaño del APK y ofusca el código.
- **Decisión:** `minifyEnabled true`, `shrinkResources true`.
- **Razón:** Reduce el APK de ~50 MB a ~30 MB, hace más difícil la ingeniería inversa.
- **Trade-off:** R8 puede romper código que use reflexión. No aplica a Idea Collector (no usa reflection en runtime).

### Decisión 4: Build local vs EAS Build cloud

- **Contexto:** EAS Build (servicio cloud de Expo) genera el APK sin instalar Android SDK local. Pero requiere cuenta Expo y token.
- **Decisión:** Build local primero, EAS como opción futura.
- **Razón:** Rubén es single-user, prefiere no depender de nube. El setup local ya está.
- **Trade-off:** Requiere tener Android SDK + NDK instalados localmente (1-2 GB).

## Archivos clave

- `android/app/build.gradle` — `signingConfigs.release`, `buildTypes.release`, `splits.abi`
- `android/gradle.properties` — `enableMinifyInReleaseBuilds=true`, `enableShrinkResourcesInReleaseBuilds=true`
- `android-keys/idea-collector.keystore` — Keystore RSA 2048, válido 10000 días
- `eas.json` — Config de EAS (alternativa futura, sin uso activo)

## Verificación

### Build
```bash
cd C:\projects\idea-collector\android
./gradlew assembleRelease --no-daemon -x lint --max-workers=2
```

Tiempo esperado:
- Primera vez: 25-35 min (descarga plugins Gradle, compila native libs).
- Con caché: 5-10 min.

### Verificar APKs
```bash
APK="android/app/build/outputs/apk/release/app-arm64-v8a-release.apk"

# Tamaño
ls -lh "$APK"
# debe ser < 50 MB

# Bundle JS presente (app standalone, no necesita Metro)
unzip -l "$APK" | grep "index.android.bundle"
# debe estar assets/index.android.bundle

# Firma válida
"C:/Users/Geo Estratos/AppData/Local/Android/build-tools/34.0.0/apksigner.bat" verify "$APK"
# debe decir "Verifies"

# Keystore NO está dentro del APK (seguridad)
unzip -l "$APK" | grep -i keystore
# NO debe haber resultados
```

### Instalar y validar
```bash
# Desinstalar versión anterior (las firmas difieren, no se actualiza in-place)
adb -s <SERIAL> uninstall com.geoestratos.ideacollector

# Instalar release
adb -s <SERIAL> install "$APK"

# Lanzar
adb -s <SERIAL> shell monkey -p com.geoestratos.ideacollector -c android.intent.category.LAUNCHER 1

# Verificar que abre sin Metro (no debe pedir URL de dev server)
adb -s <SERIAL> logcat -d --pid=$(adb -s <SERIAL> shell pidof com.geoestratos.ideacollector) | grep "ReactNativeJS"
# debe decir "Running 'main'" sin errores
```

## Notas de implementación

### El bug de prebuild que resetea build.gradle

Cada vez que corres `npx expo prebuild --clean`, el archivo `android/app/build.gradle` se regenera desde la plantilla de Expo, **borrando todos los cambios custom** (signingConfigs, splits, etc). Hay que reaplicarlos manualmente.

**Workaround actual:** editar el archivo a mano después del prebuild. 5 min de trabajo manual.

**Solución definitiva (pendiente para v0.2):** script de reaplicación automatizado. Ver sección "Script de reaplicación post-prebuild" en `RUNBOOK.md` §11.

### El path relativo del keystore

`build.gradle` está en `android/app/`, el keystore en `android-keys/` (al lado de `android/`). El path relativo desde `app/` es `../../android-keys/`. **NO** es `../android-keys/` (eso apunta a `android/android-keys/` que no existe).

```gradle
storeFile file('../../android-keys/idea-collector.keystore')  // ✅ correcto
storeFile file('../android-keys/idea-collector.keystore')     // ❌ falla: path not found
```

### Workers paralelos

Por defecto Gradle corre 4 workers en paralelo, lo cual sobre carga la CPU en una compilación release (que es pesada: native code + R8 + Proguard). Si la compilación se cuelga con "Unable to connect to the child process 'Gradle Worker Daemon'", usar `--max-workers=2`.

### Por qué 2 APKs y no 1 universal

Universal APK incluye las 4 arquitecturas (arm64, armv7, x86, x86_64) y pesa ~245 MB. Con splits, arm64 pesa 33 MB y armv7 26 MB. Para distribución a usuarios reales, los splits son la mejor opción. Si alguien necesita x86 (emulador), puede correr arm64 vía binfmt_misc en Linux o usar un emulador arm64 en Mac.