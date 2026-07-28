// Cliente SQLite unico + inicializacion del schema v0.2.
// Migrado de expo-sqlite (bug libcrypto) -> react-native-sqlite-storage (incompat Gradle 9)
// -> @op-engineering/op-sqlite (moderno, JSI, compatible SDK 57).
// v0.1: API sincrona de op-sqlite con promesas envolventes.

import { open, type DB } from '@op-engineering/op-sqlite';
import {
  SCHEMA_SQL,
  SCHEMA_VERSION,
  type Idea,
  type IdeaEstado,
  type Proyecto,
  type ProyectoEstado,
} from './schema';

const DB_NAME = 'idea-collector.db';

let dbInstance: DB | null = null;
let initPromise: Promise<DB> | null = null;

export async function getDatabase(): Promise<DB> {
  if (dbInstance) return dbInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const db = open({ name: DB_NAME });
    // op-sqlite acepta multi-statement, ejecutamos el schema completo.
    db.executeSync(SCHEMA_SQL);
    db.executeSync(
      'INSERT OR REPLACE INTO schema_meta (key, value) VALUES (?, ?)',
      ['version', String(SCHEMA_VERSION)],
    );
    dbInstance = db;
    return db;
  })();

  return initPromise;
}

/**
 * Ejecuta SQL arbitrario. Usado por migraciones. Devuelve void.
 * Multi-statement: cada sentencia se ejecuta por separado.
 */
export async function executeSql(sql: string): Promise<void> {
  const db = await getDatabase();
  const statements = sql.split(';').map((s) => s.trim()).filter((s) => s.length > 0);
  for (const stmt of statements) {
    db.executeSync(stmt);
  }
}

// ============================================================
// PROYECTOS
// ============================================================

export async function listProyectos(): Promise<Proyecto[]> {
  try {
    const db = await getDatabase();
    const result = db.executeSync('SELECT * FROM proyectos ORDER BY updated_at DESC');
    return (result.rows ?? []).map((row: any) => rowToProyecto(row));
  } catch (err) {
    console.warn('listProyectos failed (modo sin DB):', String(err));
    return [];
  }
}

export async function getProyecto(id: string): Promise<Proyecto | null> {
  try {
    const db = await getDatabase();
    const result = db.executeSync('SELECT * FROM proyectos WHERE id = ?', [id]);
    const rows = result.rows ?? [];
    return rows.length > 0 ? rowToProyecto(rows[0]) : null;
  } catch (err) {
    console.warn('getProyecto failed:', String(err));
    return null;
  }
}

export async function insertProyecto(input: { titulo: string; descripcion?: string | null; tags?: string[] }): Promise<Proyecto> {
  const id = generateId();
  const now = Date.now();
  const tags = JSON.stringify(input.tags ?? []);
  const descripcion = input.descripcion ?? null;
  try {
    const db = await getDatabase();
    db.executeSync(
      'INSERT INTO proyectos (id, titulo, descripcion, tags, estado, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, input.titulo, descripcion, tags, 'capturando', now, now],
    );
  } catch (err) {
    console.warn('insertProyecto DB failed:', String(err));
  }
  return { id, titulo: input.titulo, descripcion, tags: input.tags ?? [], estado: 'capturando', createdAt: now, updatedAt: now };
}

export async function updateProyectoEstado(id: string, estado: ProyectoEstado): Promise<void> {
  try {
    const db = await getDatabase();
    db.executeSync('UPDATE proyectos SET estado = ?, updated_at = ? WHERE id = ?', [estado, Date.now(), id]);
  } catch (err) {
    console.warn('updateProyectoEstado failed:', String(err));
  }
}

export async function deleteProyecto(id: string): Promise<void> {
  try {
    const db = await getDatabase();
    // ON DELETE CASCADE en el schema borra las ideas asociadas.
    db.executeSync('DELETE FROM proyectos WHERE id = ?', [id]);
  } catch (err) {
    console.warn('deleteProyecto failed:', String(err));
  }
}

export async function touchProyecto(id: string): Promise<void> {
  try {
    const db = await getDatabase();
    db.executeSync('UPDATE proyectos SET updated_at = ? WHERE id = ?', [Date.now(), id]);
  } catch (err) {
    // no-op
  }
}

// ============================================================
// IDEAS
// ============================================================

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

export async function listIdeasByProyecto(proyectoId: string): Promise<Idea[]> {
  try {
    const db = await getDatabase();
    const result = db.executeSync(
      'SELECT * FROM ideas WHERE proyecto_id = ? ORDER BY created_at DESC',
      [proyectoId],
    );
    return (result.rows ?? []).map((row: any) => rowToIdea(row));
  } catch (err) {
    console.warn('listIdeasByProyecto failed:', String(err));
    return [];
  }
}

export async function getIdea(id: string): Promise<Idea | null> {
  try {
    const db = await getDatabase();
    const result = db.executeSync('SELECT * FROM ideas WHERE id = ?', [id]);
    const rows = result.rows ?? [];
    return rows.length > 0 ? rowToIdea(rows[0]) : null;
  } catch (err) {
    console.warn('getIdea failed:', String(err));
    return null;
  }
}

