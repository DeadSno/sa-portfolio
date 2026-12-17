# Физическая модель данных ZooTicket (DDL)

| Поле | Значение |
|------|----------|
| Статус | draft |
| Автор | Перешивалов Владислав |
| Версия | 0.1 |
| Дата | 2026-12-17 |
| СУБД | PostgreSQL 13+ |
| Связанные требования | FR-01…FR-08, NFR-03, NFR-05 |

Документ фиксирует физическую реализацию [логической модели](logical-data-model.md):
PostgreSQL 13+, отдельная схема на модуль. Общие соглашения DDL:

- первичный ключ — `BIGINT GENERATED ALWAYS AS IDENTITY`;
- деньги — `NUMERIC(12,2)`, время — `TIMESTAMPTZ`, валюта — `CHAR(3)`;
- статусы — `TEXT` с `CHECK` по перечням логической модели (§3–§4);
- внешние ключи — `ON DELETE RESTRICT`: оплаченный заказ и связанные
  записи нельзя удалить молча;
- `NOT NULL` — по обязательности атрибутов логической модели.

Учебный [демо-SQL](zooticket-demo.sql) эту модель не заменяет: он
показывает отдельные запросы на своей схеме.

## 1. Соответствие модулей и схем

| Схема | Модуль | Таблицы |
|-------|--------|---------|
| `identity` | Identity & Access | `users`, `audit_log` |
| `catalog` | Catalog & Schedule | `ticket_types`, `time_slots` |
| `sales` | Sales & Reservations | `orders`, `order_items`, `reservations` |
| `payments` | Payments | `payments`, `refunds` |
| `ticketing` | Ticketing & QR | `tickets` |
| `access` | Access Control | `ticket_validations`, `turnstile_events` |
| `notify` | Notifications | `notifications` |
| `analytics` | Analytics & Reporting | `export_jobs` |

`audit_log` в логической модели относится к модулю Admin & Support без
выделенной схемы; здесь она размещена в `identity` рядом с акторами
(`actor_id` — сотрудник). FK между схемами обеспечивают только ссылочную
целостность: чтение между модулями по-прежнему идёт через API или события.

## 2. DDL

### 2.1. Схемы

```sql
CREATE SCHEMA IF NOT EXISTS identity;
CREATE SCHEMA IF NOT EXISTS catalog;
CREATE SCHEMA IF NOT EXISTS sales;
CREATE SCHEMA IF NOT EXISTS payments;
CREATE SCHEMA IF NOT EXISTS ticketing;
CREATE SCHEMA IF NOT EXISTS access;
CREATE SCHEMA IF NOT EXISTS notify;
CREATE SCHEMA IF NOT EXISTS analytics;
```

### 2.2. `identity`: пользователи и журнал аудита

```sql
CREATE TABLE identity.users (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email            VARCHAR(255) NOT NULL UNIQUE,
    password_hash    TEXT         NOT NULL,
    role             TEXT         NOT NULL DEFAULT 'visitor'
                     CHECK (role IN ('visitor', 'admin', 'support')),
    status           TEXT         NOT NULL DEFAULT 'active'
                     CHECK (status IN ('active', 'blocked', 'deleted')),
    marketing_opt_in BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE identity.audit_log (
    id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor_id  BIGINT      NOT NULL REFERENCES identity.users (id) ON DELETE RESTRICT,
    action    TEXT        NOT NULL,
    entity    TEXT        NOT NULL,
    entity_id BIGINT,
    at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 2.3. `catalog`: типы билетов и слоты

```sql
CREATE TABLE catalog.ticket_types (
    id       BIGINT       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code     VARCHAR(32)  NOT NULL UNIQUE,
    name     VARCHAR(100) NOT NULL,
    price    NUMERIC(12,2) NOT NULL CHECK (price >= 0),
    category VARCHAR(32)  NOT NULL,
    active   BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE catalog.time_slots (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    visit_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time   TIME NOT NULL CHECK (end_time > start_time),
    capacity   INT  NOT NULL CHECK (capacity >= 0),
    booked     INT  NOT NULL DEFAULT 0 CHECK (booked >= 0 AND booked <= capacity),
    status     TEXT NOT NULL DEFAULT 'open'
               CHECK (status IN ('open', 'closed', 'sold_out'))
);
```

### 2.4. `sales`: заказы, позиции, резервы

```sql
CREATE TABLE sales.orders (
    id                    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id             TEXT        NOT NULL UNIQUE,
    visitor_id            BIGINT      REFERENCES identity.users (id) ON DELETE RESTRICT,
    email                 TEXT        NOT NULL,
    status                TEXT        NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending', 'paid', 'partially_refunded',
                                            'canceled', 'refunded', 'expired')),
    total_amount          NUMERIC(12,2) NOT NULL CHECK (total_amount >= 0),
    currency              CHAR(3)     NOT NULL DEFAULT 'RUB',
    reservation_expires_at TIMESTAMPTZ,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sales.order_items (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id       BIGINT       NOT NULL REFERENCES sales.orders (id) ON DELETE RESTRICT,
    ticket_type_id BIGINT       NOT NULL REFERENCES catalog.ticket_types (id) ON DELETE RESTRICT,
    quantity       INT          NOT NULL CHECK (quantity > 0),
    unit_price     NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
    UNIQUE (order_id, ticket_type_id)
);

