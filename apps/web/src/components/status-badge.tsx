import type { JobStatus, UrlStatus } from '../types/job';

const labels: Record<JobStatus | UrlStatus, string> = {
  pending: 'В очереди',
  in_progress: 'Проверяется',
  completed: 'Завершено',
  cancelled: 'Отменено',
  failed: 'Сбой',
  success: 'Доступен',
  error: 'Ошибка',
};

interface StatusBadgeProps {
  status: JobStatus | UrlStatus;
  compact?: boolean;
}

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  return (
    <span className={`status-badge status-${status}${compact ? ' status-badge-compact' : ''}`}>
      <span className="status-dot" aria-hidden="true" />
      {labels[status]}
    </span>
  );
}
