# Danylo DevKit — Product Requirements Document

| | |
|---|---|
| Версия | 1.0 (на основе исходной концепции и уточнений) |
| Автор | Danylo |
| Статус | Draft → Ready for implementation |
| Связанные документы | `02-Architecture.md`, `03-Roadmap.md`, `04-Backlog.md`, `05-Process.md` |

---

## 1. Видение

**Danylo DevKit** — бесплатная open-source экосистема backend-инструментов на одном сайте. Разработчик открывает DevKit вместо десятка разрозненных сайтов, чтобы отформатировать JSON, проверить JWT, сконвертировать cURL, разобрать план PostgreSQL или поймать webhook.

**Позиционирование:** *Everything you need to build better backends. Fast, free and privacy-first.*

### 1.1. Принципы продукта

1. **Privacy-first.** Всё, что можно обработать в браузере, обрабатывается в браузере. Данные пользователя не уходят на сервер и не сохраняются без явного согласия. Инструменты, которые работают через сервер, явно помечены.
2. **Надёжность важнее количества.** Каждый инструмент покрыт тестами на edge cases, честно описывает свои ограничения.
3. **Честность.** Decode ≠ Verify, «оценка заголовков» ≠ security audit, «подсказки по плану» ≠ автоматическая оптимизация, CORS-ограничения показываются как есть.
4. **Скорость.** Инструмент доступен сразу, без регистрации, основное действие — на первом экране. Тяжёлые операции не блокируют UI.
5. **Документированность.** Документация — часть продукта, а не README.
6. **Единообразие.** Все инструменты построены на одном каркасе (layout, действия, ошибки, документация), поэтому новый инструмент добавляется быстро.

### 1.2. Не-цели (Non-goals)

- Аккаунты, авторизация, синхронизация между устройствами.
- Хранение пользовательских данных на сервере (кроме Webhook Inspector с TTL).
- Полноценная замена Postman/Insomnia, hadolint, pgAdmin или security-сканеров.
- Платные функции и реклама.
- Универсальный серверный HTTP-proxy.

---

## 2. Целевая аудитория

| Персона | Контекст | Ключевые инструменты |
|---|---|---|
| **Backend-разработчик** (PHP/Laravel, Node, Python, Go, Java) | Ежедневная работа с API, БД, auth | JSON, JWT, cURL, SQL, Cron, Webhooks |
| **Full-stack / frontend-разработчик** | Интеграция с API, генерация типов | JSON → TS/Zod, API Playground, JWT |
| **DevOps / Platform engineer** | Конфигурации, деплой | Cron, Env Diff, Dockerfile Helper, Headers |
| **Junior-разработчик** | Обучение | Документация, объяснения ошибок, SQL Explain |

---

## 3. Цели и метрики успеха

| Цель | Метрика | Цель через 3 мес. после v1.0 |
|---|---|---|
| Пользователи возвращаются | Доля returning visitors (cookie-less аналитика) | ≥ 30 % |
| Продукт быстрый | Lighthouse Performance (mobile) на страницах инструментов | ≥ 90, home ≥ 95 |
| Приватность соблюдается | Утечки ввода в сетевых запросах (privacy guard e2e) | 0 |
| Качество | Покрытие unit-тестами логики инструментов | ≥ 80 % |
| Open-source traction | GitHub stars / внешние контрибьюторы | 300 / 3 |
| Доступность | Серьёзные нарушения axe | 0 |

---

## 4. Каталог инструментов

Итоговый список включает инструменты из исходной концепции и инструменты, которые были в навигации без описания требований (дописаны в разделе 6).

