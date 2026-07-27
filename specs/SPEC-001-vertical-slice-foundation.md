# SPEC-001: Vertical slice foundation (Home + Proyecto + Prompt)

## Estado
✅ Implementado

**Commits:** `ca73cde`, `d4a25d2`

## Contexto

Necesitamos validar el ciclo completo de Idea Collector (captura → drill-down → generación de prompt) en un celular Android real antes de invertir tiempo en features de v0.2 (Share Sheet, Brainstorm, OCR, etc).

Esta es la **feature fundacional**: si esto no funciona, no hay app.

## Objetivos

1. El usuario abre la app y ve la lista de sus proyectos (vacía al inicio, o con datos demo del seeder).
2. Toca "+ Nuevo proyecto" → modal centrado → escribe nombre → crea y abre el detalle.
3. En el detalle del proyecto: ve las ideas (vacío inicialmente), toca "+ Nueva idea" → modal → escribe título y descripción → guarda → aparece en la lista.
4. Toca "🪄 Generar Prompt Maestro" → ve el prompt consolidado con todas las ideas del proyecto → puede copiarlo o enviarlo a un LLM.

## Fuera de scope

- No incluye persistencia real (eso es SPEC-002). Los datos viven en memoria; cerrar la app los pierde.
- No incluye captura por voz, OCR, ni Share Sheet (todas son specs separadas de v0.2).
- No incluye autenticación ni multi-usuario.
- No incluye Settings UI para configurar API keys del LLM (eso es SPEC-007 + SPEC-010).

## Criterios de aceptación

### Funcionales
- [x] App abre sin crashear en un Xiaomi Redmi Note 11 (Android 13).
- [x] Home muestra lista de proyectos (vacía o con 3 demo).
- [x] FAB "+ Nuevo proyecto" arriba a la derecha abre modal centrado.
- [x] Modal de nuevo proyecto tiene campos NOMBRE (autofocus) + DESCRIPCIÓN + botones Cancelar/Crear.
- [x] Botón "Crear y abrir" navega al detalle del proyecto nuevo.
- [x] En el detalle del proyecto, header muestra: label "PROYECTO", nombre, descripción, conteo "N ideas".
- [x] Botón "🪄 Generar Prompt Maestro (N)" solo aparece si N > 0.
- [x] FAB "+ Nueva idea" arriba a la derecha abre modal centrado de idea.
- [x] Modal de nueva idea tiene título contextual: "Nueva idea en [nombre proyecto]".
- [x] Pantalla Prompt muestra: nombre del proyecto, N ideas, prompt completo en card, botones Copiar/Generar con LLM.
- [x] Drill-down completo: home → proyecto → idea → atrás → atrás.

### Técnicos
- [x] TypeScript estricto, `npx tsc --noEmit` pasa.
- [x] Build release exitoso (~30 MB APK arm64-v8a).
- [x] APK instalable por sideload sin Metro (standalone).
- [x] Sin warnings críticos en logcat al usar la app.

### UX
- [x] Modal NO tapa el teclado al escribir (KeyboardAvoidingView).
- [x] FAB siempre visible (no se va detrás del teclado).
- [x] Dark mode aplicado consistentemente (paleta §15 del PRD).
- [x] Botón "Borrar" pide confirmación con Alert antes de borrar.

## Decisiones de diseño

### Decisión 1: Modal centrado vs bottom-sheet
- **Contexto:** los formularios en Android tradicionalmente usan bottom-sheets modales, pero estos se pierden detrás del teclado.
- **Opciones consideradas:** (a) Bottom-sheet modal, (b) Modal centrado con KeyboardAvoidingView, (c) Navegación a pantalla separada.
- **Decisión:** Modal centrado.
- **Razón:** Garantiza visibilidad del formulario cuando el teclado está abierto. UX más predecible.
- **Trade-off:** Más invasivo visualmente que un bottom-sheet.

### Decisión 2: FAB arriba a la derecha (no abajo)
- **Contexto:** Material Design sugiere FAB abajo a la derecha, pero el teclado Android ocupa el bottom 30-50% de la pantalla.
- **Decisión:** Posición absoluta `top: 8, right: 16`.
- **Razón:** El FAB nunca choca con el teclado.
- **Trade-off:** Menos descubrible para usuarios que esperan FAB abajo (pero el botón tiene texto "+ Nuevo proyecto" en lugar de solo "+" para compensar).

### Decisión 3: Hero integrado en home (no pantalla Welcome separada)
- **Contexto:** El Welcome original mostraba copy del producto (tagline, beneficios), pero separar pantallas hacía que el usuario perdiera el contexto al ir a Home.
- **Decisión:** El copy del Welcome vive como `<ListHeaderComponent>` de la FlatList de Home, scrolea con la lista.
- **Razón:** El concepto se preserva siempre, sin pantalla separada que el usuario tiene que saltar.
- **Trade-off:** La home tiene más contenido en la primera pantalla, requiere scroll para ver los proyectos si hay muchos.

### Decisión 4: Drill-down de 3 niveles (Home → Proyecto → Idea)
- **Contexto:** El modelo mental del usuario es "ideas agrupadas en proyectos".
- **Decisión:** 3 niveles de navegación con Expo Router (file-based).
- **Razón:** Refleja el modelo natural. Cada nivel es una pantalla con su propio contexto.

## Archivos clave

- `app/(main)/home.tsx` — Home con hero + lista proyectos + modal Nuevo
- `app/(main)/proyectos/[id].tsx` — Detalle proyecto + lista ideas + modal Nueva
- `app/(main)/proyectos/[id]/ideas/[ideaId].tsx` — Detalle idea (creado en SPEC-004, no existía en v0)
- `app/(main)/prompt.tsx` — Generador de prompt maestro
- `app/_layout.tsx` — Stack principal + GestureHandler + SafeAreaProvider
- `app/index.tsx` — Redirect a `(main)/home`
- `src/components/CenteredModal.tsx` — Modal reutilizable (creado en SPEC-005)

## Verificación

### Automática
```bash
cd C:\projects\idea-collector
npx tsc --noEmit
# debe pasar sin errores

cd android
./gradlew assembleRelease --no-daemon -x lint --max-workers=2
# debe generar app-arm64-v8a-release.apk
```

### Manual en celular
1. Instalar APK release: `adb install app-arm64-v8a-release.apk`.
2. Abrir app → ver 3 proyectos demo (del seeder).
3. Tocar "App para contadores" → entrar al detalle.
4. Tocar "+ Nueva idea" → modal centrado, escribir título, ver que el teclado NO tapa el modal.
5. Guardar → idea aparece en la lista.
6. Tocar "🪄 Generar Prompt Maestro" → ver prompt con las ideas del proyecto.
7. Tocar back → volver al detalle → back → volver a Home.

## Notas de implementación

- La primera implementación tuvo 3 problemas serios (ver commit history):
  1. Routing "Unmatched Route" → falta `app/index.tsx` con `<Redirect>`.
  2. `initialRouteName` apuntaba a `(onboarding)/welcome` que no existía.
  3. `package.json` tenía `"main": "index.ts"` en vez de `"expo-router/entry"`.
- Todos resueltos en SPEC-001.
- El seeder corre SIEMPRE que el store esté vacío (no por falta de DB), así que la app siempre tiene proyectos demo en la primera ejecución.