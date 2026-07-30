// Store global de proyectos con Zustand.
// Cada proyecto agrupa N ideas. Las ideas viven en el store de ideas con proyectoId.

import { create } from 'zustand';
import * as db from '@/db/client';
import type { Proyecto, ProyectoEstado } from '@/db/schema';

interface ProyectosState {
  proyectos: Proyecto[];
  loaded: boolean;
  loading: boolean;
  error: string | null;

  load: () => Promise<void>;
  create: (input: { titulo: string; descripcion?: string | null; tags?: string[] }) => Promise<Proyecto>;
  prepend: (proyecto: Proyecto) => void;
  setEstado: (id: string, estado: ProyectoEstado) => Promise<void>;
  rename: (id: string, titulo: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

export const useProyectosStore = create<ProyectosState>((set, get) => ({
  proyectos: [],
  loaded: false,
  loading: false,
  error: null,

  load: async () => {
    if (get().loaded || get().loading) return;
    set({ loading: true, error: null });
    try {
      const proyectos = await db.listProyectos();
      set({ proyectos, loaded: true, loading: false });
    } catch (err) {
      console.warn('proyectos.load() failed (modo sin DB):', String(err));
      set({ proyectos: [], loaded: true, loading: false, error: String(err) });
    }
  },

  create: async (input) => {
    const proyecto = await db.insertProyecto(input);
    set({ proyectos: [proyecto, ...get().proyectos] });
    return proyecto;
  },
  prepend: (proyecto) => {
    set({ proyectos: [proyecto, ...get().proyectos] });
  },

  setEstado: async (id, estado) => {
    await db.updateProyectoEstado(id, estado);
    set({
      proyectos: get().proyectos.map((p) => (p.id === id ? { ...p, estado, updatedAt: Date.now() } : p)),
    });
  },
  rename: async (id, titulo) => {
    set({
      proyectos: get().proyectos.map((p) => (p.id === id ? { ...p, titulo, updatedAt: Date.now() } : p)),
    });
  },

  remove: async (id) => {
    await db.deleteProyecto(id);
    set({ proyectos: get().proyectos.filter((p) => p.id !== id) });
  },
}));