| # | Инструмент | Категория | Где работает | Релиз |
|---|---|---|---|---|
| 01 | JSON Formatter | JSON & Data | Browser | R1 v0.5 |
| 02 | JSON Diff | JSON & Data | Browser | R2 v1.0 |
| 03 | JSON to Types (TS, Zod → Pydantic, PHP, Java) | JSON & Data | Browser | R2 / R3 |
| 04 | JSON Schema (Generate / Validate) | JSON & Data | Browser | R3 v1.1 |
| 05 | JWT Debugger | Security & Auth | Browser | R1 |
| 06 | UUID Generator & Inspector | Security & Auth | Browser | R1 |
| 07 | Hash Generator | Security & Auth | Browser | R1 |
| 08 | API Playground | API & HTTP | Browser (direct fetch) | R5 v1.3 |
| 09 | HTTP Headers Analyzer | API & HTTP | Browser (paste) → Server (URL mode) | R3 / R7 |
| 10 | cURL Converter | API & HTTP | Browser | R3 |
| 11 | SQL Formatter | Database | Browser | R2 |
| 12 | SQL Explain Visualizer | Database | Browser | R4 v1.2 |
| 13 | Database Schema Visualizer | Database | Browser | R4 (PG) / R8 (MySQL) |
| 14 | Cron Expression Parser | DevOps | Browser | R2 |
| 15 | Environment Diff | DevOps | Browser | R2 |
| 16 | Dockerfile Helper | DevOps | Browser | R8 v2.2 |
| 17 | Webhook Inspector | Webhooks & Events | **Server** | R6 v2.0 |
| 18 | Event Payload Viewer | Webhooks & Events | Browser | R7 v2.1 |
| 19 | Regex Tester | Developer Utilities | Browser | R3 |
| 20 | Base64 Encoder/Decoder | Developer Utilities | Browser | R1 |
| 21 | URL Encoder/Decoder & Parser | Developer Utilities | Browser | R1 |
| 22 | Timestamp Converter | Developer Utilities | Browser | R1 |

> Нумерация исправлена: в исходном документе отсутствовали №06–08 и заголовок категории «API & HTTP».

---

## 5. Общие функциональные требования

### 5.1. Главная страница (`/`)

- **Header:** логотип, Tools, Categories, Documentation, About, GitHub, Light/Dark/System, слот под переключатель языка (в MVP только EN).
- **Hero:** «Everything you need to build better backends.» + подзаголовок + поиск `Search developer tools...` (Enter открывает первый результат).
- **Быстрые категории:** `JSON` `JWT` `API` `SQL` `Database` `DevOps`.
- **Featured tools** (6, флаг в манифесте), **Favorites / Recently used** (если есть), **All tools**, **Why DevKit?** (No account, Privacy-first, Free & open source, Fast).
- **Footer:** GitHub, Documentation, Report a bug, Request a feature, About Danylo, License, **Impressum, Privacy Policy** (обязательно для оператора из Германии).

### 5.2. Каталог (`/tools`) и категории (`/categories/[slug]`)

- Нечёткий поиск по названию, описанию, тегам, ключевым словам.
- Фильтр по категории; сортировка: популярность (статический вес из аналитики), recently added (`addedAt`), featured.
- Избранное — только localStorage.
- Карточка: иконка, название, описание, категория, теги, статус Beta/Stable, кнопка Open Tool.
- Состояние фильтров отражается в URL.

### 5.3. Страница инструмента (`/tools/[slug]`)

Единая структура для всех инструментов:

| Область | Содержание |
|---|---|
| Header | Название, описание, категория, статус, ★, бейдж «Runs locally» / «Uses server» |
| Toolbar | Основные действия, настройки, Sample, Reset |
| Workspace | Редактор(ы) ввода |
| Result | Результат, переключатели представлений |
| Status | Ошибки (с позицией), предупреждения, время обработки |
| Documentation | Краткое «How to use» (свернуто) + ссылка на полную документацию |
| Related tools | Из манифеста |
| Feedback | Report bug / Request feature (GitHub issue без пользовательских данных) |

Требования: основное действие доступно без скролла на desktop; `Ctrl/Cmd+Enter` выполняет действие; на mobile панели идут вертикально (без принудительного split view).

### 5.4. Command Palette

`Ctrl+K` / `Cmd+K`: поиск инструментов и документации, действия (Toggle theme, Open docs, Open GitHub, Clear local data), сначала — избранное и недавние.

### 5.5. Документация (`/docs`)

- Для каждого инструмента 11 разделов: Overview, What it does, How to use, Supported operations, Input examples, Output examples, Error handling, Limitations, Privacy & security, FAQ, Related tools.
- Контрибьюторский раздел: Architecture, How to add a new tool, Testing, Coding standards, Release process.
- Поиск по документации (R3).

