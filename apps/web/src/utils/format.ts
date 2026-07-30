export function formatDate(value: string): string {
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(value));
}

export function formatDuration(milliseconds: number | null): string {
  if (milliseconds === null) {
    return '—';
  }
  if (milliseconds < 1_000) {
    return `${milliseconds} мс`;
  }
  return `${(milliseconds / 1_000).toFixed(1)} с`;
}

export function shortId(id: string): string {
  return id.slice(0, 8);
}
