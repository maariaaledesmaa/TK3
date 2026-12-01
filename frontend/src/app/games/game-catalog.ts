/** Catálogo de los 8 minijuegos cozy. Las claves coinciden con las que valida el backend. */
export type GameKey =
  | 'bandeja-merienda'
  | 'cerrojo-diario'
  | 'ovillo-enredado'
  | 'receta-express'
  | 'reflejos-invernadero'
  | 'campanillas-jardin'
  | 'pares-tazas'
  | 'cuentas-panaderia';

export interface GameInfo {
  key: GameKey;
  name: string;
  emoji: string;
  skill: string;
  tagline: string;
  rules: string[];
  /** Duración total de la partida en segundos (la controla el GameShell). */
  duration: number;
  /** Portada / preview cozy (SVG en /public/covers). */
  cover: string;
  accent: string;
}

export const GAMES: GameInfo[] = [
  {
    key: 'bandeja-merienda',
    name: 'La bandeja de la merienda',
    emoji: '🧁',
    skill: 'Memoria visual rápida',
    tagline: 'Mira la bandeja, que se esconde… ¿qué había?',
    rules: [
      'Tienes unos segundos para memorizar los dulces de la bandeja.',
      'Cuando se oculte, marca todos los que había (y ninguno más).',
      'Cada acierto suma, cada error resta. Pulsa «Listo» para ganar bonus de tiempo.',
    ],
    duration: 30,
    cover: 'covers/bandeja-merienda.svg',
    accent: '#F2A65A',
  },
  {
    key: 'cerrojo-diario',
    name: 'El cerrojo del diario',
    emoji: '🔐',
    skill: 'Precisión y timing',
    tagline: 'Detén el marcador justo en la zona dorada.',
    rules: [
      'Un marcador gira por el dial del cerrojo.',
      'Pulsa el botón (o la barra espaciadora) cuando pase por la zona dorada.',
      'Son 5 intentos: cada vez gira más rápido y la zona es más estrecha.',
    ],
    duration: 35,
    cover: 'covers/cerrojo-diario.svg',
    accent: '#C9A227',
  },
  {
    key: 'ovillo-enredado',
    name: 'El ovillo enredado',
    emoji: '🧶',
    skill: 'Lógica espacial y rapidez',
    tagline: 'Desenreda los hilos: que ninguna línea se cruce.',
    rules: [
      'Arrastra los nudos para recolocarlos.',
      'Las líneas que se cruzan se ven en rojo.',
      'Consigue cero cruces antes de que acabe el tiempo: cuanto antes, más puntos.',
    ],
    duration: 45,
    cover: 'covers/ovillo-enredado.svg',
    accent: '#E07A5F',
  },
  {
    key: 'receta-express',
    name: 'Receta express',
    emoji: '🍳',
    skill: 'Atención y lógica rápida',
    tagline: 'Sigue la receta sin equivocarte antes de que suene el reloj.',
    rules: [
      'La libreta te dice qué ingredientes tocar: en un orden concreto o solo los de un color.',
      'Completa recetas seguidas; cada una es un poco más larga.',
      'Los fallos restan puntos.',
    ],
    duration: 35,
    cover: 'covers/receta-express.svg',
    accent: '#81B29A',
  },
  {
    key: 'reflejos-invernadero',
    name: 'Reflejos de invernadero',
    emoji: '🪴',
    skill: 'Reflejos y control de impulsos',
    tagline: 'Toca solo los brotes buenos. ¡Cuidado con las falsas alarmas!',
    rules: [
      'Aparecen brotes 🌱 (buenos) y bichitos 🐛 (malos) en las macetas.',
      'Toca solo los brotes. Tocar un bichito resta puntos.',
      'Cada vez aparecen más rápido.',
    ],
    duration: 30,
    cover: 'covers/reflejos-invernadero.svg',
    accent: '#6BA368',
  },
  {
    key: 'campanillas-jardin',
    name: 'Campanillas del jardín',
    emoji: '🔔',
    skill: 'Memoria de secuencias',
    tagline: 'Repite la melodía de campanillas… cada ronda una más.',
    rules: [
      'Se iluminan campanillas en un orden concreto.',
      'Cuando termine, tócalas en el mismo orden.',
      'Cada ronda añade una más. Un fallo termina la partida.',
    ],
    duration: 40,
    cover: 'covers/campanillas-jardin.svg',
    accent: '#8FB8DE',
  },
  {
    key: 'pares-tazas',
    name: 'Pares de tazas',
    emoji: '☕',
    skill: 'Memoria y concentración',
    tagline: 'Encuentra las 6 parejas antes de que se acabe el tiempo.',
    rules: [
      'Toca dos cartas para darles la vuelta.',
      'Si son iguales se quedan; si no, se vuelven a esconder.',
      'Encuéntralas todas antes de tiempo para ganar un bonus.',
    ],
    duration: 40,
    cover: 'covers/pares-tazas.svg',
    accent: '#F2CC8F',
  },
  {
    key: 'cuentas-panaderia',
    name: 'Cuentas de la panadería',
    emoji: '🥖',
    skill: 'Cálculo mental rápido',
    tagline: 'Cobra a los clientes sin equivocarte con el cambio.',
    rules: [
      'Resuelve la operación y toca la respuesta correcta entre tres.',
      'Cada acierto suma, cada fallo resta.',
      'Las cuentas se vuelven más difíciles poco a poco.',
    ],
    duration: 30,
    cover: 'covers/cuentas-panaderia.svg',
    accent: '#E2A15F',
  },
];

export function gameInfo(key: string): GameInfo {
  return GAMES.find((g) => g.key === key) ?? GAMES[0];
}

/** Generador pseudoaleatorio con semilla: ambos jugadores de un duelo reciben el mismo reto. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
