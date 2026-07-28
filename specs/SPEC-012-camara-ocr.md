# SPEC-012: Camara + OCR (captura de screenshots y fotos con extraccion de texto)

## Estado
🚧 En progreso

**Branch:** `feat/camara-ocr`

## Contexto

Hoy la captura de ideas se reduce a texto (teclado) y voz (SPEC-013). Faltan fuentes importantes:
- **Screenshots** de articulos, posts, tweets, chats de WhatsApp, pizarras.
- **Fotos de libros** o documentos fisicos.
- **Capturas en vivo** de la camara del celular.

El caso de uso: ves un tweet o un articulo interesante, lo screenshoteas, volves a Idea Collector, la app extrae el texto automaticamente y lo guarda como idea. Sin tipear.

**OCR (Optical Character Recognition)** es la tecnologia que extrae texto de imagenes. Google ML Kit (via `react-native-mlkit-ocr`) es la opcion estandar para Android: on-device, gratis, soporta espanol, ~90-95% de precision.

## Objetivos

1. Boton **📷 Camara** en el modal de "Nueva idea" y "Editar idea" (mismo patron que el 🎙️ Dictar de SPEC-013).
2. Al tap, abre el flujo de captura:
   - Opcion A: **Camara en vivo** (usar `expo-camera` para tomar foto ahora).
   - Opcion B: **Galeria** (usar `expo-image-picker` para elegir foto existente).
   - Opcion C: **Screenshot reciente** (detectar via NotificationListenerService y ofrecer como opcion).
3. Una vez seleccionada la imagen, corre OCR on-device con `react-native-mlkit-ocr`.
4. El texto extraido se concatena al input de descripcion (con appendMode, igual que Dictar en SPEC-013).
5. La imagen original se guarda en `FileSystem` de Expo y se asocia a la idea (referencia visual).
6. Al guardar la idea, se persiste: `imagenPath` + `textoExtraido` + `textoCompleto` (transcripcion + manual).

## Fuera de scope

- No incluye **reconocimiento de handwriting** (texto escrito a mano). Solo texto impreso.
- No incluye **traduccion** del texto extraido.
- No incluye **resumen automatico** del OCR (solo extrae literal).
- No incluye **deteccion de screenshots via NotificationListenerService** (esa es otra feature, mas invasiva, requiere permisos especiales). Por ahora, el usuario elige manualmente desde galeria.
- No incluye **OCR de PDFs** (eso es otra feature).
- No incluye **edicion del texto OCR** dentro de la pantalla de captura (se edita despues en el input).

## Criterios de aceptacion

### Funcionales
- [ ] Boton **📷 Camara** visible en el modal de "Nueva idea" y "Editar idea".
- [ ] Al tap, se abre un menu (Action Sheet) con 2 opciones: "Tomar foto" / "Elegir de galeria".
- [ ] "Tomar foto" abre la camara del celular con `expo-camera`.
- [ ] "Elegir de galeria" abre el picker de imagenes con `expo-image-picker`.
- [ ] Despues de seleccionar/tomar la foto, se muestra un spinner "Extrayendo texto...".
- [ ] Al terminar OCR, el texto extraido se concatena al input de descripcion (appendMode).
- [ ] Si OCR no encuentra texto (ej: foto de un paisaje), muestra mensaje: "No se detecto texto en la imagen".
- [ ] Si OCR falla (permiso denegado, imagen corrupta), muestra error claro.
- [ ] La imagen se guarda en `FileSystem.cacheDirectory/idea-collector/images/` con nombre unico.
- [ ] Al guardar la idea, se persiste el path de la imagen + el texto OCR en el store.

