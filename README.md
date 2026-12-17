# sa-portfolio — портфолио системного аналитика

Портфолио системного аналитика: учебный проект **ZooTicket** — веб-система онлайн-покупки
билетов в зоопарк.

Проект демонстрирует полный аналитический цикл: от контекста и стейкхолдеров до требований,
use case'ов, модели данных, API-спецификации, архитектурного стиля, прототипа и тест-кейсов.

## Об авторе

Привет! Меня зовут Владислав, я учусь на системного аналитика.

Изучаю всё по профессии: как собирать требования, моделировать процессы и данные,
проектировать API, думать об архитектуре и писать тесты. Теорию сразу проверяю на практике.

Как раз для этого и сделан ZooTicket — мой учебный проект, который я веду с нуля:
требования, сценарии, модель данных, API, интеграции и тест-кейсы. Стараюсь доводить
каждую деталь до ума, чтобы документы были связаны между собой и ничего не приходилось
додумывать на ходу.

Честно скажу: ZooTicket сейчас временно на паузе — пока нет времени. Основной мой проект —
[agent-steward](https://github.com/DeadSno/agent-steward): локальный фреймворк оркестрации
агентов для OpenCode (расписание задач, DAG-процессы, проверки качества; MCP-сервер, CLI
и дашборд). Именно на нём я сейчас сосредоточен, а ZooTicket ждёт своего часа.

Работаю много. Учусь, изучаю, собираю — и так по кругу.
## Быстрый старт

| Хочу посмотреть | Куда идти |
|---|---|
| Что за система и зачем | [Обзор проекта](zooticket/docs/00-context/project-overview.md) |
| Кто заказчик и пользователи | [Стейкхолдеры](zooticket/docs/00-context/stakeholders.md) |
| Что система должна делать | [Функциональные требования](zooticket/docs/01-requirements/functional-requirements.md) |
| Как выглядит основной сценарий | [UC-OP-01 — Покупка билета](zooticket/docs/02-use-cases/UC-OP-01-purchase-ticket.md) |
| Как устроена система | [Архитектурный стиль](zooticket/docs/09-architecture/architecture-style.md) |
| Кликабельный прототип | [Прототип (Figma + HTML)](zooticket/prototype/README.md) |
| Как проверяли | [Тест-кейсы UC-OP-01](zooticket/docs/07-methodology/test-cases-uc-op-01-purchase-ticket.md) |
| Что осталось сделать | [Бэклог задач](zooticket/backlog/tasks.md) |
| Правила для агентов | [AGENTS.md](AGENTS.md) |

## Связанные репозитории

| Репозиторий | Что внутри |
|---|---|
| [agent-steward](https://github.com/DeadSno/agent-steward) | Основной проект: local-first оркестрация агентов для OpenCode — расписание, DAG-процессы, quality gates; MCP-сервер и CLI |
| [system-analysis-theory](https://github.com/DeadSno/system-analysis-theory) | 15 конспектов, карта обучения, план подготовки, справочник SA, вопросы к интервью |
| [interwiew-copilot](https://github.com/DeadSno/interwiew-copilot) | инструмент подсказок по звуку созвона и локальный поиск по конспектам |

agent-steward — основной проект; это портфолио — учебная практическая часть, теория ведётся отдельно.

## Структура репозитория

```
.
├── zooticket/
│   ├── docs/                     # Основная аналитическая документация
│   │   ├── 00-context/           # Обзор, стейкхолдеры, роль аналитика, глоссарий
│   │   ├── 01-requirements/      # FR, NFR, методики сбора, user stories
│   │   ├── 02-use-cases/         # Сценарии использования
│   │   ├── 03-processes/bpmn/    # Процессные модели
│   │   ├── 04-integrations/      # Платёжный шлюз, турникеты, уведомления
│   │   ├── 05-data-model/        # Логическая модель данных и сущности
│   │   ├── 06-api/               # Спецификация API
│   │   ├── 07-methodology/       # Жизненный цикл проекта, тест-кейсы
│   │   ├── 08-kpi/               # Метрики продукта
│   │   └── 09-architecture/      # Архитектурный стиль
│   ├── templates/                # Шаблоны документов (требование, UC, US, интеграция)
│   ├── backlog/tasks.md          # Бэклог задач
│   ├── diagrams/                 # Схемы уровня проекта
│   └── prototype/                # Figma-плагин, HTML-версия, отчёт по прототипу
├── diagrams/                     # UML-диаграммы (классы, состояния, активность)
├── .agents/skills/               # Навыки: UML, QA, требования, Figma
├── AGENTS.md                     # Правила для ИИ-агентов
└── opencode.json                 # Конфигурация MCP-серверов
```

## Документация по разделам

### Контекст (00)
- [Обзор проекта](zooticket/docs/00-context/project-overview.md)
- [Стейкхолдеры](zooticket/docs/00-context/stakeholders.md)
- [Роль системного аналитика](zooticket/docs/00-context/analyst-role.md)
- [Глоссарий проекта](zooticket/docs/00-context/glossary.md)

### Требования (01)
- [Функциональные требования (FR)](zooticket/docs/01-requirements/functional-requirements.md)
- [Нефункциональные требования (NFR)](zooticket/docs/01-requirements/non-functional-requirements.md)
- [Методики сбора требований](zooticket/docs/01-requirements/elicitation-methods.md)
- [US-001 — Выбор временного слота](zooticket/docs/01-requirements/user-stories/US-001-select-timeslot.md)
- [US-002 — Аналитика продаж для администратора](zooticket/docs/01-requirements/user-stories/US-002-sales-analytics.md)

### Сценарии и процессы (02–03)
- [UC-OP-01 — Покупка билета](zooticket/docs/02-use-cases/UC-OP-01-purchase-ticket.md)
- [UC-ADM-01 — Аналитика продаж](zooticket/docs/02-use-cases/UC-ADM-01-view-sales-analytics.md)
- [BPMN-процессы P-01…P-04](zooticket/docs/03-processes/bpmn/README.md)

### Интеграции (04)
- [Платёжный шлюз](zooticket/docs/04-integrations/payment-gateway.md)
- [Турникеты](zooticket/docs/04-integrations/turnstiles.md)
- [Уведомления (e-mail и SMS)](zooticket/docs/04-integrations/notifications.md)

### Данные и API (05–06)
- [Логическая модель данных](zooticket/docs/05-data-model/logical-data-model.md)
- [Каталог сущностей](zooticket/docs/05-data-model/entities/README.md)
- [Спецификация API](zooticket/docs/06-api/api-specification.md)

### Методология и метрики (07–08)
- [Жизненный цикл проекта](zooticket/docs/07-methodology/project-lifecycle.md)
- [Тест-кейсы: UC-OP-01](zooticket/docs/07-methodology/test-cases-uc-op-01-purchase-ticket.md)
- [KPI проекта](zooticket/docs/08-kpi/kpi.md)

### Архитектура (09)
- [Архитектурный стиль](zooticket/docs/09-architecture/architecture-style.md)

## Диаграммы

| Диаграмма | Файл |
|---|---|
| Классы ядра ZooTicket | [class-zooticket-core.md](diagrams/class-zooticket-core.md) |
| Жизненный цикл билета (состояния) | [state-ticket-lifecycle.md](diagrams/state-ticket-lifecycle.md) |
| Возврат билета онлайн (активность) | [activity-online-ticket-return.md](diagrams/activity-online-ticket-return.md) |

## Прототип

Прототип собран двумя способами: как development-плагин для Figma и как автономная
HTML-страница, которую можно открыть без установки чего-либо.

- [Описание прототипа](zooticket/prototype/README.md)
- [Отчёт о сборке прототипа](zooticket/prototype/REPORT.md)
- HTML-версия: `zooticket/prototype/index.html`
- Плагин для Figma: `zooticket/prototype/figma-plugin/`

## Автор

Перешивалов Владислав — системный аналитик (учебный проект, 2026).