### 5.6. Общие действия во всех инструментах

Copy, Download, Upload файла, Drag & Drop, Load sample, Reset, сохранение **настроек** (не ввода) в localStorage, опциональный «Remember input» per tool, «Clear local data» глобально.

---

## 6. Требования к инструментам

Подробные acceptance criteria — в `04-Backlog.md`. Здесь — функциональный объём и принципиальные решения.

### 6.1. JSON & Data

**01. JSON Formatter** — Pretty/Minify; отступы 2/4/tab; рекурсивная сортировка ключей; валидация с точной позицией ошибки и объяснением типичных ошибок (trailing comma, одинарные кавычки, ключи без кавычек, комментарии, NaN); Raw ↔ Tree view (виртуализированное дерево, копирование JSONPath); Copy/Download/Drag&Drop; большие файлы до 50 MB через Web Worker. Большие числа не должны терять точность.

**02. JSON Diff** — структурное сравнение (added/removed/changed/type-changed) по путям; side-by-side и список изменений; стратегии сравнения массивов (по индексу, по ключу, LCS); игнорирование ключей по пути/glob; навигация по изменениям.

**03. JSON to Types** — общая модель вывода типов (nullable vs optional, слияние образцов, вложенные объекты, unions, naming conventions). Цели: TypeScript interfaces/types, Zod (R2); Pydantic v2, PHP DTO, Java records/POJO (R3). Сгенерированный код компилируется в CI. Решение «quicktype-core или собственный движок» — через spike/ADR.

**04. JSON Schema** — генерация Draft 2020-12 (required, types, nested, enum detection, format detection) и валидация JSON по схеме (Ajv) с привязкой ошибок к позиции.

### 6.2. Security & Auth

**05. JWT Debugger** — decode header/payload, объяснение claims (`iss`, `sub`, `aud`, `exp`, `iat`, `nbf`, `jti`), человекочитаемое время в выбранной TZ, статус valid/expired/not-yet-valid, clock skew. **Verify — отдельная вкладка**: HS*, RS*, PS*, ES*, EdDSA через Web Crypto; ключи PEM/JWK; предупреждение для `alg: none` и несоответствия ключа/алгоритма. Токены и ключи никогда не покидают браузер.

**06. UUID Generator & Inspector** *(дописано)* — генерация v1, v4, v5 (namespace + name), v7; bulk до 1000; форматы (upper, без дефисов, `{}`, URN). Инспектор: версия, variant, встроенный timestamp (v1/v7). Только `crypto.getRandomValues` / `crypto.randomUUID`.

**07. Hash Generator** *(дописано)* — MD5, SHA-1, SHA-256/384/512, SHA-3, HMAC; ввод текстом или файлом (стриминг в worker, файлы до 1 GB); вывод hex/base64; сравнение с ожидаемым хешем. MD5/SHA-1 помечены «not for security purposes».

### 6.3. API & HTTP

**08. API Playground** — методы GET/POST/PUT/PATCH/DELETE (+HEAD/OPTIONS); query params ↔ URL; headers; body JSON/Text/Form/Multipart; Bearer/Basic/API key; переменные окружения `{{var}}`; статус, заголовки (только exposed — объясняется), время, размер; JSON viewer; Copy as cURL; локальная история. Прямые запросы из браузера — CORS-ошибки распознаются и честно объясняются. Позже: Import cURL, OpenAPI import, Collections, Request chaining.

**09. HTTP Headers Analyzer** — режим вставки заголовков (R3, без сервера): разбор, справочник ~60 заголовков, анализ Cache-Control, CORS, CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy; ориентировочная оценка с дисклеймером. Режим «по URL» (R7) — через backend с защитой от SSRF.

**10. cURL Converter** — cURL → fetch, Python requests, PHP Guzzle, Go net/http, Java HttpClient. Shell-aware парсер, сохранение семантики (метод, заголовки, query, body, auth, multipart), **явные предупреждения** о неподдержанных флагах.

### 6.4. Database

**11. SQL Formatter** — диалекты PostgreSQL, MySQL, SQLite (+ прочие из `sql-formatter`); регистр ключевых слов; отступы; minify; подсветка.

