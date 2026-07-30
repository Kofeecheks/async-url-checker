import { useJobsStore } from '../store/jobs-store';
import { TERMINAL_JOB_STATUSES, TERMINAL_URL_STATUSES, type UrlCheckResult } from '../types/job';
import { formatDate, formatDuration, shortId } from '../utils/format';
import { StatusBadge } from './status-badge';

function ResultRow({ result, index }: { result: UrlCheckResult; index: number }) {
  return (
    <tr>
      <td className="url-cell">
        <span className="url-index">{String(index + 1).padStart(2, '0')}</span>
        <a href={result.url} target="_blank" rel="noreferrer" title={result.url}>
          {result.url}
        </a>
      </td>
      <td>
        <StatusBadge status={result.status} compact />
      </td>
      <td className="code-cell">
        {result.httpStatus ? (
          <span className={result.status === 'success' ? 'http-ok' : 'http-error'}>
            {result.httpStatus}
          </span>
        ) : (
          '—'
        )}
      </td>
      <td className="duration-cell">{formatDuration(result.durationMs)}</td>
      <td className="message-cell" title={result.error ?? undefined}>
        {result.error ?? '—'}
      </td>
    </tr>
  );
}

export function JobDetails() {
  const activeJobId = useJobsStore((state) => state.activeJobId);
  const activeJob = useJobsStore((state) => state.activeJob);
  const detailLoading = useJobsStore((state) => state.detailLoading);
  const cancelLoading = useJobsStore((state) => state.cancelLoading);
  const detailError = useJobsStore((state) => state.detailError);
  const refreshJob = useJobsStore((state) => state.refreshJob);
  const cancelActiveJob = useJobsStore((state) => state.cancelActiveJob);

  if (!activeJobId) {
    return (
      <section className="panel detail-panel detail-empty">
        <div className="ledger-mark" aria-hidden="true">
          <span>HEAD</span>
          <strong>200</strong>
        </div>
        <h2>Выберите задание</h2>
        <p>Здесь появится живой прогресс и результат проверки каждого URL.</p>
      </section>
    );
  }

  if (detailLoading && !activeJob) {
    return (
      <section className="panel detail-panel" aria-busy="true" aria-label="Загрузка задания">
        <div className="detail-skeleton skeleton-wide" />
        <div className="detail-skeleton skeleton-medium" />
        <div className="detail-skeleton skeleton-table" />
      </section>
    );
  }

  if (detailError && !activeJob) {
    return (
      <section className="panel detail-panel detail-empty">
        <span className="error-symbol" aria-hidden="true">
          !
        </span>
        <h2>Не удалось загрузить задание</h2>
        <p>{detailError}</p>
        <button
          className="button button-secondary"
          type="button"
          onClick={() => void refreshJob(activeJobId)}
        >
          Повторить
        </button>
      </section>
    );
  }

  if (!activeJob) {
    return null;
  }

  const processed = activeJob.urls.filter((item) => TERMINAL_URL_STATUSES.has(item.status)).length;
  const progress = activeJob.totalUrls === 0 ? 0 : (processed / activeJob.totalUrls) * 100;
  const canCancel = !TERMINAL_JOB_STATUSES.has(activeJob.status);

  return (
    <section className="panel detail-panel" aria-labelledby="detail-title">
      <div className="detail-header">
        <div>
          <span className="eyebrow">Активное задание</span>
          <div className="detail-title-row">
            <h2 id="detail-title" title={activeJob.id}>
              Проверка #{shortId(activeJob.id)}
            </h2>
            <StatusBadge status={activeJob.status} />
          </div>
          <time dateTime={activeJob.createdAt}>Создано {formatDate(activeJob.createdAt)}</time>
        </div>

        {canCancel && (
          <button
            className="button button-danger"
            type="button"
            onClick={() => void cancelActiveJob()}
            disabled={cancelLoading}
          >
            {cancelLoading ? <span className="spinner" /> : <span aria-hidden="true">×</span>}
            {cancelLoading ? 'Отменяем…' : 'Отменить задание'}
          </button>
        )}
      </div>

      {detailError && (
        <div className="inline-error detail-warning" role="alert">
          {detailError}
        </div>
      )}

      <div className="progress-block">
        <div className="progress-copy">
          <span>
            Обработано <strong>{processed}</strong> из <strong>{activeJob.totalUrls}</strong>
          </span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-label="Прогресс задания"
          aria-valuemin={0}
          aria-valuemax={activeJob.totalUrls}
          aria-valuenow={processed}
        >
          <span style={{ width: `${progress}%` }} />
        </div>
        <div className="summary-stats">
          <span>
            <i className="summary-dot dot-success" /> Доступно{' '}
            <strong>{activeJob.statistics.successful}</strong>
          </span>
          <span>
            <i className="summary-dot dot-error" /> Ошибок{' '}
            <strong>{activeJob.statistics.failed}</strong>
          </span>
          <span>
            <i className="summary-dot dot-neutral" /> Всего <strong>{activeJob.totalUrls}</strong>
          </span>
        </div>
      </div>

      <div className="results-wrap">
        <table className="results-table">
          <thead>
            <tr>
              <th>URL</th>
              <th>Статус</th>
              <th>HTTP</th>
              <th>Время</th>
              <th>Сообщение</th>
            </tr>
          </thead>
          <tbody>
            {activeJob.urls.map((result, index) => (
              <ResultRow result={result} index={index} key={`${index}-${result.url}`} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