CREATE TABLE sales.reservations (
    id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slot_id   BIGINT      NOT NULL REFERENCES catalog.time_slots (id) ON DELETE RESTRICT,
    order_id  BIGINT      NOT NULL REFERENCES sales.orders (id) ON DELETE RESTRICT,
    quantity  INT         NOT NULL CHECK (quantity > 0),
    expires_at TIMESTAMPTZ NOT NULL,
    state     TEXT        NOT NULL
);
```

`reservations.state` — без `CHECK`: перечень значений логической моделью
не зафиксирован (см. раздел 5).

### 2.5. `payments`: платежи и возвраты

```sql
CREATE TABLE payments.payments (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id            BIGINT      NOT NULL REFERENCES sales.orders (id) ON DELETE RESTRICT,
    provider            TEXT        NOT NULL,
    provider_payment_id TEXT        UNIQUE,
    amount              NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    currency            CHAR(3)     NOT NULL DEFAULT 'RUB',
    -- 'sbp' зарезервирован для будущего метода, в API не включён (FR-03)
    method              TEXT        NOT NULL
                        CHECK (method IN ('card', 'apple_pay', 'sbp')),
    status              TEXT        NOT NULL DEFAULT 'created'
                        CHECK (status IN ('created', 'succeeded', 'failed', 'refunded', 'expired')),
    idempotency_key     TEXT        NOT NULL UNIQUE,
    failure_code        TEXT,
    receipt_fiscal_id   TEXT,
    receipt_url         TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    paid_at             TIMESTAMPTZ
);

CREATE TABLE payments.refunds (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    payment_id          BIGINT       NOT NULL REFERENCES payments.payments (id) ON DELETE RESTRICT,
    ticket_id           BIGINT       NOT NULL REFERENCES ticketing.tickets (id) ON DELETE RESTRICT,
    amount              NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    reason              TEXT         NOT NULL
                        CHECK (reason IN ('visitor_request', 'slot_canceled',
                                          'duplicate_payment', 'payment_after_expiry')),
    status              TEXT         NOT NULL DEFAULT 'requested'
                        CHECK (status IN ('requested', 'approved', 'rejected',
                                          'processing', 'succeeded', 'failed')),
    requested_by        BIGINT       REFERENCES identity.users (id) ON DELETE RESTRICT,
    requested_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    decided_at          TIMESTAMPTZ,
    provider_refund_id  TEXT         UNIQUE,
    comment             TEXT
);
```

`amount` возврата дополнительно ограничен правилом
`refunds.amount <= payments.amount` из логической модели (§5): оно
проверяется при создании заявки, потому что связывает две таблицы.

### 2.6. `ticketing`: билеты

```sql
CREATE TABLE ticketing.tickets (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id       BIGINT      NOT NULL REFERENCES sales.orders (id) ON DELETE RESTRICT,
    slot_id        BIGINT      NOT NULL REFERENCES catalog.time_slots (id) ON DELETE RESTRICT,
    ticket_type_id BIGINT      NOT NULL REFERENCES catalog.ticket_types (id) ON DELETE RESTRICT,
    qr_code        TEXT        NOT NULL UNIQUE,
    status         TEXT        NOT NULL DEFAULT 'issued'
                   CHECK (status IN ('issued', 'used', 'refunded', 'canceled')),
    issued_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    used_at        TIMESTAMPTZ
);
```

### 2.7. `access`: валидации и события турникетов

```sql
CREATE TABLE access.ticket_validations (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ticket_id    BIGINT      NOT NULL REFERENCES ticketing.tickets (id) ON DELETE RESTRICT,
    turnstile_id TEXT        NOT NULL,
    scanned_at   TIMESTAMPTZ NOT NULL,
    decision     TEXT        NOT NULL CHECK (decision IN ('OPEN', 'DENY')),
    reason       TEXT        CHECK (reason IS NULL OR reason IN (
                       'INVALID_SIGNATURE', 'TICKET_NOT_FOUND', 'TICKET_NOT_ACTIVE',
                       'EXPIRED', 'TOO_EARLY', 'WRONG_SLOT', 'ALREADY_USED',
                       'TURNSTILE_NOT_ALLOWED'))
);

