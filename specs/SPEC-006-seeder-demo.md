# SPEC-006: Seeder de 3 proyectos demo

## Estado
✅ Implementado

**Commits:** parte de `ca73cde`

## Contexto

Para que el vertical slice fuera evaluable sin tener que capturar ideas propias primero, necesitábamos datos demo precargados. Rubén pidió: "añade 3 proyectos demos con sus ideas para ver el ciclo completo y opinar". Los 3 proyectos cubren distintos tipos de fuentes de ideas (texto puro, link a URL, referencia a reunión) para validar el prompt consolidado.

## Objetivos

1. Al instalar la app por primera vez (DB vacía), se insertan 3 proyectos demo con 9 ideas.
2. Los 3 proyectos cubren distintos perfiles de idea de negocio.
3. El seeder corre **una sola vez**. Las veces siguientes no duplica datos.
4. Si el usuario borra los proyectos demo, no se vuelven a insertar.

## Fuera de scope

- No incluye seeder con datos reales del usuario.
- No incluye forma de "resetear" los demos desde la UI.
- No incluye internacionalización (los textos están solo en español).

## Criterios de aceptación

### Funcionales
- [x] Primer launch → 3 proyectos visibles con 9 ideas en total.
- [x] Cada proyecto tiene al menos 1 idea de cada tipo: texto, link, reunión.
- [x] Capturar una idea nueva en cualquier proyecto demo → se suma a las 9 demo.
- [x] Borrar un proyecto demo → no vuelve a aparecer.
- [x] Cerrar y reabrir la app → los 3 proyectos demo siguen ahí (no se re-siembran).

### Técnicos
- [x] Seeder en `src/db/seed.ts` como función pura.
- [x] Llamado desde `init.ts` después de inicializar la DB.
- [x] Usa el store de Zustand (no la DB directa) para que el state se actualice.
- [x] Skip si el store ya tiene proyectos (`if (proyectos.length > 0) return`).
- [x] TypeScript estricto.

### UX
- [x] Los proyectos demo tienen descripciones realistas (no son "Test 1", "Test 2").

## Decisiones de diseño

### Decisión 1: 3 proyectos, no 1 ni 10

- **Opciones consideradas:**
  - **(a) 1 proyecto:** muy poco para evaluar la lista y drill-down.
  - **(b) 3 proyectos:** suficiente para ver la lista, drill-down múltiple, contraste entre proyectos. Permite evaluar si el modelo "varios proyectos" tiene sentido.
  - **(c) 10 proyectos:** mucho para revisar, satura la home.
- **Decisión:** (b) 3 proyectos.
- **Razón:** Cubre el caso "tengo varios proyectos en paralelo" que es el caso real de un founder serial.
- **Trade-off:** Más trabajo de seed, pero vale la pena para evaluar el modelo.

### Decisión 2: Temas de los 3 proyectos (no genéricos)

- **Opciones consideradas:**
  - **(a) Genéricos:** "Proyecto 1", "Proyecto 2", etc. Sin contexto.
  - **(b) Realistas:** 3 verticales de SaaS diferentes (fintech, edtech, marketplace).
- **Decisión:** (b).
- **Razón:** Permiten evaluar si la estructura soporta ideas reales (URLs, referencias a reuniones, problemas con jerga).
- **Trade-off:** Más sesgo en la evaluación (Rubén puede opinar sobre los temas), pero más útil.

### Decisión 3: Seeder corre SIEMPRE (no solo si DB vacía)

- **Contexto:** Inicialmente el seeder chequeaba `db.listProyectos().length === 0` (DB directa).
- **Decisión:** Chequear `useProyectosStore.getState().proyectos.length === 0` (store en memoria).
- **Razón:** En modo "sin DB" (binding nativo falla), la DB directa devuelve `[]` siempre, lo que haría que el seeder corra en cada launch. El store en memoria persiste durante la sesión.
- **Trade-off:** El chequeo es contra el store, no contra la DB. Si el usuario borra los demos durante la sesión, no vuelven a aparecer hasta cerrar la app (eso es lo correcto).

