# Danylo DevKit — Техническая архитектура

## 1. Ключевые решения

| # | Решение | Почему |
|---|---|---|
| ADR-001 | **Monorepo** (pnpm workspaces + Turborepo): `apps/web` (Next.js), `apps/api` (Laravel), `packages/*` | Общие типы и логика инструментов, единый CI, атомарные изменения |
| ADR-002 | **Next.js App Router со static export** (`output: 'export'`) | Все клиентские инструменты — статика: дешёвый хостинг, CDN, безопасность (нет SSR-сервера) |
| ADR-003 | **Логика инструментов — чистые TS-пакеты** без DOM/React | Тестируется Vitest-ом, переиспользуется (Diff в Webhooks, cURL-парсер в Playground), запускается в Worker |
| ADR-004 | **CodeMirror 6**, а не Monaco | Меньше вес, лучше на mobile, модульные языки |
| ADR-005 | **Laravel — только JSON API** (Webhook Inspector, Headers URL mode, replay) | Backend нужен лишь для серверных функций; появляется в R6 |
| ADR-006 | **Хостинг:** Cloudflare Pages (web) + Hetzner VPS с Docker (api), всё за Cloudflare | Бесплатный CDN для статики, контроль над backend |
| ADR-007 | **Документация — MDX внутри Next.js** | Один деплой, документация рядом с инструментом, общий дизайн |
| ADR-008 | **i18n-инфраструктура с первого дня**, только EN в MVP | Не переписывать строки позже; DE — в R8 |
| ADR-009 | **Тесты:** Vitest + Playwright (+axe, privacy guard), PHPUnit без моков против реального PostgreSQL/Redis | Соответствует требованию «functional tests without mocks» |
| ADR-010 | **Live-обновления Webhook Inspector — polling с курсором** в R6 | Проще и надёжнее на PHP; Reverb/SSE — отдельным ADR позже |

Каждое решение оформляется файлом в `docs/adr/NNN-title.md` (формат MADR).

---

## 2. Общая схема

```mermaid
flowchart LR
  U[Browser] -->|HTTPS| CF[Cloudflare CDN / WAF]
  CF --> PAGES[Cloudflare Pages<br/>static Next.js export<br/>devkit.&lt;domain&gt;]
  CF --> API[VPS: Laravel API<br/>api.&lt;domain&gt;]
  CF --> HOOKS[VPS: Webhook ingestion<br/>hooks.&lt;domain&gt;]
  EXT[Stripe / GitHub / ...] -->|webhooks| CF
  API --> PG[(PostgreSQL)]
  API --> R[(Redis: rate limit, queue, cache)]
  HOOKS --> PG
  HOOKS --> R
  W[Queue worker + scheduler] --> PG
  W --> R
  subgraph Browser
    UI[React UI] --> WK[Web Workers<br/>heavy tool logic]
    UI --> LS[(localStorage<br/>settings, favorites, tokens)]
  end
```

- Клиентские инструменты не обращаются к API вообще.
- `hooks.<domain>` — отдельный хост для приёма webhooks: изоляция от основного сайта, отдельные правила WAF и rate limit.

---

## 3. Структура репозитория