**12. SQL Explain Visualizer** — вход: PostgreSQL `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)`. Дерево выполнения, actual vs estimated rows, время (inclusive/exclusive, % от общего), buffers, подсветка потенциальных узких мест, объяснение каждого узла простым языком. Явная формулировка: инструмент помогает понять план, а не находит все проблемы.

**13. Database Schema Visualizer** — загрузка DDL (PostgreSQL в R4, MySQL в R8): таблицы, колонки, PK, FK, связи, индексы; ER-диаграмма с автолэйаутом; поиск; экспорт SVG/PNG.

### 6.5. DevOps & Infrastructure

**14. Cron Expression Parser** — явный выбор диалекта Unix (5 полей, опц. секунды) / Quartz (6–7 полей, `? L W #`); валидация по полям; human-readable описание; следующие 5–10 запусков в выбранной TZ (корректно для DST); визуальный builder; пресеты.

**15. Environment Diff** — парсер `.env` (кавычки, `export`, multiline, комментарии, ссылки `${VAR}`); missing / extra / different / duplicates; эвристики секретов; **значения замаскированы по умолчанию**, режим «только имена»; отчёт без значений. Ничего не отправляется и не сохраняется.

**16. Dockerfile Helper** *(дописано)* — линтер с объяснениями (≥ 15 правил в духе hadolint: `latest`, отсутствие `USER`, apt без очистки, ADD vs COPY, HEALTHCHECK, секреты в ENV и т.д.) + генератор multi-stage шаблонов (Node, PHP/Laravel, Python, Go).

### 6.6. Webhooks & Events

**17. Webhook Inspector** — сценарий: Create Endpoint → уникальный временный URL → настройка в Stripe/GitHub → просмотр входящих запросов (method, headers, query, body JSON/XML/Text/Form/hex, timestamp) → поиск, фильтры, скачивание payload.

- Endpoint ID — 128 бит случайности; просмотр — по отдельному **view token** (capability URL), хранится хешированным; токены хранятся у пользователя в localStorage.
- TTL: 1 ч / 24 ч / 7 дней; авто-удаление; hard delete.
- Лимиты: payload 1 MB, 500 запросов на endpoint, rate limit на создание и приём.
- Настраиваемый ответ (status, body, delay).
- Отдельный домен для приёма (`hooks.<domain>`), `noindex`, payload никогда не рендерится как HTML.
- R7: проверка подписей Stripe/GitHub/HMAC **в браузере** (секрет не уходит на сервер), пресеты провайдеров, сравнение событий, retry simulation, replay (серверный — с защитой от SSRF; браузерный — на localhost).

**18. Event Payload Viewer** *(дописано)* — библиотека образцов событий (Stripe, GitHub, Slack, Shopify, Twilio; 20+ событий, написаны нами по публичной документации со ссылками на источник), описание полей, сгенерированная JSON Schema, кнопка «Generate types».

### 6.7. Developer Utilities *(дописано)*

**19. Regex Tester** — JS RegExp (все флаги), выполнение в worker с таймаутом (защита от catastrophic backtracking), подсветка совпадений, группы и именованные группы, режимы Replace/Split, токенизированное объяснение паттерна, cheat sheet, пометка о различиях JS vs PCRE.

**20. Base64** — UTF-8-безопасное кодирование/декодирование, base64url, файл → Base64/Data URL, декодирование в файл, превью изображений.

**21. URL Encoder** — `encodeURIComponent` vs `encodeURI`, decode, form-urlencoded, разбор URL с редактируемой таблицей query-параметров (двусторонняя синхронизация).

**22. Timestamp Converter** — автоопределение unix s/ms/µs/ns, ISO 8601, RFC 2822, выбор TZ, относительное время, live current timestamp, дата → timestamp.

---

## 7. Нефункциональные требования

