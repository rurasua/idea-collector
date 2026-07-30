# SPEC-015: Export / Import de proyectos

## Estado
🚧 En progreso

**Branch:** `feat/export-import-proyecto`

## Contexto

Hoy Idea Collector solo tiene proyectos localmente. No hay forma de:
- Hacer backup antes de borrar un proyecto.
- Mover proyectos entre dispositivos.
- Compartir un "template" de proyecto.

Esta feature agrega export e import de proyectos completos (proyecto + todas sus ideas) en formato JSON.

## Objetivos

1. Boton **Exportar** en la pantalla de un proyecto que escribe el proyecto + sus ideas como JSON en `Downloads/`.
2. Boton **Importar** en Home (o Settings) que abre un file picker, parsea el JSON, y crea un proyecto nuevo (con sufijo `(N)` si el nombre ya existe).
3. El archivo JSON incluye solo texto (no imagenes, no OCR raw).

## Fuera de scope

- Exportar multiples proyectos a la vez (1 proyecto por archivo).
- Cifrado del archivo exportado.
- Backup automatico periodico.
- Compartir via Share Sheet el archivo (usar Files del SO para mover).

## Criterios de aceptacion

### Funcionales
- [ ] En la pantalla de un proyecto, hay un boton "Exportar" visible.
- [ ] Tap Exportar -> se escribe un archivo `.json` en `Downloads/idea-collector-{slug}-{fecha}.json`.
- [ ] Se muestra un Alert con la ruta del archivo.
- [ ] En Home, hay un boton "Importar" visible.
- [ ] Tap Importar -> abre file picker.
- [ ] Seleccionar archivo `.json` valido -> crea proyecto + ideas.
- [ ] Si el nombre ya existe, agrega sufijo `(1)`, `(2)`, etc.
- [ ] Si el archivo es invalido (no es JSON, no tiene la estructura esperada), muestra error claro.

### Tecnicos
- [ ] Sin nuevas dependencias nativas problematicas (`expo-document-picker` es oficial).
- [ ] TypeScript estricto, `npx tsc --noEmit` pasa.
- [ ] Compatible con v0.4.0 (rollback anterior).
- [ ] Schema de la DB intacto.

### UX
- [ ] No modifica UI existente (es una feature adicional).
- [ ] Boton Exportar con icono de descarga, dentro del header del proyecto.
- [ ] Boton Importar en Home, cerca del FAB de "Nuevo proyecto".

## Stack

- **`expo-document-picker`:** file picker cross-platform (reemplaza instalar 2 deps separadas).
- **`expo-file-system`:** escribir/leer archivos (ya instalado).
- **`expo-sharing`:** opcional, para compartir el archivo despues de exportar.

## Archivos clave

- `src/services/export-import.ts` (NEW): `exportProyecto(id)` y `importProyecto(jsonString)`.
- `app/(main)/proyectos/[id].tsx` (MODIFY): agregar boton Exportar.
- `app/(main)/home.tsx` (MODIFY): agregar boton Importar.
- `specs/SPEC-015-export-import.md` (NEW): este documento.

## API

```typescript
// src/services/export-import.ts

export interface ProyectoExport {
  version: 1;
  exportedAt: number;             // ms epoch
  proyecto: {
    titulo: string;
    descripcion: string | null;
    tags: string[];
  };
  ideas: Array<{
    titulo: string;
    descripcion: string | null;
    tags: string[];
    estado: string;
    ocrTexto: string | null;       // solo texto, no imagen
  }>;
}

export async function exportProyecto(proyectoId: string): Promise<string>;  // devuelve la ruta del archivo
export async function importProyecto(json: string): Promise<{ proyectoId: string; ideasCreadas: number }>;
export function generateFilename(proyecto: { titulo: string }): string;  // 'idea-collector-bases-de-datos-2026-07-29.json'
```

## Plan de implementacion

1. **B1:** Crear `src/services/export-import.ts` con las 2 funciones + tipos.
2. **B2:** Instalar `expo-document-picker` + `expo-sharing` (opcional).
3. **B3:** Agregar boton Exportar en `proyectos/[id].tsx` (en el header, junto al titulo).
4. **B4:** Agregar boton Importar en `home.tsx` (esquina superior izquierda).
5. **B5:** Build + bump v0.4.2 + publicar release.

## Verificacion

### Manual en celular
1. Abrir proyecto "Bases de datos" -> tap Exportar.
2. Verificar que aparece `Downloads/idea-collector-bases-de-datos-YYYY-MM-DD.json`.
3. Abrir el archivo con un editor de texto del celular: debe tener JSON con titulo, descripcion, ideas.
4. Borrar el proyecto.
5. Tap Importar -> seleccionar el archivo.
6. Verificar que el proyecto aparece con sufijo `(1)` y todas las ideas.

### Test negativo
1. Crear archivo `test.json` con `{}` (vacio).
2. Tap Importar -> seleccionar -> debe mostrar error "Archivo no valido".

## Bitacora

- **2026-07-29:** SPEC-015 creada tras rollback del rediseño UX (v0.4.0 -> v0.4.1).
