import { useEffect } from 'react';
import { CreateJobForm } from './components/create-job-form';
import { JobDetails } from './components/job-details';
import { JobsList } from './components/jobs-list';
import { useJobPolling } from './hooks/use-job-polling';
import { useJobsStore } from './store/jobs-store';

export default function App() {
  const fetchJobs = useJobsStore((state) => state.fetchJobs);
  const activeJobId = useJobsStore((state) => state.activeJobId);
  const activeStatus = useJobsStore((state) => state.activeJob?.status);
  const cancelLoading = useJobsStore((state) => state.cancelLoading);

  useEffect(() => {
    void fetchJobs();
  }, [fetchJobs]);

  useJobPolling(activeJobId, activeStatus, cancelLoading);

  return (
    <div className="app-shell">
      <header className="app-header">
        <a className="brand" href="/" aria-label="URL Check — главная">
          <span className="brand-mark" aria-hidden="true">
            ✓
          </span>
          <span>
            URL <strong>CHECK</strong>
          </span>
        </a>
        <div className="header-meta">
          <span className="live-indicator">
            <i aria-hidden="true" /> Сервис работает
          </span>
          <span className="header-separator" />
          <span>HEAD · 5 потоков</span>
        </div>
      </header>

      <main>
        <section className="hero">
          <div>
            <span className="eyebrow hero-eyebrow">Реестр проверок</span>
            <h1>
              Проверка списка URL
              <br />
              <em>в фоновом режиме.</em>
            </h1>
          </div>
          <p>
            Добавьте адреса, запустите задание и следите за результатами HEAD‑запросов. Несколько
            заданий могут выполняться одновременно.
          </p>
        </section>

        <div className="workspace">
          <aside className="sidebar">
            <CreateJobForm />
            <JobsList />
          </aside>
          <JobDetails />
        </div>
      </main>

      <footer>
        <span>URL Check</span>
        <span>Node.js · TypeScript · React</span>
      </footer>
    </div>
  );
}