```text
danylo-devkit/
├─ apps/
│  ├─ web/                         # Next.js (static export)
│  │  ├─ src/
│  │  │  ├─ app/
│  │  │  │  ├─ [locale]/           # i18n-ready routing
│  │  │  │  │  ├─ page.tsx         # Home
│  │  │  │  │  ├─ tools/page.tsx   # Catalog
│  │  │  │  │  ├─ tools/[slug]/page.tsx
│  │  │  │  │  ├─ categories/[slug]/page.tsx
│  │  │  │  │  ├─ docs/[[...slug]]/page.tsx
│  │  │  │  │  ├─ about/ impressum/ privacy/
│  │  │  ├─ components/            # shell, ui (shadcn), command-palette
│  │  │  ├─ tools/                 # UI каждого инструмента
│  │  │  │  ├─ json-formatter/
│  │  │  │  │  ├─ manifest.ts
│  │  │  │  │  ├─ JsonFormatter.tsx
│  │  │  │  │  ├─ worker.ts
│  │  │  │  │  └─ json-formatter.e2e.ts
│  │  │  │  └─ ...
│  │  │  ├─ registry/              # ToolManifest, categories, helpers
│  │  │  └─ lib/                   # storage, shortcuts, analytics
│  │  ├─ content/docs/             # MDX: tools/, guides/, contributing/
│  │  ├─ messages/en.json
│  │  └─ public/_headers           # CSP & security headers (Cloudflare)
│  └─ api/                         # Laravel (появляется в R6)
│     ├─ app/Domain/Webhooks/      # Endpoint, WebhookRequest, Actions
│     ├─ app/Domain/Http/          # SafeHttpClient (SSRF guard)
│     ├─ app/Http/Controllers/V1/
│     ├─ database/migrations/
│     ├─ tests/Feature/ tests/Unit/
│     └─ docker/
├─ packages/
│  ├─ core/                        # Result/ToolError, общие утилиты
│  ├─ editor/                      # CodeMirror 6 wrapper
│  ├─ worker/                      # Comlink runner, cancel, timeouts
│  ├─ tools-json/                  # formatter, diff, types, schema
│  ├─ tools-security/              # jwt, uuid, hash
│  ├─ tools-http/                  # curl parser/generators, headers
│  ├─ tools-sql/                   # formatter, explain, ddl
│  ├─ tools-devops/                # cron, env, dockerfile
│  ├─ tools-utils/                 # base64, url, timestamp, regex
│  ├─ config-typescript/  config-eslint/
├─ infra/                          # compose.prod.yml, ansible/, caddy/
├─ docs/adr/                       # Architecture Decision Records
├─ scripts/                        # new-tool generator, readme table
├─ .github/                        # workflows, issue forms, labels.yml
├─ turbo.json  pnpm-workspace.yaml  README.md  LICENSE (MIT)
```

---

## 4. Frontend

### 4.1. Контракт инструмента

```ts
// apps/web/src/registry/types.ts
export const ToolManifest = z.object({
  id: z.string(),                       // 'json-formatter'
  slug: z.string(),
  name: z.string(),
  description: z.string().max(160),
  category: z.enum(['json', 'security', 'http', 'database', 'devops', 'webhooks', 'utilities']),
  tags: z.array(z.string()),
  keywords: z.array(z.string()).default([]),
  icon: z.string(),                     // lucide icon name
  status: z.enum(['beta', 'stable']),
  runsOn: z.enum(['client', 'server', 'hybrid']),
  addedAt: z.string().date(),
  featured: z.boolean().default(false),
  popularity: z.number().default(0),
  related: z.array(z.string()).default([]),
  load: z.function(),                   // () => import('./JsonFormatter')
});
```

```ts
// packages/core
export type ToolError = {
  code: string; message: string; hint?: string;
  line?: number; column?: number; severity: 'error' | 'warning' | 'info';
};
export type Result<T> = { ok: true; value: T; warnings: ToolError[] }
                      | { ok: false; error: ToolError };
```

### 4.2. Слои инструмента

| Слой | Где | Правила |
|---|---|---|
| Логика | `packages/tools-*` | Чистые функции, без DOM, 80 %+ покрытие, бенчмарки для тяжёлых операций |
| Worker | `apps/web/src/tools/<id>/worker.ts` | Обёртка логики через `packages/worker` (Comlink), cancel + timeout |
| UI | `apps/web/src/tools/<id>/*.tsx` | Только компоненты каркаса (`ToolLayout`, `Editor`, `ActionBar`, `StatusPanel`) |
| Документация | `content/docs/tools/<id>.mdx` | 11 разделов, проверка шаблона в CI |
| E2E | `<id>.e2e.ts` | Основной сценарий + ошибка + mobile; privacy guard подключается автоматически |

