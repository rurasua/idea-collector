# SPEC-013: Captura por voz en "Nueva idea"

## Estado
🚧 En progreso

**Branch:** `feat/captura-voz`

## Contexto

Hoy capturar una idea requiere escribir título + descripción. En contextos donde la idea llega rápido (caminando, manejando, en una reunión informal, con la mano ocupada), escribir es fricción. La voz es el input más natural en esos casos.

Esta es la feature v0.2 más rápida de implementar y la que más se usa en el día a día. Complementa la captura por texto (que sigue siendo la principal) sin reemplazarla.

## Objetivos

1. En el modal de "Nueva idea en [proyecto]" y "Nueva idea (post-share)", agregar un botón **🎙️ Dictar**.
2. **En el modal de edición de idea** (`proyectos/[id]/ideas/[ideaId].tsx` modo edición), también agregar el botón 🎙️ Dictar. Caso de uso: si la idea es un link, dictar contexto adicional (ej: "validar tesis del minuto 12:34").
3. Al tap, pide permiso de micrófono (primera vez), comienza a grabar.
4. Mientras dicta, el texto aparece en tiempo real en el input de descripción.
5. Tap en el mismo botón (o un stop) → para la grabación.
6. Botón **Limpiar** → borra la transcripción actual.
7. La transcripción se edita después de parar (es como un input normal).
8. Soporte para **español** (configurado en el celular).

## Fuera de scope

- No incluye traducción multi-idioma (solo español de España/México).
- No incluye dictado offline (usa SpeechRecognizer de Android, que requiere internet en algunos dispositivos).
- No incluye dictado en el campo de título (solo descripción).
- No incluye dictado continuo (se para automáticamente al silencio o al tap).
- No incluye edición de la transcripción mientras se dicta (se edita después de parar).

### Criterios de aceptación

### Funcionales
- [ ] En el modal de "Nueva idea" hay un botón **🎙️ Dictar** visible.
- [ ] En el modal de "Editar idea" hay un botón **🎙️ Dictar** visible.
- [ ] En el modal de "Nueva idea" del flujo post-share hay un botón **🎙️ Dictar** visible.
- [ ] Tap Dictar → pide permiso de micrófono la primera vez.
- [ ] Después de conceder permiso → el celular muestra UI de escucha (sheet del sistema o animación en la app).
- [ ] Mientras hablás, el texto aparece en el input de descripción (actualización progresiva).
- [ ] Tap Dictar otra vez (o stop) → la grabación para.
- [ ] El texto transcrito queda en el input, listo para editar.
- [ ] Botón **Limpiar** → borra el contenido de descripción.
- [ ] Si el permiso es denegado → mostrar mensaje claro: "Para dictar, concedé permiso de micrófono en Ajustes".
- [ ] Si SpeechRecognizer no está disponible (celular raro) → fallback: deshabilitar el botón Dictar con tooltip.
- [ ] Funciona en modal de "Nueva idea" en Home, en "Nueva idea" desde post-share, y en "Editar idea" existente.

### Técnicos
- [ ] Usar `@react-native-voice/voice` (plugin maduro para SpeechRecognizer de Android).
- [ ] `RECORD_AUDIO` ya está declarado en `app.json` (no requiere config extra).
- [ ] TypeScript estricto, `npx tsc --noEmit` pasa.
- [ ] No requiere nuevas dependencias de keystore ni cambios nativos extra (excepto el plugin de voice).

### UX
- [ ] El botón Dictar tiene un estado visual claro: idle / listening / processing.
- [ ] Si el dictado falla (ej: timeout), muestra error y permite reintentar.
- [ ] Dark mode aplicado consistentemente.
- [ ] El modal no se cierra mientras se está dictando.

## Decisiones de diseño

### Decisión 1: `@react-native-voice/voice` vs SpeechRecognizer directo

- **Opciones consideradas:**
  - **(a) `@react-native-voice/voice`**: wrapper maduro de SpeechRecognizer. API simple, soporta Android e iOS (no usamos iOS pero por si).
  - **(b) Implementar modulo nativo custom** que use SpeechRecognizer directamente.
- **Decisión:** (a).
- **Razón:** Madurez (8+ años), maneja edge cases de Android (permisos, lifecycle, timeouts), comunidad grande.
- **Trade-off:** Si el plugin no se mantiene, hay que migrar. Pero es estable.

### Decisión 2: Dictar en descripcion vs en titulo

