/** Iconos cozy disponibles como logo/avatar. Las claves coinciden con las que valida el backend. */
export interface Avatar {
  key: string;
  emoji: string;
  label: string;
}

export const AVATARS: Avatar[] = [
  { key: 'taza', emoji: '☕', label: 'Taza' },
  { key: 'pastel', emoji: '🧁', label: 'Pastelito' },
  { key: 'gato', emoji: '🐱', label: 'Gatito' },
  { key: 'planta', emoji: '🪴', label: 'Maceta' },
  { key: 'ovillo', emoji: '🧶', label: 'Ovillo' },
  { key: 'libro', emoji: '📖', label: 'Libro' },
  { key: 'girasol', emoji: '🌻', label: 'Girasol' },
  { key: 'vela', emoji: '🕯️', label: 'Vela' },
  { key: 'seta', emoji: '🍄', label: 'Seta' },
  { key: 'panda', emoji: '🐼', label: 'Panda' },
  { key: 'rana', emoji: '🐸', label: 'Ranita' },
  { key: 'luna', emoji: '🌙', label: 'Luna' },
];

export function emojiOf(key: string | null | undefined): string {
  return AVATARS.find((a) => a.key === key)?.emoji ?? '❔';
}
