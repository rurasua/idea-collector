// SPEC-015 - Export / Import de proyectos.
// Formato: JSON con texto plano (sin imagenes).
//
// NOTA: expo-file-system v57 mantiene la API legacy en /legacy para
// writeAsStringAsync / readAsStringAsync sin emitir warnings de deprecacion.
// La API 'moderna' (File/Directory) no expone create/write, asi que
// usamos la legacy explicita.

import { Paths } from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import { getDatabase, listIdeasByProyecto, insertProyecto, insertIdea, getProyecto } from '@/db/client';

// ============================================================
// Types
// ============================================================

export const EXPORT_VERSION = 1;

export interface ProyectoExport {
  version: typeof EXPORT_VERSION;
  exportedAt: number;        // ms epoch
  appVersion: string;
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
    ocrTexto: string | null;  // texto OCR, no la imagen
  }>;
}

export interface ImportResult {
  proyectoId: string;
  ideasCreadas: number;
  nuevoTitulo: string;       // titulo final (puede tener sufijo '(1)')
}

// ============================================================
// Export
// ============================================================

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')   // quitar diacriticos
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'proyecto';
}

export function generateFilename(proyecto: { titulo: string }): string {
  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  return `idea-collector-${slugify(proyecto.titulo)}-${today}.json`;
}

/**
 * Lee el proyecto + sus ideas desde la DB y devuelve el string JSON.
 */
export async function buildProyectoExport(proyectoId: string): Promise<ProyectoExport | null> {
  const proyecto = await getProyecto(proyectoId);
  if (!proyecto) return null;
  const ideas = await listIdeasByProyecto(proyectoId);
  return {
    version: EXPORT_VERSION,
    exportedAt: Date.now(),
    appVersion: '0.4.2',
    proyecto: {
      titulo: proyecto.titulo,
      descripcion: proyecto.descripcion,
      tags: proyecto.tags ?? [],
    },
    ideas: ideas.map((i) => ({
      titulo: i.titulo,
      descripcion: i.descripcion,
      tags: i.tags ?? [],
      estado: i.estado,
      ocrTexto: i.ocrTexto,
    })),
  };
}

/**
 * Serializa el export y lo escribe en Downloads/.
 * Devuelve la ruta absoluta del archivo.
 */
export async function exportProyecto(proyectoId: string): Promise<string> {
  const data = await buildProyectoExport(proyectoId);
  if (!data) throw new Error(`Proyecto ${proyectoId} no encontrado`);
  const filename = generateFilename({ titulo: data.proyecto.titulo });
  // Para Android, escribimos en el directorio publico de Downloads
  // (requiere WRITE_EXTERNAL_STORAGE o funciona via SAF en API 29+).
  // Si falla, caemos al cache local (siempre escribible).
  const targetPaths = [
    `/storage/emulated/0/Download/${filename}`,        // Android Downloads publico
    `${Paths.cache.uri}${filename}`,                   // fallback al cache del app
  ];
  const json = JSON.stringify(data, null, 2);
  let writtenPath: string | null = null;
  for (const p of targetPaths) {
    try {
      await FileSystem.writeAsStringAsync(p, json, { encoding: 'utf8' });
      writtenPath = p;
      break;
    } catch {
      // sigue intentando
    }
  }
  if (!writtenPath) {
    writtenPath = `${Paths.cache.uri}${filename}`;
    await FileSystem.writeAsStringAsync(writtenPath, json, { encoding: 'utf8' });
  }
  return writtenPath;
}

// ============================================================
// Import
// ============================================================

class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportError';
  }
}

/**
 * Valida y parsea el JSON. Lanza ImportError si no es valido.
 */
export function parseProyectoExport(json: string): ProyectoExport {
  let parsed: any;
  try {
    parsed = JSON.parse(json);
  } catch (e) {
    throw new ImportError('El archivo no es JSON valido.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new ImportError('El archivo no contiene un objeto.');
  }
  if (parsed.version !== EXPORT_VERSION) {
    throw new ImportError(`Version no soportada (esperada ${EXPORT_VERSION}, recibida ${parsed.version}).`);
  }
  if (!parsed.proyecto || typeof parsed.proyecto.titulo !== 'string') {
    throw new ImportError('Falta el campo proyecto.titulo.');
  }
  if (!Array.isArray(parsed.ideas)) {
    throw new ImportError('El campo ideas no es un array.');
  }
  return parsed as ProyectoExport;
}

/**
 * Si ya existe un proyecto con ese titulo, devuelve un titulo con sufijo (1), (2), etc.
 */
async function uniqueTitle(base: string): Promise<string> {
  const db = await getDatabase();
  const result = db.executeSync(
    'SELECT titulo FROM proyectos WHERE titulo = ? OR titulo LIKE ? ORDER BY titulo',
    [base, `${base} (%)`],
  );
  const existing = (result.rows ?? []).map((r: any) => r.titulo as string);
  if (existing.length === 0 || !existing.includes(base)) return base;
  let n = 1;
  while (existing.includes(`${base} (${n})`)) n++;
  return `${base} (${n})`;
}

/**
 * Importa un proyecto desde un string JSON.
 * Crea el proyecto + ideas en la DB local.
 */
export async function importProyecto(json: string): Promise<ImportResult> {
  const data = parseProyectoExport(json);
  const tituloFinal = await uniqueTitle(data.proyecto.titulo);
  // Crear proyecto.
  const nuevoProyecto = await insertProyecto({
    titulo: tituloFinal,
    descripcion: data.proyecto.descripcion,
    tags: data.proyecto.tags,
  });
  // Crear ideas.
  let ideasCreadas = 0;
  for (const idea of data.ideas) {
    if (!idea.titulo || typeof idea.titulo !== 'string') continue;
    await insertIdea({
      proyectoId: nuevoProyecto.id,
      titulo: idea.titulo,
      descripcion: idea.descripcion,
      tags: idea.tags,
      imagenPath: null,         // no importamos imagenes
      ocrTexto: idea.ocrTexto,
    });
    ideasCreadas++;
  }
  return {
    proyectoId: nuevoProyecto.id,
    ideasCreadas,
    nuevoTitulo: tituloFinal,
  };
}

export { ImportError };
