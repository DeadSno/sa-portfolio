# ERD ZooTicket — физическая модель данных

| Поле | Значение |
|------|----------|
| Статус | draft |
| Автор | Перешивалов Владислав |
| Версия | 0.1 |
| Дата | 2026-11-23 |
| Нотация | ER, Crow's Foot (физический уровень, PostgreSQL) |

Диаграмма — графическое представление [физической ERD-модели](../zooticket/docs/05-data-model/erd.md):
полные атрибуты, типы данных, ограничения и реализация связей описаны там.
Сущности и связи согласованы с [логической моделью](../zooticket/docs/05-data-model/logical-data-model.md)
и [глоссарием](../zooticket/docs/00-context/glossary.md).

Обозначения Crow's Foot: `||` — ровно один, `|o` — ноль или один,
`}o` — ноль или много, `}|` — один или много. В PlantUML `*` перед атрибутом —
NOT NULL, `<<PK>>` / `<<FK>>` / `<<UK>>` — первичный, внешний и уникальный ключи.

Готовое изображение диаграммы — [erd-zooticket.png](erd-zooticket.png).

![ERD ZooTicket в нотации Crow's Foot](erd-zooticket.png)

## 1. PlantUML — основной артефакт

```plantuml
@startuml erd-zooticket
skinparam backgroundColor #FFFFFF
skinparam shadowing false
skinparam ArrowColor #37474F
skinparam ClassBackgroundColor #FAFAFA
skinparam ClassBorderColor #37474F
hide circle

' ===== Identity & Access =====
entity users {
  * id : BIGINT <<PK>>
  --
  * email : VARCHAR(255) <<UK>>
  * password_hash : VARCHAR(255)
  * role : VARCHAR(20)
  * status : VARCHAR(20)
  * marketing_opt_in : BOOLEAN
  * created_at : TIMESTAMPTZ
}

' ===== Catalog & Schedule =====
entity ticket_types {
  * id : BIGINT <<PK>>
  --
  * code : VARCHAR(32) <<UK>>
  * name : VARCHAR(100)
  * price : NUMERIC(12,2)
  * category : VARCHAR(32)
  * active : BOOLEAN
}

entity time_slots {
  * id : BIGINT <<PK>>
  --
  * visit_date : DATE
  * start_time : TIME
  * end_time : TIME
  * capacity : INT
  * booked : INT
  * status : VARCHAR(20)
}

' ===== Sales & Reservations =====
entity orders {
  * id : BIGINT <<PK>>
  --
  * public_id : VARCHAR(16) <<UK>>
  visitor_id : BIGINT <<FK>>
  * email : VARCHAR(255)
  * status : VARCHAR(20)
  * total_amount : NUMERIC(12,2)
  * currency : CHAR(3)
  reservation_expires_at : TIMESTAMPTZ
  * created_at : TIMESTAMPTZ
}

entity order_items {
  * id : BIGINT <<PK>>
  --
  * order_id : BIGINT <<FK>>
  * ticket_type_id : BIGINT <<FK>>
  * quantity : INT
  * unit_price : NUMERIC(12,2)
}

entity reservations {
  * id : BIGINT <<PK>>
  --
  * slot_id : BIGINT <<FK>>
  * order_id : BIGINT <<FK>>
  * quantity : INT
  * expires_at : TIMESTAMPTZ
  * state : VARCHAR(20)
}

' ===== Ticketing & QR =====
entity tickets {
  * id : BIGINT <<PK>>
  --
  * order_id : BIGINT <<FK>>
  * slot_id : BIGINT <<FK>>
  * ticket_type_id : BIGINT <<FK>>
  * qr_code : TEXT <<UK>>
  * status : VARCHAR(20)
  * issued_at : TIMESTAMPTZ
  used_at : TIMESTAMPTZ
}

' ===== Payments =====
entity payments {
  * id : BIGINT <<PK>>
  --
  * order_id : BIGINT <<FK>>
  * provider : VARCHAR(32)
  * provider_payment_id : VARCHAR(64) <<UK>>
  * amount : NUMERIC(12,2)
  * currency : CHAR(3)
  * method : VARCHAR(20)
  * status : VARCHAR(20)
  * idempotency_key : VARCHAR(64) <<UK>>
  failure_code : VARCHAR(64)
  receipt_fiscal_id : VARCHAR(64)
  receipt_url : VARCHAR(512)
  * created_at : TIMESTAMPTZ
  paid_at : TIMESTAMPTZ
}

entity refunds {
  * id : BIGINT <<PK>>
  --
  * payment_id : BIGINT <<FK>>
  * ticket_id : BIGINT <<FK>>
  * amount : NUMERIC(12,2)
  * reason : VARCHAR(32)
  * status : VARCHAR(20)
  requested_by : BIGINT <<FK>>
  * requested_at : TIMESTAMPTZ
  decided_at : TIMESTAMPTZ
  provider_refund_id : VARCHAR(64) <<UK>>
  comment : VARCHAR(512)
}

' ===== Notifications =====
entity notifications {
  * id : BIGINT <<PK>>
  --
  * order_id : BIGINT <<FK>>
  * channel : VARCHAR(10)
  * template : VARCHAR(64)
  * recipient : VARCHAR(255)
  * status : VARCHAR(20)
  * attempts : INT
  * idempotency_key : VARCHAR(64) <<UK>>
}

' ===== Access Control =====
entity ticket_validations {
  * id : BIGINT <<PK>>
  --
  * ticket_id : BIGINT <<FK>>
  * turnstile_id : VARCHAR(32)
  * scanned_at : TIMESTAMPTZ
  * decision : VARCHAR(10)
  reason : VARCHAR(64)
}

entity turnstile_events {
  * id : BIGINT <<PK>>
  --
  * turnstile_id : VARCHAR(32)
  * ticket_id : BIGINT <<FK>>
  * occurred_at : TIMESTAMPTZ
  * offline : BOOLEAN
}

' ===== Admin & Support =====
entity audit_log {
  * id : BIGINT <<PK>>
  --
  * actor_id : BIGINT <<FK>>
  * action : VARCHAR(64)
  * entity : VARCHAR(64)
  * entity_id : BIGINT
  * at : TIMESTAMPTZ
}

' ===== Analytics & Reporting =====
entity export_jobs {
  * id : BIGINT <<PK>>
  --
  * admin_id : BIGINT <<FK>>
  * period_from : DATE
  * period_to : DATE
  * format : VARCHAR(10)
  * status : VARCHAR(20)
  file_url : VARCHAR(512)
}

' ===== Связи (Crow's Foot) =====
users ||--o{ orders : "создаёт"
orders ||--|{ order_items : "содержит"
ticket_types ||--o{ order_items : "выбран в"
orders ||--o{ payments : "оплачивается"
orders ||--o{ reservations : "резервирует"
time_slots ||--o{ reservations : "резервируется в"
orders ||--o{ tickets : "порождает"
time_slots ||--o{ tickets : "привязан к"
ticket_types ||--o{ tickets : "тип билета"
payments ||--o{ refunds : "возврат по"
tickets ||--o{ refunds : "возвращается"
users ||--o{ refunds : "инициирует"
orders ||--o{ notifications : "уведомляет о"
tickets ||--o{ ticket_validations : "проверяется"
tickets ||--o{ turnstile_events : "фиксирует проход"
users ||--o{ audit_log : "действует в"
users ||--o{ export_jobs : "заказывает"

note bottom of order_items
  Ассоциативная сущность:
  реализует связь M:M между
  orders и ticket_types
  (quantity, unit_price)
end note

note as N1
  Связь orders–payments: 1:M,
  несколько попыток оплаты,
  не более одной активной
  (частичный уникальный индекс)
end note
@enduml
```

## 2. Mermaid — предпросмотр

GitHub рендерит блок нативно. Типы данных — физические (PostgreSQL);
обязательность атрибутов и перечни статусов — в [описании модели](../zooticket/docs/05-data-model/erd.md).

```mermaid
erDiagram
    USERS ||--o{ ORDERS : "создаёт"
    ORDERS ||--|{ ORDER_ITEMS : "содержит"
    TICKET_TYPES ||--o{ ORDER_ITEMS : "выбран в"
    ORDERS ||--o{ PAYMENTS : "оплачивается"
    ORDERS ||--o{ RESERVATIONS : "резервирует"
    TIME_SLOTS ||--o{ RESERVATIONS : "резервируется в"
    ORDERS ||--o{ TICKETS : "порождает"
    TIME_SLOTS ||--o{ TICKETS : "привязан к"
    TICKET_TYPES ||--o{ TICKETS : "тип билета"
    PAYMENTS ||--o{ REFUNDS : "возврат по"
    TICKETS ||--o{ REFUNDS : "возвращается"
    USERS ||--o{ REFUNDS : "инициирует"
    ORDERS ||--o{ NOTIFICATIONS : "уведомляет о"
    TICKETS ||--o{ TICKET_VALIDATIONS : "проверяется"
    TICKETS ||--o{ TURNSTILE_EVENTS : "фиксирует проход"
    USERS ||--o{ AUDIT_LOG : "действует в"
    USERS ||--o{ EXPORT_JOBS : "заказывает"

    USERS {
        bigint id PK
        varchar(255) email UK
        varchar(255) password_hash
        varchar(20) role
        varchar(20) status
        boolean marketing_opt_in
        timestamptz created_at
    }
    TICKET_TYPES {
        bigint id PK
        varchar(32) code UK
        varchar(100) name
        numeric(12,2) price
        varchar(32) category
        boolean active
    }
    TIME_SLOTS {
        bigint id PK
        date visit_date
        time start_time
        time end_time
        int capacity
        int booked
        varchar(20) status
    }
    ORDERS {
        bigint id PK
        varchar(16) public_id UK
        bigint visitor_id FK
        varchar(255) email
        varchar(20) status
        numeric(12,2) total_amount
        char(3) currency
        timestamptz reservation_expires_at
        timestamptz created_at
    }
    ORDER_ITEMS {
        bigint id PK
        bigint order_id FK
        bigint ticket_type_id FK
        int quantity
        numeric(12,2) unit_price
    }
    RESERVATIONS {
        bigint id PK
        bigint slot_id FK
        bigint order_id FK
        int quantity
        timestamptz expires_at
        varchar(20) state
    }
    TICKETS {
        bigint id PK
        bigint order_id FK
        bigint slot_id FK
        bigint ticket_type_id FK
        text qr_code UK
        varchar(20) status
        timestamptz issued_at
        timestamptz used_at
    }
    PAYMENTS {
        bigint id PK
        bigint order_id FK
        varchar(32) provider
        varchar(64) provider_payment_id UK
        numeric(12,2) amount
        char(3) currency
        varchar(20) method
        varchar(20) status
        varchar(64) idempotency_key UK
        varchar(64) failure_code
        varchar(64) receipt_fiscal_id
        varchar(512) receipt_url
        timestamptz created_at
        timestamptz paid_at
    }
    REFUNDS {
        bigint id PK
        bigint payment_id FK
        bigint ticket_id FK
        numeric(12,2) amount
        varchar(32) reason
        varchar(20) status
        bigint requested_by FK
        timestamptz requested_at
        timestamptz decided_at
        varchar(64) provider_refund_id UK
        varchar(512) comment
    }
    NOTIFICATIONS {
        bigint id PK
        bigint order_id FK
        varchar(10) channel
        varchar(64) template
        varchar(255) recipient
        varchar(20) status
        int attempts
        varchar(64) idempotency_key UK
    }
    TICKET_VALIDATIONS {
        bigint id PK
        bigint ticket_id FK
        varchar(32) turnstile_id
        timestamptz scanned_at
        varchar(10) decision
        varchar(64) reason
    }
    TURNSTILE_EVENTS {
        bigint id PK
        varchar(32) turnstile_id
        bigint ticket_id FK
        timestamptz occurred_at
        boolean offline
    }
    AUDIT_LOG {
        bigint id PK
        bigint actor_id FK
        varchar(64) action
        varchar(64) entity
        bigint entity_id
        timestamptz at
    }
    EXPORT_JOBS {
        bigint id PK
        bigint admin_id FK
        date period_from
        date period_to
        varchar(10) format
        varchar(20) status
        varchar(512) file_url
    }
```

## Связанные документы

- [Физическая ERD-модель](../zooticket/docs/05-data-model/erd.md)
- [Логическая модель данных](../zooticket/docs/05-data-model/logical-data-model.md)
- [Каталог сущностей](../zooticket/docs/05-data-model/entities/README.md)
- [Индекс диаграмм](../zooticket/diagrams/README.md)