- **Decisión:** Solo en descripción.
- **Razón:** El título suele ser corto y fácil de tipear. La descripción es donde se desarrolla la idea (1-3 oraciones, parágrafos), donde la voz tiene más valor. En particular, **editar ideas con link es el caso estrella** porque el contexto adicional (notas, timestamps, recordatorios) es ideal para voz.
- **Trade-off:** Si querés dictar el título, tenés que tipear. Es un edge case.

### Decisión 3: UI nativa vs UI custom

- **Decisión:** UI custom (botón + estado visual en el modal), no el sheet del sistema.
- **Razón:** El sheet del sistema cierra el modal y pierdes el contexto. UI custom mantiene al usuario en la pantalla de captura. Esto es crítico en el caso de **editar idea con link** porque el usuario está mirando la idea existente y necesita ver cómo se agrega el texto dictado.
- **Trade-off:** Tenemos que manejar el estado "listening" nosotros.

### Decisión 4: Permiso denegado = feature deshabilitada

- **Decisión:** Si el usuario deniega el permiso, el botón se deshabilita con un mensaje claro de cómo rehabilitarlo desde Ajustes.
- **Razón:** No es molestar al usuario cada vez. Que vaya a Ajustes si quiere.
- **Trade-off:** Captura por voz no usable hasta que vaya a Ajustes. Pero el flujo de texto sigue funcionando.

## Archivos clave

- `app/(main)/proyectos/[id].tsx` (MODIFY) — Modal de "Nueva idea" con botón Dictar.
- `app/(main)/post-share.tsx` (MODIFY) — Mismo botón en el modal post-share.
- `app/(main)/proyectos/[id]/ideas/[ideaId].tsx` (MODIFY) — Botón Dictar en modo edición de idea.
- `src/components/VoiceButton.tsx` (NEW) — Componente reutilizable del botón de dictado.
- `src/services/voice-recorder.ts` (NEW) — Wrapper sobre `@react-native-voice/voice`.
- `package.json` (MODIFY) — Agregar `@react-native-voice/voice`.

## API

```typescript
// src/services/voice-recorder.ts
export interface VoiceRecorderState {
  status: 'idle' | 'listening' | 'processing' | 'error';
  transcript: string;
  error?: string;
}

export function startListening(locale: string = 'es-ES'): void;
export function stopListening(): void;
export function isAvailable(): Promise<boolean>;
```

## Verificación

### Manual en celular
1. Abrir app → ir a un proyecto → tap "+ Nueva idea".
2. Modal aparece con el botón **🎙️ Dictar**.
3. Tap Dictar → primera vez pide permiso → conceder.
4. UI indica "Escuchando..." (color rojo o animación).
5. Decir "Este es un texto de prueba para ver cómo se transcribe".
6. La transcripción aparece en el input de descripción mientras hablás.
7. Tap Dictar otra vez → para.
8. Texto queda en el input → se puede editar.
9. Tap "Guardar" → idea guardada con la descripción transcrita.

### Caso de uso: edición de idea con link
1. Ir a una idea existente que tenga una URL en la descripción (ej: un video de YouTube).
2. Tap "Editar" → modo edición.
3. Tap 🎙️ Dictar → dictar contexto adicional (ej: "verificar tesis del minuto 12:34").
4. La transcripción se agrega al final del texto existente en la descripción.
5. Tap "Guardar cambios" → la descripción queda con el link + el contexto dictado.

### Test negativo
1. Denegar permiso de micrófono → el botón se deshabilita y muestra "Concedé permiso en Ajustes".
2. Desinstalar y reinstalar app → el permiso se vuelve a pedir.

## Notas de implementación

### El plugin @react-native-voice/voice

- Necesita que `RECORD_AUDIO` esté en `app.json` (ya está, lo verificamos en el PRD).
- Necesita que la actividad actual sea `singleTop` o `singleTask` (ya está, lo pusimos en el prebuild).
- Necesita que el Microphone permission service esté disponible en el dispositivo (estándar en Android 6+).

### Por qué NO usar on-device TTS para feedback

Podría decir "Idea guardada" con voz, pero el modal ya tiene feedback visual (botón "Guardar" cambia a "Guardando..."). Audio feedback sería overkill para v0.3.

### Edge case: dictado en silencio

SpeechRecognizer de Android tiene un timeout de ~5 segundos de silencio → para automáticamente. El callback `onSpeechEnd` se llama → la app pone `status = 'idle'` y mantiene el texto transcrito. Bien para nosotros.

### Internacionalización

- Default: `es-ES` (español de España).
- En México, SpeechRecognizer de Android también funciona con `es-MX`. Si querés soporte multi-idioma, se puede leer del locale del celular. Para v0.3 alcance: hardcoded `es-ES`.