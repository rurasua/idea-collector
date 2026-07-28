// Store global de ideas con Zustand.
// v0.2: cada idea pertenece a un proyecto (proyectoId es requerido en create).
// listIdeas() devuelve todas; listByProyecto(id) devuelve las de un proyecto.

import { create } from 'zustand';
import * as db from '@/db/client';
import type { Idea, IdeaEstado } from '@/db/schema';

interface IdeasState {
  ideas: Idea[];
  loaded: boolean;
  loading: boolean;
  error: string | null;

  load: () => Promise<void>;
  loadByProyecto: (proyectoId: string) => Promise<Idea[]>;
  create: (input: { proyectoId: string; titulo: string; descripcion?: string | null; tags?: string[]; imagenPath?: string | null; ocrTexto?: string | null }) => Promise<Idea>;
  setEstado: (id: string, estado: IdeaEstado) => Promise<void>;
  update: (id: string, patch: { titulo?: string; descripcion?: string | null; tags?: string[] }) => Promise<Idea | null>;
  remove: (id: string) => Promise<void>;
}

export const useIdeasStore = create<IdeasState>((set, get) => ({
  ideas: [],
  loaded: false,
  loading: false,
  error: null,

  load: async () => {
    if (get().loaded || get().loading) return;
    set({ loading: true, error: null });
    try {
      const ideas = await db.listIdeas();
      set({ ideas, loaded: true, loading: false });
    } catch (err) {
      console.warn('load() failed (modo sin DB):', String(err));
      set({ ideas: [], loaded: true, loading: false, error: String(err) });
    }
  },

  loadByProyecto: async (proyectoId) => {
    try {
      const ideas = await db.listIdeasByProyecto(proyectoId);
      // Mezcla con el store global (sin duplicar por id)
      const map = new Map<string, Idea>();
      for (const i of get().ideas) map.set(i.id, i);
      for (const i of ideas) map.set(i.id, i);
      set({ ideas: Array.from(map.values()) });
      return ideas;
    } catch (err) {
      console.warn('loadByProyecto() failed:', String(err));
      return [];
    }
  },

  create: async (input) => {
    try {
      const idea = await db.insertIdea(input);
      set({ ideas: [idea, ...get().ideas] });
      return idea;
    } catch (err) {
      console.warn('create() failed (modo sin DB):', String(err));
      const fakeIdea: Idea = {
        id: 'local-' + Date.now(),
        proyectoId: input.proyectoId,
        titulo: input.titulo,
        descripcion: input.descripcion ?? null,
        tags: input.tags ?? [],
        estado: 'capturando',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        imagenPath: input.imagenPath ?? null,
        ocrTexto: input.ocrTexto ?? null,
      };
      set({ ideas: [fakeIdea, ...get().ideas] });
      return fakeIdea;
    }
  },

  setEstado: async (id, estado) => {
    await db.updateIdeaEstado(id, estado);
    set({
      ideas: get().ideas.map((i) => (i.id === id ? { ...i, estado, updatedAt: Date.now() } : i)),
    });
  },

  update: async (id, patch) => {
    const updated = await db.updateIdea(id, patch);
    const now = Date.now();
    if (updated) {
      set({
        ideas: get().ideas.map((i) => (i.id === id ? updated : i)),
      });
      return updated;
    }
    // Modo sin DB: actualizamos en memoria igualmente.
    const local: Idea = {
      ...(get().ideas.find((i) => i.id === id) as Idea),
      ...patch,
      updatedAt: now,
      tags: patch.tags ?? (get().ideas.find((i) => i.id === id)?.tags ?? []),
    };
    set({ ideas: get().ideas.map((i) => (i.id === id ? local : i)) });
    return local;
  },

  remove: async (id) => {
    await db.deleteIdea(id);
    set({ ideas: get().ideas.filter((i) => i.id !== id) });
  },
}));