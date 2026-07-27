# Specs — Idea Collector v0.1

> **Qué es esto:** el repositorio de **specs técnicas** del proyecto. Cada spec documenta UNA feature ya implementada, con su contexto, decisiones tomadas, archivos clave y criterios de aceptación. Sirven como contrato entre vos (product owner) y yo (agente de IA que implementa) para que cada cambio nuevo arranque con objetivos claros y no-olvidables.
>
> **Regla de oro:** a partir de ahora, **toda feature nueva arranca con una spec en `specs/SPEC-NNN-nombre.md` ANTES de tocar código**. La revisás, la aprobás, recién ahí implemento.

---

## Estructura

```
specs/
├── README.md                    ← este archivo
├── SPEC-001-vertical-slice-foundation.md      ✅ done
├── SPEC-002-persistencia-op-sqlite.md         ✅ done
├── SPEC-003-build-release-sideload.md         ✅ done
├── SPEC-004-drill-down-proyectos-ideas.md     ✅ done
├── SPEC-005-centered-modal-popup.md           ✅ done
├── SPEC-006-seeder-demo.md                    ✅ done
├── SPEC-007-llm-multi-provider.md             ✅ done
├── SPEC-008-share-sheet.md                    📝 TODO (próxima feature)
├── SPEC-009-brainstorm.md                     📝 TODO
├── SPEC-010-settings-ui.md                    📝 TODO
├── SPEC-011-focus-session.md                  📝 TODO
└── SPEC-012-camera-ocr.md                     📝 TODO
```

---

## Cómo leer las specs

Cada spec sigue el mismo template (abajo). Las secciones son:

- **Estado:** `📝 TODO` / `🚧 En progreso` / `✅ Implementado` / `❌ Cancelado`.
- **Contexto:** por qué se hace esta feature, qué problema resuelve.
- **Objetivos:** qué tiene que poder hacer la app cuando esto esté listo (lenguaje de usuario, no técnico).
- **Fuera de scope:** qué NO entra (evita scope creep).
- **Criterios de aceptación:** checkboxes que validan que la feature está completa (funcionales, técnicas, UX).
- **Decisiones de diseño:** por qué se eligió X en vez de Y. Documenta el razonamiento, no solo la decisión.
- **Archivos clave:** qué archivos se crearon/modificaron (referencia rápida).
- **Verificación:** cómo validar que la feature funciona end-to-end (comandos, flujos de prueba).

---

## Template (copiá esto para una spec nueva)

```markdown
# SPEC-NNN: <nombre corto en kebab-case>

## Estado
📝 TODO | 🚧 En progreso | ✅ Implementado | ❌ Cancelado

**Commits:** <lista de commits que la implementaron, si aplica>
**PRs / Issues:** <links si hay>

## Contexto

<Por qué se hace. Qué problema resuelve. Cuál es el estado actual antes de esta feature.>

## Objetivos

<Qué tiene que poder hacer la app cuando esto esté implementado. Lenguaje de usuario final, no técnico.>

1. El usuario puede <acción concreta>.
2. La app muestra <comportamiento observable>.
3. ...

## Fuera de scope

<Qué NO se hace en esta spec. Para evitar scope creep. Si después se necesita, va en otra spec.>

- No incluye X (se hace en SPEC-XXX).
- No incluye Y (decidido diferir).

## Criterios de aceptación

<Checkboxes que validan la feature. Marcar con [x] cuando se cumple.>

### Funcionales
- [ ] El usuario puede <acción 1>.
- [ ] Al hacer X, la app muestra Y.
- [ ] ...

### Técnicos
- [ ] TypeScript compila sin errores (`npx tsc --noEmit`).
- [ ] Build release exitoso (`./gradlew assembleRelease`).
- [ ] APK instalable y abre sin Metro.
- [ ] Persistencia funciona (cerrar app y reabrir conserva datos).

### UX
- [ ] Modal no tapa el teclado.
- [ ] FAB visible en todas las pantallas relevantes.
- [ ] Dark mode aplicado consistentemente.
- [ ] ...

## Decisiones de diseño

<El "por qué" de las elecciones. Documenta el razonamiento, no solo el resultado.>

### Decisión 1: <título>
- **Contexto:** <qué problema resuelve>.
- **Opciones consideradas:** <X, Y, Z>.
- **Decisión:** <qué elegimos>.
- **Razón:** <por qué>.
- **Trade-off:** <qué perdimos>.

### Decisión 2: ...

## Archivos clave

<Lista de archivos creados/modificados, con una línea de qué hace cada uno.>

- `path/al/archivo.ts` — <descripción corta>
- `path/al/otro.tsx` — <descripción corta>

## Verificación

<Cómo validar end-to-end. Comandos, flujos en el celular, queries SQL si aplica.>

### Automática
```bash
npx tsc --noEmit
./gradlew assembleRelease --max-workers=2
```

### Manual en celular
1. Instalar APK release.
2. Abrir app.
3. Verificar que <X>.
4. Cerrar app completamente, reabrir.
5. Verificar que <Y persiste>.

### Logs a monitorear
```bash
adb logcat -d --pid=$(adb shell pidof com.geoestratos.ideacollector) | grep ReactNativeJS
```

## Notas de implementación

<Detalles técnicos no obvios, workarounds, gotchas. Esto es lo que te ahorra tiempo la próxima vez.>

- El plugin `expo-sqlite` tiene bug de libcrypto (ver SPEC-002).
- El prebuild resetea build.gradle (ver SPEC-003).
- ...
```

