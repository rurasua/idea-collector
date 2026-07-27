# SPEC-005: CenteredModal (modal popup reutilizable)

## Estado
✅ Implementado

**Commits:** parte de `ca73cde`

## Contexto

Todos los formularios de Idea Collector (crear proyecto, crear idea, etc.) usan el mismo patrón visual: un **popup modal centrado** con un overlay oscuro de fondo, un card con título + botón ×, y los campos del form adentro. Inicialmente se usaba un bottom-sheet modal (estilo iOS), pero tenía un problema crítico: **el teclado Android lo tapaba**, haciendo que el usuario no viera lo que estaba escribiendo.

## Objetivos

1. Componente `<CenteredModal>` reutilizable con API mínima.
2. El modal **nunca tapa el teclado** (KeyboardAvoidingView).
3. Tap fuera del modal cierra (`onClose`).
4. Tap dentro del modal NO cierra (`stopPropagation`).
5. Animación suave de entrada/salida.

## Fuera de scope

- No incluye drag-to-dismiss (estilo iOS 13+).
- No incluye animaciones custom (usa `animationType="fade"` de RN).
- No incluye soporte para múltiples modales stacked.
- No incluye portal/teleport (RN no lo necesita porque Modal está fuera del árbol normal).

## Criterios de aceptación

### Funcionales
- [x] `<CenteredModal visible={true} title="X" onClose={fn}>` renderiza un modal centrado.
- [x] Tap en el overlay oscuro cierra el modal.
- [x] Tap dentro del card NO cierra el modal.
- [x] Botón × en el header cierra el modal.
- [x] El modal NO tapa el teclado cuando está abierto.
- [x] Back gesture de Android cierra el modal (vía `onRequestClose`).
- [x] Usado en: Home (nuevo proyecto), Proyecto (nueva idea).

### Técnicos
- [x] Implementado en `src/components/CenteredModal.tsx`.
- [x] Solo depende de `react-native` (sin libs externas).
- [x] TypeScript estricto, props tipadas.
- [x] `KeyboardAvoidingView` con `behavior="height"` (Android).

### UX
- [x] Card centrado vertical y horizontalmente.
- [x] Overlay oscuro `rgba(0,0,0,0.7)` que se ve sobre el contenido de fondo.
- [x] Card con `borderRadius: 16` (esquinas redondeadas).
- [x] Sombra visible (elevation 12 en Android).
- [x] Max width 480 (en pantallas grandes el card no se estira al infinito).

## Decisiones de diseño

### Decisión 1: CenteredModal vs bottom-sheet vs inline form

- **Contexto:** Hay 3 patrones estándar para formularios en mobile.
- **Opciones consideradas:**
  - **(a) Bottom-sheet modal:** se desliza desde abajo, popular en iOS. PERO en Android el teclado ocupa el bottom y lo tapa.
  - **(b) Centered modal:** aparece en el centro sobre un overlay. Estándar en web (dialog), menos común en mobile pero funciona.
  - **(c) Inline form:** el form aparece en la misma pantalla, scrollea. Bueno para forms largos, malo para captures rápidos.
- **Decisión:** (b) Centered modal.
- **Razón:** Garantiza visibilidad del form cuando el teclado está abierto. Es el patrón más predecible para captura rápida.
- **Trade-off:** Más invasivo visualmente que un bottom-sheet (ocupa más atención). Pero para forms cortos (título + descripción) es aceptable.

### Decisión 2: Tap fuera cierra vs requiere acción explícita

- **Contexto:** En iOS el comportamiento estándar es que tap fuera cierra. En Android varía.
- **Decisión:** Tap fuera cierra + botón × visible.
- **Razón:** El usuario tiene 2 formas claras de cancelar (tap fuera o ×). Reduce fricción.
- **Trade-off:** Cancelar accidental es más fácil. Pero el form tiene estado local que se resetea al cerrar, así que no se pierden datos permanentemente (se pierden al cerrar, sí, pero eso es aceptable porque es explícito).

### Decisión 3: KeyboardAvoidingView con `behavior="height"`

- **Contexto:** RN tiene 3 valores: `height`, `padding`, `position`. Cada uno se comporta distinto en iOS vs Android.
- **Decisión:** `behavior="height"` en Android, `padding` en iOS.
- **Razón:** `height` redimensiona el View contenedor para que el contenido no quede debajo del teclado. `padding` agrega padding al bottom (iOS-style).
- **Trade-off:** En iOS con `padding` puede haber overflow en forms largos, pero ese no es nuestro caso (forms cortos).

## Archivos clave

- `src/components/CenteredModal.tsx` — El componente (única responsabilidad).
- `app/(main)/home.tsx` — Lo usa para "Nuevo proyecto".
- `app/(main)/proyectos/[id].tsx` — Lo usa para "Nueva idea".

## API

```typescript
interface CenteredModalProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

<CenteredModal visible={showForm} title="Nuevo proyecto" onClose={closeForm}>
  <TextInput ... />
  <TextInput ... />
  <View style={{ flexDirection: 'row' }}>
    <Pressable onPress={closeForm}><Text>Cancelar</Text></Pressable>
    <Pressable onPress={onCreate}><Text>Crear</Text></Pressable>
  </View>
</CenteredModal>
```

## Verificación

### Manual en celular
1. Home → tap "+ Nuevo proyecto" → modal aparece centrado.
2. Verificar que el título "Nuevo proyecto" y el × son visibles.
3. Tap en el input de nombre → teclado aparece → modal se mueve arriba, sigue visible.
4. Escribir título → ver el texto mientras se escribe.
5. Tap en el overlay (fuera del card) → modal se cierra.
6. Repetir con "+ Nueva idea" en un proyecto.

### Verificar con un test rápido
```bash
# Después de instalar el APK
adb logcat -d --pid=$(adb shell pidof com.geoestratos.ideacollector) | grep ReactNativeJS
# No debe haber warnings de KeyboardAvoidingView ni de Modal
```

## Notas de implementación

### El `stopPropagation` en el Pressable interno

```tsx
<Pressable onPress={onClose}> {/* overlay */}
  <KeyboardAvoidingView>
    <Pressable onPress={(e) => e.stopPropagation()}> {/* card */}
      {/* contenido */}
    </Pressable>
  </KeyboardAvoidingView>
</Pressable>
```

Sin `stopPropagation`, cualquier tap dentro del card (incluyendo los inputs) cerraría el modal. Con `stopPropagation`, el `onPress` del overlay solo se dispara cuando se tapea fuera del card.

### Por qué no usar React Native `<Modal>` directo en cada pantalla

Cada pantalla que necesita un modal tendría que repetir el patrón: `<Modal transparent>`, `KeyboardAvoidingView`, `Pressable` con `stopPropagation`, etc. CenteredModal lo centraliza. Si después se quiere cambiar la animación o agregar swipe-to-dismiss, se hace en un solo lugar.

### Por qué `ScrollView` interno con `keyboardShouldPersistTaps="handled"`

Forms con muchos campos pueden tener scroll. Sin `keyboardShouldPersistTaps="handled"`, tocar un botón mientras el teclado está abierto primero dismissa el teclado y luego requiere otro tap para ejecutar el botón. Con `"handled"`, el tap ejecuta el botón directamente sin dismissar primero. UX mucho más fluida.