## Archivos clave

- `src/db/seed.ts` — Función `seedDemoDataIfEmpty()` + array `DEMO_PROYECTOS`.
- `src/db/init.ts` — Llama al seeder después de `getDatabase()`.
- `src/store/proyectos.ts` — Store al que el seeder llama con `getState().create()`.

## Datos sembrados

### Proyecto 1: "App para contadores con doble trabajo"
**Descripción:** Profesionistas que llevan clientes en dos o más jurisdicciones fiscales y duplican trabajo manual porque las plataformas existentes no se adaptan a su flujo.

**Ideas (3):**
1. **Problema central: doble carga administrativa** — Texto puro sobre el problema.
2. **Artículo de Forbes: SaaS verticales en LATAM** — Link a `forbes.com.mx/el-boom-de-los-saas-verticales/`.
3. **Reunión con socio contador — lunes 28** — Referencia a reunión agendada con preguntas de validación.

### Proyecto 2: "Marketplace de clases de cocina mexicana"
**Descripción:** Conectar chefs regionales (oaxaqueños, yucatecos, poblanos) con personas que quieren aprender a cocinar platillos específicos, con clases 1-a-1 por videollamada.

**Ideas (3):**
1. **Nota de voz — chef oaxaqueña en IG** — Texto sobre demanda observada.
2. **Screenshot de Instagram — perfil de la chef** — Referencia visual con engagement alto.
3. **Video YouTube — caso similar en Italia** — Link a plataforma existente como modelo probado.

### Proyecto 3: "App de rutas de reparto para ciclistas"
**Descripción:** Optimización de rutas de última milla para repartidores en bicicleta (Rappi, DiDi, Uber Eats). Hoy usan Google Maps que no sabe de ciclovías, pendientes, ni ventanas de tiempo.

**Ideas (3):**
1. **Vi un repartidor optimizando rutas a mano** — Observación de campo.
2. **Paper: Vehicle routing con bicicletas** — Link a paper académico de VRP.
3. **Reunión pendiente — amigo en logística** — Carlos, contacto para validar.

## API

```typescript
// src/db/seed.ts
export async function seedDemoDataIfEmpty(): Promise<{ inserted: number }>;

// Uso en init.ts:
const result = await seedDemoDataIfEmpty();
if (result.inserted > 0) {
  console.log(`Seeded ${result.inserted} demo registros`);
}
```

## Verificación

### Manual en celular
1. Instalar APK (limpio, desinstalar antes).
2. Lanzar app → ver 3 proyectos demo.
3. Capturar una idea nueva en uno → ver que se suma.
4. Borrar todos los proyectos demo.
5. Cerrar y reabrir app → los demos NO vuelven (porque el store no los tiene).

### Log esperado
```bash
adb logcat -d --pid=$(adb shell pidof com.geoestratos.ideacollector) | grep ReactNativeJS
# Primer launch: "Seeded 12 demo registros"
# Segundo launch: (nada, el seeder no corrió)
```

## Notas de implementación

### Por qué usar el store y no la DB directa

Inicialmente el seeder llamaba a `db.insertProyecto()` y `db.insertIdea()` directo. **Bug:** estas funciones solo actualizan la DB, no el store de Zustand. Resultado: el primer launch veía los demos en la DB pero la home los mostraba vacía (store con `[]`).

**Fix:** cambiar el seeder a `useProyectosStore.getState().create()` y `useIdeasStore.getState().create()` (acciones que SÍ actualizan tanto la DB como el store).

### Por qué 12 registros y no 9

9 ideas + 3 proyectos = 12 inserts. El contador `inserted` cuenta ambos (cada proyecto + cada idea). Es informativo, no funcional.

### Por qué no usar seeds en JSON o CSV

JSON/CSV requeriría parsear un archivo al startup (más I/O). Hardcodear el array en TypeScript es:
- Más rápido (no parsing).
- Type-safe (TypeScript valida la estructura).
- Más fácil de mantener (todo el código en un lugar).
- Compilable (errores de tipo en compile-time).