export async function insertIdea(input: {
  proyectoId?: string | null;
  titulo: string;
  descripcion?: string | null;
  tags?: string[];
  imagenPath?: string | null;
  ocrTexto?: string | null;
}): Promise<Idea> {
  const id = generateId();
  const now = Date.now();
  const tags = JSON.stringify(input.tags ?? []);
  const descripcion = input.descripcion ?? null;
  const proyectoId = input.proyectoId ?? null;
  const imagenPath = input.imagenPath ?? null;
  const ocrTexto = input.ocrTexto ?? null;
  try {
    const db = await getDatabase();
    db.executeSync(
      'INSERT INTO ideas (id, proyecto_id, titulo, descripcion, tags, estado, created_at, updated_at, imagen_path, ocr_texto) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, proyectoId, input.titulo, descripcion, tags, 'capturando', now, now, imagenPath, ocrTexto],
    );
    if (proyectoId) await touchProyecto(proyectoId);
  } catch (err) {
    console.warn('insertIdea DB failed:', String(err));
  }
  return {
    id, proyectoId, titulo: input.titulo, descripcion,
    tags: input.tags ?? [],
    estado: 'capturando', createdAt: now, updatedAt: now,
    imagenPath, ocrTexto,
  };
}

export async function updateIdeaEstado(id: string, estado: IdeaEstado): Promise<void> {
  try {
    const db = await getDatabase();
    db.executeSync('UPDATE ideas SET estado = ?, updated_at = ? WHERE id = ?', [estado, Date.now(), id]);
  } catch (err) {
    console.warn('updateIdeaEstado failed:', String(err));
  }
}

export async function updateIdea(
  id: string,
  patch: { titulo?: string; descripcion?: string | null; tags?: string[]; imagenPath?: string | null; ocrTexto?: string | null },
): Promise<Idea | null> {
  const fields: string[] = [];
  const values: (string | number | null)[] = [];
  if (patch.titulo !== undefined) {
    fields.push('titulo = ?');
    values.push(patch.titulo);
  }
  if (patch.descripcion !== undefined) {
    fields.push('descripcion = ?');
    values.push(patch.descripcion);
  }
  if (patch.tags !== undefined) {
    fields.push('tags = ?');
    values.push(JSON.stringify(patch.tags));
  }
  if (patch.imagenPath !== undefined) {
    fields.push('imagen_path = ?');
    values.push(patch.imagenPath);
  }
  if (patch.ocrTexto !== undefined) {
    fields.push('ocr_texto = ?');
    values.push(patch.ocrTexto);
  }
  if (fields.length === 0) return getIdea(id);
  fields.push('updated_at = ?');
  values.push(Date.now());
  values.push(id);

  try {
    const db = await getDatabase();
    db.executeSync(`UPDATE ideas SET ${fields.join(', ')} WHERE id = ?`, values);
  } catch (err) {
    console.warn('updateIdea DB failed:', String(err));
  }
  return getIdea(id);
}

export async function deleteIdea(id: string): Promise<void> {
  try {
    const db = await getDatabase();
    db.executeSync('DELETE FROM ideas WHERE id = ?', [id]);
  } catch (err) {
    console.warn('deleteIdea failed:', String(err));
  }
}

// ============================================================
// HELPERS DE STORAGE (para Settings UI)
// ============================================================

export async function getDatabaseSize(): Promise<number> {
  try {
    const db = await getDatabase();
    // page_count * page_size da el tamaño real del archivo DB.
    const result = db.executeSync('PRAGMA page_count');
    const pageCount = Number(result.rows?.[0]?.page_count ?? 0);
    const result2 = db.executeSync('PRAGMA page_size');
    const pageSize = Number(result2.rows?.[0]?.page_size ?? 4096);
    return pageCount * pageSize;
  } catch (err) {
    console.warn('getDatabaseSize failed:', String(err));
    return 0;
  }
}

export interface DatabaseSnapshot {
  generatedAt: number;
  schemaVersion: number;
  proyectos: Proyecto[];
  ideas: Idea[];
}

export async function exportAllAsJson(): Promise<DatabaseSnapshot> {
  const [proyectos, ideas] = await Promise.all([listProyectos(), listIdeas()]);
  return {
    generatedAt: Date.now(),
    schemaVersion: SCHEMA_VERSION,
    proyectos,
    ideas,
  };
}

// ============================================================
// HELPERS DE ROWS
// ============================================================

interface RawIdeaRow {
  id: string;
  proyecto_id: string | null;
  titulo: string;
  descripcion: string | null;
  tags: string;
  estado: string;
  created_at: number;
  updated_at: number;
  imagen_path?: string | null;
  ocr_texto?: string | null;
}

function rowToIdea(row: RawIdeaRow | any): Idea {
  let tags: string[] = [];
  try { tags = JSON.parse(row.tags); } catch { /* tags malformados */ }
  return {
    id: row.id,
    proyectoId: row.proyecto_id,
    titulo: row.titulo,
    descripcion: row.descripcion,
    tags,
    estado: row.estado as IdeaEstado,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    imagenPath: row.imagen_path ?? null,
    ocrTexto: row.ocr_texto ?? null,
  };
}

interface RawProyectoRow {
  id: string;
  titulo: string;
  descripcion: string | null;
  tags: string;
  estado: string;
  created_at: number;
  updated_at: number;
}

function rowToProyecto(row: RawProyectoRow | any): Proyecto {
  let tags: string[] = [];
  try { tags = JSON.parse(row.tags); } catch { /* tags malformados */ }
  return {
    id: row.id,
    titulo: row.titulo,
    descripcion: row.descripcion,
    tags,
    estado: row.estado as ProyectoEstado,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}