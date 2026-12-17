# UML Deployment Diagram — ZooTicket

| Поле | Значение |
|------|----------|
| Статус | draft |
| Автор | Перешивалов Владислав |
| Версия | 0.1 |
| Дата | 2026-12-17 |
| Нотация | UML 2.5 Deployment Diagram |

По контейнерной модели из [архитектурного стиля](../zooticket/docs/09-architecture/architecture-style.md), раздел 4: SPA → LB/Gateway → ZooTicket Core (2+ экземпляра) → PostgreSQL (primary + read replica), Redis, брокер → воркеры уведомлений и аналитики. Турникет и платёжный шлюз — внешние.

## 1. PlantUML — основной артефакт

```plantuml
@startuml deployment-zooticket

skinparam backgroundColor #FFFFFF
skinparam shadowing false
skinparam nodeBorderColor #37474F
skinparam databaseBorderColor #37474F
skinparam artifactBorderColor #37474F
skinparam queueBorderColor #37474F

node "Клиент\n(браузер посетителя)" as Client {
  artifact "SPA ZooTicket" as SPA
}

node "Балансировщик /\nAPI Gateway" as Gateway

node "ZooTicket Core\nмодульный монолит, 2+ экземпляра" as Core {
  artifact "API покупки и оплаты\n(контексты: Каталог, Заказы, Оплата, Билеты, Аналитика)" as CoreApi
}

database "PostgreSQL\nprimary + read replica" as DB
node "Redis\nрезерв слота TTL 15 мин" as Redis
queue "Message broker\nдоменные события (outbox)" as Broker

node "Notification worker" as NotifWorker
node "Analytics worker" as AnalyticsWorker

database "Аналитическая витрина (DWH)" as DWH
node "Object storage\nPDF и QR билетов" as Storage
node "Observability\nлоги, метрики, трейсы" as Observability

node "Турникет" as Turnstile
node "Платёжный шлюз" as PayGateway

Client --> Gateway : HTTPS
Gateway --> Core : REST API
Core --> DB : SQL, транзакции
Core --> Redis : резерв слота, идемпотентность
Core --> Broker : публикация событий outbox
Broker --> NotifWorker : TicketIssued
Broker --> AnalyticsWorker : OrderPaid, TicketUsed, RefundProcessed
NotifWorker --> Storage : вложение билета (PDF/QR)
AnalyticsWorker --> DWH : агрегаты витрины
Core --> DWH : чтение агрегатов для UC-ADM-01
Core --> Observability : логи и метрики
PayGateway --> Core : webhook о результате платежа (HMAC)
Core --> Turnstile : REST/gRPC, подписанный QR
Core --> PayGateway : инициирование платежа (idempotency key)

@enduml
```

## 2. Mermaid — предпросмотр

```mermaid
flowchart TD
    Client["Клиент: браузер<br/>SPA ZooTicket"]
    Gateway["Балансировщик / API Gateway"]
    Core["ZooTicket Core<br/>модульный монолит, 2+ экземпляра"]
    DB[("PostgreSQL<br/>primary + read replica")]
    Redis[("Redis<br/>резерв слота TTL 15 мин")]
    Broker["Message broker<br/>доменные события (outbox)"]
    Notif["Notification worker"]
    Analytics["Analytics worker"]
    DWH[("Аналитическая витрина (DWH)")]
    Storage[("Object storage<br/>PDF и QR билетов")]
    Obs["Observability<br/>логи, метрики, трейсы"]
    Turnstile["Турникет"]
    PayGW["Платёжный шлюз"]

    Client -->|HTTPS| Gateway
    Gateway -->|REST API| Core
    Core -->|SQL| DB
    Core -->|резерв, идемпотентность| Redis
    Core -->|outbox| Broker
    Broker -->|TicketIssued| Notif
    Broker -->|OrderPaid, TicketUsed, RefundProcessed| Analytics
    Analytics --> DWH
    Core -->|чтение агрегатов| DWH
    Notif -->|PDF/QR| Storage
    Core -->|логи и метрики| Obs
    PayGW -->|webhook, HMAC| Core
    Core -->|REST/gRPC, подписанный QR| Turnstile
    Core -->|idempotency key| PayGW

    classDef ext fill:#FFF3E0,color:#000000,stroke:#37474F,stroke-width:1px
    class Turnstile,PayGW ext
```

## Связанные документы

- [Архитектурный стиль](../zooticket/docs/09-architecture/architecture-style.md)
- [Функциональные требования](../zooticket/docs/01-requirements/functional-requirements.md)
- [Индекс диаграмм](../zooticket/diagrams/README.md)

## История изменений

| Версия | Дата | Автор | Что изменено |
|--------|------|-------|--------------|
| 0.1 | 2026-12-17 | Перешивалов Владислав | Добавлен раздел истории изменений (T-32) |
