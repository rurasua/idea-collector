# Runbook — React Native + Expo SDK 57 + Android sideload

> **Para:** Rubén y futuros agentes de IA / developers que vayan a armar una app React Native con Expo SDK 57+, instalable por sideload en Android (sin Play Store), con persistencia local, modo oscuro, sin nube, single-user.
>
> **Cuándo usar este runbook:** al empezar CUALQUIER proyecto Expo SDK 57+ con las mismas características. Es la línea base que probamos funcionar en Idea Collector v0.1.
>
> **Stack objetivo:** Expo SDK 57 + TypeScript estricto + React Native 0.86 + Expo Router + Zustand + SQLite (con `@op-engineering/op-sqlite`) + multi-proveedor LLM opcional.

---

## 1. Setup inicial del entorno Windows (lo que necesitás instalado)

### 1.1 Prerequisitos del sistema

| Componente | Versión mínima | Cómo verificar | Cómo instalar |
|---|---|---|---|
| **Node.js** | 22.x LTS | `node --version` | [nodejs.org](https://nodejs.org) |
| **npm** | 10.x | `npm --version` | viene con Node |
| **Git Bash** | latest | donde esté en PATH | [git-scm.com](https://git-scm.com) |
| **Java JDK** | 21 LTS (Temurin) | `java -version` | `winget install EclipseAdoptium.Temurin.21.JDK` |
| **Windows 10 1809+** o **11** | requerido para `winget` | `winver` | — |

### 1.2 Android SDK + NDK (vía cmdline-tools)

**NO instales Android Studio solo por las tools.** Es 5 GB. Con `cmdline-tools` tenés todo en 1 GB.

```bash
# 1. Crear directorio base
mkdir -p "$LOCALAPPDATA/Android/cmdline-tools"
cd "$LOCALAPPDATA/Android/cmdline-tools"

# 2. Descargar command-line tools (URL cambia, verificar en
#    https://developer.android.com/studio#command-line-tools-only)
curl -sSL -o cmdtools.zip "https://dl.google.com/android/repository/commandlinetools-win-13114758_latest.zip"
unzip -q cmdtools.zip && rm cmdtools.zip
mv cmdline-tools latest

# 3. Aceptar TODAS las licencias (clave para que builds no fallen)
yes | "$LOCALAPPDATA/Android/cmdline-tools/latest/bin/sdkmanager" --licenses

# 4. Instalar platform-tools (adb), NDK, build-tools, SDK 34 y 36
"$LOCALAPPDATA/Android/cmdline-tools/latest/bin/sdkmanager" \
  "platform-tools" \
  "platforms;android-34" \
  "platforms;android-36" \
  "build-tools;34.0.0" \
  "ndk;27.1.12297006"
```

**Tiempo:** 5-10 min (la primera vez, por descargas grandes).

### 1.3 Variables de entorno persistentes

Editar `~/.bashrc` (Git Bash) y agregar:

```bash
# Android SDK
export ANDROID_HOME="$LOCALAPPDATA/Android"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$PATH:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin"

# Java
export JAVA_HOME="C:/Program Files/Eclipse Adoptium/jdk-21.0.11.10-hotspot"
```

**Verificar que funciona** en una terminal nueva:

```bash
adb --version    # debe decir Android Debug Bridge 1.0.41 o superior
java -version    # debe decir openjdk version "21"
```

### 1.4 Aliases útiles (opcional pero recomendado)

En `~/.bashrc`:

```bash
alias idea="cd /c/projects/idea-collector"
alias idea-build="cd /c/projects/idea-collector/android && ./gradlew assembleRelease --no-daemon -x lint --max-workers=2"
alias idea-log="adb -s JBEMGEJNYDLN8D logcat -d --pid=\$(adb -s JBEMGEJNYDLN8D shell pidof com.geoestratos.ideacollector)"
```

---

## 2. Crear el proyecto Expo

```bash
# Crear proyecto con TypeScript template (es lo más limpio)
npx --yes create-expo-app@latest mi-proyecto --template blank-typescript
cd mi-proyecto
```

**NO uses** `--no-install` porque después hay que instalar Expo CLI igual. El template blank-typescript arranca con lo mínimo.

**Estructura que vas a tener:**

```
mi-proyecto/
├── App.tsx              # pantalla default (la borramos en paso 4)
├── index.ts             # entry point
├── app.json             # config de Expo
├── package.json
├── tsconfig.json
├── babel.config.js      # (se crea cuando agregás NativeWind)
├── assets/              # íconos default
└── node_modules/
```

---

## 3. Instalar dependencias del stack

Hacerlo todo en un solo comando para que `--legacy-peer-deps` se aplique a todo:

```bash
# Core
npm install expo-router expo-secure-store expo-clipboard \
            expo-status-bar expo-splash-screen \
            zustand \
            --legacy-peer-deps

# SQLite (CRÍTICO: usar op-sqlite, NO expo-sqlite — ver §10)
npm install @op-engineering/op-sqlite --legacy-peer-deps

# Navegación y gestos
npm install react-native-safe-area-context \
            react-native-screens \
            react-native-gesture-handler \
            react-native-reanimated \
            react-native-worklets@~0.10.0 \
            --legacy-peer-deps
```

**Importante sobre versiones de worklets:** Reanimated 4.5.x REQUIERE `react-native-worklets@~0.10.0`. Si npm instala la última versión de worklets (0.11+), el build falla con `assertWorkletsVersionTask`. Forzá con `@~0.10.0`.

### 3.1 TypeScript estricto

Editar `tsconfig.json`:

```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "paths": {
      "@/*": ["./src/*"],
      "@app/*": ["./app/*"]
    }
  },
  "include": [
    "**/*.ts",
    "**/*.tsx",
    ".expo/types/**/*.ts",
    "expo-env.d.ts"
  ]
}
```

---

## 4. Configurar el routing (Expo Router con grupos)

Expo Router usa el filesystem como rutas. Grupos `(nombre)` no aparecen en la URL pero permiten organizar.

### 4.1 Estructura de carpetas recomendada

```
app/
├── _layout.tsx                    # Root: providers, init DB, Stack
├── index.tsx                      # Redirect a la primera pantalla
└── (main)/
    ├── _layout.tsx                # Stack del grupo main (opcional)
    ├── home.tsx
    ├── proyectos/
    │   ├── [id].tsx
    │   └── [id]/ideas/[ideaId].tsx
    └── prompt.tsx
```

### 4.2 app/index.tsx (redirect inicial)

**SIEMPRE** necesitás un `app/index.tsx` que redirija. Sin él, Expo Router muestra "Unmatched Route".

```tsx
import { Redirect } from 'expo-router';

export default function Index() {
  return <Redirect href="/(main)/home" />;
}
```

### 4.3 app/_layout.tsx (root layout)

```tsx
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Stack
          initialRouteName="(main)/home"
          screenOptions={{
            headerStyle: { backgroundColor: '#0F1115' },
            headerTintColor: '#F5F5F7',
            contentStyle: { backgroundColor: '#0F1115' },
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(main)/home" options={{ title: 'Mi App' }} />
          {/* agregar más pantallas según necesidad */}
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
```

### 4.4 Configurar el entry point

En `package.json`, `main` debe ser `expo-router/entry` (NO `index.ts`):

```json
{
  "main": "expo-router/entry"
}
```

Si dejás `"main": "index.ts"`, Expo Router no se carga y la app muestra "Unmatched Route".

---

## 5. Setup de SQLite con op-sqlite (CRÍTICO)

**Regla #1 del proyecto: NO uses `expo-sqlite` en SDK 57.** Tiene un bug donde `libexpo-sqlite.so` requiere `libcrypto.so` (OpenSSL) que el plugin no bundlea. Resultado: `dlopen failed: library "libcrypto.so" not found` en release.

**Usá `@op-engineering/op-sqlite`** que usa la SQLite de Android sin dependencia de OpenSSL.

### 5.1 Patrón del cliente DB

```typescript
// src/db/client.ts
import { open, type DB } from '@op-engineering/op-sqlite';
import { SCHEMA_SQL, SCHEMA_VERSION, type Idea, type IdeaEstado } from './schema';

let dbInstance: DB | null = null;

export async function getDatabase(): Promise<DB> {
  if (dbInstance) return dbInstance;
  const db = open({ name: 'mi-app.db' });
  db.executeSync(SCHEMA_SQL);
  db.executeSync(
    'INSERT OR REPLACE INTO schema_meta (key, value) VALUES (?, ?)',
    ['version', String(SCHEMA_VERSION)],
  );
  dbInstance = db;
  return db;
}
```

### 5.2 Patrón de queries con modo "sin DB" resilente

**SIEMPRE envolver queries en try/catch y devolver fallback** (array vacío o null). Esto permite que la app funcione aunque el binding nativo falle en debug builds.

```typescript
export async function listIdeas(): Promise<Idea[]> {
  try {
    const db = await getDatabase();
    const result = db.executeSync('SELECT * FROM ideas ORDER BY created_at DESC');
    return (result.rows ?? []).map((row: any) => rowToIdea(row));
  } catch (err) {
    console.warn('listIdeas failed:', String(err));
    return [];
  }
}
```

### 5.3 Schema con FK + CASCADE

```sql
CREATE TABLE IF NOT EXISTS proyectos (
  id TEXT PRIMARY KEY,
  titulo TEXT NOT NULL,
  descripcion TEXT,
  tags TEXT NOT NULL DEFAULT '[]',
  estado TEXT NOT NULL DEFAULT 'capturando',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS ideas (
  id TEXT PRIMARY KEY,
  proyecto_id TEXT REFERENCES proyectos(id) ON DELETE CASCADE,
  ...
);
```

---

## 6. Patrón de stores con Zustand + modo "sin DB"

```typescript
// src/store/ideas.ts
import { create } from 'zustand';
import * as db from '@/db/client';
import type { Idea, IdeaEstado } from '@/db/schema';

interface IdeasState {
  ideas: Idea[];
  loaded: boolean;
  load: () => Promise<void>;
  create: (input: ...) => Promise<Idea>;
  update: (id: string, patch: ...) => Promise<Idea | null>;
  remove: (id: string) => Promise<void>;
}

export const useIdeasStore = create<IdeasState>((set, get) => ({
  ideas: [],
  loaded: false,
  load: async () => {
    if (get().loaded) return;
    const ideas = await db.listIdeas();
    set({ ideas, loaded: true });
  },
  create: async (input) => {
    const idea = await db.insertIdea(input);
    set({ ideas: [idea, ...get().ideas] });
    return idea;
  },
  // ... update, remove
}));
```

**Patrón de update con fallback en memoria** (cuando la DB falla, modifica el store igual):

```typescript
update: async (id, patch) => {
  try {
    const updated = await db.updateIdea(id, patch);
    if (updated) {
      set({ ideas: get().ideas.map((i) => (i.id === id ? updated : i)) });
      return updated;
    }
  } catch {}
  // Fallback: actualizar en memoria
  const local: Idea = { ...(get().ideas.find((i) => i.id === id) as Idea), ...patch };
  set({ ideas: get().ideas.map((i) => (i.id === id ? local : i)) });
  return local;
},
```

---

## 7. Patrón de Modal centrado (KeyboardAvoidingView)

**Regla:** los modales en Android NUNCA deben tapar el teclado. Esto rompe el flujo de captura. La solución es `KeyboardAvoidingView` con `behavior="height"`.

```tsx
import { Modal, Pressable, View, KeyboardAvoidingView, Platform, Keyboard } from 'react-native';

<Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
  <Pressable
    onPress={onClose}
    style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center', padding: 20 }}
  >
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ width: '100%', maxWidth: 480 }}
      pointerEvents="box-none"
    >
      <Pressable
        onPress={(e) => e.stopPropagation()}
        style={{ backgroundColor: '#1A1D24', borderRadius: 16, padding: 20 }}
      >
        {/* contenido del form */}
      </Pressable>
    </KeyboardAvoidingView>
  </Pressable>
</Modal>
```

**Regla #2:** el FAB nunca va abajo. Va arriba a la derecha (`top: 8, right: 16`) para no chocar con el teclado.

---

## 8. Setup para builds release distribuibles (sideload)

### 8.1 Generar keystore propio

```bash
mkdir -p android-keys
cd android-keys
keytool -genkeypair -v -storetype PKCS12 -keystore mi-app.keystore \
  -alias mi-app -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass MI_PASSWORD_SEGURO -keypass MI_PASSWORD_SEGURO \
  -dname "CN=Tu Nombre, OU=Personal, O=MiApp, L=Ciudad, ST=Estado, C=MX"
cd ..
```

**Guardá el password en un lugar seguro** (password manager). Sin él no podés firmar updates.

### 8.2 Configurar `android/app/build.gradle`

Cada vez que corras `expo prebuild --clean` este archivo se resetea. Tenés un script de reaplicación (ver §11).

**Bloques a agregar al archivo regenerado:**

```gradle
signingConfigs {
    debug { ... }
    release {
        storeFile file('../../android-keys/mi-app.keystore')
        storePassword 'MI_PASSWORD_SEGURO'
        keyAlias 'mi-app'
        keyPassword 'MI_PASSWORD_SEGURO'
    }
}
buildTypes {
    debug { signingConfig signingConfigs.debug }
    release {
        signingConfig signingConfigs.release
        shrinkResources true
        minifyEnabled true
        proguardFiles getDefaultProguardFile("proguard-android.txt"), "proguard-rules.pro"
        crunchPngs true
    }
}
splits {
    abi {
        reset()
        enable true
        universalApk false
        include 'arm64-v8a', 'armeabi-v7a'
    }
}
```

**Path crítico:** el keystore está en `<rootProject>/android-keys/`. El `build.gradle` está en `android/app/`. La ruta relativa es `../../android-keys/`.

### 8.3 Configurar `android/gradle.properties`

```properties
# R8/Proguard + resource shrinking
android.enableMinifyInReleaseBuilds=true
android.enableShrinkResourcesInReleaseBuilds=true
```

### 8.4 El proceso de build (paso a paso)

```bash
# 1. Reaplicar cambios custom al build.gradle (porque prebuild resetea)
#    (ver script en §11)

# 2. Build
cd android
./gradlew assembleRelease --no-daemon -x lint --max-workers=2
```

**Tarda 25-35 min la primera vez** (descarga Gradle plugin de R8, build-tools 36, compila native). Después con caché baja a 5-10 min.

**APKs resultantes:**

```
android/app/build/outputs/apk/release/
├── app-arm64-v8a-release.apk      ~30-35 MB (recomendado)
└── app-armeabi-v7a-release.apk    ~25-30 MB
```

### 8.5 Instalar y desinstalar

```bash
# Desinstalar version anterior (firmas distintas, no se actualiza in-place)
adb -s <SERIAL> uninstall com.mi.app

# Instalar nueva
adb -s <SERIAL> install android/app/build/outputs/apk/release/app-arm64-v8a-release.apk

# Lanzar
adb -s <SERIAL> shell monkey -p com.mi.app -c android.intent.category.LAUNCHER 1

# Ver logs filtrados por PID (la forma más limpia de debug)
PID=$(adb -s <SERIAL> shell pidof com.mi.app)
adb -s <SERIAL> logcat -d --pid=$PID | grep -E "ReactNativeJS|libcrypto|SQLite"
```

---

## 9. Errores comunes y soluciones (LEER ANTES DE DEBUGGEAR)

### Error: "java.lang.NoClassDefFoundError: expo.modules.sqlite.NativeDatabaseBinding"

**Causa:** estás usando `expo-sqlite` con un binding nativo que no se compiló bien en debug.

**Solución:** cambiar a `@op-engineering/op-sqlite` (ver §5). NO hay fix para `expo-sqlite` en SDK 57.

### Error: "dlopen failed: library 'libcrypto.so' not found"

**Causa:** el plugin de SQLite (sea cual sea) requiere OpenSSL pero no lo bundlea.

**Solución:** `op-sqlite` no requiere OpenSSL. Si ves este error, es que todavía tenés `expo-sqlite` o `react-native-sqlite-storage` instalado.

### Error: "Couldn't find a screen named '(onboarding)/welcome' to use as 'initialRouteName'"

**Causa:** el `_layout.tsx` tiene un `initialRouteName` apuntando a una ruta que no existe.

**Solución:** editar `app/_layout.tsx` y cambiar `initialRouteName` a una ruta que SÍ exista (típicamente `"(main)/home"` o `"index"`).

### Error: "Unmatched Route" en pantalla negra

**Causa:** falta `app/index.tsx` con `<Redirect>`, o `package.json` tiene `"main": "index.ts"` en vez de `"main": "expo-router/entry"`.

**Solución:**
1. Verificar que `app/index.tsx` existe y hace `<Redirect>`.
2. Verificar que `package.json` tiene `"main": "expo-router/entry"`.

### Error: "ninja: error: manifest 'build.ninja' still dirty after 100 tries"

**Causa:** bug de CMake/Ninja cuando la ruta del proyecto tiene espacios (ej: `C:\Users\Geo Estratos\Mi Carpeta\...`).

**Solución:** mover el proyecto a una ruta SIN espacios. Convenciones: `C:\projects\mi-app\` o `C:\dev\mi-app\`.

### Error: "A problem occurred evaluating project ':react-native-sqlite-storage' ... Could not find method jcenter()"

**Causa:** `react-native-sqlite-storage@6.0.1` (de 2021) usa `jcenter()` que fue removido en Gradle 9+.

**Solución:** NO uses `react-native-sqlite-storage` con SDK 57. Usá `@op-engineering/op-sqlite`.

### Error: "Keystore file '...\android-keys\mi-app.keystore' not found"

**Causa:** el path relativo en `storeFile` está mal. El `build.gradle` está en `android/app/`, el keystore en `<root>/android-keys/`, así que el path correcto es `../../android-keys/`.

**Solución:** usar path relativo desde el archivo: `file('../../android-keys/mi-app.keystore')`.

### Error: Gradle se cae con "Unable to connect to the child process 'Gradle Worker Daemon 2'"

**Causa:** la máquina está sobrecargada (compilación en paralelo de 4 arquitecturas + Proguard + native libs).

**Solución:** usar `--max-workers=2` en el comando gradle:
```bash
./gradlew assembleRelease --max-workers=2
```

### Error: Metro pide autenticación o no encuentra el APK

**Causa:** tenés instalado el APK debug (que es un dev client) y Metro está caído, o tenés el APK release y Metro no aplica.

**Solución:** para v0.1 con sideload, instalá el **APK release**. Es standalone (incluye el bundle JS). No necesitás Metro. Si querés hot reload, instalá el APK debug + corre Metro en otra terminal con `npx expo start --tunnel`.

---

## 10. Anti-patrones que aprendimos (NO hacer)

1. **NO usar `expo-sqlite` en SDK 57** — bug conocido de libcrypto. Usar `@op-engineering/op-sqlite`.
2. **NO usar `react-native-sqlite-storage` con SDK 57+** — usa `jcenter()` que fue removido.
3. **NO instalar el APK release con la firma del debug build encima** — falla por mismatch de firma. Hay que desinstalar primero.
4. **NO dejar el FAB en la esquina inferior** — el teclado lo tapa. Va arriba a la derecha.
5. **NO hacer modales con `position: absolute, bottom: 0`** — se pierden detrás del teclado. Usar `<CenteredModal>` con `KeyboardAvoidingView`.
6. **NO usar `jcenter()` en Gradle** — fue removido en Gradle 9+. Usar `mavenCentral()`.
7. **NO dejar Expo prebuild destruyendo tus cambios custom de `build.gradle`** — tener un script de reaplicación (ver §11).
8. **NO usar `useSQLCipher: true` con dev builds** — el plugin nativo se rompe. Solo activarlo para release builds.
9. **NO instalar `react-native-sqlite-storage` solo porque el nombre suena más simple** — está abandonado. Usar `op-sqlite`.
10. **NO confiar en el módulo "modo sin DB" como solución permanente** — es solo un parche para dev. La persistencia real es lo que hace que la app sea usable.

---

## 11. Script de reaplicación post-prebuild

Cada vez que corras `npx expo prebuild --clean`, Gradle se regenera y **se pierden** los cambios custom de `android/app/build.gradle` (signingConfigs, splits, etc.). Tenés que reaplicarlos.

Guardá este script como `android/apply-custom-config.sh` (o `.bat` en Windows):

```bash
#!/bin/bash
# apply-custom-config.sh
# Re-aplica cambios custom a android/app/build.gradle despues de expo prebuild --clean

set -e
GRADLE="android/app/build.gradle"
GRADLE_PROPS="android/gradle.properties"

echo ">> Aplicando signingConfigs.release..."
# Insertar bloque de release config antes de buildTypes
python3 -c "
import re
with open('$GRADLE', 'r') as f: t = f.read()
release_block = '''
        release {
            storeFile file('../../android-keys/mi-app.keystore')
            storePassword 'MI_PASSWORD'
            keyAlias 'mi-app'
            keyPassword 'MI_PASSWORD'
        }
'''
t = re.sub(r'(signingConfigs\s*\{[^}]*?debug\s*\{[^}]*?\}\s*)', r'\1' + release_block, t, count=1)
with open('$GRADLE', 'w') as f: f.write(t)
"

echo ">> Aplicando buildTypes.release y splits..."
# (manual: editar build.gradle para usar signingConfigs.release y agregar splits.abi)
# Mejor: tener un parche sed/awk versionado. Para v0.1 alcanza con editar a mano.

echo ">> Aplicando gradle.properties flags..."
grep -q "android.enableMinifyInReleaseBuilds" $GRADLE_PROPS || cat >> $GRADLE_PROPS <<EOF

# Release build optimizations
android.enableMinifyInReleaseBuilds=true
android.enableShrinkResourcesInReleaseBuilds=true
EOF

echo "OK. Listo para ./gradlew assembleRelease"
```

**Versión más simple para v0.1:** editá `build.gradle` y `gradle.properties` a mano después del prebuild. No es elegante pero es 2 min de trabajo. La versión scriptada es para cuando v0.1 esté estable.

---

## 12. Checklist de release (antes de distribuir APK)

```
[ ] ./gradlew clean && ./gradlew assembleRelease --max-workers=2
[ ] APK existe en android/app/build/outputs/apk/release/
[ ] APK firmado con keystore propio (apksigner verify)
[ ] APK contiene libop-sqlite.so (NO libexpo-sqlite.so, NO libcrypto.so)
[ ] APK contiene assets/index.android.bundle
[ ] APK NO incluye keystore (grep keystore app-arm64-v8a-release.apk)
[ ] APK instalado en celular de prueba, app abre sin Metro
[ ] Capturar idea nueva → cerrar app → reabrir → idea sigue ahi (persistencia OK)
[ ] Seeder corre solo la primera vez (verificar log: "Seeded 12 demo registros")
[ ] Drill-down funciona (Home → Proyecto → Idea → Editar → Volver)
[ ] Modal centrado NO tapa el teclado (abrir, escribir, ver)
[ ] FAB visible en todas las pantallas (no tapado por teclado)
```

---

## 13. Resumen de tiempos (estimaciones reales)

| Tarea | Primera vez | Después |
|---|---|---|
| Setup entorno (Java, Android SDK, NDK) | 30-60 min | — |
| `create-expo-app` + instalar deps | 5 min | — |
| Primer `assembleDebug` (compilar native libs) | 25-35 min | 3-5 min |
| Primer `assembleRelease` (con R8 + Proguard) | 25-35 min | 5-10 min |
| Builds siguientes (con caché) | 5-10 min | 3-5 min |
| Hot reload de cambio JS | instantáneo | instantáneo |
| `adb install` en Xiaomi | 5-10s | 5-10s |

---

## 14. Estructura final del proyecto (template)

```
mi-proyecto/
├── app/                              # Expo Router
│   ├── _layout.tsx                   # Root layout
│   ├── index.tsx                     # Redirect a primera pantalla
│   └── (main)/
│       ├── home.tsx
│       └── ...
├── src/
│   ├── components/                   # componentes UI reutilizables
│   │   └── CenteredModal.tsx
│   ├── db/
│   │   ├── client.ts                 # @op-engineering/op-sqlite
│   │   ├── schema.ts
│   │   ├── init.ts
│   │   └── seed.ts                   # datos demo
│   ├── services/
│   │   └── llm.ts                    # (opcional, para LLM features)
│   ├── store/                        # Zustand
│   │   └── ...
│   └── utils/
├── android/
│   ├── app/build.gradle              # custom: signingConfigs + splits
│   └── gradle.properties             # custom: minify + shrink
├── android-keys/                     # IGNORADO en git, NO subir
│   └── mi-app.keystore
├── assets/
├── app.json
├── babel.config.js
├── eas.json                          # (opcional, para builds en la nube)
├── package.json
├── tailwind.config.js
├── tsconfig.json
├── global.d.ts
├── global.css
├── .gitignore
└── README.md
```

---

## 15. Lo que NO está en este runbook (y por qué)

- **Hot reload con Metro + dev client:** requiere setup adicional (Expo dev client, tunnel, adb reverse) que vale la pena para desarrollo activo, pero es opcional para v0.1 con sideload. Ver docs de Expo si lo necesitás.
- **GitHub Actions para CI/CD:** no lo configuramos. Para v0.1 personal, build local es suficiente. Si después querés, agrego un workflow.
- **EAS Build (cloud):** no lo usamos. Rubén prefirió build local. Si en el futuro quiere distribuir sin mantener Android SDK local, EAS vale la pena.
- **Distribución a Play Store:** fuera de scope. Este runbook es para sideload personal.
- **Multi-user / auth / sync:** no aplica. Single-user, sin nube, sin auth.

---

## 16. TL;DR para un agente de IA que arranca

> Setup de Windows: `cmdline-tools` + NDK + Java 21. Crear proyecto con `create-expo-app --template blank-typescript`. Instalar deps con `--legacy-peer-deps`. **Usar `@op-engineering/op-sqlite`, NUNCA `expo-sqlite` ni `react-native-sqlite-storage`**. Routing con `expo-router`, `app/index.tsx` con `<Redirect>`, `_layout.tsx` con `Stack`. Stores con Zustand + fallback "modo sin DB" en try/catch. Modales con `CenteredModal` (KeyboardAvoidingView). FAB arriba a la derecha. Para release: keystore propio, signingConfigs en build.gradle, `assembleRelease --max-workers=2`. **Mover proyecto a ruta sin espacios** (bug de CMake/Ninja). Desinstalar debug antes de instalar release (firmas distintas). APK release es standalone (bundle JS empaquetado).

Si seguís este runbook al pie de la letra, llegás al mismo APK funcional que Idea Collector v0.1 sin quemarte con los bugs que nos costaron horas.