CREATE TABLE access.turnstile_events (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    turnstile_id TEXT        NOT NULL,
    ticket_id    BIGINT      NOT NULL REFERENCES ticketing.tickets (id) ON DELETE RESTRICT,
    occurred_at  TIMESTAMPTZ NOT NULL,
    offline      BOOLEAN     NOT NULL DEFAULT FALSE
);
```

Коды `reason` — из [интеграции с турникетами](../04-integrations/turnstiles.md)
(§4); при `decision = 'OPEN'` значение `reason` равно `NULL`.

### 2.8. `notify`: уведомления

```sql
CREATE TABLE notify.notifications (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id        BIGINT NOT NULL REFERENCES sales.orders (id) ON DELETE RESTRICT,
    channel         TEXT   NOT NULL CHECK (channel IN ('email', 'sms')),
    template        TEXT   NOT NULL,
    recipient       TEXT   NOT NULL,
    status          TEXT   NOT NULL DEFAULT 'queued'
                    CHECK (status IN ('queued', 'sent', 'delivered', 'bounced', 'failed')),
    attempts        INT    NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    idempotency_key TEXT   NOT NULL UNIQUE
);
```

### 2.9. `analytics`: задачи выгрузки

```sql
CREATE TABLE analytics.export_jobs (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    admin_id    BIGINT NOT NULL REFERENCES identity.users (id) ON DELETE RESTRICT,
    period_from DATE   NOT NULL,
    period_to   DATE   NOT NULL CHECK (period_to >= period_from),
    format      TEXT   NOT NULL CHECK (format IN ('xlsx', 'csv')),
    status      TEXT   NOT NULL,
    file_url    TEXT
);
```

`export_jobs.status` — без `CHECK`: перечень логической моделью не
зафиксирован (см. раздел 5).

## 3. Индексы

Индексы повторяют раздел 6 логической модели (сценарии чтения):

```sql
CREATE INDEX idx_orders_visitor_created
    ON sales.orders (visitor_id, created_at DESC);
CREATE INDEX idx_orders_status_reservation
    ON sales.orders (status, reservation_expires_at);
CREATE INDEX idx_time_slots_date_start
    ON catalog.time_slots (visit_date, start_time);
CREATE INDEX idx_tickets_slot_status
    ON ticketing.tickets (slot_id, status);
CREATE INDEX idx_tickets_order
    ON ticketing.tickets (order_id);
CREATE INDEX idx_payments_status_created
    ON payments.payments (status, created_at);
CREATE INDEX idx_ticket_validations_turnstile_scanned
    ON access.ticket_validations (turnstile_id, scanned_at DESC);
CREATE INDEX idx_notifications_status_attempts
    ON notify.notifications (status, attempts);
```

## 4. Бизнес-правила частичными уникальными индексами

Правила, которые обычный `CHECK` внутри одной строки не выражает:

```sql
-- Не более одной активной (созданной, ещё не завершённой) попытки оплаты на заказ
CREATE UNIQUE INDEX uq_payments_one_active_per_order
    ON payments.payments (order_id) WHERE status = 'created';

-- Один открытый возврат на билет
CREATE UNIQUE INDEX uq_refunds_one_open_per_ticket
    ON payments.refunds (ticket_id)
    WHERE status IN ('requested', 'approved', 'processing');
```

## 5. Что пока не зафиксировано

| Место | Почему без CHECK |
|-------|------------------|
| `sales.reservations.state` | Перечень состояний резерва логической моделью не приведён; значения появятся вместе с доменным правилом в логической модели |
| `analytics.export_jobs.status` | Перечень статусов задачи выгрузки логической моделью не приведён; в API контракт фиксирует `pending`, `processing`, `completed`, `failed` — при следующем изменении модели эти значения переносятся в CHECK |

## История изменений

| Версия | Дата | Автор | Что изменилось |
|--------|------|-------|----------------|
| 0.1 | 2026-12-17 | Перешивалов Владислав | Первый вариант: DDL PostgreSQL по логической модели, включая §3.6 `refunds` |

## Связанные документы

- [Логическая модель данных](logical-data-model.md)
- [ERD](erd.md)
- [Демо-SQL](zooticket-demo.sql)
- [Спецификация API платежей](../06-api/payments-api.md)
- [Интеграция: турникеты](../04-integrations/turnstiles.md)
