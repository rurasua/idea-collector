// Inicialización única de la DB. Llamada desde _layout.tsx antes de mostrar UI.
// Mantiene la DB en un módulo singleton.
// Si la DB está vacía, ejecuta el seeder con proyectos demo.

import { getDatabase } from './client';
import { seedDemoDataIfEmpty } from './seed';

let initialized = false;
let initPromise: Promise<void> | null = null;

export async function initDatabase(): Promise<void> {
  if (initialized) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    await getDatabase(); // side-effect: abre DB, ejecuta schema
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