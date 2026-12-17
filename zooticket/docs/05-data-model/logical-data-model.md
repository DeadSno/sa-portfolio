# Логическая модель данных ZooTicket

| Поле | Значение |
|------|----------|
| Статус | draft |
| Автор | Перешивалов Владислав |
| Версия | 0.2 |
| Дата | 2026-12-17 |
| Нотация | ER (сущность — связь), логический уровень |
| Связанные требования | FR-01…FR-08, NFR-03, NFR-05 |

Модель логическая: она фиксирует сущности, атрибуты и связи, но не привязывается
к конкретной СУБД. Физическая реализация — PostgreSQL со схемой на модуль
(`identity`, `catalog`, `sales`, `payments`, `ticketing`, `access`, `notify`,
`analytics`). Межмодульное чтение — только через API модуля или события.

## 1. Обзор сущностей

| Сущность | Модуль | Назначение |
|----------|--------|------------|
| `users` | Identity & Access | Все пользователи: посетители, администраторы, поддержка |
| `ticket_types` | Catalog & Schedule | Типы билетов и цены |
| `time_slots` | Catalog & Schedule | Слоты посещения и вместимость |
| `orders` | Sales & Reservations | Заказы |
| `order_items` | Sales & Reservations | Позиции заказа: тип билета × количество × цена |
| `reservations` | Sales & Reservations | Временные резервы ёмкости |
| `tickets` | Ticketing & QR | Выпущенные билеты с QR-кодом |
| `payments` | Payments | Платёжные операции |
| `refunds` | Payments | Возвраты средств |
| `notifications` | Notifications | Отправленные и запланированные уведомления |
| `ticket_validations` | Access Control | Решения по QR на турникете |
| `turnstile_events` | Access Control | Фактические события прохода от оборудования |
| `audit_log` | Admin & Support | Журнал действий администраторов и поддержки |
| `export_jobs` | Analytics & Reporting | Задачи выгрузки отчётов |

## 2. ER-диаграмма

```mermaid
erDiagram
    USERS ||--o{ ORDERS : "создаёт"
    USERS {
        bigint id PK
        text email UK
        text password_hash
        text role
        text status
        timestamptz created_at
    }
    ORDERS ||--|{ ORDER_ITEMS : "содержит"
    ORDERS ||--o{ TICKETS : "порождает"
    ORDERS ||--o{ PAYMENTS : "оплачивается"
    ORDERS ||--o{ RESERVATIONS : "резервирует"
    ORDERS ||--o{ NOTIFICATIONS : "уведомляет о"
    TIME_SLOTS ||--o{ TICKETS : "привязан к"
    TIME_SLOTS ||--o{ RESERVATIONS : "резервируется в"
    TICKET_TYPES ||--o{ ORDER_ITEMS : "выбран в"
    TICKET_TYPES ||--o{ TICKETS : "тип билета"
    TICKETS ||--o{ TICKET_VALIDATIONS : "проверяется"
    TICKETS ||--o{ REFUNDS : "возвращается"
    PAYMENTS ||--o{ REFUNDS : "возврат по"
    TURNSTILE_EVENTS }o--|| TICKETS : "фиксирует проход"

    TICKET_TYPES {
        bigint id PK
        text code UK
        text name
        numeric price
        text category
        boolean active
    }
    TIME_SLOTS {
        bigint id PK
        date visit_date
        time start_time
        time end_time
        int capacity
        int booked
        text status
    }
    ORDER_ITEMS {
        bigint id PK
        bigint order_id FK
        bigint ticket_type_id FK
        int quantity
        numeric unit_price
    }
    RESERVATIONS {
        bigint id PK
        bigint slot_id FK
        bigint order_id FK
        int quantity
        timestamptz expires_at
        text state
    }
    TICKETS {
        bigint id PK
        bigint order_id FK
        bigint slot_id FK
        bigint ticket_type_id FK
        text qr_code UK
        text status
        timestamptz issued_at
        timestamptz used_at
    }
    PAYMENTS {
        bigint id PK
        bigint order_id FK
        text provider
        text provider_payment_id UK
        numeric amount
        text currency
        text method
        text status
        text idempotency_key UK
    }
    REFUNDS {
        bigint id PK
        bigint payment_id FK
        bigint ticket_id FK
        numeric amount
        text reason
        text status
        bigint requested_by FK
        timestamptz requested_at
        timestamptz decided_at
        text provider_refund_id UK
        text comment
    }
    NOTIFICATIONS {
        bigint id PK
        bigint order_id FK
        text channel
        text template
        text recipient
        text status
        int attempts
        text idempotency_key UK
    }
    TICKET_VALIDATIONS {
        bigint id PK
        bigint ticket_id FK
        text turnstile_id
        timestamptz scanned_at
        text decision
        text reason
    }
    TURNSTILE_EVENTS {
        bigint id PK
        text turnstile_id
        bigint ticket_id FK
        timestamptz occurred_at
        boolean offline
    }
    AUDIT_LOG {
        bigint id PK
        bigint actor_id FK
        text action
        text entity
        bigint entity_id
        timestamptz at
    }
    EXPORT_JOBS {
        bigint id PK
        bigint admin_id FK
        date period_from
        date period_to
        text format
        text status
        text file_url
    }
```