| Область | Требование |
|---|---|
| **Производительность** | Lighthouse mobile ≥ 90 (tools), ≥ 95 (home); JS инструмента грузится только на его странице; операции > 50 мс или на вводе > 1 MB — в Web Worker; UI не блокируется > 100 мс |
| **Приватность** | Клиентские инструменты не делают сетевых запросов с пользовательским вводом (автотест privacy guard); ввод не сохраняется без opt-in; аналитика без cookies; мониторинг ошибок без содержимого |
| **Безопасность** | Строгий CSP, HSTS, security headers (grade A); SSRF-защита для любых серверных fetch; rate limiting; capability URLs; зависимости — Renovate + CodeQL |
| **Доступность** | WCAG 2.2 AA; полная клавиатурная навигация; 0 serious/critical axe |
| **Браузеры** | Последние 2 версии Chrome, Edge, Firefox, Safari; iOS Safari 16+, Android Chrome |
| **Адаптивность** | 360 px / 768 px / 1280 px+; на mobile — вертикальная компоновка |
| **SEO** | Статический HTML, уникальные title/description, OG-изображения, sitemap, JSON-LD |
| **i18n** | Инфраструктура с первого дня, EN в MVP, DE в R8; RU — опционально позже |
| **Backend** | Доступность 99.5 %; ежедневные бэкапы; восстановление проверено; payload не попадает в логи |
| **Open source** | MIT; инструмент добавляется генератором + гайдом; CI обязателен для merge |
| **Право (DE)** | Impressum и Datenschutzerklärung до публичного запуска |

---

## 8. Модель приватности

| Тип инструмента | Данные пользователя | Сервер | Хранение |
|---|---|---|---|
| Клиентский (20 из 22) | Остаются в браузере | Не участвует | Только настройки; ввод — по opt-in |
| HTTP Headers (URL mode) | URL уходит на сервер | Делает HEAD/GET | Не хранится |
| API Playground | Запрос идёт напрямую из браузера в целевой API | Не участвует | История локально (можно отключить) |
| Webhook Inspector | Входящие webhooks | Принимает и хранит | До истечения TTL, затем hard delete |

---

## 9. Исправления и пробелы исходной концепции

| Что было | Решение |
|---|---|
| Отсутствуют инструменты №06–08, заголовок категории «API & HTTP» | Нумерация и категории восстановлены (раздел 4) |
| В навигации «JWT Decoder», в требованиях «JWT Debugger» | Единое название **JWT Debugger** (Decode + Verify) |
| UUID, Hash, Regex, Base64, URL Encoder, Timestamp, Dockerfile Helper, Event Payload Viewer без требований | Требования дописаны (раздел 6) |
| Разделы 6.1–6.2 отсутствуют, 7.1 README не дописан | Архитектура и процесс — в `02-Architecture.md` и `05-Process.md`; README — тикет DK-044 |
| Тестирование описано только для PHP | Добавлены Vitest (логика), Playwright (e2e, a11y, privacy guard), Lighthouse CI |
| HTTP Headers Analyzer требует fetch по URL (CORS) | Разделён на paste mode (R3, клиент) и URL mode (R7, сервер с SSRF-защитой) |
| Правовые требования не упомянуты | Impressum/Privacy — блокер публичного запуска |
| «15 инструментов» vs фактически 16+ | Итоговый каталог: 22 инструмента в 8 релизах |

---

## 10. Риски и открытые вопросы

| Риск / вопрос | Влияние | Митигация |
|---|---|---|
| Объём работ для одного разработчика (~780 SP, ~15 мес.) | Выгорание, растянутые сроки | Public Beta уже после S9; строгий scope релизов; пересчёт velocity после S2 |
| Злоупотребление Webhook Inspector (спам, хостинг вредоносного контента) | Блокировка домена, нагрузка | Отдельный домен, лимиты, TTL, noindex, WAF, abuse contact |
| SSRF через Headers URL mode / Replay | Компрометация инфраструктуры | Pinning IP, блок приватных диапазонов, тестовый набор SSRF, код-ревью |
| Размер бандла (CodeMirror, React Flow, ELK, SQL-парсеры) | Медленная загрузка | Code-splitting по инструментам, бюджеты в CI |
| Доменное имя и бренд | Влияет на SEO, ссылки | Решить до DK-050 (открытый вопрос) |
| Название «Danylo DevKit» для open-source | Узнаваемость vs личный бренд | Оставить; About-страница рассказывает об авторе |
