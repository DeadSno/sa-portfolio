# ERD ZooTicket — логическая модель данных

| Поле | Значение |
|------|----------|
| Статус | draft |
| Автор | Перешивалов Владислав |
| Версия | 0.2 |
| Дата | 2026-11-23 |
| Нотация | ER, Crow's Foot (логический уровень) |

Диаграмма — графическое представление [логической ERD-модели](../zooticket/docs/05-data-model/erd.md):
сущности, атрибуты с логическими типами, ключи и кратность связей. Модель не привязана
к конкретной СУБД. Состав сущностей и связи согласованы с [логической моделью](../zooticket/docs/05-data-model/logical-data-model.md)
и [глоссарием](../zooticket/docs/00-context/glossary.md).

Обозначения Crow's Foot: `||` — ровно один, `|o` — ноль или один,
`}o` — ноль или много, `}|` — один или много. В PlantUML `*` перед атрибутом —
NOT NULL, `<<PK>>` / `<<FK>>` / `<<UK>>` — первичный, внешний и уникальный ключи.

Готовые изображения диаграммы: [erd-zooticket.svg](erd-zooticket.svg) — векторный формат
(чёткий при любом увеличении, рекомендуется для просмотра и печати) и
[erd-zooticket.png](erd-zooticket.png) — растровый предпросмотр.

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
  * id : bigint <<PK>>
  --
  * email : text <<UK>>
  * password_hash : text
  * role : text
  * status : text
  * marketing_opt_in : boolean
  * created_at : timestamptz
}

' ===== Catalog & Schedule =====
entity ticket_types {
  * id : bigint <<PK>>
  --
  * code : text <<UK>>
  * name : text
  * price : numeric
  * category : text
  * active : boolean
}

entity time_slots {
  * id : bigint <<PK>>
  --
  * visit_date : date
  * start_time : time
  * end_time : time
  * capacity : int
  * booked : int
  * status : text
}

' ===== Sales & Reservations =====
entity orders {
  * id : bigint <<PK>>
  --
  * public_id : text <<UK>>
  visitor_id : bigint <<FK>>
  * email : text
  * status : text
  * total_amount : numeric
  * currency : char(3)
  reservation_expires_at : timestamptz
  * created_at : timestamptz
}

entity order_items {
  * id : bigint <<PK>>
  --
  * order_id : bigint <<FK>>
  * ticket_type_id : bigint <<FK>>
  * quantity : int
  * unit_price : numeric
}

entity reservations {
  * id : bigint <<PK>>
  --
  * slot_id : bigint <<FK>>
  * order_id : bigint <<FK>>
  * quantity : int
  * expires_at : timestamptz
  * state : text
}

' ===== Ticketing & QR =====
entity tickets {
  * id : bigint <<PK>>
  --
  * order_id : bigint <<FK>>
  * slot_id : bigint <<FK>>
  * ticket_type_id : bigint <<FK>>
  * qr_code : text <<UK>>
  * status : text
  * issued_at : timestamptz
  used_at : timestamptz
}

' ===== Payments =====
entity payments {
  * id : bigint <<PK>>
  --
  * order_id : bigint <<FK>>
  * provider : text
  * provider_payment_id : text <<UK>>
  * amount : numeric
  * currency : char(3)
  * method : text
  * status : text
  * idempotency_key : text <<UK>>
  failure_code : text
  receipt_fiscal_id : text
  receipt_url : text
  * created_at : timestamptz
  paid_at : timestamptz
}

entity refunds {
  * id : bigint <<PK>>
  --
  * payment_id : bigint <<FK>>
  * ticket_id : bigint <<FK>>
  * amount : numeric
  * reason : text
  * status : text
  requested_by : bigint <<FK>>
  * requested_at : timestamptz
  decided_at : timestamptz
  provider_refund_id : text <<UK>>
  comment : text
}

' ===== Notifications =====
entity notifications {
  * id : bigint <<PK>>
  --
  * order_id : bigint <<FK>>
  * channel : text
  * template : text
  * recipient : text
  * status : text
  * attempts : int
  * idempotency_key : text <<UK>>
}

' ===== Access Control =====
entity ticket_validations {
  * id : bigint <<PK>>
  --
  * ticket_id : bigint <<FK>>
  * turnstile_id : text
  * scanned_at : timestamptz
  * decision : text
  reason : text
}

entity turnstile_events {
  * id : bigint <<PK>>
  --
  * turnstile_id : text
  * ticket_id : bigint <<FK>>
  * occurred_at : timestamptz
  * offline : boolean
}

' ===== Admin & Support =====
entity audit_log {
  * id : bigint <<PK>>
  --
  * actor_id : bigint <<FK>>
  * action : text
  * entity : text
  * entity_id : bigint
  * at : timestamptz
}

' ===== Analytics & Reporting =====
entity export_jobs {
  * id : bigint <<PK>>
  --
  * admin_id : bigint <<FK>>
  * period_from : date
  * period_to : date
  * format : text
  * status : text
  file_url : text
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
  (бизнес-правило)
end note
@enduml
```

## 2. Mermaid — предпросмотр

GitHub рендерит блок нативно. Типы данных — логические, без привязки к СУБД;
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
        text email UK
        text password_hash
        text role
        text status
        boolean marketing_opt_in
        timestamptz created_at
    }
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
    ORDERS {
        bigint id PK
        text public_id UK
        bigint visitor_id FK
        text email
        text status
        numeric total_amount
        char(3) currency
        timestamptz reservation_expires_at
        timestamptz created_at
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
        char(3) currency
        text method
        text status
        text idempotency_key UK
        text failure_code
        text receipt_fiscal_id
        text receipt_url
        timestamptz created_at
        timestamptz paid_at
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

## Связанные документы

- [Логическая ERD-модель](../zooticket/docs/05-data-model/erd.md)
- [Логическая модель данных](../zooticket/docs/05-data-model/logical-data-model.md)
- [Каталог сущностей](../zooticket/docs/05-data-model/entities/README.md)
- [Индекс диаграмм](../zooticket/diagrams/README.md)

## История изменений

| Версия | Дата | Автор | Что изменено |
|--------|------|-------|--------------|
| 0.2 | 2026-11-23 | Перешивалов Владислав | Добавлен раздел истории изменений (T-32) |