### Tecnicos
- [ ] Usar `expo-camera` (oficial Expo) para captura en vivo.
- [ ] Usar `expo-image-picker` (oficial Expo) para galeria.
- [ ] Usar `react-native-mlkit-ocr` para OCR (plugin de la comunidad, mantenido, soporta espanol).
- [ ] Permisos `CAMERA` y `READ_MEDIA_IMAGES` ya estan declarados en `app.json`.
- [ ] Imagenes se guardan en `cacheDirectory` (no en almacenamiento del usuario, para no saturar).
- [ ] TypeScript estricto, `npx tsc --noEmit` pasa.
- [ ] No requiere nuevos permisos sensibles.

### UX
- [ ] El modal de captura es full-screen con preview de la imagen.
- [ ] Boton de "Cancelar" en la parte superior.
- [ ] Si la imagen es muy grande (>5MB), se redimensiona antes de OCR.
- [ ] Si el usuario cancela la captura, vuelve al modal de "Nueva idea" sin cambios.
- [ ] Dark mode aplicado consistentemente.

## Decisiones de diseño

### Decisión 1: Stack A (sin OCR) vs Stack B (con OCR)

- **Opciones consideradas:**
  - **(a) Sin OCR:** solo guardar la imagen como referencia visual. El usuario tipea el texto manualmente.
  - **(b) Con OCR (ML Kit):** extraer texto automaticamente y ponerlo en el input.
- **Decisión:** (b).
- **Razón:** Si solo guardamos la imagen, el usuario tiene que abrir la idea, ver la imagen, y tipear el texto. Pierde la velocidad de captura. OCR es el verdadero valor agregado.
- **Trade-off:** 1 dep mas (`react-native-mlkit-ocr`), +5MB al APK. Vale la pena.

### Decisión 2: Camara en vivo vs Galeria

- **Opciones consideradas:**
  - **(a) Solo galeria:** el usuario screenshotea primero, despues elige de galeria. Mas simple.
  - **(b) Solo camara:** el usuario toma la foto directo desde la app. Mas rapido para fotos fisicas.
  - **(c) Ambos (menu):** el usuario elige segun el caso.
- **Decisión:** (c) ambos via Action Sheet.
- **Razón:** Diferentes fuentes de contenido requieren diferentes modos. Pantallazo = galeria. Libro = camara. Dejar elegir.
- **Trade-off:** Un click extra (elegir opcion). Aceptable.

### Decisión 3: appendMode en input de descripcion

- **Decisión:** appendMode como el Dictar de SPEC-013.
- **Razón:** Caso de uso estrella: editar idea con link + dictar contexto + agregar OCR de un screenshot del articulo. Los 3 modos son complementarios.
- **Trade-off:** Si el texto OCR es muy largo, puede ser incomodo. Pero el usuario puede editar despues.

### Decision 4: Donde se guarda la imagen

- **Decisión:** `FileSystem.cacheDirectory/idea-collector/images/<uuid>.jpg`.
- **Razon:** `cacheDirectory` se borra automaticamente si el usuario limpia cache. No satura el almacenamiento del usuario. Si quiere preservar, deberia exportar la idea (futuro SPEC-020).
- **Trade-off:** Si limpia cache, pierde las imagenes. Aceptable para v0.4. En v1.0 se puede mover a `documentDirectory`.

### Decisión 5: Modelo de datos

- **Decisión:** Agregar campos a `Idea`:
  - `imagenPath: string | null` — path local de la imagen.
  - `ocrTexto: string | null` — texto extraido por OCR.
- **Razon:** La imagen es una referencia, no una entidad separada. La idea ya tiene texto (descripcion). OCR es metadata.
- **Trade-off:** Si después se quiere modelar "Referencia" como entidad separada (varios archivos por idea), hay que migrar. Por ahora simple.

## Archivos clave

