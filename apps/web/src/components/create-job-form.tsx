import { useState, type FormEvent } from 'react';
import { useJobsStore } from '../store/jobs-store';

function validateLines(value: string): { urls: string[]; error: string | null } {
  const lines = value.split(/\r?\n/);
  const urls: string[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const candidate = lines[index]?.trim() ?? '';
    if (!candidate) {
      continue;
    }

    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('Unsupported protocol');
      }
      urls.push(candidate);
    } catch {
      return {
        urls: [],
        error: `Строка ${index + 1}: нужен полный URL с http:// или https://`,
      };
    }
  }

  if (urls.length === 0) {
    return { urls: [], error: 'Добавьте хотя бы один URL для проверки' };
  }

  return { urls, error: null };
}

export function CreateJobForm() {
  const [value, setValue] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const createJob = useJobsStore((state) => state.createJob);
  const createLoading = useJobsStore((state) => state.createLoading);
  const createError = useJobsStore((state) => state.createError);
  const clearCreateError = useJobsStore((state) => state.clearCreateError);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const result = validateLines(value);
    setValidationError(result.error);
    if (result.error) {
      return;
    }

    const jobId = await createJob(result.urls);
    if (jobId) {
      setValue('');
    }
  };

  const error = validationError ?? createError;

  return (
    <section className="panel create-panel" aria-labelledby="create-title">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">Новая проверка</span>
          <h2 id="create-title">Список адресов</h2>
        </div>
        <span className="limit-note">до 5 запросов одновременно</span>
      </div>

      <form onSubmit={(event) => void handleSubmit(event)}>
        <label className="field-label" htmlFor="urls">
          Один URL на строку
        </label>
        <textarea
          id="urls"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setValidationError(null);
            clearCreateError();
          }}
          placeholder={'https://example.com\nhttps://github.com\nhttps://httpstat.us/404'}
          rows={7}
          spellCheck={false}
          aria-describedby="urls-feedback"
          aria-invalid={Boolean(error)}
        />
        <div className="form-footer">
          <span
            id="urls-feedback"
            className={error ? 'form-error' : 'field-hint'}
            role={error ? 'alert' : undefined}
          >
            {error ?? 'Поддерживаются HTTP и HTTPS'}
          </span>
          <button className="button button-primary" type="submit" disabled={createLoading}>
            <span className="button-icon" aria-hidden="true">
              {createLoading ? <span className="spinner" /> : '+'}
            </span>
            {createLoading ? 'Запускаем…' : 'Запустить проверку'}
          </button>
        </div>
      </form>
    </section>
  );
}
