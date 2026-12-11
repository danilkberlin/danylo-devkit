# Danylo DevKit — план проекта

Набор документов для старта реализации. Тексты — на русском, тикеты — на английском (готовы для GitHub Issues).

| Файл | Содержание |
|---|---|
| [01-PRD.md](01-PRD.md) | Видение, аудитория, метрики, каталог 22 инструментов, функциональные и нефункциональные требования, модель приватности, исправления исходной концепции |
| [02-Architecture.md](02-Architecture.md) | ADR, схема системы, структура monorepo, контракт инструмента, API и модель данных Laravel, безопасность, CI/CD, стратегия тестирования |
| [03-Roadmap.md](03-Roadmap.md) | 8 релизов, вехи, порядок работ, план на 31 спринт, риски |
| [04-Backlog.md](04-Backlog.md) | 139 тикетов (3–13 SP) с acceptance criteria и зависимостями |
| [05-Process.md](05-Process.md) | Шкала SP, Definition of Ready / Done, workflow в GitHub, импорт бэклога |
| [backlog.csv](backlog.csv) | Тот же бэклог в CSV для импорта |

## Ключевые решения (по итогам уточнений)

- **MVP — только клиентские инструменты**; Laravel backend появляется в R6 вместе с Webhook Inspector.
- **Monorepo:** `apps/web` (Next.js, static export) + `apps/api` (Laravel API) + `packages/*` с логикой инструментов.
- **Хостинг:** Cloudflare Pages + Hetzner VPS (Docker) за Cloudflare.
- **Документация:** MDX внутри Next.js; i18n-инфраструктура сразу, EN в MVP, DE в R8.
- **Редактор и тесты:** CodeMirror 6, Vitest, Playwright, PHPUnit без моков.
- **Темп:** один разработчик, 20+ ч/неделю, спринты по 2 недели, ~28 SP.

## Сводка

| | |
|---|---|
| Тикеты | 139 |
| Story Points | 782 |
| Public Beta (v0.5) | ~18-я неделя |
| MVP Launch (v1.0) | ~26-я неделя |
| Webhook Inspector (v2.0) | ~52-я неделя |
| Полный объём (v2.2) | ~62-я неделя |
