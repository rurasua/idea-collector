// PRD §5 — Schema SQLite v0.2 (proyectos > ideas).
// Modelo: 1 proyecto agrupa N ideas. Las ideas pueden existir sueltas (proyectoId null)
// solo en captura rápida de onboarding. Una vez en home, todo vive dentro de un proyecto.

export type IdeaEstado = 'capturando' | 'en_prompt' | 'desarrollando' | 'archivado';
export type ProyectoEstado = 'capturando' | 'en_prompt' | 'desarrollando' | 'archivado';

export interface Proyecto {
  id: string;
  titulo: string;
  descripcion: string | null;
  tags: string[];
  estado: ProyectoEstado;
  createdAt: number;
  updatedAt: number;
}

export interface Idea {
  id: string;
  proyectoId: string | null; // null solo en captura ultra-rápida sin contexto
  titulo: string;
  descripcion: string | null;
  tags: string[];
  estado: IdeaEstado;
  createdAt: number;
  updatedAt: number;
  // SPEC-012: campos opcionales para captura con imagen.
  imagenPath: string | null;  // path local de la imagen en FileSystem
  ocrTexto: string | null;    // texto extraido por OCR
}

export interface PromptGenerado {
  id: string;
  proyectoId: string | null;
  ideaId: string | null;
  textoPrompt: string;
  outputLLM: string | null;
  proveedor: 'openai' | 'anthropic' | 'google' | 'openrouter' | 'minimax' | 'moonshot' | null;
  modelo: string | null;
  generatedAt: number;
}

// SQL para inicializar la DB.
// SCHEMA_VERSION se incrementa cuando hay un cambio incompatible.
export const SCHEMA_VERSION = 2;

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS schema_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS proyectos (
  id TEXT PRIMARY KEY NOT NULL,
  titulo TEXT NOT NULL,
  descripcion TEXT,
  tags TEXT NOT NULL DEFAULT '[]',
  estado TEXT NOT NULL DEFAULT 'capturando',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_proyectos_updated_at ON proyectos(updated_at DESC);

CREATE TABLE IF NOT EXISTS ideas (
  id TEXT PRIMARY KEY NOT NULL,
  proyecto_id TEXT REFERENCES proyectos(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  descripcion TEXT,
  tags TEXT NOT NULL DEFAULT '[]',
  estado TEXT NOT NULL DEFAULT 'capturando',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  imagen_path TEXT,
  ocr_texto TEXT
);
CREATE INDEX IF NOT EXISTS idx_ideas_proyecto_id ON ideas(proyecto_id);
CREATE INDEX IF NOT EXISTS idx_ideas_created_at ON ideas(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ideas_estado ON ideas(estado);
`;