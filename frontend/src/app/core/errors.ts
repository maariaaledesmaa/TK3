/** Convierte cualquier error HTTP en un mensaje legible para el usuario. */
export function errorMessage(err: unknown): string {
  const e = err as { status?: number; error?: { detail?: unknown } };
  if (e?.status === 0) return 'No se puede conectar con la API. ¿Está arrancada la parte Python?';
  const detail = e?.error?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((d: { msg?: string }) => (d?.msg ?? '').replace(/^Value error, /, ''))
      .filter(Boolean)
      .join(' · ');
  }
  if (e?.status && e.status >= 500) return 'Error interno del servidor. Inténtalo de nuevo.';
  return 'Ha ocurrido un error inesperado.';
}
