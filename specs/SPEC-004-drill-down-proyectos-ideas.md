# SPEC-004: Drill-down 3 niveles (Home → Proyecto → Idea)

## Estado
✅ Implementado

**Commits:** parte de `ca73cde`

## Contexto

El modelo mental del usuario de Idea Collector es **"ideas agrupadas en proyectos"**. Esto se traduce en una jerarquía de 3 niveles:

1. **Proyecto** = contenedor de ideas (ej: "App para contadores")
2. **Idea** = pieza individual (ej: "Vi un SaaS similar en YouTube", "Reunión con socio el lunes")
3. (futuro) **Referencia** = URL, imagen, audio, minuta dentro de una idea (ver SPEC-008+)

Inicialmente la home listaba **ideas sueltas** (sin agrupar), pero eso rompía el modelo mental. Rubén pidió explícitamente: "que en la pantalla principal se vean los proyectos de Ideas, dentro de los proyectos de Ideas, se añadirán las ideas".

## Objetivos

1. La home lista **proyectos**, no ideas sueltas.
2. Cada proyecto es tappable y navega a su detalle.
3. El detalle de un proyecto lista sus **ideas** y permite agregar más.
4. Cada idea es tappable y navega a su detalle (lectura + edición).

## Fuera de scope

- No incluye vista de "todas las ideas" (siempre agrupadas por proyecto).
- No incluye drag-and-drop para reordenar.
- No incluye filtros por tags (se hace en SPEC futura de Settings/Search).
- No incluye compartir proyecto entre usuarios (no aplica, single-device).

## Criterios de aceptación

### Funcionales
- [x] Home muestra proyectos con título + descripción + conteo "N ideas".
- [x] Tocar un proyecto navega a su detalle.
- [x] El detalle muestra las ideas del proyecto, no de otros.
- [x] Tocar una idea navega a su detalle (modo lectura).
- [x] Modo lectura tiene botones: Editar, Borrar.
- [x] Modo edición tiene botones: Cancelar, Guardar cambios.
- [x] Volver desde el detalle de idea → vuelve al detalle del proyecto.
- [x] Volver desde el detalle de proyecto → vuelve a Home.
- [x] Borrar un proyecto borra todas sus ideas (FK CASCADE).

### Técnicos
- [x] Usa Expo Router file-based con rutas dinámicas `[id]` y `[ideaId]`.
- [x] Schema v2 con `ideas.proyecto_id` (FK con CASCADE).
- [x] `useProyectosStore` y `useIdeasStore` como stores separados.
- [x] `loadByProyecto(proyectoId)` query específica para no traer todas las ideas.

### UX
- [x] Drill-down se siente natural (3 niveles de jerarquía coinciden con el modelo mental).
- [x] El back gesture del celular vuelve al nivel anterior.
- [x] Cada nivel tiene su propio contexto (header de la app muestra el nombre del proyecto o "Idea").

## Decisiones de diseño

### Decisión 1: Esquema de rutas

```
app/(main)/
├── home.tsx                          # /home (lista proyectos)
├── proyectos/
│   ├── [id].tsx                      # /proyectos/abc123
│   └── [id]/ideas/[ideaId].tsx       # /proyectos/abc123/ideas/xyz789
└── prompt.tsx                        # /prompt?proyectoId=abc123
```

- **Razón:** Refleja la jerarquía. Los grupos `(main)` no aparecen en la URL, son solo organización.
- **Naming:** `proyectos` (plural) para la sección, `proyecto` (singular) para el título del header. Esto es estándar en i18n español.

### Decisión 2: Ideas siempre asociadas a un proyecto

- **Contexto:** Antes las ideas podían existir sin proyecto (campo `proyectoId` nullable).
- **Decisión:** `proyectoId` es required para todas las ideas.
- **Razón:** El modelo mental del usuario es "ideas agrupadas en proyectos". Una idea suelta rompe ese modelo.
- **Trade-off:** Captura rápida sin proyecto ya no es posible. Pero el flujo "crear proyecto → agregar ideas" es de 2 taps y 1 form, no es fricción significativa.

### Decisión 3: Detalle de idea con modo lectura/edición en la misma pantalla

