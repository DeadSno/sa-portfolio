# Диаграммы ZooTicket

| Поле | Значение |
|------|----------|
| Статус | draft |
| Автор | Перешивалов Владислав |
| Версия | 0.1 |
| Дата | 2026-11-01 |

Индекс моделей проекта. Сами файлы с диаграммами лежат в корне репозитория,
в каталоге [`diagrams/`](../../diagrams/), чтобы их было видно из корня
портфолио и они не дублировались.

## 1. Доступные диаграммы

| Диаграмма | Нотация | Что показывает | Файл |
|-----------|---------|----------------|------|
| Ядро ZooTicket | UML 2.5 Class | Сущности домена, их атрибуты и связи: пользователи, заказ, билет, слот, оплата, турникет | [class-zooticket-core.md](../../diagrams/class-zooticket-core.md) |
| ERD ZooTicket | ER, Crow's Foot | Логическая модель: сущности, атрибуты, логические типы, связи 1:M и M:M | [erd-zooticket.md](../../diagrams/erd-zooticket.md) · [SVG](../../diagrams/erd-zooticket.svg) |
| Жизненный цикл билета | UML State Machine | Статусы билета и переходы: выпущен, использован, возвращён, аннулирован | [state-ticket-lifecycle.md](../../diagrams/state-ticket-lifecycle.md) |
| Возврат билета онлайн | UML Activity | Поток возврата: проверка срока, заявка, решение поддержки, возврат средств | [activity-online-ticket-return.md](../../diagrams/activity-online-ticket-return.md) |
| Варианты использования | UML Use Case | Акторы и существующие UC: посетитель — покупка (UC-OP-01), администратор — аналитика (UC-ADM-01) | [use-case-zooticket.md](../../diagrams/use-case-zooticket.md) |
| Развёртывание | UML Deployment | Контейнеры и узлы: SPA, Gateway, Core 2+, PostgreSQL, Redis, брокер, воркеры, витрина | [deployment-zooticket.md](../../diagrams/deployment-zooticket.md) |
| Аналитика продаж (UC-ADM-01) | UML Sequence | Запрос агрегатов, валидация периода, альтернативы 3а/5а/4б, выгрузка и аудит | [sequence-analytics.md](../../diagrams/sequence-analytics.md) |
| Процессы P-01 и P-03 | BPMN 2.0 | Покупка и возврат билета: пулы, дорожки, шлюзы, исключения | [P-01-ticket-purchase.bpmn](../docs/03-processes/bpmn/P-01-ticket-purchase.bpmn) · [P-03-ticket-refund.bpmn](../docs/03-processes/bpmn/P-03-ticket-refund.bpmn) |

## 2. Диаграммы внутри документов

Часть моделей живёт прямо в документах, рядом с текстом, который они поясняют:

| Модель | Где | Формат |
|--------|-----|--------|
| ER-модель данных | [Логическая модель](../docs/05-data-model/logical-data-model.md) | Mermaid `erDiagram` |
| Статусы заказа | [Логическая модель](../docs/05-data-model/logical-data-model.md) | Mermaid `stateDiagram-v2` |
| Контейнеры системы | [Архитектурный стиль](../docs/09-architecture/architecture-style.md) | Mermaid `flowchart` |
| Процессы P-01…P-04 | [BPMN](../docs/03-processes/bpmn/README.md) | Mermaid `flowchart` + BPMN 2.0 |
| Поток платежа | [Платёжный шлюз](../docs/04-integrations/payment-gateway.md) | Mermaid `sequenceDiagram` |
| Поток прохода | [Турникеты](../docs/04-integrations/turnstiles.md) | Mermaid `sequenceDiagram` |

## 3. Конвенции

| Правило | Значение |
|---------|----------|
| Именование файла | `<нотация>-<объект>.md`, например `class-zooticket-core.md` |
| Формат | PlantUML — основной артефакт, Mermaid — предпросмотр на GitHub |
| Оформление | Каждый файл начинается с таблицы метаданных (статус, автор, версия, дата, нотация) |
| Термины | Строго по [глоссарию](../docs/00-context/glossary.md) |
| Обновление | Меняется модель — обновляются и диаграмма, и связанный текст |

## 4. Что планируется добавить

- [x] Диаграмма последовательности для UC-ADM-01 (запрос аналитики) — [sequence-analytics.md](../../diagrams/sequence-analytics.md).
- [x] Диаграмма развёртывания (контейнеры, Redis, брокер, воркеры) — [deployment-zooticket.md](../../diagrams/deployment-zooticket.md).
- [x] BPMN-исходники (`.bpmn`) для P-01 и P-03 в отдельном файле — [P-01-ticket-purchase.bpmn](../docs/03-processes/bpmn/P-01-ticket-purchase.bpmn), [P-03-ticket-refund.bpmn](../docs/03-processes/bpmn/P-03-ticket-refund.bpmn).

## Связанные документы

- [Архитектурный стиль](../docs/09-architecture/architecture-style.md)
- [Логическая модель данных](../docs/05-data-model/logical-data-model.md)
- [BPMN-процессы](../docs/03-processes/bpmn/README.md)
- [Прототип](../prototype/README.md)
