// Generador de prompt maestro (PRD §6.8, §7 "Generar prompt maestro").
// Concatena ideas, referencias y reuniones en un prompt estructurado
// listo para pegar en cualquier LLM.

import type { Idea } from '@/db/schema';

export interface PromptInput {
  ideas: Idea[];
  proyectoNombre?: string;
}

const SYSTEM_PROMPT = `Actúa como un asistente de desarrollo de productos SaaS.
Voy a darte varias ideas sueltas que he capturado. Tu trabajo es:
1. Sintetizarlas en un concepto de producto claro.
2. Identificar el problema que resuelve y para quién.
3. Proponer un MVP mínimo con sus funcionalidades core.
4. Sugerir el stack técnico más simple para validarlo rápido.
5. Devolver un PRD base que pueda iterar contigo.

Devuélveme el resultado en formato markdown, ordenado y accionable.`;

export function generateMasterPrompt(input: PromptInput): string {
  const header = input.proyectoNombre
    ? `# Proyecto: ${input.proyectoNombre}\n\n`
    : `# Captura de ideas\n\n`;

  const ideasSection = input.ideas.length === 0
    ? '_(No hay ideas capturadas todavía)_\n'
    : input.ideas
        .map((idea, i) => {
          const fecha = new Date(idea.createdAt).toISOString().slice(0, 10);
          const tags = idea.tags.length ? `  **Tags:** ${idea.tags.join(', ')}\n` : '';
          const desc = idea.descripcion ? `  **Descripción:** ${idea.descripcion}\n` : '';
          return `## Idea ${i + 1} — ${idea.titulo} (${fecha})\n${desc}${tags}`;
        })
        .join('\n');

  return `${header}${SYSTEM_PROMPT}

Aquí están mis ideas:
---
${ideasSection}
---
`;
}