- `app/(main)/proyectos/[id].tsx` (MODIFY) — Boton camara en modal de Nueva idea.
- `app/(main)/proyectos/[id]/ideas/[ideaId].tsx` (MODIFY) — Boton camara en modo edicion.
- `app/(main)/capture-image.tsx` (NEW) — Pantalla full-screen para tomar foto o elegir de galeria.
- `src/services/image-ocr.ts` (NEW) — Wrapper sobre `expo-camera`, `expo-image-picker`, `react-native-mlkit-ocr`.
- `src/services/image-storage.ts` (NEW) — Guardar imagenes en FileSystem.
- `src/db/schema.ts` (MODIFY) — Agregar campos `imagenPath` y `ocrTexto` a Idea.
- `src/db/client.ts` (MODIFY) — Actualizar INSERT/UPDATE para incluir los nuevos campos.
- `package.json` (MODIFY) — Agregar deps.

## API

```typescript
// src/services/image-ocr.ts
export interface CaptureResult {
  imagePath: string;  // path local en FileSystem
  ocrTexto: string;   // texto extraido (puede ser vacio si no se detecto nada)
}

export async function takePhoto(): Promise<CaptureResult | null>;
export async function pickFromGallery(): Promise<CaptureResult | null>;
```

## Verificación

### Manual en celular
1. Abrir app → ir a un proyecto → "+ Nueva idea".
2. Modal aparece con botones "🎙️ Dictar" y "📷 Camara".
3. Tap Camara → menu: "Tomar foto" / "Elegir de galeria".
4. Elegir "Elegir de galeria" → seleccionar una foto de un articulo.
5. Spinner "Extrayendo texto...".
6. Texto extraido aparece en el input de descripcion.
7. Editar el texto (opcional) → tap "Guardar".
8. Ir a la idea → ver imagen + texto OCR + tu edicion.

### Caso de uso: edicion de idea con link + captura
1. Ir a una idea con URL en descripcion.
2. Tap "Editar" → modo edicion.
3. Tap Camara → elegir de galeria → foto de un screenshot.
4. OCR se concatena al texto existente (link + tu edicion + OCR).
5. Tap "Guardar cambios" → la descripcion queda con todo.

### Test negativo
1. Seleccionar una imagen sin texto (paisaje, dibujo) → OCR devuelve "" → mensaje "No se detecto texto".
2. Denegar permiso de camara → mensaje "Concede permiso de camara en Ajustes".
3. OCR falla por imagen corrupta → mensaje de error + opcion de reintentar.

## Notas de implementacion

### Por que ML Kit y no Tesseract

Tesseract es open source y offline, pero:
- Es mas lento (CPU puro, sin aceleracion GPU).
- ML Kit usa el OCR de Google preinstalado en Android, mas rapido y preciso.
- `react-native-mlkit-ocr` es un wrapper mantenido, ~2 anos sin issues.
- Tesseract seria ~50MB extra. ML Kit viene con el OS.

### Por que la imagen se guarda en cacheDirectory

`expo-file-system` tiene 3 directorios principales:
- `documentDirectory`: persistente, el usuario lo ve.
- `cacheDirectory`: temporal, el sistema lo puede borrar.
- (Otros para iOS).

Para v0.4, la imagen es un "cache de la idea". Si la idea sigue existiendo, la imagen es util. Si la idea se borra, la imagen se puede borrar. En v1.0 cuando haya export/import, esto se migra a `documentDirectory` para que el backup incluya las imagenes.

### Edge case: imagen muy grande

`expo-image-picker` permite limitar el tamano (`allowsEditing: true, quality: 0.8`). Para OCR no necesitamos 4K. 1024x1024 es suficiente. Si el usuario elige una foto de 12MP, se redimensiona automaticamente.

### Edge case: imagen con multiples idiomas

`react-native-mlkit-ocr` soporta ~100 idiomas. El default detecta el idioma automaticamente. Para v0.4 alcance, español solamente. Si se quiere multi-idioma, se configura en la llamada al plugin.

### Por que no usar Expo Router para navegar a capture-image

Podria ser una pantalla nueva en `app/(main)/capture-image.tsx`. Pero por ahora es una **modal** que se abre sobre el modal de "Nueva idea" o "Editar idea". Mas simple como componente local + state. Si después se quiere como pantalla independiente (ej: "Galeria" como feature), se migra.