## 3. Описание ключевых сущностей

### 3.1. `users`

| Атрибут | Тип | Обязателен | Описание |
|---------|-----|------------|----------|
| `id` | bigint | да | PK |
| `email` | text | да | Уникальный, используется для входа и отправки билетов |
| `password_hash` | text | да | Хеш (Argon2id), сам пароль не хранится |
| `role` | text | да | `visitor`, `admin`, `support` |
| `status` | text | да | `active`, `blocked`, `deleted` |
| `marketing_opt_in` | boolean | да | Согласие на маркетинговые сообщения |
| `created_at` | timestamptz | да | Дата регистрации |

Гостевая покупка допускается: заказ создаётся с `visitor_id = null`,
а связь с покупателем обеспечивается e-mail в заказе.

### 3.2. `orders`

| Атрибут | Тип | Обязателен | Описание |
|---------|-----|------------|----------|
| `id` | bigint | да | PK |
| `public_id` | text | да | Отображаемый номер вида `ZT-004512`, уникален |
| `visitor_id` | bigint | нет | FK → `users`; null для гостевой покупки |
| `email` | text | да | Куда отправить билет |
| `status` | text | да | `pending`, `paid`, `partially_refunded`, `canceled`, `refunded`, `expired` |
| `total_amount` | numeric(12,2) | да | Сумма заказа |
| `currency` | char(3) | да | По умолчанию `RUB` |
| `reservation_expires_at` | timestamptz | нет | Конец временного резерва |
| `created_at` | timestamptz | да | Дата создания |

### 3.3. `time_slots`

| Атрибут | Тип | Обязателен | Описание |
|---------|-----|------------|----------|
| `id` | bigint | да | PK |
| `visit_date` | date | да | Дата посещения |
| `start_time` / `end_time` | time | да | Границы слота |
| `capacity` | int | да | Максимум билетов на слот |
| `booked` | int | да | Продано + зарезервировано |
| `status` | text | да | `open`, `closed`, `sold_out` |

Инвариант: `booked <= capacity`. Достигается атомарным
`UPDATE ... WHERE booked + :n <= capacity`.

### 3.4. `tickets`

| Атрибут | Тип | Обязателен | Описание |
|---------|-----|------------|----------|
| `id` | bigint | да | PK |
| `order_id` | bigint | да | FK → `orders` |
| `slot_id` | bigint | да | FK → `time_slots` |
| `ticket_type_id` | bigint | да | FK → `ticket_types` |
| `qr_code` | text | да | Подписанное значение, уникальный индекс |
| `status` | text | да | `issued`, `used`, `refunded`, `canceled` |
| `issued_at` | timestamptz | да | Момент выпуска |
| `used_at` | timestamptz | нет | Момент прохода |

### 3.5. `payments`

| Атрибут | Тип | Обязателен | Описание |
|---------|-----|------------|----------|
| `id` | bigint | да | PK |
| `order_id` | bigint | да | FK → `orders` |
| `provider` | text | да | Идентификатор шлюза |
| `provider_payment_id` | text | да | Идентификатор в шлюзе, уникален |
| `amount`, `currency` | numeric(12,2), char(3) | да | Сумма и валюта |
| `method` | text | да | `card`, `apple_pay`; `sbp` зарезервирован, в API не включён |
| `status` | text | да | `created`, `succeeded`, `failed`, `refunded`, `expired` |
| `idempotency_key` | text | да | Уникальный ключ повторяемости |

### 3.6. `refunds`

| Атрибут | Тип | Обязателен | Описание |
|---------|-----|------------|----------|
| `id` | bigint | да | PK |
| `payment_id` | bigint | да | FK → `payments` |
| `ticket_id` | bigint | да | FK → `tickets` |
| `amount` | numeric(12,2) | да | Сумма возврата, больше нуля и не больше суммы платежа (раздел 5) |
| `reason` | text | да | `visitor_request`, `slot_canceled`, `duplicate_payment`, `payment_after_expiry` |
| `status` | text | да | `requested`, `approved`, `rejected`, `processing`, `succeeded`, `failed` (расшифровка — раздел 4) |
| `requested_by` | bigint | нет | FK → `users`; null для гостя |
| `requested_at` | timestamptz | да | Время создания заявки |
| `decided_at` | timestamptz | нет | Время решения поддержки |
| `provider_refund_id` | text | нет | Идентификатор возврата в шлюзе, уникален |
| `comment` | text | нет | Комментарий поддержки, в том числе причина отклонения |

