import { useJobsStore } from '../store/jobs-store';
import { formatDate, shortId } from '../utils/format';
import { StatusBadge } from './status-badge';

export function JobsList() {
  const jobs = useJobsStore((state) => state.jobs);
  const activeJobId = useJobsStore((state) => state.activeJobId);
  const jobsLoading = useJobsStore((state) => state.jobsLoading);
  const jobsError = useJobsStore((state) => state.jobsError);
  const fetchJobs = useJobsStore((state) => state.fetchJobs);
  const selectJob = useJobsStore((state) => state.selectJob);

  return (
    <section className="panel jobs-panel" aria-labelledby="jobs-title">
      <div className="panel-heading list-heading">
        <div>
          <span className="eyebrow">История</span>
          <h2 id="jobs-title">Последние задания</h2>
        </div>
        <button
          className="icon-button"
          type="button"
          onClick={() => void fetchJobs()}
          disabled={jobsLoading}
          aria-label="Обновить список заданий"
          title="Обновить"
        >
          <span className={jobsLoading ? 'refresh-icon spinning' : 'refresh-icon'}>↻</span>
        </button>
      </div>

      {jobsError && (
        <div className="inline-error" role="alert">
          <span>{jobsError}</span>
          <button type="button" onClick={() => void fetchJobs()}>
            Повторить
          </button>
        </div>
      )}

      {!jobsError && jobs.length === 0 && !jobsLoading && (
        <div className="empty-list">
          <span className="empty-orbit" aria-hidden="true">
            00
          </span>
          <p>Заданий пока нет</p>
          <span>Добавьте URL выше, чтобы начать</span>
        </div>
      )}

      <div className="job-list">
        {jobs.map((job) => {
          const processed = job.statistics.successful + job.statistics.failed;
          const isActive = job.id === activeJobId;

          return (
            <button
              className={`job-card${isActive ? ' job-card-active' : ''}`}
              type="button"
              key={job.id}
              onClick={() => selectJob(job.id)}
              aria-pressed={isActive}
            >
              <div className="job-card-top">
                <span className="job-id" title={job.id}>
                  #{shortId(job.id)}
                </span>
                <StatusBadge status={job.status} compact />
              </div>
              <time dateTime={job.createdAt}>{formatDate(job.createdAt)}</time>
              <div className="job-stats" aria-label={`Обработано ${processed} из ${job.totalUrls}`}>
                <span className="stat-success">✓ {job.statistics.successful}</span>
                <span className="stat-error">× {job.statistics.failed}</span>
                <span className="stat-total">{job.totalUrls} URL</span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