- **Contexto:** Ver una idea y editarla podría ser 2 pantallas separadas (ver + editor).
- **Decisión:** Una sola pantalla con toggle `editing: boolean`.
- **Razón:** Edición inline es más rápida (no hay que cambiar de pantalla), preserva contexto (el usuario ve el original mientras edita).
- **Trade-off:** La pantalla tiene más estado (modo lectura vs edición), pero el toggle es claro y el back sigue funcionando como cancelar.

### Decisión 4: `useIdeasStore.loadByProyecto` (no traer todas)

- **Contexto:** La pantalla de proyecto solo necesita las ideas de ESE proyecto, no todas las de la DB.
- **Decisión:** Query específica `listIdeasByProyecto(proyectoId)`.
- **Razón:** Performance (menos datos transferidos), claridad semántica.
- **Trade-off:** El store tiene un mix de "todas las ideas" (cache) + "ideas del proyecto actual" (vista filtrada). Se filtra en memoria con `ideas.filter((i) => i.proyectoId === proyectoId)`.

## Archivos clave

- `app/(main)/home.tsx` — Lista proyectos
- `app/(main)/proyectos/[id].tsx` — Detalle proyecto + lista ideas
- `app/(main)/proyectos/[id]/ideas/[ideaId].tsx` — Detalle idea (lectura/edición)
- `src/db/schema.ts` — Schema v2 (Proyectos + Ideas con FK)
- `src/db/client.ts` — `listIdeasByProyecto(proyectoId)` query
- `src/store/proyectos.ts` — Store proyectos
- `src/store/ideas.ts` — Store ideas con `loadByProyecto` + `update`
- `app/_layout.tsx` — Registra las 4 rutas: home, proyectos/[id], proyectos/[id]/ideas/[ideaId], prompt

## Verificación

### Manual en celular
1. Home → ver 3 proyectos demo.
2. Tocar "App para contadores" → ver header con nombre + 3 ideas listadas.
3. Tocar cualquier idea → ver detalle en modo lectura (título grande, descripción completa).
4. Tocar "Editar" → ver inputs editables, "Guardar cambios" → ver cambio persistido.
5. Tocar "Borrar" → confirmar con Alert → idea desaparece.
6. Tocar back → volver al detalle del proyecto.
7. Tocar back → volver a Home.

### SQL directo (verificar FK CASCADE)
```sql
-- Crear proyecto temporal
INSERT INTO proyectos (id, titulo, created_at, updated_at) VALUES ('test', 'Test', 0, 0);
INSERT INTO ideas (id, proyecto_id, titulo, created_at, updated_at) VALUES ('idea1', 'test', 'Test idea', 0, 0);

-- Borrar proyecto debe borrar la idea
DELETE FROM proyectos WHERE id = 'test';
SELECT * FROM ideas WHERE proyecto_id = 'test';
-- debe devolver 0 filas
```

## Notas de implementación

### El bug del back navigation

Inicialmente la navegación back de un proyecto no volvía a Home porque Expo Router con archivos en `app/(main)/` sin `_layout.tsx` propio tiene comportamiento especial. La fix fue agregar `app/(main)/_layout.tsx` con su propio `<Stack>` que permite back navigation limpia entre home → proyecto → idea.

En realidad, el comportamiento default de Stack de Expo Router es correcto: `router.push` agrega a la pila, `router.back` saca. El problema era conceptual: pushear una ruta nueva con nombre duplicado, o usar `replace` cuando correspondía `push`. Se documentó y se ajustó en cada pantalla.

### El icono "Borrar" sin confirmación

Inicialmente "Borrar" ejecutaba directamente sin Alert. Se agregó `Alert.alert(...)` con botones "Cancelar" / "Borrar" (estilo destructive en iOS, sin equivalente en Android pero se muestra igual). Esto es la "regla sagrada #7" del RUNBOOK: nunca borrar directo.

### El proyecto se reabre automáticamente al crear

En el FAB de Home, después de crear un proyecto se hace `router.push` al detalle en vez de cerrar y volver a Home. Esto ahorra 1 tap al usuario y le da contexto inmediato de que el proyecto fue creado.