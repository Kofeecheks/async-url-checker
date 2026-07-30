# URL Check

[![CI](https://github.com/Kofeecheks/async-url-checker/actions/workflows/ci.yml/badge.svg)](https://github.com/Kofeecheks/async-url-checker/actions/workflows/ci.yml)

Fullstack-приложение для асинхронной проверки списка URL через HTTP HEAD-запросы.
Каждое задание обрабатывает до пяти адресов одновременно, а несколько заданий могут
выполняться параллельно.

![Интерфейс URL Check с результатами проверки](docs/url-radar-results.png)

## Стек

- Backend: Node.js, TypeScript, NestJS
- Frontend: React, TypeScript, Zustand, Vite
- Тесты: Node.js test runner, Supertest, Vitest, Testing Library
- Инфраструктура: Docker, Docker Compose, Nginx, GitHub Actions
- Хранение: in-memory, без базы данных

## Быстрый запуск

Потребуются Node.js 20.19+ и npm 10+.

```bash
npm ci
npm run dev
```

После запуска:

- интерфейс: [http://localhost:5173](http://localhost:5173)
- API: [http://localhost:3000/api/jobs](http://localhost:3000/api/jobs)

Обе части запускаются одной командой. Vite проксирует `/api` на NestJS, поэтому
дополнительная настройка для локальной разработки не нужна.

### Docker Compose

```bash
docker compose up --build
```

После сборки:

- приложение: [http://localhost:8080](http://localhost:8080)
- API напрямую: [http://localhost:3000/api/jobs](http://localhost:3000/api/jobs)

Контейнеры собираются в несколько стадий, работают от непривилегированных
пользователей и содержат healthcheck. Web-контейнер начинает работу после готовности
API.

## API

### Создать задание

```http
POST /api/jobs
Content-Type: application/json

{
  "urls": [
    "https://example.com",
    "https://github.com"
  ]
}
```

Ответ `201 Created`:

```json
{
  "jobId": "f5f7b808-61c0-4fea-a9af-a27ed4588bb9"
}
```

Принимаются только непустые массивы корректных `http://` и `https://` URL.

### Получить список заданий

```http
GET /api/jobs
```

```json
[
  {
    "id": "f5f7b808-61c0-4fea-a9af-a27ed4588bb9",
    "createdAt": "2026-07-30T18:00:00.000Z",
    "status": "in_progress",
    "totalUrls": 2,
    "statistics": {
      "successful": 1,
      "failed": 0
    }
  }
]
```

### Получить детали задания

```http
GET /api/jobs/:id
```

```json
{
  "id": "f5f7b808-61c0-4fea-a9af-a27ed4588bb9",
  "createdAt": "2026-07-30T18:00:00.000Z",
  "status": "completed",
  "totalUrls": 2,
  "statistics": {
    "successful": 1,
    "failed": 1
  },
  "urls": [
    {
      "url": "https://example.com",
      "status": "success",
      "httpStatus": 200,
      "error": null,
      "startedAt": "2026-07-30T18:00:00.010Z",
      "finishedAt": "2026-07-30T18:00:02.430Z",
      "durationMs": 2420
    }
  ]
}
```

### Отменить задание

```http
DELETE /api/jobs/:id
```

Ответ содержит согласованный terminal-снимок задания. Все URL, которые не успели
завершиться, получают статус `cancelled`. Уже отправленный HEAD-запрос может
завершиться на транспортном уровне, но его поздний результат не сохраняется.

### Статусы

| Сущность | Статусы                                                      |
| -------- | ------------------------------------------------------------ |
| Задание  | `pending`, `in_progress`, `completed`, `cancelled`, `failed` |
| URL      | `pending`, `in_progress`, `success`, `error`, `cancelled`    |

HTTP-ответы `2xx` считаются успешными. Остальные HTTP-коды и сетевые ошибки
сохраняются как `error`; при наличии ответа его код остаётся в `httpStatus`. Redirect
автоматически отслеживается до конечного ответа.

## Как устроена обработка

```mermaid
flowchart LR
  A["POST /api/jobs"] --> B["In-memory repository<br/>status: pending"]
  B --> C["Фоновый processor задания"]
  C --> W1["Worker 1"]
  C --> W2["Worker 2"]
  C --> W3["Worker 3"]
  C --> W4["Worker 4"]
  C --> W5["Worker 5"]
  W1 & W2 & W3 & W4 & W5 --> H["HTTP HEAD"]
  H --> D["Случайная задержка 0–10 с"]
  D --> R["Сохранение результата"]
```

- У каждого задания собственный пул из пяти worker'ов.
- Лимит относится к одному заданию; разные задания не блокируют друг друга.
- Результат сохраняется только после случайной задержки от 0 до 10 секунд.
- Ошибка отдельного URL не переводит всё задание в `failed`. Этот статус зарезервирован
  для неожиданной внутренней ошибки processor'а.
- Frontend опрашивает активное задание раз в секунду. При выборе другого задания
  таймер и текущий запрос отменяются через `AbortController`; дополнительный version
  guard не позволяет позднему ответу старого `jobId` изменить интерфейс.

## Структура

```text
.
├── apps
│   ├── api
│   │   ├── src/jobs        # controller, service, processor, repository, DTO
│   │   └── test            # REST e2e-тесты
│   └── web
│       └── src
│           ├── api         # слой HTTP API
│           ├── components  # UI-компоненты
│           ├── hooks       # polling lifecycle
│           ├── store       # глобальное Zustand-состояние
│           └── types
├── compose.yaml
└── package.json
```

## Проверки

```bash
# format check + lint + typecheck + tests + production build
npm run check

# отчёты покрытия
npm run test:coverage

# только production-зависимости
npm audit --omit=dev
```

Тесты проверяют:

- лимит в пять одновременных запросов на задание;
- параллельную работу независимых заданий;
- отмену всех незавершённых URL и отбрасывание позднего результата HEAD-запроса;
- успешные, неуспешные и сетевые результаты HEAD;
- REST-контракт, валидацию и `404`;
- игнорирование запоздавшего ответа старого `jobId`;
- остановку polling и abort текущего запроса.

## Конфигурация

| Переменная               |            По умолчанию | Назначение                             |
| ------------------------ | ----------------------: | -------------------------------------- |
| `PORT`                   |                  `3000` | порт API                               |
| `CORS_ORIGIN`            | `http://localhost:5173` | разрешённые origin через запятую       |
| `URL_CHECK_TIMEOUT_MS`   |                 `15000` | таймаут одного HEAD-запроса            |
| `URL_CHECK_DELAY_MAX_MS` |                 `10000` | верхняя граница искусственной задержки |

Пример находится в [.env.example](.env.example).

## Ограничения

- Хранилище намеренно in-memory по условиям задания: данные исчезают при перезапуске
  API и не разделяются между несколькими экземплярами процесса.
- Для публичного production-развёртывания поверх текущего тестового объёма потребуются
  персистентная очередь/БД, ограничение частоты запросов и защита от SSRF с блокировкой
  private/link-local адресов после DNS-resolve.
