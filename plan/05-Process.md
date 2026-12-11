# Danylo DevKit — Процесс разработки

## 1. Шкала Story Points

Оценка — сложность + объём + неопределённость, не часы. Разрешены только **3, 5, 8, 13**.

| SP | Ориентир | Пример |
|---:|---|---|
| **3** | Понятная задача, 1–2 файла логики, известное решение | Docs + e2e для инструмента, страница 404, spike с ADR |
| **5** | Небольшая фича с тестами, мало неизвестных | Base64 tool целиком, Zod-эмиттер, Cloudflare deploy |
| **8** | Значимая фича, несколько компонентов или нетривиальный алгоритм | JSON Diff core, CodeMirror-пакет, Cron core |
| **13** | Сложная фича с высоким риском; разбивать при первой возможности | Server-side replay с SSRF-защитой |

Правила:

- Тикет > 13 SP **не берётся в спринт** — сначала разбить.
- При высокой неопределённости — отдельный spike на 3 SP с результатом в виде ADR.
- Ориентир для одного разработчика при 20+ ч/неделю: ~1 SP ≈ 1,5–2 часа фокусной работы (только для калибровки, не для отчётности).

---

## 2. Definition of Ready (тикет можно брать в спринт)

- [ ] Есть описание и acceptance criteria.
- [ ] Оценка 3–13 SP.
- [ ] Зависимости выполнены или запланированы раньше в этом же спринте.
- [ ] Понятно, какие тесты нужны.
- [ ] Для UI — понятен layout (каркас инструмента или эскиз).

## 3. Definition of Done

**Для любого тикета**

- [ ] Все acceptance criteria выполнены.
- [ ] Lint, typecheck, unit, e2e зелёные в CI.
- [ ] Код прошёл self-review по чек-листу PR.
- [ ] Нет новых предупреждений axe (serious/critical).
- [ ] Изменения задокументированы (MDX / ADR / CHANGELOG через changeset).

**Дополнительно для инструмента**

- [ ] Логика в `packages/tools-*`, покрытие ≥ 80 %, edge cases и invalid input покрыты.
- [ ] Тяжёлые операции — в worker, есть бенчмарк.
- [ ] Документация 11 разделов, проходит template lint.
- [ ] E2E: основной сценарий, ошибка ввода, mobile viewport.
- [ ] Privacy guard зелёный (`runsOn: 'client'`).
- [ ] Манифест заполнен: теги, keywords, related, статус `beta`.
- [ ] Проверено в light/dark и на 360 px.

**Дополнительно для backend**

- [ ] Feature-тесты без моков против PostgreSQL/Redis.
- [ ] Rate limit и лимиты размера покрыты тестами.
- [ ] OpenAPI обновлён.
- [ ] Пользовательские данные не попадают в логи.

---

## 4. Workflow в GitHub

### 4.1. Доска GitHub Projects

`Backlog` → `Ready` → `In progress` (WIP ≤ 2) → `In review` → `Done`

Поля проекта: `Story Points` (number), `Sprint` (iteration, 2 недели), `Release` (single select R1–R8), `Epic` (single select).

### 4.2. Milestones и метки

- Milestone = релиз (`v0.5 Public Beta`, `v1.0 MVP Launch`, …).
- Метки: `tool`, `frontend`, `backend`, `infra`, `ci`, `docs`, `testing`, `security`, `privacy`, `a11y`, `performance`, `seo`, `i18n`, `design`, `dx`, `open-source`, `spike`, предметные (`json`, `http`, `database`, `devops`, `webhooks`, `utility`), `sp:3|5|8|13`, `good first issue`.

### 4.3. Ветки и коммиты

- Trunk-based: короткие ветки `feat/DK-100-json-formatter-core`, `fix/DK-…`.
- Conventional Commits: `feat(json-formatter): add key sorting (DK-100)`.
- Squash merge; PR ссылается на тикет (`Closes #…`).
- Один тикет = один PR (крупные 8/13 — допускается 2–3 PR).

### 4.4. Ритм спринта (solo)

| Когда | Что | Длительность |
|---|---|---|
| День 1 | Планирование: выбрать тикеты под velocity, проверить DoR | 30–45 мин |
| Ежедневно | Короткая заметка в issue / журнале: сделано, дальше, блокеры | 5 мин |
| Последний день | Демо самому себе на preview, обзор метрик (Lighthouse, бандлы), ретро (3 пункта) | 1 ч |
| Каждые 2 спринта | Пересчёт velocity и дат релизов в `03-Roadmap.md` | 30 мин |

---

## 5. Импорт бэклога в GitHub

Файл `backlog.csv` содержит все тикеты (title, body в Markdown с чек-листом acceptance criteria, labels, milestone, SP, зависимости). Пример импорта через `gh`:

```bash
# Предварительно: создать milestones с именами из колонки "milestone"
# и метки из .github/labels.yml
python3 - <<'PY'
import csv, subprocess
for r in csv.DictReader(open("backlog.csv")):
    args = ["gh", "issue", "create",
            "--title", r["title"],
            "--body", r["body"] + f"\n\n**Epic:** {r['epic']} · {r['epic_name']}\n**SP:** {r['story_points']}\n**Depends on:** {r['depends_on'] or '—'}",
            "--milestone", r["milestone"]]
    for l in r["labels"].split(";"):
        args += ["--label", l]
    subprocess.run(args, check=True)
PY
```

Story Points и Sprint затем выставляются в GitHub Projects (массово через `gh project item-edit` или вручную).

---

## 6. Чек-лист PR

- [ ] Ссылка на тикет, скриншот / GIF для UI.
- [ ] Acceptance criteria отмечены.
- [ ] Тесты добавлены/обновлены.
- [ ] Нет `console.log`, отладочного кода, секретов.
- [ ] Новые зависимости обоснованы (размер, лицензия, поддержка).
- [ ] Changeset добавлен для пользовательских изменений.
