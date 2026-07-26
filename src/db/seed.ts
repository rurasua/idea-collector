// Seeder de proyectos demo para ver el ciclo completo sin tener que crear nada a mano.
// Solo se ejecuta si la DB está VACÍA (no toca datos reales del usuario).
// Llama al STORE de Zustand (no a la DB directa) para que el state se actualice también.

import { useProyectosStore } from '@/store/proyectos';
import { useIdeasStore } from '@/store/ideas';
import type { Proyecto, Idea } from './schema';

interface DemoIdea {
  titulo: string;
  descripcion: string | null;
}

interface DemoProyecto {
  titulo: string;
  descripcion: string;
  ideas: DemoIdea[];
}

const DEMO_PROYECTOS: DemoProyecto[] = [
  {
    titulo: 'App para contadores con doble trabajo',
    descripcion: 'Profesionistas que llevan clientes en dos o más jurisdicciones fiscales y duplican trabajo manual porque las plataformas existentes no se adaptan a su flujo.',
    ideas: [
      {
        titulo: 'Problema central: doble carga administrativa',
        descripcion: 'El contador tiene que llevar la misma operación en dos sistemas distintos (uno por jurisdicción). No existe un SaaS que unifique el flujo cross-jurisdicción para contadores independientes pequeños (1-3 personas).',
      },
      {
        titulo: 'Artículo de Forbes: SaaS verticales en LATAM',
        descripcion: 'https://www.forbes.com.mx/el-boom-de-los-saas-verticales/ — el caso de Bind (para abogados) muestra que un SaaS vertical con UX específica gana frente a las generalistas. Sería el equivalente para contadores.',
      },
      {
        titulo: 'Reunión con socio contador — lunes 28',
        descripcion: '45 min agendados para validar el problema. Preguntas clave: ¿cuántos clientes maneja un contador promedio? ¿Cuántas jurisdicciones? ¿Qué herramienta usan hoy? ¿Cuánto pagan al mes? Si las respuestas son >10 clientes y >2 jurisdicciones, hay negocio.',
      },
    ],
  },
  {
    titulo: 'Marketplace de clases de cocina mexicana',
    descripcion: 'Conectar chefs regionales (oaxaqueños, yucatecos, poblanos) con personas que quieren aprender a cocinar platillos específicos, con clases 1-a-1 por videollamada.',
    ideas: [
      {
        titulo: 'Nota de voz — chef oaxaqueña en IG',
        descripcion: 'Vi un reels donde una chef de Oaxaca enseña a hacer mole negro en vivo. 30 mil views en 2 horas. Los comentarios piden clases personalizadas. Hay demanda clara.',
      },
      {
        titulo: 'Screenshot de Instagram — perfil de la chef',
        descripcion: 'Perfil con 80k seguidores, bio dice "cocinera tradicional, Oaxaca". Posts diarios con recetas cortas. Engagement altísimo (5% vs 1% promedio).',
      },
      {
        titulo: 'Video YouTube — caso similar en Italia',
        descripcion: 'https://youtube.com/watch?v=ejemplo — plataforma que conecta nonnas italianas con estudiantes para enseñar a cocinar pasta regional. Cobran $30 USD por clase de 45 min, plataforma toma 20%. Modelo probado en Europa.',
      },
    ],
  },
  {
    titulo: 'App de rutas de reparto para ciclistas',
    descripcion: 'Optimización de rutas de última milla para repartidores en bicicleta (Rappi, DiDi, Uber Eats). Hoy usan Google Maps que no sabe de ciclovías, pendientes, ni ventanas de tiempo.',
    ideas: [
      {
        titulo: 'Vi un repartidor optimizando rutas a mano',
        descripcion: 'En CDMX un tipo en bici con mochila de Rappi paró en un Oxxo y sacó un papel con 8 direcciones marcadas a mano. Dijo "Google Maps no me sirve para esto, las ciclovías no las considera".',
      },
      {
        titulo: 'Paper: Vehicle routing con bicicletas',
        descripcion: 'https://arxiv.org/abs/ejemplo — el problema VRP (Vehicle Routing Problem) tiene variantes específicas para flotas no-motorizadas. Los algoritmos suman restricciones: peso, capacidad, pendientes, tiempo.',
      },
      {
        titulo: 'Reunión pendiente — amigo en logística',
        descripcion: 'Carlos trabaja en una empresa de última milla, 50 repartidores en bici. Le voy a preguntar: ¿usan alguna herramienta? ¿cuántas entregas hacen al día? ¿cuánto pagan por tools actuales? Potencial primer cliente enterprise.',
      },
    ],
  },
];

export async function seedDemoDataIfEmpty(): Promise<{ inserted: number }> {
  // Solo si no hay proyectos ya.
  const proyectosStore = useProyectosStore.getState();
  // Si el store ya tiene proyectos cargados, no sembramos.
  if (proyectosStore.proyectos.length > 0) return { inserted: 0 };
  // Si todavía no se cargó, forzar load primero.
  if (!proyectosStore.loaded) {
    await proyectosStore.load();
    if (useProyectosStore.getState().proyectos.length > 0) return { inserted: 0 };
  }

  const ideasStore = useIdeasStore.getState();
  if (!ideasStore.loaded) {
    await ideasStore.load();
  }

  const proyectosState = useProyectosStore.getState();
  const ideasState = useIdeasStore.getState();

  let count = 0;
  for (const demo of DEMO_PROYECTOS) {
    const proyecto = await proyectosState.create({
      titulo: demo.titulo,
      descripcion: demo.descripcion,
    });
    count++;
    for (const idea of demo.ideas) {
      await ideasState.create({
        proyectoId: proyecto.id,
        titulo: idea.titulo,
        descripcion: idea.descripcion,
      });
      count++;
    }
  }
  return { inserted: count };
}

// Tipo helper para iterar proyectos demo sin necesidad de la DB.
export function getDemoProyectos(): readonly DemoProyecto[] {
  return DEMO_PROYECTOS;
}

// Re-exports de tipos para uso externo si hace falta.
export type { Proyecto, Idea };