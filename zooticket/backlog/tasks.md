# Бэклог задач ZooTicket

| Поле | Значение |
|------|----------|
| Статус | draft |
| Автор | Перешивалов Владислав |
| Версия | 0.1 |
| Дата | 2026-11-01 |

Бэклог ведётся по принципу «одна задача — один проверяемый результат».
Приоритет — MoSCoW, статусы: `Открыто`, `В работе`, `Готово`, `Заблокировано`.

## 1. Контекст и требования

| ID | Задача | Тип | Приоритет | Статус | Артефакт |
|----|--------|-----|-----------|--------|----------|
| T-01 | Описать обзор проекта, цели и целевую аудиторию | документация | Must | Готово | [project-overview.md](../docs/00-context/project-overview.md) |
| T-02 | Собрать и согласовать список стейкхолдеров | аналитика | Must | Готово | [stakeholders.md](../docs/00-context/stakeholders.md) |
| T-03 | Оформить глоссарий проекта и зафиксировать термины | документация | Must | Готово | [glossary.md](../docs/00-context/glossary.md) |
| T-04 | Описать роль системного аналитика в проекте | документация | Should | Готово | [analyst-role.md](../docs/00-context/analyst-role.md) |
| T-05 | Сформулировать FR-01…FR-06 по сценарию покупки | требования | Must | Готово | [functional-requirements.md](../docs/01-requirements/functional-requirements.md) |
| T-06 | Добавить FR-07 (аналитика) и FR-08 (возврат) | требования | Must | Готово | [functional-requirements.md](../docs/01-requirements/functional-requirements.md) |
| T-07 | Сформулировать NFR: доступность, отклик, нагрузка, ИБ | требования | Must | Готово | [non-functional-requirements.md](../docs/01-requirements/non-functional-requirements.md) |
| T-08 | Описать методики сбора требований | аналитика | Could | Готово | [elicitation-methods.md](../docs/01-requirements/elicitation-methods.md) |
| T-09 | Написать US-001 по выбору слота | требования | Must | Готово | [US-001](../docs/01-requirements/user-stories/US-001-select-timeslot.md) |
| T-10 | Написать US-002 по аналитике продаж | требования | Must | Готово | [US-002](../docs/01-requirements/user-stories/US-002-sales-analytics.md) |

## 2. Сценарии и процессы

| ID | Задача | Тип | Приоритет | Статус | Артефакт |
|----|--------|-----|-----------|--------|----------|
| T-11 | Описать UC-OP-01 «Покупка билета» с альтернативами | аналитика | Must | Готово | [UC-OP-01](../docs/02-use-cases/UC-OP-01-purchase-ticket.md) |
| T-12 | Описать UC-ADM-01 «Аналитика продаж» | аналитика | Should | Готово | [UC-ADM-01](../docs/02-use-cases/UC-ADM-01-view-sales-analytics.md) |
| T-13 | Смоделировать процессы P-01…P-04 в BPMN | аналитика | Should | Готово | [bpmn/README.md](../docs/03-processes/bpmn/README.md) |
| T-14 | Описать процесс возврата билета как отдельный UC | аналитика | Should | Готово | [UC-RET-01 — Возврат билета](../docs/02-use-cases/UC-RET-01-return-ticket.md) |

## 3. Данные и API