### 4.3. Состояние и хранение

- React state + небольшие hooks; глобально — только theme, favorites, recent (Zustand при необходимости).
- localStorage — с префиксом `dk:`; ввод пользователя — только по opt-in; «Clear local data» удаляет всё.
- Шаринг ввода через URL **не реализуется** по умолчанию (конфликт с privacy-first).

### 4.4. Производительность

- Каждый инструмент — отдельный chunk (`load()` в манифесте).
- Тяжёлые библиотеки (React Flow, ELK, Ajv, sql-formatter, парсеры DDL) грузятся только на своих страницах.
- Lighthouse CI + бюджеты JS по маршрутам (DK-051).

### 4.5. Безопасность фронтенда (`public/_headers`)

- `Content-Security-Policy: default-src 'self'; script-src 'self' 'sha256-…'; connect-src 'self'; img-src 'self' data: blob:; worker-src 'self' blob:; frame-ancestors 'none'`.
- Исключения: `/tools/api-playground` — `connect-src *` (сам смысл инструмента); `/tools/webhook-inspector` — `connect-src 'self' https://api.<domain>`.
- HSTS (preload), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` с отключёнными API.

---

## 5. Backend (Laravel, с R6)

### 5.1. API

| Метод | Путь | Назначение |
|---|---|---|
| `GET` | `/health` | Health check |
| `POST` | `/v1/endpoints` | Создать webhook endpoint → `{id, url, viewToken, expiresAt}` |
| `DELETE` | `/v1/endpoints/{id}` | Удалить endpoint (view token) |
| `GET` | `/v1/endpoints/{id}/requests?cursor=&since=&method=&q=` | Список запросов |
| `GET` | `/v1/endpoints/{id}/requests/{rid}` | Детали |
| `GET` | `/v1/endpoints/{id}/requests/{rid}/raw` | Скачать payload |
| `DELETE` | `/v1/endpoints/{id}/requests/{rid}` | Удалить запрос |
| `ANY` | `hooks.<domain>/h/{id}/{path?}` | Приём webhooks |
| `POST` | `/v1/endpoints/{id}/requests/{rid}/replay` | Replay (R7) |
| `GET` | `/v1/headers?url=` | Headers URL mode (R7) |

Конвенции: `/v1`, ошибки в формате RFC 9457 (`application/problem+json`), view token в заголовке `X-View-Token`, неверный токен → `404` (без перечисления), заголовки rate limit, OpenAPI через Scramble.

### 5.2. Модель данных

```mermaid
erDiagram
  endpoints ||--o{ webhook_requests : receives
  endpoints {
    uuid id PK
    string public_id "128-bit random, base62"
    string view_token_hash "sha256"
    timestamptz expires_at
    int response_status
    text response_body
    int response_delay_ms
    int request_count
    timestamptz created_at
  }
  webhook_requests {
    bigint id PK
    uuid endpoint_id FK
    string method
    text path
    jsonb query
    jsonb headers
    bytea body
    int size_bytes
    string content_type
    timestamptz received_at
  }
```

Индексы: `(endpoint_id, id desc)` для курсора, `expires_at` для очистки, GIN по `headers` и `to_tsvector(body)` для поиска (только для текстовых тел ≤ 1 MB).

### 5.3. Поток Webhook Inspector

```mermaid
sequenceDiagram
  participant B as Browser (DevKit)
  participant A as api.<domain>
  participant H as hooks.<domain>
  participant S as Stripe
  B->>A: POST /v1/endpoints {ttl: 24h}
  A-->>B: {url, viewToken}  (token хранится в localStorage)
  B->>B: пользователь копирует URL в Stripe
  S->>H: POST /h/{id}
  H->>H: лимиты (размер, квота, rate) → сохранить
  H-->>S: 200 (настраиваемый ответ)
  loop каждые 2–3 с
    B->>A: GET /requests?since=cursor (X-View-Token, ETag)
    A-->>B: 200 новые | 304
  end
```

### 5.4. Безопасность backend

- **Capability URLs:** endpoint ID и view token — криптостойкие, токен хранится как SHA-256.
- **Лимиты:** создание endpoints — 10/ч на IP; приём — 60/мин на endpoint; payload 1 MB; 500 запросов на endpoint.
- **SafeHttpClient** (Headers URL mode, Replay): только http/https; разрешённые порты; DNS резолвится один раз и IP пиннится; блок `127.0.0.0/8`, `10/8`, `172.16/12`, `192.168/16`, `169.254/16`, `::1`, `fc00::/7`, `fe80::/10`, IPv4-mapped IPv6; редиректы проверяются заново или отключены; таймауты и лимит ответа; отдельный набор SSRF-тестов.
- Payload никогда не рендерится как HTML; ответы `X-Robots-Tag: noindex`; логи без тел запросов.
- Origin VPS принимает трафик только с IP Cloudflare.

---

## 6. Инфраструктура и CI/CD

| Компонент | Решение |
|---|---|
| Web | Cloudflare Pages: preview на каждый PR, production из `main` |
| API | Docker images (FrankenPHP или nginx + php-fpm), worker, scheduler, PostgreSQL, Redis на Hetzner VPS; Caddy/Traefik |
| Registry | GHCR |
| Деплой API | GitHub Actions → SSH → `docker compose pull && up -d` → migrations → health-check gate → auto rollback |
| Бэкапы | Ежедневные зашифрованные дампы в S3-совместимое хранилище, 14 дней, восстановление проверено |
| Мониторинг | Uptime monitor, Sentry (фронт и бэк, со scrubbing), структурированные логи |
| Аналитика | Cloudflare Web Analytics (cookie-less) |

### CI pipeline (PR)

```mermaid
flowchart LR
  A[install + cache] --> B[lint + typecheck]
  B --> C[unit: Vitest]
  B --> D[api: Pint + Larastan + PHPUnit<br/>PostgreSQL/Redis services]
  C --> E[build static export]
  E --> F[e2e: Playwright<br/>+ axe + privacy guard]
  E --> G[Lighthouse CI + bundle budgets]
  F --> H[Cloudflare preview deploy]
  G --> H
```

---

## 7. Стратегия тестирования

| Уровень | Инструмент | Что покрывает | Обязательно для |
|---|---|---|---|
| Unit | Vitest | Логика в `packages/tools-*`: happy path, edge cases, invalid input | Каждый инструмент, покрытие ≥ 80 % |
| Property-based | fast-check | Round-trip (Base64, URL, format→parse, JSON→Types→parse) | Encoder/формат-инструменты |
| Performance | Vitest bench | 1/10/50 MB JSON, большие хеши, regex-таймауты | Тяжёлые операции |
| Compile checks | tsc, py_compile, php -l, javac, go vet | Сгенерированный код | JSON to Types, cURL Converter |
| Feature (backend) | PHPUnit без моков | API против реальных PostgreSQL/Redis | Все endpoints |
| Security | PHPUnit + Playwright | SSRF-набор, privacy guard, токены | Серверные функции, все клиентские инструменты |
| E2E | Playwright (Chromium, Firefox, WebKit, mobile) | Основной пользовательский сценарий | Каждый инструмент |
| A11y | axe-core в Playwright | Serious/critical нарушения | Home, catalog, каждый инструмент |
| Load | k6 | Приём webhooks | Webhook Inspector |

---

## 8. Как добавить новый инструмент (кратко)

1. `pnpm new:tool --id my-tool --category utilities`.
2. Логика в `packages/tools-<category>/src/my-tool/` + unit-тесты.
3. UI в `apps/web/src/tools/my-tool/` на компонентах каркаса.
4. Документация `content/docs/tools/my-tool.mdx` (11 разделов).
5. E2E-сценарий; privacy guard подключится автоматически по `runsOn: 'client'`.
6. PR → CI зелёный → preview → review → merge.
