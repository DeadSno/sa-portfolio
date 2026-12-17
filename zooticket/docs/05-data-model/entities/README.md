# Каталог сущностей ZooTicket

| Поле | Значение |
|------|----------|
| Статус | draft |
| Автор | Перешивалов Владислав |
| Версия | 0.1 |
| Дата | 2026-11-01 |

Каталог — точка входа в модель данных: здесь видно, какие сущности существуют,
к какому модулю относятся и как называются. Полные атрибуты, связи и ограничения —
в [логической модели данных](../logical-data-model.md).

## 1. Сущности по модулям

| Сущность | Модуль | Что описывает | Жизненный цикл |
|----------|--------|---------------|----------------|
| [`users`](../logical-data-model.md#31-users) | Identity & Access | Пользователь любой роли: посетитель, администратор, поддержка | `active → blocked → deleted` |
| [`ticket_types`](../logical-data-model.md) | Catalog & Schedule | Тип билета: взрослый, детский, семейный; цена и категория | `active → archived` |
| [`time_slots`](../logical-data-model.md#33-time_slots) | Catalog & Schedule | Слот посещения с вместимостью и счётчиком продаж | `open → sold_out → closed` |
| [`orders`](../logical-data-model.md#32-orders) | Sales & Reservations | Заказ: состав, сумма, статус | `pending → paid → refunded` |
| `order_items` | Sales & Reservations | Позиция заказа: тип билета, количество, цена на момент покупки | Неизменяема после оплаты |
| `reservations` | Sales & Reservations | Временный резерв ёмкости на 15 минут | `active → confirmed / expired` |
| [`tickets`](../logical-data-model.md#34-tickets) | Ticketing & QR | Электронный билет с QR-кодом и статусом | `issued → used / refunded` |
| [`payments`](../logical-data-model.md#35-payments) | Payments | Платёжная операция в шлюзе | `created → succeeded / failed / expired` |
| `refunds` | Payments | Возврат средств по платежу | `requested → approved → completed / rejected` |
| `notifications` | Notifications | Письмо или SMS, связанное с заказом | `queued → sent → delivered / bounced / failed` |
| `ticket_validations` | Access Control | Решение системы по конкретному сканированию QR | Неизменяемо (append-only) |
| `turnstile_events` | Access Control | Фактический проход, в том числе из офлайн-очереди | Неизменяемо (append-only) |
| `audit_log` | Admin & Support | Действия администраторов и поддержки | Неизменяемо (append-only) |
| `export_jobs` | Analytics & Reporting | Задача выгрузки отчёта | `queued → running → done / failed` |

## 2. Правила именования

| Правило | Пример |
|---------|--------|
| Таблицы — во множественном числе, `snake_case` | `ticket_types`, `time_slots` |
| Первичный ключ — `id`, тип bigint | `orders.id` |
| Внешний ключ — `<сущность>_id` | `order_id`, `ticket_type_id` |
| Внешний идентификатор контрагента — префикс `provider_` | `provider_payment_id` |
| Отображаемый номер для человека — `public_id` | `orders.public_id = ZT-004512` |
| Даты и время — `timestamptz`, суффикс `_at` | `created_at`, `used_at` |
| Только дата — `date`, суффикс `_date` | `visit_date` |
| Логические флаги — префикс `is_` / `has_` | `is_active`, `has_refund` |
| Статусы — `text` с закрытым перечнем значений | `orders.status` |

## 3. Общие соглашения по данным

- **Никаких удалений финансовых записей.** Оплаченный заказ, платёж и возврат
  не удаляются; отмена выражается статусом (soft cancel).
- **Append-only журналы.** `ticket_validations`, `turnstile_events`,
  `audit_log` только дополняются; исправление — новой записью.
- **Цена фиксируется в заказе.** `order_items.unit_price` хранит цену на момент
  покупки, поэтому изменение прайса не переписывает историю.
- **Персональные данные минимальны.** В аналитику и выгрузки попадают только
  агрегаты и обезличенные идентификаторы.
- **Идемпотентность на уровне схемы.** Уникальные индексы по
  `idempotency_key` защищают от дублей на уровне БД, а не только в коде.

## 4. Связи между сущностями

```mermaid
flowchart LR
    U["users"] --> O["orders"]
    O --> OI["order_items"]
    O --> T["tickets"]
    O --> P["payments"]
    O --> N["notifications"]
    O --> R1["reservations"]
    TS["time_slots"] --> T
    TS --> R1
    TT["ticket_types"] --> OI
    TT --> T
    T --> TV["ticket_validations"]
    T --> TE["turnstile_events"]
    T --> RF["refunds"]
    P --> RF
```

## 5. Что дальше

- [ ] Добавить физическую модель (DDL) для схемы `sales`.
- [ ] Описать миграции и стратегию версионирования схемы.
- [ ] Согласовать с командой сроки хранения персональных данных.
- [ ] Проверить индексы на реальных запросах аналитики.

## Связанные документы

- [Логическая модель данных](../logical-data-model.md)
- [Логическая ERD-модель](../erd.md)
- [SQL-скрипт и примеры запросов](../sql-examples.md)
- [Спецификация API](../../06-api/api-specification.md)
- [Глоссарий](../../00-context/glossary.md)
- [Архитектурный стиль](../../09-architecture/architecture-style.md)

## История изменений

| Версия | Дата | Автор | Что изменено |
|--------|------|-------|--------------|
| 0.1 | 2026-11-01 | Перешивалов Владислав | Добавлен раздел истории изменений (T-32) |