Перечень значений `refunds.status` зафиксирован здесь и синхронизирован
с [payments-api](../06-api/payments-api.md) (§3.2) и [ERD](erd.md) (§3.9).
В API заявка может охватывать несколько билетов (`ticketIds`), в модели
каждая запись относится к одному билету; нужна ли ассоциативная сущность
`refund_items` — открытый вопрос ERD.

## 4. Статусные модели

```mermaid
stateDiagram-v2
    [*] --> pending: заказ создан
    pending --> paid: платёж подтверждён
    pending --> expired: истёк резерв (15 мин)
    pending --> canceled: отмена посетителем
    paid --> refunded: возврат подтверждён
    paid --> partially_refunded: возвращена часть билетов
    expired --> [*]
    canceled --> [*]
    refunded --> [*]
```

Статус билета: `issued → used` (при проходе) либо `issued → refunded`
(при возврате). Переход «назад» запрещён: из `used` в `issued` билет не
возвращается, при необходимости выпускается новый.

Статус возврата (`refunds.status`, §3.6):

```mermaid
stateDiagram-v2
    [*] --> requested: POST /refunds
    requested --> approved: approve
    requested --> rejected: reject с комментарием
    approved --> processing: запрос в шлюз
    processing --> succeeded: webhook refund.completed
    processing --> failed: webhook refund.failed
    failed --> processing: повтор по решению поддержки
    rejected --> [*]
    succeeded --> [*]
```

`succeeded` и `rejected` — терминальные; из `failed` возврат возможен
только повторным решением поддержки.

## 5. Целостность и ограничения

| Ограничение | Тип | Назначение |
|-------------|-----|------------|
| `users.email` | UNIQUE | Один аккаунт на e-mail |
| `tickets.qr_code` | UNIQUE | Нельзя выпустить дубль билета |
| `payments.idempotency_key` | UNIQUE | Защита от двойного списания |
| `payments.provider_payment_id` | UNIQUE | Один платёж шлюза — одна запись |
| `notifications.idempotency_key` | UNIQUE | Одно событие — одно письмо |
| `booked <= capacity` | CHECK + логика UPDATE | Нет перепродажи ёмкости |
| `total_amount >= 0` | CHECK | Нет отрицательных заказов |
| FK `order_id` → `orders` | ON DELETE RESTRICT | Оплаченный заказ нельзя удалить |
| `refunds.amount <= payments.amount` | CHECK | Нельзя вернуть больше, чем заплатили |
| `refunds.status` | CHECK | Только значения §3.6: requested, approved, rejected, processing, succeeded, failed |

## 6. Индексы

| Таблица | Индекс | Зачем |
|---------|--------|-------|
| `orders` | `(visitor_id, created_at desc)` | История покупок в личном кабинете |
| `orders` | `(status, reservation_expires_at)` | Поиск истёкших резервов воркером |
| `time_slots` | `(visit_date, start_time)` | Выдача расписания и слотов |
| `tickets` | `(slot_id, status)` | Проверка ёмкости и статистика |
| `tickets` | `(order_id)` | Все билеты заказа |
| `payments` | `(status, created_at)` | Сверка со шлюзом за сутки |
| `ticket_validations` | `(turnstile_id, scanned_at desc)` | Разбор инцидентов на входе |
| `notifications` | `(status, attempts)` | Поиск писем для повтора и DLQ |

## 7. Хранение и сроки

| Данные | Срок хранения | Основание |
|--------|---------------|-----------|
| Заказы, билеты, платежи | 5 лет | Требования к бухгалтерскому и налоговому учёту |
| Уведомления | 1 год | Разбор жалоб |
| Журнал валидаций и проходов | 1 год | Разбор инцидентов, споры |
| Журнал аудита администраторов | 3 года | Требования ИБ (NFR-05) |
| Персональные данные после удаления аккаунта | Анонимизируются | Минимизация ПДн |

Персональные данные в аналитическую витрину не попадают: там только агрегаты
и обезличенные идентификаторы.

## 8. Открытые вопросы

| Вопрос | Кому | Статус |
|--------|------|--------|
| Нужна ли отдельная сущность «семейный билет» с составом участников? | Product Owner | Открыт |
| Хранить ли историю изменения цен на типы билетов? | Администрация | Открыт |
| Нужна ли поддержка нескольких зоопарков (мультитенантность)? | Администрация | Вне текущего объёма |

## Связанные документы

- [Логическая ERD-модель](erd.md)
- [Физическая модель (DDL)](physical-model.md)
- [Каталог сущностей](entities/README.md)
- [Спецификация API](../06-api/api-specification.md)
- [Интеграция: платёжный шлюз](../04-integrations/payment-gateway.md)
- [Интеграция: турникеты](../04-integrations/turnstiles.md)
- [Архитектурный стиль](../09-architecture/architecture-style.md)

## История изменений

| Версия | Дата | Автор | Что изменено |
|--------|------|-------|--------------|
| 0.1 | 2026-11-01 | Перешивалов Владислав | Первоначальная версия документа |
| 0.2 | 2026-12-17 | Перешивалов Владислав | Добавлен раздел истории изменений (T-32) |
