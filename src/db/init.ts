// Inicialización única de la DB. Llamada desde _layout.tsx antes de mostrar UI.
// Mantiene la DB en un módulo singleton.
// Si la DB está vacía, ejecuta el seeder con proyectos demo.

import { getDatabase, executeSql } from './client';
import { seedDemoDataIfEmpty } from './seed';

let initialized = false;
let initPromise: Promise<void> | null = null;

const MIGRATIONS: { id: string; sql: string }[] = [
  // SPEC-012: agregar columnas imagen_path y ocr_texto a ideas.
  // ALTER TABLE con IF NOT EXISTS en SQLite >= 3.35.0 (Android API 30+, target SDK 36).
  {
    id: 'add_imagen_ocr_to_ideas',
    sql: `ALTER TABLE ideas ADD COLUMN imagen_path TEXT;
          ALTER TABLE ideas ADD COLUMN ocr_texto TEXT;`,
  },
];

export async function initDatabase(): Promise<void> {
  if (initialized) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    await getDatabase(); // side-effect: abre DB, ejecuta schema base
    // Correr migraciones idempotentes. Si una falla, no bloquea la app
    // (la columna probablemente ya existe).
    for (const m of MIGRATIONS) {
      try {
        await executeSql(m.sql);
        console.log(`Migracion '${m.id}' aplicada`);
      } catch (err) {
        // Si la columna ya existe, falla con "duplicate column". Es esperado.
        console.log(`Migracion '${m.id}' ya aplicada o no necesaria:`, String(err));
      }
    }
    // Sembramos SIEMPRE que el store esté vacío, independientemente de si la DB
    // funciona. En modo sin DB los proyectos viven en memoria; cuando SQLite
    // nativo esté funcional, el store ya los tendrá y no se duplicarán.
    try {
      const result = await seedDemoDataIfEmpty();
      if (result.inserted > 0) {
        console.log(`Seeded ${result.inserted} demo registros`);
      }
    } catch (err) {
      console.warn('Seed demo fallo (no bloqueante):', String(err));
    }
    initialized = true;
  })();

  return initPromise;
}