| ID | Задача | Тип | Приоритет | Статус | Артефакт |
|----|--------|-----|-----------|--------|----------|
| T-15 | Построить логическую модель данных | аналитика | Must | Готово | [logical-data-model.md](../docs/05-data-model/logical-data-model.md) |
| T-16 | Составить каталог сущностей с правилами именования | документация | Should | Готово | [entities/README.md](../docs/05-data-model/entities/README.md) |
| T-17 | Описать REST API и соглашения об ошибках | аналитика | Must | Готово | [api-specification.md](../docs/06-api/api-specification.md) |
| T-18 | Подготовить `openapi.yaml` по спецификации | разработка | Must | В работе | [openapi.yaml](../docs/06-api/openapi.yaml) — заказы, платежи, возвраты, webhook |
| T-19 | Описать физическую модель (DDL) для схемы `sales` | разработка | Should | Открыто | — |
| T-34 | Детализировать API платежей: операции, статусы, коды ошибок | аналитика | Must | Готово | [payments-api.md](../docs/06-api/payments-api.md), [openapi.yaml](../docs/06-api/openapi.yaml) |
| T-35 | Дополнить тест-кейсы сценариями API платежей (S-01…S-14) | тестирование | Should | Открыто | — |
| T-36 | Зафиксировать перечень значений `refunds.status` в модели данных | аналитика | Should | Открыто | — |
| T-37 | Дополнить `openapi.yaml` разделами каталога, билетов, контроля доступа и аналитики | аналитика | Must | Открыто | [openapi.yaml](../docs/06-api/openapi.yaml) |

## 4. Интеграции

| ID | Задача | Тип | Приоритет | Статус | Артефакт |
|----|--------|-----|-----------|--------|----------|
| T-20 | Описать интеграцию с платёжным шлюзом | аналитика | Must | Готово | [payment-gateway.md](../docs/04-integrations/payment-gateway.md) |
| T-21 | Описать интеграцию с турникетами и офлайн-режим | аналитика | Must | Готово | [turnstiles.md](../docs/04-integrations/turnstiles.md) |
| T-22 | Описать интеграцию уведомлений (e-mail/SMS) | аналитика | Must | Готово | [notifications.md](../docs/04-integrations/notifications.md) |
| T-23 | Уточнить у поставщика турникетов поддержку Ed25519 офлайн | аналитика | Must | Заблокировано | [turnstiles.md](../docs/04-integrations/turnstiles.md) |

## 5. Архитектура, прототип, тестирование

| ID | Задача | Тип | Приоритет | Статус | Артефакт |
|----|--------|-----|-----------|--------|----------|
| T-24 | Обосновать архитектурный стиль (модульный монолит) | архитектура | Must | Готово | [architecture-style.md](../docs/09-architecture/architecture-style.md) |
| T-25 | Построить UML-диаграммы: классы, состояния, активность | моделирование | Should | Готово | [diagrams/](../diagrams/README.md) |
| T-26 | Собрать кликабельный прототип (Figma + HTML) | прототип | Should | Готово | [prototype/README.md](../prototype/README.md) |
| T-27 | Написать тест-кейсы для UC-OP-01 | тестирование | Must | Готово | [test-cases](../docs/07-methodology/test-cases-uc-op-01-purchase-ticket.md) |
| T-28 | Написать тест-кейсы для UC-ADM-01 | тестирование | Should | Готово | [test-cases-uc-adm-01-view-sales-analytics.md](../docs/07-methodology/test-cases-uc-adm-01-view-sales-analytics.md) |
| T-29 | Согласовать KPI и способ измерения | аналитика | Should | Готово | [kpi.md](../docs/08-kpi/kpi.md) |
| T-30 | Провести ревью требований со стейкхолдерами | процесс | Must | Открыто | — |

## 6. Технический долг документации

| ID | Задача | Приоритет | Статус |
|----|--------|-----------|--------|
| T-31 | Проверять ссылки между документами перед коммитом | Should | Открыто |
| T-32 | Добавить в каждый документ версию и историю изменений | Could | Открыто |
| T-33 | Автоматизировать проверку ссылок (скрипт в CI): [check_docs.py](../../scripts/check_docs.py) + [workflow](../../.github/workflows/docs-check.yml) | Could | Готово |

## 7. Правила работы с бэклогом

1. Задача без артефакта в столбце «Артефакт» считается незавершённой.
2. Перевод в «Готово» — только после проверки документа вторым человеком
   или самопроверки по чек-листу качества.
3. Заблокированные задачи содержат в описании, от кого ждём ответ.
4. Раз в неделю бэклог пересматривается: приоритеты, дубли, устаревшие задачи.