---

## Workflow para features nuevas

1. **Vos me pedís** una feature (ej: "agreguemos Share Sheet").
2. **Yo creo** `specs/SPEC-NNN-share-sheet.md` con el template.
3. **Vos la revisás.** Si hay cambios, los hacemos en la spec hasta que quede como vos querés.
4. **Yo implemento** siguiendo la spec al pie de la letra.
5. **Vos probás** en el celular.
6. Si pasa: marco la spec como `✅ Implementado` y commiteo.
7. Si falla: actualizo la spec con el feedback y vuelvo al paso 4.

---

## Relación con otros documentos

| Documento | Cuándo consultar |
|---|---|
| [`PRD-personal.md`](../PRD-personal.md) | Para entender QUÉ hace el producto y POR QUÉ (visión, problema, métricas). |
| [`PROMPT-UX.md`](../PROMPT-UX.md) | Para entender CÓMO se ve y se comporta la app (UX, diseño, interacciones). |
| [`RUNBOOK.md`](../RUNBOOK.md) | Para resolver PROBLEMAS TÉCNICOS del entorno o build (errores de Gradle, NDK, etc). |
| `specs/*.md` (este dir) | Para saber QUÉ se implementó y POR QUÉ cada decisión. Es el contrato. |

---

## Convención de numeración

- `SPEC-001` a `SPEC-099`: features core (las 7 actuales).
- `SPEC-100` a `SPEC-199`: features de captura (Share Sheet, Brainstorm, Voice, OCR).
- `SPEC-200` a `SPEC-299`: features de gestión (Settings UI, Project states, Search).
- `SPEC-300` a `SPEC-399`: features de productividad (Focus Session, Analytics personal).
- `SPEC-900` a `SPEC-999`: refactors y migraciones técnicas (no features nuevas).

Si una feature no encaja en ninguna categoría, usar el siguiente número libre.

---

## Reglas

- **Una spec = un cambio lógico.** No meter dos features en la misma spec.
- **Specs son inmutables una vez implementadas.** Si cambia el alcance, se crea una nueva spec que referencia la anterior.
- **Las specs se commitean junto con el código** que implementan. PR por spec.
- **Specs canceladas se mantienen** (con estado `❌ Cancelado` + razón) para no repetir el error.

---

## Estado del proyecto

| Spec | Estado | Commits |
|---|---|---|
| SPEC-001 vertical slice foundation | ✅ | ca73cde, d4a25d2 |
| SPEC-002 persistencia op-sqlite | ✅ | (commits varios de la sesión) |
| SPEC-003 build release sideload | ✅ | (idem) |
| SPEC-004 drill-down proyectos > ideas | ✅ | (idem) |
| SPEC-005 centered modal popup | ✅ | (idem) |
| SPEC-006 seeder demo | ✅ | (idem) |
| SPEC-007 llm multi-provider | ✅ | (idem) |
| SPEC-008 share-sheet | 📝 TODO | — |
| SPEC-009 brainstorm | 📝 TODO | — |
| SPEC-010 settings-ui | 📝 TODO | — |
| SPEC-011 focus-session | 📝 TODO | — |
| SPEC-012 camera-ocr | 📝 TODO | — |

---

## Próxima spec a hacer

Cuando me pidas la próxima feature, voy a crear `specs/SPEC-NNN-nombre.md` con el template de arriba, te la muestro, la aprobás, y recién ahí implemento.

**Para empezar:** decime "implementá SPEC-008" (Share Sheet) o la feature que quieras priorizar.